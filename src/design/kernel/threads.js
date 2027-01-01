// Screw threads, built directly as helical meshes: ISO metric (60°) for bolts,
// nuts and tapped holes, and a coarser 45° "printable" profile for jars and
// caps. A twisted extrusion would need ~20 times the triangles for the same
// accuracy; this needs four rings of vertices a turn.
//
// The thread solid is a screw of whole turns with helical ends, then cut to
// length with a cylinder (and chamfered) by the presets (presets.js). Female
// threads are the male one grown by the clearance: offset `g` along the
// flanks' normals, so every face of the thread clears by g, not just the tips.

import { segmentsFor } from "./vec.js";

// ISO 261 coarse pitches, ISO 4032 hex nuts (s across flats, m tall), ISO 4017
// hex heads (k tall), ISO 4762 socket heads (dk across, k tall, hex key s,
// t deep), and ISO 273 medium clearance holes.
export const METRIC = {
  M3: { d: 3, pitch: 0.5, nut: { s: 5.5, m: 2.4 }, hex: { s: 5.5, k: 2 }, socket: { dk: 5.5, k: 3, s: 2.5, t: 1.3 }, clearance: 3.4 },
  M4: { d: 4, pitch: 0.7, nut: { s: 7, m: 3.2 }, hex: { s: 7, k: 2.8 }, socket: { dk: 7, k: 4, s: 3, t: 2 }, clearance: 4.5 },
  M5: { d: 5, pitch: 0.8, nut: { s: 8, m: 4.7 }, hex: { s: 8, k: 3.5 }, socket: { dk: 8.5, k: 5, s: 4, t: 2.5 }, clearance: 5.5 },
  M6: { d: 6, pitch: 1, nut: { s: 10, m: 5.2 }, hex: { s: 10, k: 4 }, socket: { dk: 10, k: 6, s: 5, t: 3 }, clearance: 6.6 },
  M8: { d: 8, pitch: 1.25, nut: { s: 13, m: 6.8 }, hex: { s: 13, k: 5.3 }, socket: { dk: 13, k: 8, s: 6, t: 4 }, clearance: 9 },
  M10: { d: 10, pitch: 1.5, nut: { s: 16, m: 8.4 }, hex: { s: 16, k: 6.4 }, socket: { dk: 16, k: 10, s: 8, t: 5 }, clearance: 11 },
  M12: { d: 12, pitch: 1.75, nut: { s: 18, m: 10.8 }, hex: { s: 18, k: 7.5 }, socket: { dk: 18, k: 12, s: 10, t: 6 }, clearance: 13.5 },
};
export const METRIC_SIZES = Object.keys(METRIC);

// The ISO basic profile: H = √3/2 P, thread depth 5H/8, a flat crest P/8 wide
// at the major diameter and a flat root P/4 wide.
export function isoThread(d, pitch) {
  return { pitch, major: d, depth: (5 / 8) * (Math.sqrt(3) / 2) * pitch, flank: 30, crest: 1 / 8 };
}

// A thread easy to print standing up: 45° flanks (no overhang past 45°),
// depth a third of the pitch, a flat crest 0.15 P wide.
export function printableThread(major, pitch) {
  return { pitch, major, depth: 0.34 * pitch, flank: 45, crest: 0.15 };
}

// The profile over one pitch, at one angle: four corners [s, r] (s in pitches
// along the axis, r the radius) from the start of the root flat round to the
// end of the crest, grown by `offset` (mm along the faces' normals; negative
// shrinks it).
export function threadProfile({ pitch, major, depth, flank = 30, crest = 1 / 8 }, offset = 0) {
  const a = (flank * Math.PI) / 180;
  const f = (depth * Math.tan(a)) / pitch; // each flank's share of the pitch
  const root = 1 - 2 * f - crest;
  if (root < 0) throw new Error("thread profile does not fit its pitch");
  // Along the flanks' normals the corners move this far along the axis (in
  // pitches). A fine pitch runs out of root (or, shrinking, crest) to give:
  // the flat closes to a point and the rest of the clearance is radial.
  let k = ((1 - Math.sin(a)) / Math.cos(a)) * (offset / pitch);
  k = Math.min(k, root / 2);
  k = Math.max(k, -crest / 2);
  const rRoot = major - 2 * depth;
  const rings = [
    [k, rRoot / 2 + offset],
    [root - k, rRoot / 2 + offset],
    [root + f - k, major / 2 + offset],
    [root + f + crest + k, major / 2 + offset],
  ];
  return { rings, rMajor: major / 2 + offset, rMinor: rRoot / 2 + offset };
}

