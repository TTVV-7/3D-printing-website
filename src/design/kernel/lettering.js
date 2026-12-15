// The lettering presets, the "Text & tags" group: Text (raised, engraved,
// inlaid flush in a second colour, or a part of its own), a Name keyring
// (a word welded into one piece, letters raised in a second colour) and a
// Tag (a pet tag or plate blank with a ring hole, for text to go on).
//
// They are presets like the rest (presets.js says how those work), with two
// more things a preset can say:
//   fonts(params)  the typefaces it needs, which the kernel worker loads
//                  before a build (fonts.js);
//   parts(params)  bodies it makes besides its main one, each [{ key, name,
//                  colour, clip }]: an inlay, a keyring's letters. Its build
//                  then returns { solid, parts: { key: Manifold } }, and a
//                  part with `clip` is trimmed to the body it's cut into.
// The numbers (a keyring's 3 mm body and 1.2 mm letters, a tag's sizes, a
// stencil's bridges) are the ones design.printyours.ca has been printing.

import { DEFAULT_FACE, FACES, faceOf } from "../text/faces.js";
import { slab, unite } from "./solids.js";
import { disc, glyphSection, ringTab, setByInk, smoothed, stencilBridges, textSection, tieTogether, weldWord } from "./text.js";

const EPS = 0.05;
const fmt = (v) => `${Math.round(v * 100) / 100}`;

// A line of what's written, short enough for a list.
const quoted = (t) => {
  const s = String(t ?? "").replace(/\s+/g, " ").trim();
  return `"${s.length > 28 ? `${s.slice(0, 27)}…` : s}"`;
};

function fontOf(ctx, key) {
  return ctx.font(FACES[key] ? key : DEFAULT_FACE);
}

// Frees CrossSections.
function free(...list) {
  for (const cs of list.flat()) {
    try {
      cs?.delete?.();
    } catch {
      // Already freed.
    }
  }
}

// A keyring's letters start at 14 mm, or the face's own floor if that's more.
export const keyringCap = (font) => Math.max(14, faceOf(font).minCap);

// --- tag outlines (pettag.outline) -------------------------------------------------

export const TAG_SHAPES = [
  ["bone", "Bone"], ["circle", "Disc"], ["heart", "Heart"], ["tag", "Tag"], ["shield", "Shield"],
  ["paw", "Paw"], ["fish", "Fish"], ["cat", "Cat"], ["rect", "Rounded rectangle"],
];

// Where each shape starts: the width at which a phone number still fits on
// the back at a readable size.
export const TAG_SIZES = { circle: 32, bone: 45, heart: 42, tag: 34, paw: 44, fish: 50, cat: 36, shield: 34, rect: 60 };

// An ellipse: a disc of radius r at c, stretched by sx, sy about its middle.
function oval(wasm, [cx, cy], r, sx = 1, sy = 1) {
  const c = wasm.CrossSection.circle(r, 64);
  const s = c.scale([sx, sy]);
  const out = s.translate([cx, cy]);
  free(c, s);
  return out;
}

const union = (wasm, list) => {
  const out = wasm.CrossSection.union(list);
  free(list);
  return out;
};

// Open then close, or close then open, in turn: what pettag.py does with
// shapely's buffer to round a shape off. Each step frees the one before.
function rounded(cs, ...steps) {
  let out = cs;
  for (const r of steps) {
    const next = out.offset(r, "Round", 2, 48);
    out.delete();
    out = next;
  }
  return out;
}

