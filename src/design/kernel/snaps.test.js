import test from "node:test";
import assert from "node:assert/strict";
import { candidatesFor, inferAxis, nearestSnap } from "./snaps.js";
import { snapShapes } from "./sketch.js";

const shapes = snapShapes([
  { id: "e1", kind: "rect", a: [0, 0], b: [20, 10] },
  { id: "e2", kind: "line", a: [10, -5], b: [10, 15] },
  { id: "e3", kind: "circle", c: [40, 0], r: 5 },
]);
const candidates = candidatesFor(shapes);

test("a corner wins over the grid", () => {
  const s = nearestSnap(candidates, [19.6, 9.7], 1, { grid: 1 });
  assert.equal(s.kind, "end");
  assert.deepEqual(s.at, [20, 10]);
  assert.equal(s.of, "Rectangle 1");
});

test("where a line crosses a side", () => {
  const s = nearestSnap(candidates, [10.3, 0.2], 1);
  assert.equal(s.kind, "intersection");
  assert.deepEqual(s.at, [10, 0]);
});

test("a circle's centre and quarter points", () => {
  assert.deepEqual(nearestSnap(candidates, [40.4, 0.3], 1).at, [40, 0]);
  assert.deepEqual(nearestSnap(candidates, [45.2, 0.3], 1).at, [45, 0]);
});

test("off everything, the grid", () => {
  const s = nearestSnap(candidates, [61.3, 32.6], 1, { grid: 0.5 });
  assert.equal(s.kind, "grid");
  assert.deepEqual(s.at, [61.5, 32.5]);
});

test("lines go level or plumb when nearly so", () => {
  assert.deepEqual(inferAxis([0, 0], [10, 0.4]), { at: [10, 0], kind: "horizontal" });
  assert.deepEqual(inferAxis([0, 0], [-0.3, -10]), { at: [0, -10], kind: "vertical" });
  assert.equal(inferAxis([0, 0], [10, 3]), null);
});
