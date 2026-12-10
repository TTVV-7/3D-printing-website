import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";
import { inward, shellSolid } from "./shell.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const doc = (shell, size = [40, 30, 20]) => ({
  clearance: 0.2,
  features: [
    { id: "f1", type: "box", at: { base: "XY" }, size, mode: "new", body: "b1" },
    ...(shell ? [{ id: "f2", type: "shell", target: "b1", thickness: 2, ...shell }] : []),
  ],
});

test("a corner moves in to sit the wall's thickness inside each face round it", () => {
  const d = inward([[1, 0, 0], [0, 1, 0], [0, 0, 1]], 2);
  d.forEach((v) => near(v, 2, 1e-9));
  const e = inward([[1, 0, 0], [0, 1, 0], [1, 0, 0]], 2);
  near(e[0], 2, 1e-9); near(e[1], 2, 1e-9); near(e[2], 0, 1e-9);
});

test("a box shelled shut is hollow; open on top it's a tray with square-topped walls", () => {
  const ev = createEvaluator(wasm);
  const shut = ev.build(doc({ open: [] }));
  assert.deepEqual(shut.issues, []);
  near(shut.bodies.get("b1").volume(), 24000 - 36 * 26 * 16, 0.5);
  const tray = ev.build(doc({ open: [{ feature: "f1", key: "top" }] }));
  const b = tray.bodies.get("b1");
  near(b.volume(), 24000 - 36 * 26 * 18, 0.5);
  assert.equal(b.genus(), 0);
  near(b.boundingBox().max[2], 20, 1e-6);
  // The inside walls carry the shell's own face, the rim keeps the box's top.
  const keys = new Set([...b.getMesh().faceID].map((id) => `${ev.faceInfo(id)?.feature}:${ev.faceInfo(id)?.key}`));
  assert.ok(keys.has("f2:inside") && keys.has("f1:top") && keys.has("f1:bottom"));
  ev.dispose();
});

test("an L keeps its walls whole at the inside corner, and round parts shell too", () => {
  const L = wasm.Manifold.cube([40, 10, 20]).add(wasm.Manifold.cube([10, 40, 20]));
  const out = shellSolid(wasm, L, { thickness: 2 });
  near(out.volume(), 14000 - (36 * 6 + 6 * 30) * 16, 0.5);
  assert.equal(L.subtract(out).decompose().length, 1);
  const cyl = wasm.Manifold.cylinder(30, 20, 20, 96);
  const c = shellSolid(wasm, cyl, { thickness: 2 });
  // Within the coarser copy's error of the 96-sided ideal (11227).
  near(c.volume(), 11227, 120);
  assert.equal(cyl.subtract(c).decompose().length, 1);
  assert.throws(() => shellSolid(wasm, wasm.Manifold.cube([40, 40, 3]), { thickness: 2 }), /nothing left/);
});
