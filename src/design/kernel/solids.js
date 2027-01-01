// Solids with named faces. Every solid the kernel makes carries a face id on
// each triangle (Manifold keeps them through booleans), so a face can be
// picked, sketched on, and found again after the history is rebuilt: the id
// stands for (feature, key), e.g. ("f3", "top") or ("f5", "side:e2").
//
// Each builder takes `ctx` (evaluate.js): ctx.wasm, and ctx.id(key), the face
// id for one of the current feature's faces. Builders hand back new Manifolds
// and delete what they used up along the way.

import { polygonArea, segmentsFor } from "./vec.js";

// The manifold with a face id on every triangle: classify(nx, ny, nz, cx, cy,
// cz) gets each triangle's unit normal and middle and returns its id. Uses up
// `manifold`.
export function labelled(wasm, manifold, classify) {
  const mesh = manifold.getMesh();
  const { numProp, vertProperties: p, triVerts: tv } = mesh;
  const n = tv.length / 3;
  const faceID = new Uint32Array(n);
  for (let t = 0; t < n; t++) {
    const a = tv[3 * t] * numProp, b = tv[3 * t + 1] * numProp, c = tv[3 * t + 2] * numProp;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    faceID[t] = classify(nx, ny, nz, (p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
  }
  const out = new wasm.Manifold(new wasm.Mesh({
    numProp, vertProperties: p, triVerts: tv, faceID,
    ...(mesh.mergeFromVert?.length ? { mergeFromVert: mesh.mergeFromVert, mergeToVert: mesh.mergeToVert } : {}),
  }));
  manifold.delete();
  return out;
}

// The same faces given fresh ids (a copied body), via a map old id -> new.
export function relabelled(wasm, manifold, remap) {
  const mesh = manifold.getMesh();
  const faceID = new Uint32Array(mesh.faceID.length);
  for (let t = 0; t < faceID.length; t++) faceID[t] = remap(mesh.faceID[t]);
  return new wasm.Manifold(new wasm.Mesh({
    numProp: mesh.numProp, vertProperties: mesh.vertProperties, triVerts: mesh.triVerts, faceID,
    ...(mesh.mergeFromVert?.length ? { mergeFromVert: mesh.mergeFromVert, mergeToVert: mesh.mergeToVert } : {}),
  }));
}

// Distance from (x, y) to segment a-b, squared.
function segDist2(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((x - a[0]) * dx + (y - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = a[0] + dx * t - x, py = a[1] + dy * t - y;
  return px * px + py * py;
}

// The nearest of a polygon's edges to a point: its index.
function nearestEdge(x, y, points, closed = true) {
  let best = 0, bestD = Infinity;
  const n = points.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const d = segDist2(x, y, points[i], points[(i + 1) % n]);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// A solid of revolution about Z, from a profile [[r, z], ...] (anticlockwise
// in the r-z half plane, r >= 0) with one face key per profile edge (edge i
// from point i to i + 1). `segments` round the axis (default: fine enough for
// the largest radius).
export function lathe(ctx, profile, keys, segments = null) {
  const { wasm } = ctx;
  // Clockwise given: the same outline the other way round, keys and all.
  let pts = profile, names = keys;
  if (polygonArea(profile) < 0) {
    pts = [...profile].reverse();
    names = pts.map((_, i) => keys[(profile.length - 2 - i + profile.length) % profile.length]);
  }
  const rMax = Math.max(...pts.map((p) => p[0]));
  const seg = segments ?? segmentsFor(rMax);
  const cs = new wasm.CrossSection([pts]);
  const solid = cs.revolve(seg);
  cs.delete();
  const ids = names.map((k) => (k ? ctx.id(k) : 0));
  return labelled(wasm, solid, (nx, ny, nz, cx, cy, cz) => ids[nearestEdge(Math.hypot(cx, cy), cz, pts)]);
}

// A straight prism: a polygon [[x, y], ...] (anticlockwise) from z0 to z1,
// faces `top`, `bottom` and `side` (or one key per edge, `side:<i>`, when
// `sideKey` is a function of the edge index).
export function prism(ctx, polygon, z0, z1, { top = "top", bottom = "bottom", side = "side" } = {}) {
  const { wasm } = ctx;
  const cs = new wasm.CrossSection([polygon]);
  const raw = cs.extrude(z1 - z0);
  cs.delete();
  const moved = raw.translate([0, 0, z0]);
  raw.delete();
  const idTop = ctx.id(top), idBottom = ctx.id(bottom);
  const sideIds = typeof side === "function" ? polygon.map((_, i) => ctx.id(side(i))) : null;
  const idSide = sideIds ? 0 : ctx.id(side);
  return labelled(wasm, moved, (nx, ny, nz, cx, cy) => {
    if (nz > 0.999) return idTop;
    if (nz < -0.999) return idBottom;
    return sideIds ? sideIds[nearestEdge(cx, cy, polygon)] : idSide;
  });
}

// A CrossSection (left as it is) extruded from z0 to z1: faces `top`,
// `bottom` and `side`, for lettering and outlines too fiddly for a polygon.
export function slab(ctx, section, z0, z1, { top = "top", bottom = "bottom", side = "side" } = {}) {
  const { wasm } = ctx;
  const raw = section.extrude(z1 - z0);
  const moved = raw.translate([0, 0, z0]);
  raw.delete();
  const idTop = ctx.id(top), idBottom = ctx.id(bottom), idSide = ctx.id(side);
  return labelled(wasm, moved, (nx, ny, nz) => (nz > 0.999 ? idTop : nz < -0.999 ? idBottom : idSide));
}

// A box centred on X and Y, from z = 0 up: faces top, bottom, +x, -x, +y, -y.
export function box(ctx, [sx, sy, sz]) {
  const { wasm } = ctx;
  const raw = wasm.Manifold.cube([sx, sy, sz], false);
  const moved = raw.translate([-sx / 2, -sy / 2, 0]);
  raw.delete();
  const ids = { top: ctx.id("top"), bottom: ctx.id("bottom"), px: ctx.id("+x"), nx: ctx.id("-x"), py: ctx.id("+y"), ny: ctx.id("-y") };
  return labelled(wasm, moved, (x, y, z) => (z > 0.5 ? ids.top : z < -0.5 ? ids.bottom : x > 0.5 ? ids.px : x < -0.5 ? ids.nx : y > 0.5 ? ids.py : ids.ny));
}

// A cylinder (or cone) on its base at z0: faces top, bottom, side.
export function cylinder(ctx, r, z0, z1, { r1 = r, keys = {} } = {}) {
  const k = { top: "top", bottom: "bottom", side: "side", ...keys };
  const profile = [[0, z0], [r, z0], [r1, z1], [0, z1]];
  return lathe(ctx, profile, [k.bottom, k.side, k.top, null]);
}

// A sphere sitting on z = 0.
export function sphere(ctx, r) {
  const { wasm } = ctx;
  const raw = wasm.Manifold.sphere(r, segmentsFor(r));
  const moved = raw.translate([0, 0, r]);
  raw.delete();
  const id = ctx.id("surface");
  return labelled(wasm, moved, () => id);
}

// A regular polygon's corners: across the flats `flats`, `n` sides, a flat
// facing +X turned by `rot` degrees.
export function regularPolygon(flats, n = 6, rot = 0) {
  const r = flats / (2 * Math.cos(Math.PI / n));
  return Array.from({ length: n }, (_, i) => {
    const t = ((rot + 180 / n) * Math.PI) / 180 + (2 * Math.PI * i) / n;
    return [r * Math.cos(t), r * Math.sin(t)];
  });
}

// Booleans that use up their inputs.
export function unite(a, b) {
  const out = a.add(b);
  a.delete();
  b.delete();
  return out;
}

export function cut(a, b) {
  const out = a.subtract(b);
  a.delete();
  b.delete();
  return out;
}

export function common(a, b) {
  const out = a.intersect(b);
  a.delete();
  b.delete();
  return out;
}

export function moved(m, v) {
  const out = m.translate(v);
  m.delete();
  return out;
}

export function transformed(m, matrix) {
  const out = m.transform(matrix);
  m.delete();
  return out;
}

// Per face id: { id, planar, n, d, area, centroid } from a mesh (getMesh()),
// planar when every triangle shares one plane (to 0.001 mm).
export function faceGeometry(mesh) {
  const { numProp, vertProperties: p, triVerts: tv, faceID } = mesh;
  const faces = new Map();
  const n = tv.length / 3;
  const P = (v, k) => p[v * numProp + k];
  for (let t = 0; t < n; t++) {
    const id = faceID?.[t] ?? 0;
    const a = tv[3 * t], b = tv[3 * t + 1], c = tv[3 * t + 2];
    const ux = P(b, 0) - P(a, 0), uy = P(b, 1) - P(a, 1), uz = P(b, 2) - P(a, 2);
    const vx = P(c, 0) - P(a, 0), vy = P(c, 1) - P(a, 1), vz = P(c, 2) - P(a, 2);
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const area2 = Math.hypot(nx, ny, nz);
    if (area2 < 1e-12) continue;
    let f = faces.get(id);
    if (!f) faces.set(id, (f = { id, area: 0, sum: [0, 0, 0], centroid: [0, 0, 0], first: [nx / area2, ny / area2, nz / area2], planar: true, tris: [] }));
    f.area += area2 / 2;
    f.sum[0] += nx; f.sum[1] += ny; f.sum[2] += nz;
    const w = area2 / 2;
    f.centroid[0] += ((P(a, 0) + P(b, 0) + P(c, 0)) / 3) * w;
    f.centroid[1] += ((P(a, 1) + P(b, 1) + P(c, 1)) / 3) * w;
    f.centroid[2] += ((P(a, 2) + P(b, 2) + P(c, 2)) / 3) * w;
    if (f.planar && f.first[0] * nx / area2 + f.first[1] * ny / area2 + f.first[2] * nz / area2 < 0.99999) f.planar = false;
    f.tris.push(a);
  }
  const out = new Map();
  for (const f of faces.values()) {
    const l = Math.hypot(...f.sum) || 1;
    const nrm = f.sum.map((v) => v / l);
    const centroid = f.centroid.map((v) => v / (f.area || 1));
    const d = nrm[0] * centroid[0] + nrm[1] * centroid[1] + nrm[2] * centroid[2];
    let planar = f.planar;
    if (planar) {
      for (const v of f.tris) {
        if (Math.abs(nrm[0] * P(v, 0) + nrm[1] * P(v, 1) + nrm[2] * P(v, 2) - d) > 1e-3) {
          planar = false;
          break;
        }
      }
    }
    out.set(f.id, { id: f.id, planar, n: nrm, d, area: f.area, centroid });
  }
  return out;
}
