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
  // Two chamfers, 2 x 2 / 2 along 40 and along 10, less the bit at the
  // corner both would take.
  near(lost, 2 * 40 + 2 * 10 - 3.6, 0.5);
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

// The volume a box keeps with all twelve edges rounded r: the box less its
// edges and corners, plus the rounds (a ball's worth at the corners, a
// quarter cylinder's along each edge).
const rounded = (x, y, z, r) => {
  const [a, b, c] = [x - 2 * r, y - 2 * r, z - 2 * r];
  return a * b * c + 2 * r * (a * b + b * c + a * c) + Math.PI * r * r * (a + b + c) + (4 / 3) * Math.PI * r ** 3;
};

test("rounding edges that meet at a corner leaves no tab, and a box's corner is a ball", () => {
  const ev = createEvaluator(wasm);
  const E = (ka, kb, at) => ({ a: { feature: "f1", key: ka }, b: { feature: "f1", key: kb }, at });
  const all = [];
  for (const [ka, z] of [["top", 10], ["bottom", 0]]) {
    all.push(E(ka, "-y", [0, -15, z]), E(ka, "+y", [0, 15, z]), E(ka, "-x", [-20, 0, z]), E(ka, "+x", [20, 0, z]));
  }
  all.push(E("-x", "-y", [-20, -15, 5]), E("+x", "-y", [20, -15, 5]), E("-x", "+y", [-20, 15, 5]), E("+x", "+y", [20, 15, 5]));
  const s = ev.build(boxDoc([{ id: "f2", type: "edge", target: "b1", style: "fillet", size: 3, edges: all }]));
  assert.deepEqual(s.issues, []);
  near(s.bodies.get("b1").volume(), rounded(40, 30, 10, 3), 5);
  ev.dispose();
});

test("a second fillet that meets an earlier one runs on to the old corner", () => {
  const ev = createEvaluator(wasm);
  const right = { a: { feature: "f1", key: "top" }, b: { feature: "f1", key: "+x" }, at: [20, 0, 10] };
  const one = ev.build(boxDoc([{ id: "f2", type: "edge", target: "b1", style: "fillet", size: 3, edges: [topFront, right] }])).bodies.get("b1").volume();
  const two = ev.build(boxDoc([
    { id: "f2", type: "edge", target: "b1", style: "fillet", size: 3, edges: [topFront] },
    { id: "f3", type: "edge", target: "b1", style: "fillet", size: 3, edges: [right] },
  ]));
  assert.deepEqual(two.issues, []);
  // The same part either way: made as one fillet, or as two in turn.
  near(two.bodies.get("b1").volume(), one, 0.05);
  ev.dispose();
});

test("a fillet wider than a face beside the edge isn't made, and says why", () => {
  const ev = createEvaluator(wasm);
  // The box's front face is 10 mm tall: a 12 mm round on its top edge would run off it.
  const s = ev.build(boxDoc([{ id: "f2", type: "edge", target: "b1", style: "fillet", size: 12, edges: [topFront] }]));
  assert.equal(s.issues.length, 1);
  assert.match(s.issues[0].message, /bigger than a face beside the edge \(10 mm across\)/);
  near(s.bodies.get("b1").volume(), 40 * 30 * 10, 1e-6);
  // 10 mm still fits.
  const ok = ev.build(boxDoc([{ id: "f2", type: "edge", target: "b1", style: "fillet", size: 10, edges: [topFront] }]));
  assert.deepEqual(ok.issues, []);
  ev.dispose();
});
