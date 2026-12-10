import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";
import { resample } from "./loft.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const square = (id, s) => ({ id, kind: "rect", a: [-s / 2, -s / 2], b: [s / 2, s / 2] });
const loft = (bottom, top, at = { base: "XY", offset: 30 }) => ({
  clearance: 0.2,
  features: [
    { id: "f1", type: "sketch", at: { base: "XY" }, entities: [bottom] },
    { id: "f2", type: "sketch", at, entities: [top] },
    { id: "f3", type: "loft", sections: [{ sketch: "f1" }, { sketch: "f2" }], mode: "new", body: "b1" },
  ],
});

test("an outline walked round at even steps", () => {
  const pts = resample([[0, 0], [4, 0], [4, 4], [0, 4]], 8);
  assert.deepEqual(pts, [[0, 0], [2, 0], [4, 0], [4, 2], [4, 4], [2, 4], [0, 4], [0, 2]]);
});

test("square to smaller square is a frustum; square to circle stands 30 tall", () => {
  const ev = createEvaluator(wasm);
  const fr = ev.build(loft(square("e1", 20), square("e1", 10)));
  assert.deepEqual(fr.issues, []);
  const b = fr.bodies.get("b1");
  // A frustum: h/3 (A1 + A2 + √(A1 A2)).
  near(b.volume(), (30 / 3) * (400 + 100 + 200), 1);
  const bb = b.boundingBox();
  near(bb.min[2], 0, 1e-4);
  near(bb.max[2], 30, 1e-4);
  const keys = new Set([...b.getMesh().faceID].map((id) => ev.faceInfo(id)?.key));
  assert.deepEqual([...keys].sort(), ["end", "side", "start"]);
  const sc = ev.build(loft(square("e1", 20), { id: "e1", kind: "circle", c: [0, 0], r: 8 })).bodies.get("b1");
  assert.ok(sc.volume() > 30 * Math.PI * 64 && sc.volume() < 30 * 400, `${sc.volume()}`);
  assert.equal(sc.genus(), 0);
  // A top sketch drawn from below (normal down) lofts the same.
  const flipped = ev.build(loft(square("e1", 20), square("e1", 10), { base: "XY", offset: 30, tilt: 180 }));
  near(flipped.bodies.get("b1").volume(), 7000, 1);
  ev.dispose();
});

test("two profiles in one place can't loft", () => {
  const ev = createEvaluator(wasm);
  const st = ev.build(loft(square("e1", 20), square("e1", 10), { base: "XY" }));
  assert.ok(st.issues.some((i) => /same place/.test(i.message)), JSON.stringify(st.issues));
  ev.dispose();
});
