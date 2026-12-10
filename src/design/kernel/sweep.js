// Sweep: a closed profile carried along a path (a pipe along a bent line, a
// handle along an arc). The path is the open curves of another sketch joined
// end to end, or one closed curve for a ring. The profile keeps its place
// against the path as it goes: it turns with the path's direction and no
// more (no twist), and at a sharp corner it's stretched across the mitre so
// the walls meet.

import { toWorld } from "./frame.js";
import { entityPolyline } from "./sketch.js";
import { resample, solidFromRings } from "./loft.js";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// The path in a sketch: { points: [[u, v], ...], closed }, or null.
export function sketchPath(entities) {
  const lines = entities.map(entityPolyline).filter(Boolean);
  const open = lines.filter((l) => !l.closed).map((l) => l.points.slice());
  if (!open.length) {
    const loop = lines.find((l) => l.closed);
    return loop ? { points: loop.points.slice(), closed: true } : null;
  }
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4;
  // Start at an end that no other piece meets, if there is one.
  const ends = open.flatMap((p) => [p[0], p.at(-1)]);
  const lone = (pt) => ends.filter((q) => same(q, pt)).length === 1;
  let first = open.findIndex((p) => lone(p[0]));
  if (first < 0) {
    first = open.findIndex((p) => lone(p.at(-1)));
    if (first >= 0) open[first].reverse();
    else first = 0;
  }
  let chain = open.splice(first, 1)[0];
  for (;;) {
    const tail = chain.at(-1);
    const i = open.findIndex((p) => same(p[0], tail) || same(p.at(-1), tail));
    if (i < 0) break;
    const next = open.splice(i, 1)[0];
    if (!same(next[0], tail)) next.reverse();
    chain = chain.concat(next.slice(1));
  }
  const closed = chain.length > 2 && same(chain[0], chain.at(-1));
  if (closed) chain.pop();
  return { points: chain, closed };
}

// The turn taking direction a onto b, the shortest way, applied to v.
function turn(a, b, v) {
  const axis = cross(a, b);
  const s = Math.hypot(...axis);
  const c = dot(a, b);
  if (s < 1e-12) return c > 0 ? v : mul(v, -1);
  const k = mul(axis, 1 / s);
  // Rodrigues.
  return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
}

// profile: { frame, outline }, path: { frame, points, closed }. ids: { start,
// end, side }. Returns a Manifold.
export function sweepSolid(wasm, profile, path, ids) {
  const P = path.points.map((p) => toWorld(path.frame, p));
  // Drop repeated points, which have no direction.
  const pts = P.filter((p, i) => i === 0 || Math.hypot(...sub(p, P[i - 1])) > 1e-6);
  if (path.closed && pts.length > 2 && Math.hypot(...sub(pts[0], pts.at(-1))) < 1e-6) pts.pop();
  if (pts.length < 2) throw new Error("The path is too short to sweep along.");
  const m = pts.length;
  const segs = path.closed ? m : m - 1;
  const dirs = Array.from({ length: segs }, (_, i) => unit(sub(pts[(i + 1) % m], pts[i])));
  // Each station's direction (the mitre's, at a corner) and how much the
  // profile stretches across the bend there.
  const stations = pts.map((p, i) => {
    const din = path.closed ? dirs[(i - 1 + segs) % segs] : dirs[Math.max(0, i - 1)];
    const dout = path.closed ? dirs[i % segs] : dirs[Math.min(segs - 1, i)];
    const t = unit(add(din, dout));
    const cos = Math.max(0.2, dot(t, dout));
    const bend = sub(dout, din);
    const b = Math.hypot(...bend) > 1e-9 ? unit(sub(bend, mul(t, dot(bend, t)))) : null;
    return { p, t, stretch: 1 / cos, b };
  });
  const n = Math.max(48, Math.min(192, profile.outline.length * 2));
  let offsets = resample(profile.outline, n).map((q) => sub(toWorld(profile.frame, q), stations[0].p));
  // Anticlockwise looking along the path.
  let area = [0, 0, 0];
  for (let k = 0; k < n; k++) area = add(area, cross(offsets[k], offsets[(k + 1) % n]));
  if (dot(area, stations[0].t) < 0) offsets = offsets.reverse();
  const rings = [];
  let dir = stations[0].t;
  for (const st of stations) {
    if (st !== stations[0]) {
      offsets = offsets.map((v) => turn(dir, st.t, v));
      dir = st.t;
    }
    const placed = offsets.map((v) => {
      const w = st.b && st.stretch > 1 ? add(v, mul(st.b, dot(v, st.b) * (st.stretch - 1))) : v;
      return add(st.p, w);
    });
    const c = placed.reduce((s, q) => add(s, mul(q, 1 / n)), [0, 0, 0]);
    rings.push({ pts: placed, c, normal: st.t });
  }
  return solidFromRings(wasm, rings, ids, {
    closed: path.closed,
    message: "The profile can't follow that path without running into itself: make the bends gentler or the profile smaller.",
  });
}
