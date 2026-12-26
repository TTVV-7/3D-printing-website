// Painted faces, for printing: each flat face painted a colour of its own
// becomes a thin layer of the part in that colour (PAINT_DEPTH deep, a few
// layers, so it reads as solid colour), cut out of the rest. The slicer then
// gets them as parts of their own, which any multi-colour printer can do.

import { faceGeometry } from "./solids.js";

export const PAINT_DEPTH = 0.6;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

// The solid that a flat face, pushed `depth` into its part, sweeps: the
// face's own triangles as an outline, extruded inward. Null if none.
function faceCutter(wasm, mesh, ids, n, d, depth) {
  const { numProp, vertProperties: p, triVerts: tv, faceID } = mesh;
  const X = norm(cross(n, Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const Y = cross(X, n); // X, Y, -n right-handed
  const polys = [];
  for (let t = 0; t < tv.length / 3; t++) {
    if (!ids.has(faceID[t])) continue;
    const tri = [0, 1, 2].map((k) => {
      const v = tv[3 * t + k] * numProp;
      const q = [p[v], p[v + 1], p[v + 2]];
      return [dot(q, X), dot(q, Y)];
    });
    const area = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[2][0] - tri[0][0]) * (tri[1][1] - tri[0][1]);
    if (Math.abs(area) < 1e-10) continue;
    polys.push(area > 0 ? tri : [tri[0], tri[2], tri[1]]);
  }
  if (!polys.length) return null;
  const cs = new wasm.CrossSection(polys, "NonZero");
  const raw = cs.extrude(depth + 0.01);
  cs.delete();
  const minusN = n.map((v) => -v);
  const o = n.map((v) => v * (d + 0.01));
  const placed = raw.transform([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, minusN[0], minusN[1], minusN[2], 0, o[0], o[1], o[2], 1]);
  raw.delete();
  return placed;
}

// A body's solid split by its paint ([{ feature, key, colour }]): { rest,
// layers: [{ colour, solid }] }, one layer a colour. `faceInfo(id)` names a
// face id's { feature, key }. Faces not found or not flat are left as they
// are, and listed in `skipped`. Doesn't use up `solid`.
export function paintLayers(wasm, solid, paint, faceInfo, { depth = PAINT_DEPTH } = {}) {
  const mesh = solid.getMesh();
  const faces = [...faceGeometry(mesh).values()];
  const byColour = new Map();
  const skipped = [];
  for (const entry of paint) {
    const hits = faces.filter((f) => {
      const info = faceInfo(f.id);
      return info && info.feature === entry.feature && info.key === entry.key;
    });
    const flat = hits.filter((f) => f.planar);
    if (!flat.length) {
      skipped.push(entry);
      continue;
    }
    // One face key can be in pieces, or on more than one plane (a copied face).
    for (const f of flat) {
      const same = new Set(flat.filter((g) => dot(g.n, f.n) > 0.9999 && Math.abs(g.d - f.d) < 1e-3).map((g) => g.id));
      if ([...same][0] !== f.id) continue;
      const cutter = faceCutter(wasm, mesh, same, f.n, f.d, depth);
      if (!cutter) continue;
      const list = byColour.get(entry.colour) ?? [];
      list.push(cutter);
      byColour.set(entry.colour, list);
    }
  }
  let rest = solid;
  const layers = [];
  for (const [colour, cutters] of byColour) {
    const cutter = wasm.Manifold.union(cutters);
    for (const c of cutters) c.delete();
    const layer = rest.intersect(cutter);
    const next = rest.subtract(cutter);
    if (rest !== solid) rest.delete();
    cutter.delete();
    rest = next;
    if (layer.isEmpty()) layer.delete();
    else layers.push({ colour, solid: layer });
  }
  // `rest` is `solid` itself when nothing was cut: the caller mustn't free it twice.
  return { rest, layers, skipped };
}
