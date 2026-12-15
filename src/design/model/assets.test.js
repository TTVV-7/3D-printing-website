import test from "node:test";
import assert from "node:assert/strict";
import { findFaces, makeAsset, readAsset, settle, weld } from "./assets.js";

// A unit cube as a triangle soup, 12 triangles.
function cubeSoup(s = 10) {
  const v = [[0, 0, 0], [s, 0, 0], [s, s, 0], [0, s, 0], [0, 0, s], [s, 0, s], [s, s, s], [0, s, s]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return Float64Array.from(f.flatMap((t) => t.flatMap((i) => v[i])));
}

test("a soup welds to 8 corners, finds 6 faces, and round-trips", () => {
  const w = weld(cubeSoup());
  assert.equal(w.positions.length / 3, 8);
  assert.equal(w.triangles.length / 3, 12);
  const { positions, size } = settle(w.positions);
  assert.deepEqual(size, [10, 10, 10]);
  assert.equal(positions[0], -5);
  const faces = findFaces(positions, w.triangles);
  assert.equal(new Set(faces).size, 6);
  const back = readAsset(makeAsset("cube", positions, w.triangles, faces));
  assert.deepEqual([...back.triangles], [...w.triangles]);
  assert.deepEqual([...back.faces], [...faces]);
  assert.ok(Math.abs(back.positions[3] - positions[3]) < 1e-6);
});

test("an imported cube builds as a body with six named faces, scaled", async () => {
  const { default: Module } = await import("manifold-3d");
  const { createEvaluator } = await import("../kernel/evaluate.js");
  const wasm = await Module();
  wasm.setup();
  const w = weld(cubeSoup());
  const { positions } = settle(w.positions);
  const asset = makeAsset("cube", positions, w.triangles, findFaces(positions, w.triangles));
  const ev = createEvaluator(wasm);
  const doc = { clearance: 0.2, assets: { a1: asset }, features: [{ id: "f1", type: "mesh", asset: "a1", scale: 2, at: { base: "XY" }, mode: "new", body: "b1" }] };
  const s = ev.build(doc);
  assert.deepEqual(s.issues, []);
  const m = s.bodies.get("b1");
  assert.ok(Math.abs(m.volume() - 8000) < 1e-3, `${m.volume()}`);
  const ids = new Set(m.getMesh().faceID);
  assert.equal(ids.size, 6);
  assert.ok([...ids].every((id) => /^face:\d$/.test(ev.faceInfo(id)?.key)));
  ev.dispose();
});
