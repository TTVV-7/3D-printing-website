// Imported meshes, kept in the design itself (doc.assets) so a design opens
// anywhere with its imports: positions in micrometres and triangle indices,
// deflated and base64'd, with each triangle's face number so the faces of an
// import can be picked, sketched on, filleted and painted like any other.
//
//   doc.assets: { a1: { name, tris, v, t, f } }   v, t, f: base64 of deflated
//   Int32 positions (µm), Uint32 triangles, Uint32 face per triangle.

import { deflateSync, inflateSync } from "three/examples/jsm/libs/fflate.module.js";

const UM = 1000; // µm per mm
export const MAX_TRIANGLES = 300000;

function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(text) {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const pack = (typed) => toB64(deflateSync(new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength), { level: 9 }));
const unpack = (text, Type) => {
  const bytes = inflateSync(fromB64(text));
  return new Type(bytes.buffer, bytes.byteOffset, bytes.byteLength / Type.BYTES_PER_ELEMENT);
};

// A triangle soup (or indexed mesh) welded at 1 µm: { positions (mm,
// Float64), triangles, faces }. Drops triangles that weld to a point or a
// line (and their entries in `faces`, a face number a triangle, if given).
export function weld(positions, index = null, faces = null) {
  const map = new Map();
  const out = [];
  const tris = [];
  const kept = [];
  const vertexOf = (i) => {
    const x = Math.round(positions[3 * i] * UM), y = Math.round(positions[3 * i + 1] * UM), z = Math.round(positions[3 * i + 2] * UM);
    const key = `${x},${y},${z}`;
    let v = map.get(key);
    if (v === undefined) {
      v = out.length / 3;
      map.set(key, v);
      out.push(x / UM, y / UM, z / UM);
    }
    return v;
  };
  const n = index ? index.length / 3 : positions.length / 9;
  for (let t = 0; t < n; t++) {
    const a = vertexOf(index ? index[3 * t] : 3 * t);
    const b = vertexOf(index ? index[3 * t + 1] : 3 * t + 1);
    const c = vertexOf(index ? index[3 * t + 2] : 3 * t + 2);
    if (a === b || b === c || a === c) continue;
    tris.push(a, b, c);
    if (faces) kept.push(faces[t]);
  }
  return { positions: Float64Array.from(out), triangles: Uint32Array.from(tris), faces: faces ? Uint32Array.from(kept) : null };
}

// Moved so it sits centred on the bed, its bottom at z = 0.
export function settle(positions) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], positions[i + k]);
      max[k] = Math.max(max[k], positions[i + k]);
    }
  }
  const shift = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]];
  const out = new Float64Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) for (let k = 0; k < 3; k++) out[i + k] = positions[i + k] + shift[k];
  return { positions: out, size: max.map((v, k) => v - min[k]) };
}

function normalOf(p, tv, t) {
  const a = 3 * tv[3 * t], b = 3 * tv[3 * t + 1], c = 3 * tv[3 * t + 2];
  const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
  const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const l = Math.hypot(...n);
  return { n: l > 0 ? n.map((v) => v / l) : [0, 0, 1], area: l / 2, d: l > 0 ? (n[0] * p[a] + n[1] * p[a + 1] + n[2] * p[a + 2]) / l : 0 };
}

// Faces for a mesh with none of its own (an STL): flat regions first, then
// the small ones that meet at a shallow angle (a curve's facets) joined into
// one curved face. Big flat faces stay apart, so a fillet beside a flat top
// doesn't swallow it. Returns a Uint32Array, a face number a triangle.
export function findFaces(positions, triangles) {
  const n = triangles.length / 3;
  const info = Array.from({ length: n }, (_, t) => normalOf(positions, triangles, t));
  const total = info.reduce((s, x) => s + x.area, 0) || 1;
  // Triangles across each edge.
  const across = new Map();
  const neighbours = Array.from({ length: n }, () => []);
  for (let t = 0; t < n; t++) {
    for (let k = 0; k < 3; k++) {
      const a = triangles[3 * t + k], b = triangles[3 * t + ((k + 1) % 3)];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      const o = across.get(key);
      if (o === undefined) across.set(key, t);
      else {
        neighbours[t].push(o);
        neighbours[o].push(t);
        across.delete(key);
      }
    }
  }
  // Flat regions.
  const flat = new Int32Array(n).fill(-1);
  const regions = [];
  for (let s = 0; s < n; s++) {
    if (flat[s] >= 0) continue;
    const r = regions.length;
    const seed = info[s];
    const stack = [s];
    flat[s] = r;
    let area = 0;
    while (stack.length) {
      const t = stack.pop();
      area += info[t].area;
      for (const o of neighbours[t]) {
        if (flat[o] >= 0) continue;
        const q = info[o];
        if (q.n[0] * seed.n[0] + q.n[1] * seed.n[1] + q.n[2] * seed.n[2] > 0.99999 && Math.abs(q.d - seed.d) < 2e-3) {
          flat[o] = r;
          stack.push(o);
        }
      }
    }
    regions.push({ area, n: seed.n, big: false });
  }
  for (const r of regions) r.big = r.area > total * 0.02;
  // Small regions joined across shallow edges.
  const parent = regions.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const cos = Math.cos((20 * Math.PI) / 180);
  for (let t = 0; t < n; t++) {
    for (const o of neighbours[t]) {
      const ra = flat[t], rb = flat[o];
      if (ra === rb || regions[ra].big || regions[rb].big) continue;
      const a = info[t].n, b = info[o].n;
      if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > cos) parent[find(ra)] = find(rb);
    }
  }
  const numbers = new Map();
  const faces = new Uint32Array(n);
  for (let t = 0; t < n; t++) {
    const root = find(flat[t]);
    if (!numbers.has(root)) numbers.set(root, numbers.size);
    faces[t] = numbers.get(root);
  }
  return faces;
}

// An asset to keep in the design.
export function makeAsset(name, positions, triangles, faces) {
  const um = new Int32Array(positions.length);
  for (let i = 0; i < positions.length; i++) um[i] = Math.round(positions[i] * UM);
  return { name: String(name).slice(0, 80), tris: triangles.length / 3, v: pack(um), t: pack(triangles), f: pack(faces) };
}

// An asset's mesh: { positions (Float32, mm), triangles, faces }.
export function readAsset(asset) {
  const um = unpack(asset.v, Int32Array);
  const positions = new Float32Array(um.length);
  for (let i = 0; i < um.length; i++) positions[i] = um[i] / UM;
  return { positions, triangles: unpack(asset.t, Uint32Array), faces: unpack(asset.f, Uint32Array) };
}

// How big an asset is in the saved design, in bytes.
export const assetBytes = (asset) => (asset?.v?.length ?? 0) + (asset?.t?.length ?? 0) + (asset?.f?.length ?? 0);
