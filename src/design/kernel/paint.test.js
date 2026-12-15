import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator, meshesOf } from "./evaluate.js";
import { PAINT_DEPTH } from "./paint.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test("a painted top face comes out as a thin layer of its own colour", () => {
  const ev = createEvaluator(wasm);
  const doc = {
    clearance: 0.2,
    features: [{ id: "f1", type: "box", size: [20, 30, 10], at: { base: "XY" }, mode: "new", body: "b1" }],
    bodies: { b1: { name: "Box", colour: "white", paint: [{ feature: "f1", key: "top", colour: "red" }, { feature: "f1", key: "+x", colour: "blue" }] } },
  };
  const state = ev.build(doc);
  const meshes = meshesOf(state, { doc, faceInfo: ev.faceInfo, wasm });
  assert.equal(meshes.length, 3);
  const [rest, ...layers] = meshes;
  assert.equal(rest.id, "b1");
  const red = layers.find((m) => m.colour === "red"), blue = layers.find((m) => m.colour === "blue");
  near(red.volume, 20 * 30 * PAINT_DEPTH, 0.05);
  // The side layer meets the top one at the corner: whichever goes first keeps it.
  near(red.volume + blue.volume, 20 * 30 * PAINT_DEPTH + 30 * 10 * PAINT_DEPTH - 30 * PAINT_DEPTH * PAINT_DEPTH, 0.05);
  near(rest.volume + red.volume + blue.volume, 20 * 30 * 10, 0.05);
  assert.equal(red.body, "b1");
  // Without the doc, as before: one mesh.
  assert.equal(meshesOf(state).length, 1);
  ev.dispose();
});
