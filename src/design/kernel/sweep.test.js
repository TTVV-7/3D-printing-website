import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator } from "./evaluate.js";
import { sketchPath } from "./sweep.js";

const wasm = await Module();
wasm.setup();
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const L = (id, a, b) => ({ id, kind: "line", a, b });
// A 10 mm square profile on the bed, swept up and along a path drawn on the
// upright XZ plane (sketch x = world x, sketch y = world z).
const swept = (path) => ({
  clearance: 0.2,
  features: [
    { id: "f1", type: "sketch", at: { base: "XY" }, entities: [{ id: "e1", kind: "rect", a: [-5, -5], b: [5, 5] }] },
    { id: "f2", type: "sketch", at: { base: "XZ" }, entities: path },
    { id: "f3", type: "sweep", sketch: "f1", path: "f2", mode: "new", body: "b1" },
  ],
});

test("a path's pieces are joined end to end, whichever way they were drawn", () => {
  const p = sketchPath([L("e1", [0, 40], [30, 40]), L("e2", [0, 0], [0, 40])]);
  assert.deepEqual(p, { points: [[0, 0], [0, 40], [30, 40]], closed: false });
  const ring = sketchPath([{ id: "e3", kind: "circle", c: [0, 0], r: 10 }]);
  assert.equal(ring.closed, true);
});

test("swept straight up it's a prism; round a corner the arms meet in a mitre", () => {
  const ev = createEvaluator(wasm);
  const up = ev.build(swept([L("e2", [0, 0], [0, 40])]));
  assert.deepEqual(up.issues, []);
  const b = up.bodies.get("b1");
  near(b.volume(), 100 * 40, 0.5);
  const bb = b.boundingBox();
  near(bb.max[2], 40, 1e-4);
  const bent = ev.build(swept([L("e2", [0, 0], [0, 40]), L("e3", [0, 40], [30, 40])]));
  assert.deepEqual(bent.issues, []);
  const c = bent.bodies.get("b1");
  // Two arms measured along the centre line: 40 + 30, 10 × 10 across.
  near(c.volume(), 100 * 70, 1);
  assert.equal(c.genus(), 0);
  const keys = new Set([...c.getMesh().faceID].map((id) => ev.faceInfo(id)?.key));
  assert.deepEqual([...keys].sort(), ["end", "side", "start"]);
  ev.dispose();
});

test("a profile swept round a circle makes a ring", () => {
  const ev = createEvaluator(wasm);
  const doc = {
    clearance: 0.2,
    features: [
      { id: "f1", type: "sketch", at: { base: "XZ" }, entities: [{ id: "e1", kind: "circle", c: [20, 0], r: 3 }] },
      { id: "f2", type: "sketch", at: { base: "XY" }, entities: [{ id: "e2", kind: "circle", c: [0, 0], r: 20 }] },
      { id: "f3", type: "sweep", sketch: "f1", path: "f2", mode: "new", body: "b1" },
    ],
  };
  const st = ev.build(doc);
  assert.deepEqual(st.issues, []);
  const b = st.bodies.get("b1");
  assert.equal(b.genus(), 1);
  near(b.volume(), 2 * Math.PI * 20 * Math.PI * 9, 2 * Math.PI * 20 * Math.PI * 9 * 0.02);
  ev.dispose();
});
