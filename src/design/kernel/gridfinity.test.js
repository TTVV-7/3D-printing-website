import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";

const wasm = await Module();
wasm.setup();
const XY = { base: "XY" };
const bin = (params) => ({ clearance: 0.2, features: [{ id: "f1", type: "preset", preset: "gridfinity", params, at: XY, mode: "new", body: "b1" }] });

test("a 2 x 1 x 3 Gridfinity bin has the spec's outline and fits its grid", () => {
  const ev = createEvaluator(wasm);
  const s = ev.build(bin({ x: 2, y: 1, units: 3 }));
  assert.deepEqual(s.issues, []);
  const m = s.bodies.get("b1");
  const { min, max } = m.boundingBox();
  assert.ok(Math.abs(max[0] - min[0] - 83.5) < 0.01, `width ${max[0] - min[0]}`);
  assert.ok(Math.abs(max[1] - min[1] - 41.5) < 0.01, `depth ${max[1] - min[1]}`);
  assert.ok(Math.abs(min[2]) < 1e-6 && Math.abs(max[2] - (21 + 4.0)) < 0.01, `height ${max[2]}`);
  assert.equal(m.genus(), 0);
  // Hollow: far less than the block it fits in.
  assert.ok(m.volume() < 0.5 * 83.5 * 41.5 * 25, `volume ${m.volume()}`);
  ev.dispose();
});

test("dividers and magnet holes", () => {
  const ev = createEvaluator(wasm);
  const plain = ev.build(bin({ x: 1, y: 1, units: 3 })).bodies.get("b1").volume();
  const ev2 = createEvaluator(wasm);
  const s = ev2.build(bin({ x: 1, y: 1, units: 3, splitX: 2, magnets: true }));
  assert.deepEqual(s.issues, []);
  const v = s.bodies.get("b1").volume();
  const divider = 1.2 * (41.5 - 2.4) * (21 - 7);
  const magnets = 4 * Math.PI * 3.25 ** 2 * 2.4;
  assert.ok(Math.abs(v - (plain + divider - magnets)) < 15, `${v} vs ${plain + divider - magnets}`);
  ev.dispose();
  ev2.dispose();
});
