// Lettering: a font's glyph outlines as polygons in millimetres, and the
// shapes the Text, Name keyring and Tag presets make of them.
//
// The fonts come parsed by opentype.js (fonts.js) but nothing here imports
// it: a font is anything with unitsPerEm, charToGlyph, stringToGlyphs and
// getKerningValue, and glyphs with an advanceWidth and a path in font units,
// y up. The 2D work is Manifold's CrossSection; every function that takes a
// CrossSection leaves it alone and hands back a new one.
//
// The keyring and stencil steps follow the generators on
// design.printyours.ca (src/nametag.py, src/stencil.py, src/pettag.py), so a
// name comes out the same shape in both places.

import { polygonArea } from "./vec.js";

// How far a flattened curve may stray from the true one, in mm.
const TOL = 0.01;

// Segments in a full circle, for the round joins and discs here.
const ROUND = 48;

// --- outlines ------------------------------------------------------------------------

const caps = new WeakMap();

// The top of a capital H in font units: what a letter height means, so that
// 10 mm is the same size of capital in any face.
export function capUnits(font) {
  if (caps.has(font)) return caps.get(font);
  let cap = 0;
  try {
    const box = font.charToGlyph("H")?.getBoundingBox?.();
    if (box && box.y2 > 0) cap = box.y2;
  } catch {
    // No H: the font's own figure, below.
  }
  if (!cap) cap = font.tables?.os2?.sCapHeight || font.unitsPerEm * 0.7;
  caps.set(font, cap);
  return cap;
}

// Closed contours [[x, y], ...] from path commands (M L Q C Z, font units, y
// up), scaled by `s` and moved by (dx, dy): curves flattened to within TOL.
export function flatten(commands, s, dx = 0, dy = 0, tol = TOL) {
  const out = [];
  let cur = null;
  let x = 0, y = 0;
  const at = (px, py) => {
    const X = dx + px * s, Y = dy + py * s;
    const last = cur[cur.length - 1];
    if (!last || Math.abs(last[0] - X) > 1e-7 || Math.abs(last[1] - Y) > 1e-7) cur.push([X, Y]);
  };
  const close = () => {
    if (cur && cur.length > 2) {
      const a = cur[0], b = cur[cur.length - 1];
      if (Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7) cur.pop();
      if (cur.length > 2) out.push(cur);
    }
    cur = null;
  };
  const open = () => {
    if (!cur) {
      cur = [];
      at(x, y);
    }
  };
  for (const c of commands) {
    if (c.type === "M") {
      close();
      cur = [];
      x = c.x;
      y = c.y;
      at(x, y);
    } else if (c.type === "L") {
      open();
      x = c.x;
      y = c.y;
      at(x, y);
    } else if (c.type === "Q") {
      open();
      // A quadratic strays from n chords by |P0 - 2P1 + P2| / 4n².
      const dd = Math.hypot(x - 2 * c.x1 + c.x, y - 2 * c.y1 + c.y) * s;
      const n = Math.min(48, Math.max(1, Math.ceil(Math.sqrt(dd / (4 * tol)))));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        at(u * u * x + 2 * u * t * c.x1 + t * t * c.x, u * u * y + 2 * u * t * c.y1 + t * t * c.y);
      }
      x = c.x;
      y = c.y;
    } else if (c.type === "C") {
      open();
      // A cubic, by at most 3 max(|P0 - 2P1 + P2|, |P1 - 2P2 + P3|) / 4n².
      const d1 = Math.hypot(x - 2 * c.x1 + c.x2, y - 2 * c.y1 + c.y2);
      const d2 = Math.hypot(c.x1 - 2 * c.x2 + c.x, c.y1 - 2 * c.y2 + c.y);
      const n = Math.min(64, Math.max(1, Math.ceil(Math.sqrt((3 * Math.max(d1, d2) * s) / (4 * tol)))));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        at(
          u * u * u * x + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x,
          u * u * u * y + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y,
        );
      }
      x = c.x;
      y = c.y;
    } else if (c.type === "Z") {
      close();
    }
  }
  close();
  return out;
}

const glyphPath = (glyph) => {
  try {
    return glyph?.path?.commands ?? [];
  } catch {
    return [];
  }
};

// [x0, y0, x1, y1] of a list of contours (or of lists of them).
export function boundsOf(contours) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const walk = (list) => {
    for (const c of list) {
      if (typeof c[0] === "number") {
        x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]);
        y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]);
      } else walk(c);
    }
  };
  walk(contours);
  return [x0, y0, x1, y1];
}