// The outline of a tag `size` mm across, centred on the origin, no tab.
export function tagOutline(wasm, shape, size, { height = null, corner = 4 } = {}) {
  const s = size;
  switch (shape) {
    case "circle":
      return wasm.CrossSection.circle(s / 2, 96);
    case "tag":
    case "rect": {
      const w = s, h = shape === "tag" ? s * 0.62 : (height ?? s / 2);
      const r = Math.min(shape === "tag" ? s * 0.12 : corner, w / 2 - 0.01, h / 2 - 0.01);
      if (r <= 0.01) return wasm.CrossSection.square([w, h], true);
      const core = wasm.CrossSection.square([w - 2 * r, h - 2 * r], true);
      return rounded(core, r);
    }
    case "bone": {
      const h = s * 0.6, r = h * 0.28;
      const cx = s / 2 - r, cy = h / 2 - r;
      const lobes = [[-cx, -cy], [-cx, cy], [cx, -cy], [cx, cy]].map((c) => disc(wasm, c, r, 64));
      const bar = wasm.CrossSection.square([2 * cx, h * 0.62], true);
      return rounded(union(wasm, [bar, ...lobes]), 1.2, -1.2);
    }
    case "paw": {
      const pad = oval(wasm, [0, -0.14 * s], 0.32 * s, 1, 0.8);
      const toes = [[-0.36, 0.16], [-0.13, 0.34], [0.13, 0.34], [0.36, 0.16]].map(([x, y]) => oval(wasm, [x * s, y * s], 0.125 * s, 0.9, 1.15));
      const close = 0.035 * s;
      let paw = rounded(union(wasm, [pad, ...toes]), close, -close);
      const [tied] = tieTogether(wasm, paw, 0.09 * s);
      paw.delete();
      // Filled: the toes are bumps on one pad, the notches between them kept.
      const outer = tied.toPolygons().filter((c) => area(c) > 0);
      tied.delete();
      paw = new wasm.CrossSection(outer);
      return paw;
    }
    case "fish": {
      const body = oval(wasm, [-0.08 * s, 0], 0.36 * s, 1, 0.68);
      const tail = new wasm.CrossSection([[[0.2 * s, 0], [0.5 * s, -0.24 * s], [0.42 * s, 0], [0.5 * s, 0.24 * s]]]);
      const r = 0.03 * s;
      return rounded(union(wasm, [body, tail]), r, -2 * r, r);
    }
    case "cat": {
      const head = oval(wasm, [0, -0.06 * s], 0.44 * s, 1, 0.84);
      const ears = [-1, 1].map((k) => new wasm.CrossSection([orient([[k * 0.44 * s, 0], [k * 0.38 * s, 0.56 * s], [k * 0.1 * s, 0.24 * s]])]));
      const r = 0.025 * s;
      return rounded(union(wasm, [head, ...ears]), -r, r);
    }
    case "shield": {
      const w2 = s / 2;
      const poly = new wasm.CrossSection([[[-w2, 0.42 * s], [-w2, -0.05 * s], [0, -0.5 * s], [w2, -0.05 * s], [w2, 0.42 * s]]]);
      const r = 0.08 * s;
      return rounded(poly, -r, r);
    }
    case "heart":
    default: {
      const pts = [];
      for (let i = 0; i < 360; i++) {
        const t = (2 * Math.PI * i) / 360;
        const x = 16 * Math.sin(t) ** 3;
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        pts.push([x, y * 0.92]);
      }
      const raw = new wasm.CrossSection([orient(pts)]);
      const { min, max } = raw.bounds();
      const k = s / (max[0] - min[0]);
      const scaled = raw.scale([k, k]);
      const b = scaled.bounds();
      const centred = scaled.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2]);
      free(raw, scaled);
      return rounded(centred, -1.5, 1.5, 1, -1);
    }
  }
}

