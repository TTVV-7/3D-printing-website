// Planes to sketch on and places to put things: a frame is { o, x, y, n },
// an origin and three unit axes (x across, y up the sketch, n out of it, x × y
// = n), in millimetres on the bed (Z up, the bed's middle at the origin).

import { add, cross, dot, norm, scale, sub, tidyAll } from "./vec.js";

// The three base planes, as Shapr3D and Fusion name them. Front looks at the
// part from -Y, so its normal points at the viewer (-Y); Right from +X.
export const BASE_PLANES = {
  XY: { name: "Top (XY)", o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] },
  XZ: { name: "Front (XZ)", o: [0, 0, 0], x: [1, 0, 0], y: [0, 0, 1], n: [0, -1, 0] },
  YZ: { name: "Right (YZ)", o: [0, 0, 0], x: [0, 1, 0], y: [0, 0, 1], n: [1, 0, 0] },
};

// A frame on the plane through `o` with normal `n`: x along `hintX` where it
// lies in the plane, else a tidy default (X on flat faces, level on walls).
export function frameFrom(o, n, hintX = null) {
  const N = norm(n);
  let x = null;
  if (hintX) {
    const flat = sub(hintX, scale(N, dot(hintX, N)));
    if (Math.hypot(...flat) > 1e-6) x = norm(flat);
  }
  if (!x) {
    if (Math.abs(N[2]) > 0.999) x = [1, 0, 0];
    else {
      const y = norm(sub([0, 0, 1], scale(N, N[2])));
      x = norm(cross(y, N));
    }
  }
  const y = norm(cross(N, x));
  return { o: tidyAll(o), x: tidyAll(x), y: tidyAll(y), n: tidyAll(N) };
}

// A point [u, v] (or [u, v, w]) in the frame, on the bed.
export function toWorld(f, p) {
  const w = p[2] ?? 0;
  return add(add(add(f.o, scale(f.x, p[0])), scale(f.y, p[1])), scale(f.n, w));
}

// A point on the bed in the frame's own terms [u, v, w].
export function toLocal(f, p) {
  const d = sub(p, f.o);
  return [dot(d, f.x), dot(d, f.y), dot(d, f.n)];
}

// The frame as a 4x4 matrix, column-major (Manifold's and three.js's
// Matrix4.fromArray order): local x, y, z (= n) to the bed.
export function frameMatrix(f) {
  return [...f.x, 0, ...f.y, 0, ...f.n, 0, ...f.o, 1];
}

// The frame moved onto another plane ({ n, d }: points p with n·p = d),
// keeping where it was across the plane and the way its x pointed: how a
// sketch or a preset follows the face it was put on when that face moves.
export function frameOnPlane(f, plane) {
  const n = norm(plane.n);
  const o = sub(f.o, scale(n, dot(f.o, n) - plane.d));
  return frameFrom(o, n, f.x);
}

// A ray (origin, unit direction) where it meets the frame's plane, as [u, v],
// or null if it runs along the plane or points away.
export function rayToFrame(f, origin, dir) {
  const denom = dot(dir, f.n);
  if (Math.abs(denom) < 1e-9) return null;
  const t = dot(sub(f.o, origin), f.n) / denom;
  if (t < 0) return null;
  const p = add(origin, scale(dir, t));
  const l = toLocal(f, p);
  return [l[0], l[1]];
}

// A sketch plane moved off where it was put: `offset` mm along its normal,
// then tilted `tilt` degrees about its own X axis (at.offset, at.tilt).
export function shiftFrame(frame, at) {
  const d = Number(at?.offset) || 0;
  const t = ((Number(at?.tilt) || 0) * Math.PI) / 180;
  if (!d && !t) return frame;
  const { o, x, y, n } = frame;
  const moved = [o[0] + n[0] * d, o[1] + n[1] * d, o[2] + n[2] * d];
  if (!t) return { ...frame, o: moved };
  const c = Math.cos(t), s = Math.sin(t);
  return { ...frame, o: moved, x, y: [0, 1, 2].map((i) => y[i] * c + n[i] * s), n: [0, 1, 2].map((i) => n[i] * c - y[i] * s) };
}
