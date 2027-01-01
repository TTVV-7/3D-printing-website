// Gridfinity bins (Zack Freedman's open storage grid): 42 mm cells, 7 mm
// height units, a stepped foot under each cell that drops into a baseplate,
// and a stacking lip on top that the next bin's feet sit in. Sizes from the
// published Gridfinity spec (the same ones gridfinity-rebuilt-openscad uses).

import { labelled } from "./solids.js";
import { segmentsFor } from "./vec.js";

export const GF = {
  pitch: 42, // a cell
  gap: 0.25, // a bin is 0.5 mm smaller than its cells, 0.25 a side
  unit: 7, // a height unit
  radius: 3.75, // the outside corners
  // The foot, from the bottom up: [z, inset from the cell's outline].
  foot: [[0, 2.95], [0.8, 2.15], [2.6, 2.15], [4.75, 0]],
  // The stacking lip's inside, from the top of the bin's wall up.
  lip: [[0, 2.6], [1.9, 0.7], [3.7, 0.7], [4.4, 0]],
  magnet: { d: 6.5, depth: 2.4, at: 13 },
};

// A rounded rectangle's outline, w by d centred on (cx, cy), corners of
// radius r, at height z: the same number of points whatever the size.
function ring(cx, cy, w, d, r, z, seg) {
  const pts = [];
  const hx = w / 2 - r, hy = d / 2 - r;
  const corners = [[hx, hy, 0], [-hx, hy, 1], [-hx, -hy, 2], [hx, -hy, 3]];
  for (const [x, y, q] of corners) {
    for (let i = 0; i <= seg; i++) {
      const t = ((q + i / seg) * Math.PI) / 2;
      pts.push([cx + x + r * Math.cos(t), cy + y + r * Math.sin(t), z]);
    }
  }
  return pts;
}

// A stack of rounded-rectangle frusta through layers [[z, inset], ...] of a
// w by d outline with corner radius R: each step the hull of its two
// outlines, so 45° chamfers and straight walls alike. Faces: `bottom`, `top`
// and one side key for the lot.
function stack(ctx, cx, cy, w, d, R, layers, { bottom, top, side, minR = 0.5 }) {
  const { wasm } = ctx;
  const seg = Math.max(4, segmentsFor(R) / 4);
  let out = null;
  for (let i = 0; i + 1 < layers.length; i++) {
    const [z0, a] = layers[i], [z1, b] = layers[i + 1];
    if (z1 - z0 < 1e-6) continue;
    const ra = Math.max(minR, R - a), rb = Math.max(minR, R - b);
    const piece = wasm.Manifold.hull([...ring(cx, cy, w - 2 * a, d - 2 * a, ra, z0, seg), ...ring(cx, cy, w - 2 * b, d - 2 * b, rb, z1, seg)]);
    if (out) {
      const next = out.add(piece);
      out.delete();
      piece.delete();
      out = next;
    } else out = piece;
  }
  const zBottom = layers[0][0], zTop = layers[layers.length - 1][0];
  const ids = { bottom: ctx.id(bottom), top: ctx.id(top), side: ctx.id(side) };
  return labelled(wasm, out, (nx, ny, nz, cx2, cy2, cz) => {
    if (nz < -0.999 && Math.abs(cz - zBottom) < 1e-3) return ids.bottom;
    if (nz > 0.999 && Math.abs(cz - zTop) < 1e-3) return ids.top;
    return ids.side;
  });
}

function joinAll(list) {
  let out = null;
  for (const m of list) {
    if (!out) {
      out = m;
      continue;
    }
    const next = out.add(m);
    out.delete();
    m.delete();
    out = next;
  }
  return out;
}

// A box of size s centred at c.
function block(wasm, s, c) {
  const raw = wasm.Manifold.cube(s, true);
  const out = raw.translate(c);
  raw.delete();
  return out;
}

const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v || lo)));

