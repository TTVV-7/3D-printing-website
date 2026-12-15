import test from "node:test";
import assert from "node:assert/strict";
import { evalNumber } from "./numbers.js";

test("typed numbers and sums", () => {
  assert.equal(evalNumber("12.5"), 12.5);
  assert.equal(evalNumber("20+2.5"), 22.5);
  assert.equal(evalNumber("60/4"), 15);
  assert.equal(evalNumber("2*(3+4)"), 14);
  assert.equal(evalNumber("-3"), -3);
  assert.equal(evalNumber("1,5"), 1.5);
  assert.equal(evalNumber(" 10 - 2 * 3 "), 4);
  assert.ok(Number.isNaN(evalNumber("")));
  assert.ok(Number.isNaN(evalNumber("abc")));
  assert.ok(Number.isNaN(evalNumber("2+")));
  assert.ok(Number.isNaN(evalNumber("1/0")));
});
