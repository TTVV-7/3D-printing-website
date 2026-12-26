import test from "node:test";
import assert from "node:assert/strict";
import { clickDraft, constrained, draftEntity, draftLabel, newDraft } from "./drawing.js";

const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

test("a rectangle from two clicks, or one click and typed sizes", () => {
  let { draft, entity } = clickDraft(newDraft("rect"), [0, 0]);
  assert.equal(entity, null);
  ({ draft, entity } = clickDraft(draft, [12, -4]));
  assert.equal(draft, null);
  assert.deepEqual(entity, { kind: "rect", a: [0, 0], b: [12, -4] });

  ({ draft } = clickDraft(newDraft("rect"), [5, 5]));
  draft = { ...draft, cursor: [-1, 9], typed: { a: "40", b: "25.5" } };
  // The typed width and height, in the direction the pointer is.
  assert.ok(near(constrained(draft), [-35, 30.5]));
  assert.equal(draftLabel(draft), "40 × 25.5 mm");
});

test("lines chain until they close", () => {
  let draft = newDraft("line");
  let entity;
  ({ draft } = clickDraft(draft, [0, 0]));
  ({ draft, entity } = clickDraft(draft, [10, 0]));
  assert.deepEqual(entity, { kind: "line", a: [0, 0], b: [10, 0] });
  ({ draft, entity } = clickDraft(draft, [10, 10]));
  assert.deepEqual(draft.points, [[10, 10]]);
  ({ draft, entity } = clickDraft(draft, [0, 0]));
  assert.deepEqual(entity, { kind: "line", a: [10, 10], b: [0, 0] });
  assert.equal(draft, null);
});

test("a typed length and angle", () => {
  let { draft } = clickDraft(newDraft("line"), [0, 0]);
  draft = { ...draft, cursor: [3, 1], typed: { a: "20", b: "90" } };
  const e = draftEntity(draft);
  assert.ok(near(e.b, [0, 20]));
  assert.equal(draftLabel(draft), "20 mm · 90°");
});

test("circles by diameter, polygons across the flats", () => {
  let { draft } = clickDraft(newDraft("circle"), [1, 1]);
  draft = { ...draft, cursor: [5, 1], typed: { a: "8" } };
  assert.deepEqual(draftEntity(draft), { kind: "circle", c: [1, 1], r: 4 });
  ({ draft } = clickDraft(newDraft("polygon"), [0, 0]));
  draft = { ...draft, cursor: [10, 0], typed: { a: "13" } };
  const hex = draftEntity(draft, undefined, { sides: 6 });
  assert.ok(Math.abs(2 * hex.r * Math.cos(Math.PI / 6) - 13) < 1e-9);
});

test("an arc: start, end, then a point on it", () => {
  let draft = newDraft("arc");
  let entity;
  ({ draft } = clickDraft(draft, [0, 0]));
  ({ draft, entity } = clickDraft(draft, [10, 0]));
  assert.equal(entity, null);
  ({ draft, entity } = clickDraft(draft, [5, 5]));
  assert.deepEqual(entity, { kind: "arc", a: [0, 0], b: [10, 0], m: [5, 5] });
  assert.equal(draft, null);
});

test("a click on the same spot makes nothing", () => {
  let { draft } = clickDraft(newDraft("circle"), [1, 1]);
  const again = clickDraft(draft, [1, 1]);
  assert.equal(again.entity, null);
  assert.equal(again.draft, draft);
});
