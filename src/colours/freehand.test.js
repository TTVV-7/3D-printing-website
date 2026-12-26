import test from "node:test";
import assert from "node:assert/strict";
import { painter, cutToPaint, frameOf, UNITS } from "./freehand.js";

// A 20 mm cube, two triangles a side.
const quad = (a, b, c, d) => [...a, ...b, ...c, ...a, ...c, ...d];
const L = 0, H = 20;
const cube = new Float32Array([
  ...quad([L, L, L], [H, L, L], [H, L, H], [L, L, H]), // front
  ...quad([H, H, L], [L, H, L], [L, H, H], [H, H, H]), // back
  ...quad([L, H, L], [L, L, L], [L, L, H], [L, H, H]), // left
  ...quad([H, L, L], [H, H, L], [H, H, H], [H, L, H]), // right
  ...quad([L, L, H], [H, L, H], [H, H, H], [L, H, H]), // top
  ...quad([L, H, L], [H, H, L], [H, L, L], [L, L, L]), // bottom
]);
// Stands in for a drawn path: "x0 y0 x1 y1", a box in picture units.
const mask = (path) => {
  const [x0, y0, x1, y1] = path.split(" ").map(Number), n = 200, px = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * UNITS) / n, y = ((j + 0.5) * UNITS) / n;
    if (x > x0 && x < x1 && y > y0 && y < y1) px[j * n + i] = 1;
  }
  return px;
};
const setUp = (steps, areaOf = () => 1) => {
  const paint = painter({ base: "white", steps, positions: [cube], mask });
  return { paint, ...cutToPaint({ position: cube, areaOf, paint, colours: ["white", "black", "red"] }) };
};
const area = (p, c, colour) => {
  let sum = 0;
  for (let t = 0; t < c.length; t++) if (c[t] === colour) {
    const v = (k) => p.subarray(t * 9 + k * 3, t * 9 + k * 3 + 3);
    const u = [0, 1, 2].map((k) => v(1)[k] - v(0)[k]), w = [0, 1, 2].map((k) => v(2)[k] - v(0)[k]);
    sum += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
  }
  return sum;
};
const FRONT = [0, -1, 0], BACK = [0, 1, 0];

test("cutting keeps the whole surface, and unpainted triangles stay unmarked", () => {
  const { codes, p, c } = setUp([{ colour: "black", stripes: { along: [0, 0, 1], width: 5, gap: 5 } }]);
  assert.ok(Math.abs(area(p, c, 0) + area(p, c, 1) - 2400) < 0.5);
  // Sides: half black. Top (z = 20) and bottom (z = 0) both start a stripe.
  assert.ok(Math.abs(area(p, c, 1) - 1600) < 50, String(area(p, c, 1)));
  assert.ok(codes.every((s) => /^[0-9A-F]*$/.test(s)));
  assert.ok(setUp([]).codes.every((s) => s === ""));
});

test("a drawing lands on the side it was drawn on, unless it goes through", () => {
  const steps = (through) => [{ colour: "red", draw: { view: "front", path: "300 300 700 700", through } }];
  const seen = setUp(steps(false)).paint, all = setUp(steps(true)).paint;
  assert.equal(seen.colourAt([10, 0, 10], FRONT, 1), "red");
  assert.equal(seen.colourAt([1, 0, 1], FRONT, 1), "white");
  assert.equal(seen.colourAt([10, 20, 10], BACK, 1), "white");
  assert.equal(all.colourAt([10, 20, 10], BACK, 1), "red");
});

test("within and areas hold a step back, and later steps win", () => {
  const through = { view: "front", path: "0 0 1000 1000", through: true };
  const { paint } = setUp([{ colour: "red", draw: through, within: { left: "500 0 1000 1000" } }]);
  assert.equal(paint.colourAt([10, 1, 20], [0, 0, 1], 1), "red"); // the front is on the right of the left picture
  assert.equal(paint.colourAt([10, 19, 20], [0, 0, 1], 1), "white");
  const two = setUp([{ colour: "red", fill: true, areas: [2] }, { colour: "black", fill: true, areas: [2] }], (t) => (t < 2 ? 2 : 1));
  assert.deepEqual(two.codes.slice(0, 3), ["8", "8", ""]);
});

test("the picture frame is the longest side with a little room", () => {
  assert.ok(Math.abs(frameOf([cube]).half - 10.4) < 1e-6);
});