// The screw as a closed mesh: whole turns covering z0 to z1 (and a turn and a
// bit past each), right-handed, ends closed by fans to the axis. Returns plain
// arrays for wasm's Mesh: { vertProperties, triVerts, lateral } with the
// triangles before `lateral` the threaded surface and the rest the two ends.
export function threadMesh(spec, { z0, z1, offset = 0, segments = null }) {
  const { rings } = threadProfile(spec, offset);
  const P = spec.pitch;
  const seg = segments ?? Math.min(128, Math.max(32, segmentsFor(spec.major / 2)));
  const Pn = rings.length;
  const kStart = Math.floor(z0 / P) - 2;
  const kEnd = Math.ceil(z1 / P) + 1;
  // Ring index r = (k - kStart) * Pn + j; the last ring is the next turn's root.
  const R = (kEnd - kStart) * Pn + 1;
  const ringS = (r) => kStart + Math.floor(r / Pn) + rings[r % Pn][0];
  const ringR = (r) => rings[r % Pn][1];

  const pos = [];
  const push = (x, y, z) => (pos.push(x, y, z), pos.length / 3 - 1);
  const base = new Int32Array(R);
  for (let r = 0; r < R; r++) {
    base[r] = pos.length / 3;
    for (let i = 0; i < seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      push(ringR(r) * Math.cos(t), ringR(r) * Math.sin(t), P * (ringS(r) + i / seg));
    }
  }
  // Column `seg` of ring r is column 0 of the ring a turn up, where there is
  // one; past the top a vertex of its own.
  const extra = new Map();
  const idx = (r, i) => {
    if (i < seg) return base[r] + i;
    if (r + Pn < R) return base[r + Pn];
    if (!extra.has(r)) extra.set(r, push(ringR(r), 0, P * (ringS(r) + 1)));
    return extra.get(r);
  };

  const tris = [];
  for (let r = 0; r + 1 < R; r++) {
    for (let i = 0; i < seg; i++) {
      const a = idx(r, i), b = idx(r, i + 1), c = idx(r + 1, i), d = idx(r + 1, i + 1);
      tris.push(a, b, d, a, d, c);
    }
  }
  const lateral = tris.length / 3;

  // Bottom end: ring 0 and the first turn's profile at angle 0, fanned to a
  // point on the axis half a turn up.
  const bottom = push(0, 0, P * (ringS(0) + 0.5));
  for (let i = 0; i < seg; i++) tris.push(idx(0, i + 1), idx(0, i), bottom);
  for (let r = 0; r < Pn; r++) tris.push(idx(r, 0), idx(r + 1, 0), bottom);
  // Top end: the last ring and the last turn's profile at angle 360°.
  const top = push(0, 0, P * (ringS(R - 1) + 0.5));
  for (let i = 0; i < seg; i++) tris.push(idx(R - 1, i), idx(R - 1, i + 1), top);
  for (let r = R - 1 - Pn; r <= R - 2; r++) tris.push(idx(r + 1, seg), idx(r, seg), top);

  return { vertProperties: new Float32Array(pos), triVerts: new Uint32Array(tris), lateral };
}

// The screw as a Manifold, its threaded surface labelled `ids.thread` and its
// ends `ids.end` (faces.js face ids).
export function threadSolid(wasm, spec, { z0, z1, offset = 0, ids = { thread: 0, end: 0 }, hand = "right" }) {
  const m = threadMesh(spec, { z0, z1, offset });
  const n = m.triVerts.length / 3;
  const faceID = new Uint32Array(n);
  faceID.fill(ids.thread, 0, m.lateral);
  faceID.fill(ids.end, m.lateral);
  const solid = new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: m.vertProperties, triVerts: m.triVerts, faceID }));
  if (hand !== "left") return solid;
  const mirrored = solid.mirror([1, 0, 0]);
  solid.delete();
  return mirrored;
}
