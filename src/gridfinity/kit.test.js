import test from "node:test";
import assert from "node:assert/strict";
import { planDrawer, splitCells, maxUnits, binHeightMm } from "./kit.js";
import { gridfinity } from "../../site.config.js";

test("cells split into pieces that fit the bed", () => {
  assert.deepEqual(splitCells(7, 6), [4, 3]);
  assert.deepEqual(splitCells(13, 6), [5, 4, 4]);
  assert.deepEqual(splitCells(6, 6), [6]);
});

test("a 330 x 460 drawer: 7 x 10 cells, four plates, eight spacers", () => {
  const p = planDrawer(330, 460, gridfinity);
  assert.equal(p.nx, 7);
  assert.equal(p.ny, 10);
  assert.equal(p.plates.length, 4);
  assert.ok(p.plates.every(([w, d]) => w * 42 <= 270 && d * 42 <= 270));
  assert.equal(p.spacers.length, 8);
  assert.ok(p.spacers.every((s) => s.len <= gridfinity.spacerMaxMm));
  assert.equal(p.price, 70 * gridfinity.perCell + 8 * gridfinity.spacer);
});

test("a drawer that's nearly a whole number of cells gets no spacers", () => {
  const p = planDrawer(170, 128, gridfinity);
  assert.equal(p.nx, 4);
  assert.equal(p.ny, 3);
  assert.equal(p.spacers.length, 0);
});

test("too small or not a number", () => {
  assert.equal(planDrawer(30, 200, gridfinity), null);
  assert.equal(planDrawer("", 200, gridfinity), null);
});

test("bin height fits under the drawer", () => {
  const u = maxUnits(80);
  assert.ok(binHeightMm(u) + 3 <= 80 && binHeightMm(u + 1) + 3 > 80);
});
