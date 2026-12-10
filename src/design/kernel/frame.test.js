import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";
import { BASE_PLANES, shiftFrame } from "./frame.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const rect = { id: "e1", kind: "rect", a: [0, 0], b: [10, 10] };
const doc = (at) => ({
  clearance: 0.2,
  features: [
    { id: "f1", type: "sketch", at, entities: [rect] },
    { id: "f2", type: "extrude", sketch: "f1", regions: null, distance: 5, mode: "new", body: "b1" },
  ],
});

test("a frame with no offset or tilt is left alone; tilt keeps the axes square", () => {
  const xy = BASE_PLANES.XY;
  assert.equal(shiftFrame(xy, {}), xy);
  const f = shiftFrame(xy, { offset: 3, tilt: 90 });
  assert.deepEqual(f.o.map((v) => +v.toFixed(6)), [0, 0, 3]);
  // Tilted a right angle about X, the plane stands up: its normal points along -Y.
  f.n.forEach((v, i) => near(v, [0, -1, 0][i]));
  f.y.forEach((v, i) => near(v, [0, 0, 1][i]));
  near(f.y[0] * f.n[0] + f.y[1] * f.n[1] + f.y[2] * f.n[2], 0);
});

test("a sketch offset from the bed extrudes from that height; a tilted one leans", () => {
  const ev = createEvaluator(wasm);
  const up = ev.build(doc({ base: "XY", offset: 20 }));
  assert.deepEqual(up.issues, []);
  const bb = up.bodies.get("b1").boundingBox();
  near(bb.min[2], 20, 1e-4);
  near(bb.max[2], 25, 1e-4);
  const lean = ev.build(doc({ base: "XY", tilt: 30 }));
  const b = lean.bodies.get("b1");
  near(b.volume(), 500, 0.01);
  const lb = b.boundingBox();
  // The 10 mm side along Y rises 10·sin 30° = 5, and the 5 mm thickness adds 5·cos 30°.
  near(lb.max[2] - lb.min[2], 5 + 5 * Math.cos(Math.PI / 6), 1e-3);
  ev.dispose();
});
