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
