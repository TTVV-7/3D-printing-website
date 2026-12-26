import test from "node:test";
import assert from "node:assert/strict";
import { besideSpot } from "./editor.js";

const box = (min, max) => ({ min, max });
const onBed = ([x, y], w, d) => Math.abs(x) + w / 2 <= 128 && Math.abs(y) + d / 2 <= 128;

test("a template goes to the right of what's there when it fits", () => {
  const at = besideSpot(box([-22.5, -15, 0], [22.5, 15, 3]), 80, 20);
  assert.deepEqual(at, [72.5, 0]);
});

test("a template too wide for the right goes in front, still on the bed", () => {
  const at = besideSpot(box([-22.5, -15, 0], [22.5, 15, 3]), 120, 60);
  assert.deepEqual(at, [0, -55]);
  assert.ok(onBed(at, 120, 60));
});

test("with no room anywhere it still goes to the right", () => {
  const at = besideSpot(box([-120, -120, 0], [120, 120, 3]), 45, 30);
  assert.deepEqual(at, [152.5, 0]);
});
