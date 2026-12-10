// Loft: a solid that blends from one closed profile to the next, through each
// sketch in turn (a square at the bottom to a circle at the top, say). Each
// profile is walked round at the same number of evenly spaced points; the
// points are lined up ring to ring (the turn that makes the sides shortest)
// and joined into strips. The first and last profiles cap the ends.

import { toWorld } from "./frame.js";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// `n` points evenly along a closed 2D outline, the first at its first point.
export function resample(points, n) {
  const pts = points.length > 1 && points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1] ? points.slice(0, -1) : points;
  const lens = pts.map((p, i) => Math.hypot(pts[(i + 1) % pts.length][0] - p[0], pts[(i + 1) % pts.length][1] - p[1]));
  const total = lens.reduce((s, l) => s + l, 0);
  const out = [];
  let i = 0, start = 0;
  for (let k = 0; k < n; k++) {
    const at = (k / n) * total;
    while (i < pts.length - 1 && start + lens[i] < at) start += lens[i++];
    const t = lens[i] ? (at - start) / lens[i] : 0;
    const a = pts[i], b = pts[(i + 1) % pts.length];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// Points of a ring in the world, and its middle and its normal (by the way
// round it goes).
function ring(frame, outline, n) {
  const pts = resample(outline, n).map((p) => toWorld(frame, p));
  const c = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
  let nn = [0, 0, 0];
  for (let k = 0; k < n; k++) nn = nn.map((v, i) => v + cross(sub(pts[k], c), sub(pts[(k + 1) % n], c))[i]);
  return { pts, c, normal: unit(nn) };
}

// sections: [{ frame, outline: [[u, v], ...] }] in order. ids: { start, end,
// side }. Returns a Manifold.
export function loftSolid(wasm, sections, ids) {
  if (sections.length < 2) throw new Error("A loft needs two profiles or more, each in its own sketch.");
  const n = Math.max(48, Math.min(256, Math.max(...sections.map((s) => s.outline.length)) * 2));
  const rings = sections.map((s) => ring(s.frame, s.outline, n));
  const dir = sub(rings.at(-1).c, rings[0].c);
  if (Math.hypot(...dir) < 1e-6) throw new Error("The profiles are in the same place: put the sketches apart (offset one) to loft between them.");
  // All rings the same way round, anticlockwise looking down the loft.
  for (const r of rings) {
    if (dot(r.normal, dir) < 0) {
      r.pts.reverse();
      r.normal = r.normal.map((v) => -v);
    }
  }
  // Line each ring up with the one before: the turn with the shortest sides.
  for (let i = 1; i < rings.length; i++) {
    const prev = rings[i - 1], cur = rings[i];
    let best = 0, bestCost = Infinity;
    for (let s = 0; s < n; s++) {
      let cost = 0;
      for (let k = 0; k < n; k += 4) {
        const a = sub(prev.pts[k], prev.c), b = sub(cur.pts[(k + s) % n], cur.c);
        cost += (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
      }
      if (cost < bestCost) [best, bestCost] = [s, cost];
    }
    if (best) cur.pts = cur.pts.slice(best).concat(cur.pts.slice(0, best));
  }
  return solidFromRings(wasm, rings, ids);
}

// Rings of the same number of points, each anticlockwise about its `normal`
// (the way the solid runs on), joined side by side into a solid. Open: the
// first and last are capped. Closed (a sweep round a loop): the last joins
// the first. rings: [{ pts, c, normal }].
export function solidFromRings(wasm, rings, ids, { closed = false, message = "Those profiles don't make a clean solid between them; a loft can't pass through itself." } = {}) {
  const n = rings[0].pts.length;
  const verts = new Float32Array(rings.length * n * 3);
  rings.forEach((r, i) => r.pts.forEach((p, k) => verts.set(p, (i * n + k) * 3)));
  const tris = [];
  const faces = [];
  const steps = closed ? rings.length : rings.length - 1;
  for (let i = 0; i < steps; i++) {
    const j = (i + 1) % rings.length;
    for (let k = 0; k < n; k++) {
      const a = i * n + k, b = i * n + ((k + 1) % n), c = j * n + ((k + 1) % n), d = j * n + k;
      tris.push(a, b, c, a, c, d);
      faces.push(ids.side, ids.side);
    }
  }
  // Caps: each end ring flattened onto its own plane and triangulated.
  const cap = (r, offset, flip, id) => {
    const u = unit(sub(r.pts[0], r.c));
    const v = cross(r.normal, u);
    const flat = r.pts.map((p) => { const q = sub(p, r.c); return [dot(q, u), dot(q, v)]; });
    for (const t of wasm.triangulate([flat], 1e-6)) {
      if (flip) tris.push(offset + t[0], offset + t[2], offset + t[1]);
      else tris.push(offset + t[0], offset + t[1], offset + t[2]);
      faces.push(id);
    }
  };
  if (!closed) {
    cap(rings[0], 0, true, ids.start);
    cap(rings.at(-1), (rings.length - 1) * n, false, ids.end);
  }
  let solid;
  try {
    solid = new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: verts, triVerts: new Uint32Array(tris), faceID: new Uint32Array(faces) }));
  } catch {
    throw new Error(message);
  }
  if (solid.isEmpty() || solid.volume() <= 0) {
    solid.delete();
    throw new Error(message);
  }
  return solid;
}