const shifted = (contours, dx, dy) => contours.map((c) => c.map(([x, y]) => [x + dx, y + dy]));

// --- setting text ------------------------------------------------------------------

// A line's glyphs, with the font's ligatures and the like where opentype.js
// can apply them, else one glyph a character.
function shaped(font, line) {
  try {
    return font.stringToGlyphs(line);
  } catch {
    return Array.from(line).map((ch) => font.charToGlyph(ch));
  }
}

// The letters of `text` (lines split at line breaks) with the font's own
// spacing and kerning, `size` mm capitals, `spacing` mm more between
// letters, lines `leading` apart (1 is about a normal line) and aligned
// 'left', 'center' or 'right'. [{ contours, line }], one per glyph with ink,
// the first baseline on y = 0.
export function setText(font, text, { size = 10, spacing = 0, leading = 1, align = "center" } = {}) {
  const s = size / capUnits(font);
  const pitch = size * 1.7 * leading;
  const out = [];
  String(text ?? "").split(/\r?\n/).forEach((line, li) => {
    const glyphs = shaped(font, line);
    const placed = [];
    let x = 0;
    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      placed.push([g, x]);
      x += (g.advanceWidth ?? 0) * s;
      if (i + 1 < glyphs.length) {
        let kern = 0;
        try {
          kern = font.getKerningValue(g, glyphs[i + 1]) || 0;
        } catch {
          kern = 0;
        }
        x += kern * s + spacing;
      }
    }
    const x0 = align === "left" ? 0 : align === "right" ? -x : -x / 2;
    for (const [g, gx] of placed) {
      const contours = flatten(glyphPath(g), s, x0 + gx, -li * pitch);
      if (contours.length) out.push({ contours, line: li });
    }
  });
  return out;
}

// The letters set for a keyring: by ink, not by the font's spacing. Each
// letter is put down clear of the last and walked left until its ink is
// `gap` mm from theirs, which is what joins a word into one piece; a space
// stays a space. (nametag.glyphs)
export function setByInk(font, text, { size = 14, gap = -0.15 } = {}) {
  const s = size / capUnits(font);
  const out = [];
  let pen = 0;
  let afterSpace = false;
  for (const ch of Array.from(String(text ?? "").replace(/\s+/g, " ").trim())) {
    if (ch === " ") {
      pen += size * 0.45;
      afterSpace = true;
      continue;
    }
    let contours = flatten(glyphPath(font.charToGlyph(ch)), s);
    if (!contours.length) continue;
    contours = shifted(contours, pen - boundsOf(contours)[0], 0);
    if (out.length && !afterSpace) {
      const last = out.slice(-3).flatMap((g) => g.contours);
      for (let pass = 0; pass < 3; pass++) {
        const d = contourDistance(last, contours);
        if (d <= 0) break;
        contours = shifted(contours, -(d - gap), 0);
      }
    }
    out.push({ contours, line: 0 });
    pen = boundsOf(contours)[2] + Math.max(gap, 0);
    afterSpace = false;
  }
  return out;
}

// --- distances ------------------------------------------------------------------------

function segDistance2(px, py, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay;
  const l2 = ex * ex + ey * ey;
  let t = l2 > 0 ? ((px - ax) * ex + (py - ay) * ey) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + ex * t - px, qy = ay + ey * t - py;
  return [qx * qx + qy * qy, ax + ex * t, ay + ey * t];
}

function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

// Inside the filled area of `contours` (even-odd, which holes leave out)?
function inside(p, contours) {
  let odd = false;
  for (const c of contours) {
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      const a = c[i], b = c[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
    }
  }
  return odd;
}

// The nearest points of two sets of contours: { a, b, d } with a on the
// first, b on the second. Their outlines only: overlapping shapes still get
// the nearest pair of their edges.
export function nearestPoints(A, B) {
  let best = { a: null, b: null, d2: Infinity };
  const scan = (P, Q, flip) => {
    for (const c of P) {
      for (const p of c) {
        for (const q of Q) {
          for (let i = 0, n = q.length; i < n; i++) {
            const a = q[i], b = q[(i + 1) % n];
            const [d2, x, y] = segDistance2(p[0], p[1], a[0], a[1], b[0], b[1]);
            if (d2 < best.d2) best = flip ? { a: [x, y], b: p, d2 } : { a: p, b: [x, y], d2 };
          }
        }
      }
    }
  };
  scan(A, B, false);
  scan(B, A, true);
  return { a: best.a, b: best.b, d: Math.sqrt(best.d2) };
}

