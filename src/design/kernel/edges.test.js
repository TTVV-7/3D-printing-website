import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const XY = { base: "XY" };
const boxDoc = (extra = []) => ({ clearance: 0.2, features: [{ id: "f1", type: "box", size: [40, 30, 10], at: XY, mode: "new", body: "b1" }, ...extra] });
const topFront = { a: { feature: "f1", key: "top" }, b: { feature: "f1", key: "-y" }, at: [0, -15, 10] };

test("a fillet rounds a box's edge: a quarter round off it", () => {
  const ev = createEvaluator(wasm);
  const s = ev.build(boxDoc([{ id: "f2", type: "edge", target: "b1", style: "fillet", size: 3, edges: [topFront] }]));
  assert.deepEqual(s.issues, []);
  const lost = 40 * 30 * 10 - s.bodies.get("b1").volume();
  near(lost, (9 - Math.PI * 9 / 4) * 40, 0.3);
  ev.dispose();
});

test("a chamfer cuts a box's edge at 45°", () => {
  const ev = createEvaluator(wasm);
  const s = ev.build(boxDoc([{ id: "f2", type: "edge", target: "b1", style: "chamfer", size: 2, edges: [topFront, { a: { feature: "f1", key: "+x" }, b: { feature: "f1", key: "-y" }, at: [20, -15, 5] }] }]));
  assert.deepEqual(s.issues, []);
  const lost = 40 * 30 * 10 - s.bodies.get("b1").volume();
  // Two chamfers, 2 x 2 / 2 along 40 and along 10. The second runs only
  // where the first left its edge, so the corner keeps a little more.
  near(lost, 2 * 40 + 2 * 10 - 5, 3);
  ev.dispose();
});

test("a cylinder's top rim takes a fillet, and a boss's foot fills in", () => {
  const ev = createEvaluator(wasm);
  const doc = {
    clearance: 0.2,
    features: [
      { id: "f1", type: "box", size: [40, 30, 10], at: XY, mode: "new", body: "b1" },
      { id: "f2", type: "sketch", at: { o: [0, 0, 10], n: [0, 0, 1], x: [1, 0, 0], ref: { feature: "f1", key: "top" } }, entities: [{ id: "e1", kind: "circle", c: [0, 0], r: 8 }] },
      { id: "f3", type: "extrude", sketch: "f2", regions: null, distance: 10, mode: "join", target: "b1" },
    ],
  };
  const base = ev.build(doc).bodies.get("b1").volume();
  const rim = { a: { feature: "f3", key: "end" }, b: { feature: "f3", key: "side:e1" }, at: [8, 0, 20] };
  const foot = { a: { feature: "f1", key: "top" }, b: { feature: "f3", key: "side:e1" }, at: [8, 0, 10] };
  const s = ev.build({ ...doc, features: [...doc.features, { id: "f4", type: "edge", target: "b1", style: "fillet", size: 2, edges: [rim, foot] }] });
  assert.deepEqual(s.issues, []);
  // The rounding's section, (1 - π/4) r², goes round at 0.447 r in from the
  // corner: the rim loses it inside 8 mm, the foot gains it outside.
  const section = (1 - Math.PI / 4) * 4, off = 0.2234 * 2;
  near(s.bodies.get("b1").volume() - base, section * 2 * Math.PI * ((8 + off) - (8 - off)), 1.5);
  ev.dispose();
});
