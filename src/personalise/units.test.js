import test from "node:test";
import assert from "node:assert/strict";
import { modelScale, decalSize } from "./units.js";

test("modelScale turns an inch file into mm", () => {
  assert.equal(modelScale(true), 25.4);
  assert.equal(modelScale(false), 1);
});

test("decalSize is in file units and deep enough to wrap", () => {
  assert.deepEqual(decalSize({ widthMm: 25.4, aspect: 0.5 }, 25.4), [1, 0.5, 1]);
  assert.deepEqual(decalSize({ widthMm: 25.4, aspect: 0.5 }, 1), [25.4, 12.7, 25.4]);
});

import { facingTriangles } from "./units.js";
import { QUOTE_EXTENSIONS } from "../../api/quote-upload.js";

test("facingTriangles keeps only faces turned toward the projection", () => {
  // Two triangles: one facing +Z (front of a thin tag), one facing -Z (its back).
  const pos = [0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0];
  const nor = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1];
  const out = facingTriangles(pos, nor, [0, 0, 1], 0.2);
  assert.deepEqual(out.positions, pos.slice(0, 9));
  assert.deepEqual(out.normals, nor.slice(0, 9));
});

test("quote uploads accept every picture type the editor offers", () => {
  for (const ext of [".png", ".jpg", ".jpeg", ".svg", ".webp"]) assert.ok(QUOTE_EXTENSIONS.includes(ext), ext);
});