// How far apart two sets of contours are: 0 when they touch or overlap.
export function contourDistance(A, B) {
  const [ax0, ay0, ax1, ay1] = boundsOf(A);
  const [bx0, by0, bx1, by1] = boundsOf(B);
  const boxesMeet = ax0 <= bx1 && bx0 <= ax1 && ay0 <= by1 && by0 <= ay1;
  if (boxesMeet) {
    for (const c of A) for (let i = 0; i < c.length; i++) {
      const a = c[i], b = c[(i + 1) % c.length];
      for (const d of B) for (let j = 0; j < d.length; j++) {
        if (segmentsCross(a, b, d[j], d[(j + 1) % d.length])) return 0;
      }
    }
    if (inside(B[0][0], A) || inside(A[0][0], B)) return 0;
  }
  return nearestPoints(A, B).d;
}

// --- shapes from outlines -----------------------------------------------------------------

// Frees CrossSections (and nothing else) once they're used up.
function free(...list) {
  for (const cs of list.flat()) {
    try {
      cs?.delete?.();
    } catch {
      // Already freed.
    }
  }
}

// One CrossSection of glyphs: each read by the nonzero rule on its own (as a
// font renderer does) and the lot joined, so one letter running over
// another's counter doesn't open a hole in it.
export function glyphSection(wasm, glyphs) {
  const parts = glyphs.map((g) => wasm.CrossSection.nonZero(g.contours));
  if (!parts.length) return new wasm.CrossSection([]);
  const out = parts.length === 1 ? parts[0] : wasm.CrossSection.union(parts);
  if (parts.length > 1) free(parts);
  return out;
}

// A disc of radius r at [x, y].
export function disc(wasm, [x, y], r, segments = ROUND) {
  const c = wasm.CrossSection.circle(r, segments);
  const out = c.translate([x, y]);
  c.delete();
  return out;
}

// A bar with round ends from a to b, `width` across.
export function capsule(wasm, a, b, width) {
  const r = width / 2;
  const ends = [disc(wasm, a, r, 24), disc(wasm, b, r, 24)];
  const out = wasm.CrossSection.hull(ends);
  free(ends);
  return out;
}

// The section grown (or shrunk, for a negative `by`) with round corners.
export const grown = (cs, by, segments = ROUND) => cs.offset(by, "Round", 2, segments);

// Close then open (or the reverse, for a negative r): rounds off inside
// corners and fills nicks smaller than r, or knocks off thin points.
export function smoothed(cs, r, segments = ROUND) {
  const a = grown(cs, r, segments);
  const b = grown(a, -r, segments);
  a.delete();
  return b;
}

// Holes of a section as positive contours.
function holesOf(cs) {
  return cs.toPolygons().filter((c) => polygonArea(c) < 0).map((c) => [...c].reverse());
}

// The same section with the slivers of trapped air filled: holes under
// `least` mm² or narrower than `narrow` mm, too small to print open
// (nametag.fill_cracks).
export function fillCracks(wasm, cs, { least = 1.5, narrow = 0.7 } = {}) {
  const keep = [];
  for (const c of cs.toPolygons()) {
    const a = polygonArea(c);
    if (a > 0) {
      keep.push(c);
      continue;
    }
    if (-a < least) continue;
    const hole = new wasm.CrossSection([[...c].reverse()]);
    const thinned = grown(hole, -narrow / 2, 24);
    const open = !thinned.isEmpty();
    free(hole, thinned);
    if (open) keep.push(c);
  }
  return new wasm.CrossSection(keep);
}

// Ties every loose piece to the main one with a round-ended bar along the
// shortest line between them, biggest piece first (nametag.tie_together).
// [section, bars added].
export function tieTogether(wasm, cs, width = 1.2, most = 24) {
  let out = cs.translate([0, 0]);
  let ties = 0;
  while (ties < most) {
    const pieces = out.decompose();
    if (pieces.length < 2) {
      free(pieces);
      break;
    }
    pieces.sort((a, b) => b.area() - a.area());
    const base = pieces[0].toPolygons();
    let best = null;
    for (const p of pieces.slice(1)) {
      const near = nearestPoints(base, p.toPolygons());
      if (!best || near.d < best.d) best = near;
    }
    free(pieces);
    const bar = capsule(wasm, best.a, best.b, width);
    const next = out.add(bar);
    free(bar, out);
    out = next;
    ties++;
  }
  return [out, ties];
}

