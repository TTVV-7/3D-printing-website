// Small vector helpers for the designer: plain arrays, [x, y] and [x, y, z],
// millimetres. No three.js, so the kernel worker and Node tests can use them.

export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const scale = (a, k) => a.map((v) => v * k);
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const len = (a) => Math.hypot(...a);
export const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
export const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];

export function norm(a) {
  const l = len(a);
  return l > 1e-12 ? a.map((v) => v / l) : a.map(() => 0);
}

// Rounds away floating-point dust (1e-9) so saved numbers stay tidy.
export const tidy = (v) => (Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1e6) / 1e6);
export const tidyAll = (a) => a.map(tidy);

// A number rounded to `step` (0.01 mm by default), for what's saved.
export const snapTo = (v, step = 0.01) => tidy(Math.round(v / step) * step);

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const DEG = Math.PI / 180;

// Signed area of a closed 2D polygon (positive anticlockwise).
export function polygonArea(points) {
  let a = 0;
  for (let i = 0, n = points.length; i < n; i++) {
    const p = points[i], q = points[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

// Is point p inside the closed polygon (even-odd)?
export function pointInPolygon(p, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

// How many straight segments a full circle of radius r gets: enough that no
// chord strays more than 0.01 mm from the true circle (well under a 0.4 mm
// nozzle), at least 24 and at most 192, a multiple of 4 so the quarter points
// are corners.
export function segmentsFor(r, tolerance = 0.01) {
  if (!(r > 0)) return 24;
  const n = Math.ceil((Math.PI * Math.sqrt(r / (2 * tolerance))) / 4) * 4;
  return clamp(n, 24, 192);
}
