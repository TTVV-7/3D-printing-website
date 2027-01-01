// Object snaps for sketching, from World Drive's editor (worlddrive.app,
// src/snaps.js), which has them as AutoCAD's OSNAP does: a click near a
// corner lands on the corner, near the middle of a side on its middle, near
// where two curves cross on the crossing. Here in a sketch's own [u, v]
// millimetres; no three.js, so Node tests can import it.
//
// A candidate set is { points: [{ kind, at: [u, v], of, ref }], segments: [{ a, b, of, ref }] }:
// points are corners and ends ('end'), middles of sides ('mid') and centres
// ('centre'); segments are sides and lines, for crossings, perpendiculars and
// the nearest point on them. `of` names what it's on, for the tooltip
// ("Endpoint: Rectangle 1"); `ref` is the entity's id.

// The kinds, in the order one wins over another when both are in reach.
export const SNAP_KINDS = ["end", "intersection", "centre", "mid", "perpendicular", "nearest", "grid"];
export const SNAP_NAMES = { end: "Endpoint", intersection: "Intersection", centre: "Centre", mid: "Midpoint", perpendicular: "Perpendicular", nearest: "On curve", grid: "Grid" };
// How far (px on screen, at any zoom) a snap reaches from the pointer; a
// finger gets more.
export const SNAP_PX = 12;
export const SNAP_PX_TOUCH = 22;

const EPSILON = 1e-9;

// The candidates from plain shapes (sketch.js snapShapes gives them):
//   footprints: [{ name, corners: [[u, v], ...], centre, ref }]  closed outlines
//   polylines:  [{ name, points, closed, smooth?, ref }]  smooth: indexes of points along a
//               curve drawn as short lines, which are neither ends nor middles
//   circles:    [{ name, centre, ref }]
//   spots:      [{ name, kind, at, ref }]  points of a kind worked out elsewhere
export function candidatesFor({ footprints = [], polylines = [], circles = [], spots = [] } = {}) {
  const points = [];
  const segments = [];
  const outline = (name, list, closed, ref, smooth = null) => {
    const n = list.length;
    const curved = smooth?.length ? new Set(smooth) : null;
    for (const [i, p] of list.entries()) if (!curved?.has(i)) points.push({ kind: "end", at: [p[0], p[1]], of: name, ref });
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = list[i], b = list[(i + 1) % n];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < EPSILON) continue;
      segments.push({ a, b, of: name, ref });
      if (curved?.has(i) || curved?.has((i + 1) % n)) continue;
      points.push({ kind: "mid", at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], of: name, ref });
    }
  };
  for (const f of footprints) {
    if (!Array.isArray(f.corners) || f.corners.length < 2) continue;
    outline(f.name, f.corners, f.corners.length > 2, f.ref ?? null);
    if (f.centre) points.push({ kind: "centre", at: [f.centre[0], f.centre[1]], of: f.name, ref: f.ref ?? null });
  }
  for (const l of polylines) if (Array.isArray(l.points) && l.points.length > 1) outline(l.name, l.points, !!l.closed && l.points.length > 2, l.ref ?? null, l.smooth ?? null);
  for (const c of circles) if (c.centre) points.push({ kind: "centre", at: [c.centre[0], c.centre[1]], of: c.name, ref: c.ref ?? null });
  for (const s of spots) if (s.at && SNAP_KINDS.includes(s.kind)) points.push({ kind: s.kind, at: [s.at[0], s.at[1]], of: s.name, ref: s.ref ?? null });
  return { points, segments };
}

// Where segment a-b crosses segment c-d (ends included), or null.
export function segmentIntersection(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1];
  const sx = d[0] - c[0], sy = d[1] - c[1];
  const cross = rx * sy - ry * sx;
  if (Math.abs(cross) < EPSILON) return null;
  const qx = c[0] - a[0], qy = c[1] - a[1];
  const t = (qx * sy - qy * sx) / cross;
  const u = (qx * ry - qy * rx) / cross;
  if (t < -EPSILON || t > 1 + EPSILON || u < -EPSILON || u > 1 + EPSILON) return null;
  return [a[0] + rx * t, a[1] + ry * t];
}