// A keyring's word as one piece (nametag.weld_together): every letter grown
// by `weld`, the lot joined, the counters cut back in (keeping a little of
// the weld round them so they still read as an outline), loose pieces tied
// on and slivers filled. [section, bars added].
export function weldWord(wasm, glyphs, { weld = 0.5, bridge = 1.2 } = {}) {
  const letters = glyphs.map((g) => wasm.CrossSection.nonZero(g.contours));
  const holes = letters.flatMap(holesOf);
  const fat = letters.map((cs) => grown(cs, weld, 24));
  let merged = wasm.CrossSection.union(fat);
  free(letters, fat);
  const inset = Math.min(weld * 0.45, 0.4);
  if (holes.length) {
    const counters = new wasm.CrossSection(holes);
    const keep = grown(counters, -inset, 24);
    const next = merged.subtract(keep);
    free(counters, keep, merged);
    merged = next;
  }
  const [tied, ties] = tieTogether(wasm, merged, bridge);
  const out = fillCracks(wasm, tied);
  free(merged, tied);
  return [out, ties];
}

// A disc with a hole, joined onto one end of `body` for a key ring
// (nametag.ring_tab): the disc overlaps the word by a millimetre, and if that
// leaves it short of any ink (a T has none at half height) a neck runs to
// the nearest. `side` 'left' or 'right'. The section with the tab and its
// hole.
export function ringTab(wasm, body, { d = 5, wall = 2.2, side = "left" } = {}) {
  const { min, max } = body.bounds();
  const r = d / 2 + wall;
  const cy = (min[1] + max[1]) / 2;
  const cx = side === "right" ? max[0] + r - 1 : min[0] - r + 1;
  const ring = disc(wasm, [cx, cy], r);
  let joined = body.add(ring);
  ring.delete();
  const pieces = joined.decompose();
  if (pieces.length > 1) {
    const near = nearestPoints([[[cx, cy]]], body.toPolygons());
    const neck = capsule(wasm, [cx, cy], near.b, wall);
    const next = joined.add(neck);
    free(neck, joined);
    joined = next;
  }
  free(pieces);
  const filled = fillCracks(wasm, joined);
  const hole = disc(wasm, [cx, cy], d / 2);
  const out = filled.subtract(hole);
  free(joined, filled, hole);
  return out;
}

// Bars of plate left across each counter, so the middle of an O or an A
// stays in when lettering is cut right through (stencil.bridge_islands):
// each runs along the shortest line from the counter to the outside of its
// letter. The cutter with the bars taken out of it.
export function stencilBridges(wasm, cs, width = 1.6) {
  const contours = cs.toPolygons();
  const outers = contours.filter((c) => polygonArea(c) > 0);
  const holes = contours.filter((c) => polygonArea(c) < 0);
  let out = cs.translate([0, 0]);
  for (const h of holes) {
    // The letter's own outline: the smallest outer contour round the hole.
    const p = h[0];
    const round = outers.filter((o) => inside(p, [o])).sort((a, b) => polygonArea(a) - polygonArea(b));
    if (!round.length) continue;
    const near = nearestPoints([h], [round[0]]);
    const ux = near.b[0] - near.a[0], uy = near.b[1] - near.a[1];
    const l = Math.hypot(ux, uy) || 1;
    // Out past both ends a little, so the bar crosses the whole stroke.
    const a = [near.a[0] - (ux / l) * 0.2, near.a[1] - (uy / l) * 0.2];
    const b = [near.b[0] + (ux / l) * 0.2, near.b[1] + (uy / l) * 0.2];
    const bar = capsule(wasm, a, b, width);
    const next = out.subtract(bar);
    free(bar, out);
    out = next;
  }
  return out;
}

// Lettering as one section centred on the origin: `text` set in `font`,
// shrunk to `width` mm if it would be wider, turned `angle` degrees.
export function textSection(wasm, font, text, { size = 10, spacing = 0, leading = 1, align = "center", width = null, angle = 0 } = {}) {
  let glyphs = setText(font, text, { size, spacing, leading, align });
  if (!glyphs.length) return null;
  let [x0, y0, x1, y1] = boundsOf(glyphs.map((g) => g.contours));
  if (width > 0 && x1 - x0 > width) {
    const k = width / (x1 - x0);
    glyphs = setText(font, text, { size: size * k, spacing: spacing * k, leading, align });
    [x0, y0, x1, y1] = boundsOf(glyphs.map((g) => g.contours));
  }
  const cs = glyphSection(wasm, glyphs);
  const centred = cs.translate([-(x0 + x1) / 2, -(y0 + y1) / 2]);
  cs.delete();
  if (!angle) return centred;
  const turned = centred.rotate(angle);
  centred.delete();
  return turned;
}
