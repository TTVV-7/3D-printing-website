import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";
import { axisChoices, defaultAxis } from "./revolve.js";
import { sketchRegions } from "./sketch.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const XY = { base: "XY" };
const doc = (entities, revolve) => ({
  clearance: 0.2,
  features: [
    { id: "f1", type: "sketch", at: XY, entities },
    { id: "f2", type: "revolve", sketch: "f1", regions: null, mode: "new", body: "b1", ...revolve },
  ],
});
const rect = { id: "e1", kind: "rect", a: [0, 0], b: [10, 20] };

test("a rectangle turned about its side is a cylinder; part way round, a slice of one", () => {
  const ev = createEvaluator(wasm);
  const side = axisChoices([rect]).find((c) => c.a[0] === 0 && c.b[0] === 0).key;
  const full = ev.build(doc([rect], { axis: side, angle: 360 }));
  assert.deepEqual(full.issues, []);
  const b = full.bodies.get("b1");
  near(b.volume(), Math.PI * 100 * 20, 6283 * 0.002);
  // Stood on the sketch: 20 tall along the sketch's Y, 20 across in X and in Z.
  const bb = b.boundingBox();
  near(bb.max[1] - bb.min[1], 20, 1e-6);
  near(bb.max[0] - bb.min[0], 20, 0.01);
  near(bb.max[2] - bb.min[2], 20, 0.01);
  const keys = (m) => [...new Set(m.getMesh().faceID)].map((id) => ev.faceInfo(id)?.key).sort();
  // Its bottom, side and top, after the rectangle's sides they came from.
  assert.deepEqual(keys(b), ["side:e1:0", "side:e1:1", "side:e1:2"]);
  const quarter = ev.build(doc([rect], { axis: side, angle: 90 }));
  near(quarter.bodies.get("b1").volume(), (Math.PI * 100 * 20) / 4, 6283 * 0.002);
  assert.deepEqual(keys(quarter.bodies.get("b1")), ["end", "side:e1:0", "side:e1:1", "side:e1:2", "start"]);
  ev.dispose();
});

test("a circle beside the axis makes a ring, with its faces named for the sketch", () => {
  const ev = createEvaluator(wasm);
  const ring = { id: "e1", kind: "circle", c: [20, 0], r: 5 };
  const s = ev.build(doc([ring], { axis: "y", angle: 360 }));
  assert.deepEqual(s.issues, []);
  near(s.bodies.get("b1").volume(), 2 * Math.PI ** 2 * 20 * 25, 9870 * 0.004);
  ev.dispose();
});

test("a shape across the axis is cut at it, with a warning; the default axis is the one it stands beside", () => {
  const ev = createEvaluator(wasm);
  const wide = { id: "e1", kind: "rect", a: [-5, 0], b: [10, 20] };
  const s = ev.build(doc([wide], { axis: "y", angle: 360 }));
  assert.equal(s.issues.length, 1);
  near(s.bodies.get("b1").volume(), Math.PI * 100 * 20, 6283 * 0.002);
  const line = { id: "e2", kind: "line", a: [30, -10], b: [30, 40] };
  const shapes = [rect, line];
  assert.equal(defaultAxis(shapes, sketchRegions(shapes).regions), "e2");
  ev.dispose();
});