export const GRIDFINITY = {
  name: "Gridfinity bin",
  group: "Containers",
  blurb: "A storage bin for a Gridfinity baseplate: cells of 42 mm, 7 mm height units, with a stacking lip.",
  modes: { any: "new" },
  defaults: { x: 2, y: 1, units: 3, wall: 1.2, splitX: 1, splitY: 1, lip: true, magnets: false },
  params: [
    { key: "x", label: "Cells wide (42 mm each)", type: "mm", unit: "", min: 1, max: 6, step: 1, chips: [1, 2, 3, 4] },
    { key: "y", label: "Cells deep", type: "mm", unit: "", min: 1, max: 6, step: 1, chips: [1, 2, 3, 4] },
    { key: "units", label: "Height (7 mm units)", type: "mm", unit: "", min: 2, max: 20, step: 1, chips: [3, 6, 9, 12] },
    { key: "wall", label: "Wall", type: "mm", min: 0.8, max: 3, step: 0.1 },
    { key: "splitX", label: "Compartments across", type: "mm", unit: "", min: 1, max: 8, step: 1 },
    { key: "splitY", label: "Compartments front to back", type: "mm", unit: "", min: 1, max: 8, step: 1 },
    { key: "lip", label: "Stacking lip", type: "bool", hint: "Another bin can sit on top" },
    { key: "magnets", label: "Magnet holes", type: "bool", hint: "6 × 2 mm discs, four a cell" },
  ],
  describe: (p) => `Gridfinity bin ${int(p.x, 1, 6)} × ${int(p.y, 1, 6)} × ${int(p.units, 2, 20)}u`,
  build(ctx, p) {
    const gx = int(p.x, 1, 6), gy = int(p.y, 1, 6), u = int(p.units, 2, 20);
    const sx = int(p.splitX, 1, 8), sy = int(p.splitY, 1, 8);
    const wall = Math.max(0.8, Math.min(3, p.wall ?? 1.2));
    const { pitch, gap, radius: R, unit } = GF;
    const W = gx * pitch - 2 * gap, D = gy * pitch - 2 * gap;
    const footTop = GF.foot[GF.foot.length - 1][0];
    const H = u * unit;
    const lipH = GF.lip[GF.lip.length - 1][0];
    // The lip's knife edge cut back to a flat 0.4 mm top.
    const top = p.lip ? H + lipH - 0.4 : H;
    const parts = [];
    for (let i = 0; i < gx; i++) {
      for (let j = 0; j < gy; j++) {
        const cx = (i - (gx - 1) / 2) * pitch, cy = (j - (gy - 1) / 2) * pitch;
        parts.push(stack(ctx, cx, cy, pitch - 2 * gap, pitch - 2 * gap, R, [...GF.foot, [footTop + 0.01, 0]], { bottom: "bottom", top: "foot-top", side: "foot", minR: 0.8 }));
      }
    }
    parts.push(stack(ctx, 0, 0, W, D, R, [[footTop, 0], [top, 0]], { bottom: "foot-top", top: "rim", side: "side" }));
    let bin = joinAll(parts);
    // Inside: straight walls up to where the lip's slope takes over.
    const floor = unit;
    const lip0 = GF.lip[0][1];
    const inside = p.lip
      ? [[floor, wall], [H - Math.max(0, lip0 - wall), wall], ...GF.lip.map(([z, k]) => [H + z, k]), [H + lipH + 1, -1]]
      : [[floor, wall], [H + 1, wall]];
    let cavity = stack(ctx, 0, 0, W, D, R, inside, { bottom: "floor", top: "rim", side: "inside", minR: 0.6 });
    // Dividers, up to the top of the wall.
    const t = wall;
    const inW = W - 2 * wall, inD = D - 2 * wall;
    const dividers = [];
    for (let k = 1; k < sx; k++) {
      const x = -inW / 2 + (k * inW) / sx;
      dividers.push(block(ctx.wasm, [t, inD + 2, H - floor], [x, 0, (floor + H) / 2]));
    }
    for (let k = 1; k < sy; k++) {
      const y = -inD / 2 + (k * inD) / sy;
      dividers.push(block(ctx.wasm, [inW + 2, t, H - floor], [0, y, (floor + H) / 2]));
    }
    if (dividers.length) {
      const walls = labelled(ctx.wasm, joinAll(dividers), () => ctx.id("divider"));
      const next = cavity.subtract(walls);
      cavity.delete();
      walls.delete();
      cavity = next;
    }
    let out = bin.subtract(cavity);
    bin.delete();
    cavity.delete();
    if (p.magnets) {
      const { d, depth, at } = GF.magnet;
      const holes = [];
      for (let i = 0; i < gx; i++) {
        for (let j = 0; j < gy; j++) {
          const cx = (i - (gx - 1) / 2) * pitch, cy = (j - (gy - 1) / 2) * pitch;
          for (const [mx, my] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
            const c = ctx.wasm.Manifold.cylinder(depth + 0.05, d / 2, d / 2, segmentsFor(d / 2));
            holes.push(c.translate([cx + mx * at, cy + my * at, -0.05]));
            c.delete();
          }
        }
      }
      const cutter = labelled(ctx.wasm, joinAll(holes), (nx, ny, nz) => ctx.id(nz > 0.999 ? "magnet-floor" : "magnet"));
      const next = out.subtract(cutter);
      out.delete();
      cutter.delete();
      out = next;
    }
    return out;
  },
};