// The foot of the perpendicular from p to the line through a and b:
// { at, t }, t how far along a -> b (0 at a, 1 at b).
export function footOf(a, b, p) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length2 = dx * dx + dy * dy;
  const t = length2 < EPSILON ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length2;
  return { at: [a[0] + dx * t, a[1] + dy * t], t };
}

// The snap for a pointer at `at` within `reach` mm: { kind, at, of, ref,
// distance } or null. Of those in reach, the kind first in SNAP_KINDS wins,
// then the nearest. Options: modes (the kinds turned on), from (the last
// point picked, for a perpendicular from it), grid (the step, mm, for a grid
// snap, which is always in reach but loses to any other).
export function nearestSnap(candidates, at, reach, { modes = SNAP_KINDS, from = null, grid = null } = {}) {
  const on = new Set(modes);
  const [x, y] = at;
  const box = { left: x - reach, right: x + reach, bottom: y - reach, top: y + reach };
  const inBox = (p) => p[0] >= box.left && p[0] <= box.right && p[1] >= box.bottom && p[1] <= box.top;
  const found = [];
  const offer = (kind, point, of, ref) => {
    const distance = Math.hypot(point[0] - x, point[1] - y);
    if (distance <= reach) found.push({ kind, at: [point[0], point[1]], of, ref: ref ?? null, distance });
  };
  for (const p of candidates.points) if (on.has(p.kind) && inBox(p.at)) offer(p.kind, p.at, p.of, p.ref);

  const close = candidates.segments.filter((s) => Math.min(s.a[0], s.b[0]) <= box.right && Math.max(s.a[0], s.b[0]) >= box.left
    && Math.min(s.a[1], s.b[1]) <= box.top && Math.max(s.a[1], s.b[1]) >= box.bottom);
  if (on.has("intersection")) {
    const atEnd = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
    for (let i = 0; i < close.length; i++) for (let j = i + 1; j < close.length; j++) {
      const s = close[i], r = close[j];
      const cross = segmentIntersection(s.a, s.b, r.a, r.b);
      if (!cross) continue;
      // Two pieces of one curve meeting end to end aren't a crossing.
      if ((atEnd(cross, s.a) || atEnd(cross, s.b)) && (atEnd(cross, r.a) || atEnd(cross, r.b))) continue;
      offer("intersection", cross, s.of === r.of ? s.of : `${s.of} and ${r.of}`, s.ref);
    }
  }
  for (const s of close) {
    const nearest = footOf(s.a, s.b, at);
    const t = Math.max(0, Math.min(1, nearest.t));
    const point = [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
    const onIt = Math.hypot(point[0] - x, point[1] - y) <= reach;
    if (on.has("nearest") && onIt) offer("nearest", point, s.of, s.ref);
    if (on.has("perpendicular") && from && onIt) {
      const foot = footOf(s.a, s.b, from);
      if (foot.t >= 0 && foot.t <= 1) offer("perpendicular", foot.at, s.of, s.ref);
    }
  }
  if (found.length) {
    const rank = (kind) => SNAP_KINDS.indexOf(kind);
    found.sort((p, q) => rank(p.kind) - rank(q.kind) || p.distance - q.distance);
    return found[0];
  }
  if (on.has("grid") && grid > 0) {
    const snapped = [Math.round(x / grid) * grid, Math.round(y / grid) * grid].map((v) => (Object.is(v, -0) ? 0 : Number(v.toFixed(6))));
    return { kind: "grid", at: snapped, of: `${grid} mm grid`, ref: null, distance: Math.hypot(snapped[0] - x, snapped[1] - y) };
  }
  return null;
}

// Lines drawn level or plumb: a pointer within `degrees` of horizontal or
// vertical from `from` is put on it (Shapr3D and Fusion infer the same).
// Returns { at, kind: 'horizontal' | 'vertical' } or null.
export function inferAxis(from, at, degrees = 4) {
  if (!from) return null;
  const dx = at[0] - from[0], dy = at[1] - from[1];
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return null;
  const angle = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI);
  if (angle < degrees || angle > 180 - degrees) return { at: [at[0], from[1]], kind: "horizontal" };
  if (Math.abs(angle - 90) < degrees) return { at: [from[0], at[1]], kind: "vertical" };
  return null;
}
