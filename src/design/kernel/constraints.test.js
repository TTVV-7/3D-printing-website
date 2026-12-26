import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, constraintsFor, inferConstraints, solve, measure } from "./constraints.js";

const close = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const L = (id, a, b) => ({ id, kind: "line", a, b });

test("a line held level and to a length moves as little as it can", () => {
  const ents = [L("e1", [0, 0], [10, 1])];
  const cons = [
    { id: "k1", type: "horizontal", refs: ["e1"] },
    { id: "k2", type: "distance", refs: ["e1"], value: 20 },
  ];
  const { entities, ok } = solve(ents, cons);
  assert.ok(ok);
  const e = entities[0];
  close(e.a[1], e.b[1]);
  close(Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), 20);
});

test("a triangle of joined lines keeps its corners when one side gets a length", () => {
  const ents = [L("e1", [0, 0], [10, 0]), L("e2", [10, 0], [5, 8]), L("e3", [5, 8], [0, 0])];
  const cons = [
    { type: "coincident", refs: ["e1:b", "e2:a"] },
    { type: "coincident", refs: ["e2:b", "e3:a"] },
    { type: "coincident", refs: ["e3:b", "e1:a"] },
    { type: "coincident", refs: ["e1:a", "o"] },
    { type: "horizontal", refs: ["e1"] },
    { type: "equal", refs: ["e1", "e2"] },
    { type: "equal", refs: ["e2", "e3"] },
    { type: "distance", refs: ["e1"], value: 30 },
  ];
  const { entities, ok } = solve(ents, cons);
  assert.ok(ok);
  const [a, b, c] = entities;
  close(a.a[0], 0);
  close(a.a[1], 0);
  close(a.b[0], 30);
  close(b.b[1], 30 * Math.sqrt(3) / 2, 1e-3);
  close(c.b[0], 0);
  // Fully held: nothing left to move.
  const { dof, fixed } = analyse(entities, cons);
  assert.equal(dof, 0);
  assert.equal(fixed.size, 3);
});

test("parallel, perpendicular, tangent, concentric and angles", () => {
  const ents = [L("e1", [0, 0], [10, 0]), L("e2", [0, 5], [10, 7]), { id: "e3", kind: "circle", c: [5, 12], r: 3 }, { id: "e4", kind: "circle", c: [6, 13], r: 1 }];
  const { entities, ok } = solve(ents, [
    { type: "parallel", refs: ["e1", "e2"] },
    { type: "tangent", refs: ["e2", "e3"] },
    { type: "concentric", refs: ["e3", "e4"] },
  ]);
  assert.ok(ok);
  const [l1, l2, c3, c4] = entities;
  const cross = (l1.b[0] - l1.a[0]) * (l2.b[1] - l2.a[1]) - (l1.b[1] - l1.a[1]) * (l2.b[0] - l2.a[0]);
  close(cross, 0);
  const d = Math.abs(((l2.b[0] - l2.a[0]) * (l2.a[1] - c3.c[1]) - (l2.a[0] - c3.c[0]) * (l2.b[1] - l2.a[1])) / Math.hypot(l2.b[0] - l2.a[0], l2.b[1] - l2.a[1]));
  close(d, c3.r);
  close(c3.c[0], c4.c[0]);
  const angled = solve([L("e1", [0, 0], [10, 0]), L("e2", [0, 0], [8, 6])], [{ type: "horizontal", refs: ["e1"] }, { type: "angle", refs: ["e1", "e2"], value: 60, sign: 1 }]);
  const e = angled.entities[1];
  close(Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]) * 180 / Math.PI, 60);
});

test("a drag pulls a point while the constraints still hold", () => {
  const ents = [L("e1", [0, 0], [10, 0])];
  const cons = [{ type: "horizontal", refs: ["e1"] }, { type: "coincident", refs: ["e1:a", "o"] }];
  const { entities, ok } = solve(ents, cons, { drag: { ref: "e1:b", to: [25, 7] } });
  assert.ok(ok);
  close(entities[0].b[0], 25, 1e-3);
  close(entities[0].b[1], 0);
  close(entities[0].a[0], 0);
});

test("an edit by hand holds the edited curve and moves the rest", () => {
  const ents = [L("e1", [0, 0], [10, 0]), L("e2", [10, 0], [10, 10])];
  const cons = [{ type: "coincident", refs: ["e1:b", "e2:a"] }, { type: "vertical", refs: ["e2"] }];
  const moved = { ...ents[0], b: [20, 0] };
  const { entities, ok } = solve([moved, ents[1]], cons, { hold: ["e1"] });
  assert.ok(ok);
  close(entities[1].a[0], 20);
  close(entities[1].b[0], 20);
});

test("conflicting constraints are found", () => {
  const ents = [L("e1", [0, 0], [10, 0])];
  const r = solve(ents, [{ type: "distance", refs: ["e1"], value: 10 }, { type: "distance", refs: ["e1"], value: 20 }]);
  assert.equal(r.ok, false);
});

test("drawing infers joins, level lines and points on curves", () => {
  const e1 = L("e1", [0, 0], [10, 0]);
  const e2 = L("e2", [10, 0], [10, 10]);
  assert.deepEqual(inferConstraints([e1], e1).map((c) => c.type).sort(), ["coincident", "horizontal"]);
  const got = inferConstraints([e1, e2], e2);
  assert.deepEqual(got.map((c) => c.type).sort(), ["coincident", "vertical"]);
  assert.deepEqual(got.find((c) => c.type === "coincident").refs, ["e2:a", "e1:b"]);
  const e3 = L("e3", [5, 0], [5, -5]);
  assert.ok(inferConstraints([e1, e3], e3).some((c) => c.type === "midpoint"));
  const circle = { id: "e4", kind: "circle", c: [0, 0], r: 4 };
  assert.ok(inferConstraints([e1, circle], circle).some((c) => c.type === "coincident" && c.refs[1] === "o"));
});

test("rectangles and arcs take constraints too", () => {
  const rect = { id: "e1", kind: "rect", a: [0, 0], b: [10, 5] };
  const arc = { id: "e2", kind: "arc", a: [20, 0], b: [30, 0], m: [25, 5] };
  const { entities, ok } = solve([rect, arc], [
    { type: "distance", refs: ["e1:s0"], value: 40 },
    { type: "coincident", refs: ["e1:k0", "o"] },
    { type: "radius", refs: ["e2"], value: 8 },
    { type: "coincident", refs: ["e2:a", "e1:k1"] },
  ]);
  assert.ok(ok);
  close(entities[0].b[0] - entities[0].a[0], 40);
  close(entities[1].a[0], 40);
  const offered = constraintsFor(["e1:s0", "e1:s2"], [rect]).map((c) => c.type);
  assert.ok(offered.includes("parallel") && offered.includes("distance"));
  assert.equal(measure("distance", ["e1:s0", "e1:s2"], new Map([["e1", rect]])).value, 5);
});
