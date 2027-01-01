import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator, buildResult, transformMatrix } from "./evaluate.js";

const wasm = await Module();
wasm.setup();

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const XY = { base: "XY" };

// A 40 x 30 x 10 box on the bed, a sketch on its top with a circle, and an
// extrude of the circle 5 mm up (a boss) or down (a pocket).
function bracket({ height = 10, distance = 5, mode = "join" } = {}) {
  return {
    clearance: 0.2,
    features: [
      { id: "f1", type: "box", size: [40, 30, height], at: XY, mode: "new", body: "b1" },
      { id: "f2", type: "sketch", at: { o: [0, 0, height], n: [0, 0, 1], x: [1, 0, 0], ref: { feature: "f1", key: "top" } }, entities: [{ id: "e1", kind: "circle", c: [0, 0], r: 5 }] },
      { id: "f3", type: "extrude", sketch: "f2", regions: null, distance, mode, target: "b1" },
    ],
  };
}

test("a boss extruded from a sketch on a box's top joins the box", () => {
  const ev = createEvaluator(wasm);
  const state = ev.build(bracket());
  const body = state.bodies.get("b1");
  near(body.volume(), 40 * 30 * 10 + Math.PI * 25 * 5, 1.5);
  near(body.boundingBox().max[2], 15, 1e-4);
  assert.deepEqual(state.issues, []);
  ev.dispose();
});

test("making the box taller lifts the sketch on its top, and the boss with it", () => {
  const ev = createEvaluator(wasm);
  ev.build(bracket({ height: 10 }));
  const state = ev.build(bracket({ height: 20 }));
  near(state.bodies.get("b1").boundingBox().max[2], 25, 1e-4);
  near(state.sketches.get("f2").frame.o[2], 20, 1e-6);
  ev.dispose();
});

test("a negative distance cuts a pocket; through cuts all the way", () => {
  const ev = createEvaluator(wasm);
  const pocket = ev.build(bracket({ distance: -4, mode: "cut" })).bodies.get("b1");
  near(pocket.volume(), 12000 - Math.PI * 25 * 4, 1.5);
  const doc = bracket({ distance: -1, mode: "cut" });
  doc.features[2].through = true;
  const through = ev.build(doc).bodies.get("b1");
  // The circle is a 52-sided polygon: a hair less than π r².
  near(through.volume(), 12000 - Math.PI * 25 * 10, 3);
  assert.equal(through.genus(), 1);
  ev.dispose();
});

test("faces carry their feature and key, for picking", () => {
  const ev = createEvaluator(wasm);
  const state = ev.build(bracket());
  const result = buildResult(ev, state);
  const keys = result.bodies[0].faces.map((f) => `${f.feature}:${f.key}`).sort();
  assert.ok(keys.includes("f1:top"), keys.join(" "));
  assert.ok(keys.includes("f3:end"));
  assert.ok(keys.includes("f3:side:e1"));
  const top = result.bodies[0].faces.find((f) => f.feature === "f3" && f.key === "end");
  assert.equal(top.planar, true);
  near(top.d, 15, 1e-4);
  assert.ok(result.bodies[0].edges.length > 0);
  assert.equal(result.bodies[0].positions.length, result.bodies[0].triFace.length * 9);
  ev.dispose();
});

test("an unchanged history is not rebuilt; changing the last feature keeps the rest", () => {
  const ev = createEvaluator(wasm);
  const doc = bracket();
  const first = ev.build(doc);
  const again = ev.build(structuredClone(doc));
  assert.equal(first.bodies.get("b1"), again.bodies.get("b1"));
  const changed = ev.build(bracket({ distance: 8 }));
  near(changed.bodies.get("b1").boundingBox().max[2], 18, 1e-4);
  ev.dispose();
});

test("a feature that fails leaves the bodies as they were, with an error", () => {
  const ev = createEvaluator(wasm);
  const doc = bracket();
  doc.features[2].sketch = "nope";
  const state = ev.build(doc);
  near(state.bodies.get("b1").volume(), 12000, 1e-3);
  assert.equal(state.issues.length, 1);
  assert.equal(state.issues[0].level, "error");
  assert.equal(state.issues[0].feature, "f3");
  ev.dispose();
});

test("presets cut into a face; transforms move and copy; booleans join", () => {
  const ev = createEvaluator(wasm);
  const doc = {
    clearance: 0.2,
    features: [
      { id: "f1", type: "box", size: [40, 30, 10], at: XY, mode: "new", body: "b1" },
      { id: "f2", type: "preset", preset: "dowel", params: { style: "hole", diameter: 6, length: 8, chamfer: 0 }, at: { o: [10, 0, 10], n: [0, 0, 1], x: [1, 0, 0], ref: { feature: "f1", key: "top" } }, target: "b1" },
      { id: "f3", type: "cylinder", diameter: 10, height: 10, at: XY, mode: "new", body: "b2" },
      { id: "f4", type: "transform", body: "b2", move: [50, 0, 0] },
      { id: "f5", type: "transform", body: "b2", move: [0, 20, 0], copy: "b3" },
      { id: "f6", type: "boolean", op: "join", target: "b2", tools: ["b3"] },
    ],
  };
  const state = ev.build(doc);
  near(state.bodies.get("b1").volume(), 12000 - Math.PI * 3.2 * 3.2 * 8.2, 1.5);
  assert.equal(state.bodies.has("b3"), false);
  const b2 = state.bodies.get("b2");
  near(b2.volume(), 2 * Math.PI * 25 * 10, 4);
  near(b2.boundingBox().min[0], 45, 1e-3);
  const result = buildResult(ev, state);
  const copied = result.bodies.find((b) => b.id === "b2").faces.filter((f) => f.key?.startsWith("copy:"));
  assert.ok(copied.length >= 3, "the copy's faces are its own");
  ev.dispose();
});

test("transformMatrix turns about a pivot", () => {
  const m = transformMatrix([0, 0, 90], [0, 0, 0], [10, 0, 0]);
  // (20, 0, 0) turned 90° about (10, 0, 0) is (10, 10, 0).
  const x = m[0] * 20 + m[12], y = m[1] * 20 + m[13];
  near(x, 10, 1e-9);
  near(y, 10, 1e-9);
});

test("colour by layer cuts a body into slabs at its bands' heights for the 3MF", async () => {
  const { meshesOf } = await import("./evaluate.js");
  const ev = createEvaluator(wasm);
  const design = { clearance: 0.2, features: [{ id: "f1", type: "box", size: [20, 20, 30], at: XY, mode: "new", body: "b1" }] };
  const state = ev.build(design);
  const doc = { bodies: { b1: { name: "Box", colour: "white", bands: [{ at: 10, colour: "red" }, { at: 25, colour: "black" }] } } };
  const slabs = meshesOf(state, { doc, split: true });
  assert.deepEqual(slabs.map((m) => m.colour), ["white", "red", "black"]);
  near(slabs[0].bbox.max[2], 10, 1e-4);
  near(slabs[1].bbox.min[2], 10, 1e-4);
  near(slabs[1].bbox.max[2], 25, 1e-4);
  near(slabs.reduce((v, m) => v + m.volume, 0), 20 * 20 * 30, 0.5);
  // Without the design (an STL) the body stays whole.
  assert.equal(meshesOf(state).length, 1);
  ev.dispose();
});
