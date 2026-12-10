import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";
import { PRESETS, presetParams } from "./presets.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const XY = { base: "XY" };
const onTop = { o: [0, 0, 20], n: [0, 0, 1], x: [1, 0, 0], ref: { feature: "f1", key: "top" } };
const holed = (params) => ({
  clearance: 0.2,
  features: [
    { id: "f1", type: "box", size: [40, 40, 20], at: XY, mode: "new", body: "b1" },
    { id: "f2", type: "preset", preset: "hole", params, at: onTop, target: "b1" },
  ],
});
const BOX = 40 * 40 * 20;
// A 10 mm hole is a 64-gon here or thereabouts: within 0.5 % of a true circle.
const disc = (r) => Math.PI * r * r;

test("a hole right through goes all the way, a set depth stops, a drill point ends in a cone", () => {
  const ev = createEvaluator(wasm);
  const through = ev.build(holed({ diameter: 10, through: true }));
  assert.deepEqual(through.issues, []);
  const b = through.bodies.get("b1");
  near(b.volume(), BOX - disc(5) * 20, disc(5) * 20 * 0.01);
  assert.equal(b.genus(), 1);
  const blind = ev.build(holed({ diameter: 10, through: false, depth: 8 })).bodies.get("b1");
  near(blind.volume(), BOX - disc(5) * 8, disc(5) * 8 * 0.01);
  assert.equal(blind.genus(), 0);
  const drilled = ev.build(holed({ diameter: 10, through: false, depth: 8, tip: "drill" })).bodies.get("b1");
  const tip = 5 / Math.tan((59 * Math.PI) / 180);
  near(drilled.volume(), BOX - disc(5) * 8 - (disc(5) * tip) / 3, disc(5) * 10 * 0.01);
  ev.dispose();
});

test("a counterbore and a countersink widen the mouth", () => {
  const ev = createEvaluator(wasm);
  const bored = ev.build(holed({ diameter: 5, through: true, head: "counterbore", boreDiameter: 9, boreDepth: 4 })).bodies.get("b1");
  near(bored.volume(), BOX - disc(2.5) * 16 - disc(4.5) * 4, 15);
  const sunk = ev.build(holed({ diameter: 5, through: true, head: "countersink", sinkDiameter: 10, sinkAngle: "90" })).bodies.get("b1");
  // 90°: the cone drops 2.5 mm from Ø10 to Ø5.
  const cone = (Math.PI * 2.5 * (25 + 12.5 + 6.25)) / 3;
  near(sunk.volume(), BOX - disc(2.5) * 17.5 - cone, 15);
  assert.match(PRESETS.hole.describe(presetParams("hole", { diameter: 5, head: "countersink" })), /Ø5 hole, right through, countersunk Ø10/);
  ev.dispose();
});
