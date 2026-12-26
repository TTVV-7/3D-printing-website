import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";
import { describePattern } from "./pattern.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const XY = { base: "XY" };
// A 10 x 10 x 10 box centred on the origin, standing on the bed.
const boxDoc = (extra) => ({ clearance: 0.2, features: [{ id: "f1", type: "box", size: [10, 10, 10], at: XY, mode: "new", body: "b1" }, { id: "f2", type: "pattern", target: "b1", ...extra }] });

test("a linear pattern lays copies in a row, joined into the part", () => {
  const ev = createEvaluator(wasm);
  const s = ev.build(boxDoc({ kind: "linear", axis: "x", count: 4, spacing: 15 }));
  assert.deepEqual(s.issues, []);
  const b = s.bodies.get("b1");
  near(b.volume(), 4000, 0.01);
  const bb = b.boundingBox();
  near(bb.max[0] - bb.min[0], 10 + 45, 1e-6);
  // Touching copies merge: spacing 10 is one long bar.
  near(ev.build(boxDoc({ kind: "linear", axis: "y", count: 3, spacing: 10 })).bodies.get("b1").volume(), 3000, 0.01);
  ev.dispose();
});

test("a circular pattern spreads copies round an axis", () => {
  const ev = createEvaluator(wasm);
  const s = ev.build(boxDoc({ kind: "circular", axis: "z", count: 6, angle: 360, centre: [30, 0, 0] }));
  assert.deepEqual(s.issues, []);
  const b = s.bodies.get("b1");
  near(b.volume(), 6000, 0.05);
  const bb = b.boundingBox();
  // Six round a 30 mm circle: from x = -5 to the far side, 60 + 5 across.
  near(bb.max[0], 65, 0.01);
  near(bb.min[0], -5, 0.01);
  ev.dispose();
});

test("a mirror reflects the part across a plane and keeps both", () => {
  const ev = createEvaluator(wasm);
  const s = ev.build(boxDoc({ kind: "mirror", axis: "x", at: 5 }));
  const b = s.bodies.get("b1");
  near(b.volume(), 2000, 0.01);
  const bb = b.boundingBox();
  near(bb.min[0], -5, 1e-6);
  near(bb.max[0], 15, 1e-6);
  assert.equal(describePattern({ kind: "linear", axis: "x", count: 4, spacing: 15 }), "4 along X, 15 mm apart");
  ev.dispose();
});