function area(c) {
  let a = 0;
  for (let i = 0; i < c.length; i++) {
    const p = c[i], q = c[(i + 1) % c.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

// A contour wound anticlockwise, as a CrossSection wants a solid one.
const orient = (pts) => (area(pts) < 0 ? [...pts].reverse() : pts);

// The tag with a ring tab on top (pettag.ring_tab): a disc sunk into the top
// of the shape (into the cleft, for a heart) so the plastic under the hole is
// the body's. The section with the tab and its hole.
export function tagRing(wasm, base, { d = 5, wall = 2.6 } = {}) {
  const { min, max } = base.bounds();
  const strip = new wasm.CrossSection([[[-0.01, min[1] - 1], [0.01, min[1] - 1], [0.01, max[1] + 1], [-0.01, max[1] + 1]]]);
  const cut = base.intersect(strip);
  const top = cut.isEmpty() ? max[1] : cut.bounds().max[1];
  free(strip, cut);
  const cy = top + d / 2 - 1;
  const tab = disc(wasm, [0, cy], d / 2 + wall, 64);
  const joined = base.add(tab);
  const smooth = smoothed(joined, 0.8);
  const hole = disc(wasm, [0, cy], d / 2, 64);
  const out = smooth.subtract(hole);
  free(tab, joined, smooth, hole);
  return out;
}

// --- the presets -------------------------------------------------------------------------

const TEXT_STYLES = [["raised", "Raised"], ["colour", "Raised, in its own colour"], ["engraved", "Engraved"], ["inlay", "Inlaid flush, in its own colour"]];

export const LETTERING = {
  text: {
    name: "Text",
    group: "Text & tags",
    tag: "Face or own part",
    blurb: "Lettering in any of 48 typefaces: raised, engraved, inlaid flush in a second colour, or a part of its own.",
    modes: { raised: "join", colour: "new", engraved: "cut", inlay: "cut" },
    // On the bed there's nothing to raise it off: it's its own part.
    onBed: { style: "colour", depth: 2 },
    fonts: (p) => [p.font],
    parts: (p) => (p.style === "inlay" ? [{ key: "inlay", name: "inlay", colour: "black", clip: true }] : []),
    defaults: { text: "Hello", font: "sans", style: "raised", size: 10, depth: 1, through: false, bridges: true, width: null, spacing: 0, leading: 1, align: "center", angle: 0 },
    params: [
      { key: "text", label: "Text", type: "text", maxLength: 200, lines: 3 },
      { key: "font", label: "Typeface", type: "font" },
      { key: "style", label: "Make it", type: "select", options: TEXT_STYLES, when: (p, at) => at.onFace },
      { key: "size", label: "Letter height", type: "mm", min: 1, max: 250, step: 0.5, hint: "The height of a capital. Lettering under 4 mm is hard to read in plastic." },
      { key: "through", label: "Cut right through", type: "bool", when: (p, at) => at.onFace && p.style === "engraved" },
      { key: "bridges", label: "Stencil bridges", type: "bool", hint: "Ties the middles of O, A and B in", when: (p, at) => at.onFace && p.style === "engraved" && p.through },
      { key: "depth", label: (p) => (p.style === "engraved" || p.style === "inlay" ? "Depth" : "Height"), type: "mm", min: 0.2, max: 60, step: 0.2, when: (p, at) => !(at.onFace && p.style === "engraved" && p.through) },
      { key: "width", label: "Shrink to fit a width of", type: "mm", min: 2, max: 250, step: 1, placeholder: () => "No limit", clearable: true },
      { key: "spacing", label: "Letter spacing", type: "mm", min: -5, max: 30, step: 0.1 },
      { key: "align", label: "Lines", type: "segmented", options: [["left", "Left"], ["center", "Centre"], ["right", "Right"]], when: (p) => /\n/.test(p.text ?? "") },
      { key: "leading", label: "Line spacing", type: "number", unit: "×", min: 0.5, max: 3, step: 0.05, when: (p) => /\n/.test(p.text ?? "") },
      { key: "angle", label: "Turn", type: "number", unit: "°", min: -180, max: 180, step: 5 },
    ],
    hint: (p) => (p.style === "inlay" && p.depth < 0.4 ? "An inlay this shallow is one or two layers: 0.6 mm (three) holds its colour better." : null),
    describe: (p) => {
      const how = { raised: "raised", colour: "raised in its own colour", engraved: p.through ? "cut through" : "engraved", inlay: "inlaid" }[p.style] ?? "raised";
      return `Text ${quoted(p.text)} in ${faceOf(p.font).label}, ${fmt(p.size)} mm letters, ${how}`;
    },
    build(ctx, p) {
      const text = String(p.text ?? "");
      if (!text.trim()) throw new Error("Type the words to make.");
      const font = fontOf(ctx, p.font);
      let cs = textSection(ctx.wasm, font, text, { size: p.size, spacing: p.spacing, leading: p.leading, align: p.align, width: p.width, angle: p.angle });
      if (!cs || cs.isEmpty()) {
        cs?.delete();
        throw new Error("This typeface has no letters for that text.");
      }
      try {
        if (p.style === "colour") return slab(ctx, cs, 0, p.depth, { top: "top", bottom: "base", side: "side" });
        if (p.style === "raised") return slab(ctx, cs, -EPS, p.depth, { top: "top", bottom: "base", side: "side" });
        let depth = p.depth;
        if (p.style === "engraved" && p.through) {
          depth = ctx.reach?.() ?? p.depth;
          if (p.bridges) {
            const bridged = stencilBridges(ctx.wasm, cs, 1.6);
            cs.delete();
            cs = bridged;
          }
        }
        const cutter = slab(ctx, cs, -depth, EPS, { top: "mouth", bottom: "floor", side: "wall" });
        if (p.style !== "inlay") return cutter;
        const inlay = slab(ctx, cs, -depth, EPS, { top: "inlay-top", bottom: "inlay-bottom", side: "inlay-side" });
        return { solid: cutter, parts: { inlay } };
      } finally {
        cs.delete();
      }
    },
  },

  keyring: {
    name: "Name keyring",
    group: "Text & tags",
    tag: "Own part",
    blurb: "A name welded into one piece with a tab for the key ring, the letters raised in a second colour.",
    modes: { any: "new" },
    fonts: (p) => [p.font],
    parts: (p) => (p.letters === "colour" && p.rise > 0 ? [{ key: "letters", name: "letters", colour: "white" }] : []),
    defaults: { text: "Freddie", font: "sans", size: null, letters: "colour", thick: 3, rise: 1.2, ring: "left", hole: 5 },
    params: [
      { key: "text", label: "Name", type: "text", maxLength: 24 },
      { key: "font", label: "Typeface", type: "font", keyring: true },
      { key: "size", label: "Letter height", type: "mm", min: 6, max: 60, step: 0.5, placeholder: (p) => fmt(keyringCap(p.font)), clearable: true },
      { key: "letters", label: "Letters", type: "select", options: [["colour", "Raised, in a second colour"], ["same", "Raised, one colour"], ["flat", "Flat"]] },
      { key: "thick", label: "Body thickness", type: "mm", min: 1.5, max: 8, step: 0.1 },
      { key: "rise", label: "Letters stand up", type: "mm", min: 0.4, max: 5, step: 0.1, when: (p) => p.letters !== "flat" },
      { key: "ring", label: "Key ring hole", type: "segmented", options: [["left", "Left"], ["right", "Right"], ["none", "None"]] },
      { key: "hole", label: "Hole diameter", type: "mm", min: 2.5, max: 12, step: 0.5, when: (p) => p.ring !== "none" },
    ],
    hint: (p) => {
      const face = faceOf(p.font);
      const size = p.size ?? keyringCap(p.font);
      return size < face.minCap ? `${face.label} needs ${fmt(face.minCap)} mm letters before the holes in a, e and o stay open; under that they start to fill in.` : null;
    },
    describe: (p) => `Name keyring ${quoted(p.text)} in ${faceOf(p.font).label}, ${fmt(p.size ?? keyringCap(p.font))} mm letters${p.letters === "colour" ? ", raised in a second colour" : ""}`,
    build(ctx, p) {
      const text = String(p.text ?? "").trim();
      if (!text) throw new Error("Type the name.");
      const face = faceOf(p.font);
      const font = fontOf(ctx, p.font);
      const size = p.size ?? keyringCap(p.font);
      const glyphs = setByInk(font, text, { size, gap: face.gap });
      if (!glyphs.length) throw new Error("This typeface has no letters for that name.");
      const [word] = weldWord(ctx.wasm, glyphs, { weld: face.weld, bridge: 1.2 });
      let outline = word;
      if (p.ring !== "none") {
        outline = ringTab(ctx.wasm, word, { d: p.hole, wall: 2.2, side: p.ring });
        word.delete();
      }
      // In the middle of where it was put, letters and body together.
      const { min, max } = outline.bounds();
      const shift = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2];
      const body2d = outline.translate(shift);
      outline.delete();
      const body = slab(ctx, body2d, 0, p.thick, { top: "top", bottom: "bottom", side: "side" });
      body2d.delete();
      if (p.letters === "flat" || !(p.rise > 0)) return body;
      const set = glyphSection(ctx.wasm, glyphs);
      const moved = set.translate(shift);
      set.delete();
      const letters = slab(ctx, moved, p.thick - (p.letters === "same" ? EPS : 0), p.thick + p.rise, { top: "letters-top", bottom: "letters-bottom", side: "letters-side" });
      moved.delete();
      if (p.letters === "same") return unite(body, letters);
      return { solid: body, parts: { letters } };
    },
  },

  tag: {
    name: "Tag or plate",
    group: "Text & tags",
    tag: "Own part",
    blurb: "A pet tag or label blank (bone, disc, heart, paw and more) or a plain plate, with a ring hole. Put text on it.",
    modes: { any: "new" },
    defaults: { shape: "bone", size: null, height: null, corner: 4, thick: 3, ring: "top", hole: 5 },
    params: [
      { key: "shape", label: "Shape", type: "select", options: TAG_SHAPES },
      { key: "size", label: "Width", type: "mm", min: 15, max: 250, step: 1, placeholder: (p) => fmt(TAG_SIZES[p.shape] ?? 40), clearable: true },
      { key: "height", label: "Height", type: "mm", min: 5, max: 250, step: 1, placeholder: (p) => fmt((p.size ?? TAG_SIZES.rect) / 2), clearable: true, when: (p) => p.shape === "rect" },
      { key: "corner", label: "Corner radius", type: "mm", min: 0, max: 40, step: 0.5, when: (p) => p.shape === "rect" },
      { key: "thick", label: "Thickness", type: "mm", min: 0.6, max: 10, step: 0.1 },
      { key: "ring", label: "Ring hole", type: "segmented", options: [["top", "At the top"], ["none", "None"]] },
      { key: "hole", label: "Hole diameter", type: "mm", min: 2.5, max: 12, step: 0.5, when: (p) => p.ring !== "none" },
    ],
    describe: (p) => `${TAG_SHAPES.find(([k]) => k === p.shape)?.[1] ?? "Tag"} ${p.shape === "rect" ? "plate" : "tag"}, ${fmt(p.size ?? TAG_SIZES[p.shape] ?? 40)} mm wide, ${fmt(p.thick)} mm thick`,
    build(ctx, p) {
      const size = p.size ?? TAG_SIZES[p.shape] ?? 40;
      const outline = tagOutline(ctx.wasm, p.shape, size, { height: p.height ?? size / 2, corner: p.corner });
      if (outline.isEmpty()) {
        outline.delete();
        throw new Error("That's too small to make.");
      }
      let shape = outline;
      if (p.ring === "top") {
        shape = tagRing(ctx.wasm, outline, { d: p.hole, wall: 2.6 });
        outline.delete();
      }
      const solid = slab(ctx, shape, 0, p.thick, { top: "top", bottom: "bottom", side: "side" });
      shape.delete();
      return solid;
    },
  },
};
