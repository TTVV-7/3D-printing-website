// Gridfinity shop parts as Manifold solids: baseplates (the open
// "lightweight" plate from the published spec), edge spacers that take up
// the rest of a drawer, and bins (the designer's own preset). Used by
// make-models.mjs to write STLs and work out set prices.

import Module from "manifold-3d";
import { GRIDFINITY, GF } from "../../src/design/kernel/gridfinity.js";

export const wasm = await Module();
wasm.setup();

// Baseplate pocket, from the plate's top down: [depth below top, inset].
// Spec: 0.7 at 45°, 1.8 straight, 2.15 at 45° (4.65 mm tall plate).
export const PLATE = { height: 4.65, radius: 4, profile: [[0, 0], [0.7, 0.7], [2.5, 0.7], [4.65, 2.85]] };

function ring(cx, cy, w, d, r, z, seg = 8) {
  const pts = [];
  const hx = w / 2 - r, hy = d / 2 - r;
  const corners = [[hx, hy, 0], [-hx, hy, 1], [-hx, -hy, 2], [hx, -hy, 3]];
  for (const [x, y, q] of corners) for (let i = 0; i <= seg; i++) {
    const t = ((q + i / seg) * Math.PI) / 2;
    pts.push([cx + x + r * Math.cos(t), cy + y + r * Math.sin(t), z]);
  }
  return pts;
}

const union = (list) => list.reduce((a, b) => (a ? a.add(b) : b), null);

function frusta(cx, cy, w, d, R, layers, minR = 0.6) {
  const parts = [];
  for (let i = 0; i + 1 < layers.length; i++) {
    const [z0, a] = layers[i], [z1, b] = layers[i + 1];
    if (z1 - z0 < 1e-6) continue;
    parts.push(wasm.Manifold.hull([
      ...ring(cx, cy, w - 2 * a, d - 2 * a, Math.max(minR, R - a), z0),
      ...ring(cx, cy, w - 2 * b, d - 2 * b, Math.max(minR, R - b), z1),
    ]));
  }
  return union(parts);
}

function roundedSlab(w, d, h, r) {
  return wasm.Manifold.hull([...ring(0, 0, w, d, r, 0), ...ring(0, 0, w, d, r, h)]);
}

// An nx by ny baseplate, its corner at the origin's -x,-y side, centred.
export function baseplate(nx, ny) {
  const { height: H, radius: R, profile } = PLATE;
  let plate = roundedSlab(nx * GF.pitch, ny * GF.pitch, H, R);
  const layers = [[-1, profile.at(-1)[1]], ...profile.slice().reverse().map(([dz, k]) => [H - dz, k]), [H + 1, -0.01]];
  const pockets = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const cx = (i - (nx - 1) / 2) * GF.pitch, cy = (j - (ny - 1) / 2) * GF.pitch;
    pockets.push(frusta(cx, cy, GF.pitch, GF.pitch, R, layers));
  }
  return plate.subtract(union(pockets));
}

// A spacer: a flat bar as tall as the plate, w wide (the gap) by len long,
// with a lightening slot down the middle when it's wide enough.
export function spacer(len, w) {
  const H = PLATE.height;
  let bar = roundedSlab(len, w, H, Math.min(2, w / 2 - 0.01));
  if (w >= 14 && len >= 30) {
    const slot = roundedSlab(len - 16, w - 8, H + 2, Math.min(3, (w - 8) / 2 - 0.01)).translate([0, 0, 1.2]);
    bar = bar.subtract(slot);
  }
  return bar;
}

// A bin from the designer's preset.
export function bin(params) {
  let n = 1;
  const ctx = { wasm, id: () => n++ };
  return GRIDFINITY.build(ctx, { ...GRIDFINITY.defaults, ...params });
}

export function toSTL(m) {
  const mesh = m.getMesh();
  const { numProp: np, vertProperties: p, triVerts: tv } = mesh;
  const n = tv.length / 3;
  const buf = Buffer.alloc(84 + 50 * n);
  buf.write("printyours.ca gridfinity", 0);
  buf.writeUInt32LE(n, 80);
  for (let t = 0; t < n; t++) {
    const o = 84 + 50 * t;
    const v = [0, 1, 2].map((k) => [p[tv[3 * t + k] * np], p[tv[3 * t + k] * np + 1], p[tv[3 * t + k] * np + 2]]);
    const u = v[1].map((x, i) => x - v[0][i]), w = v[2].map((x, i) => x - v[0][i]);
    const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...nn) || 1;
    nn.forEach((x, i) => buf.writeFloatLE(x / l, o + 4 * i));
    v.flat().forEach((x, i) => buf.writeFloatLE(x, o + 12 + 4 * i));
  }
  return buf;
}
