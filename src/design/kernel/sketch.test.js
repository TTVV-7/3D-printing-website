import test from "node:test";
import assert from "node:assert/strict";
import { sketchRegions, pickRegions, regionAt, arcThrough, entityPolyline, withLength, lineLength, acrossFlats, radiusForFlats } from "./sketch.js";

const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const rect = (id, a, b) => ({ id, kind: "rect", a, b });
const circle = (id, c, r) => ({ id, kind: "circle", c, r });
const line = (id, a, b) => ({ id, kind: "line", a, b });

test("a rectangle is one solid region", () => {
  const { regions, open } = sketchRegions([rect("r1", [0, 0], [40, 20])]);
  assert.equal(regions.length, 1);
  near(regions[0].area, 800, 1e-6);
  assert.equal(regions[0].solid, true);
  assert.deepEqual(open, []);
});

test("a circle inside a rectangle makes a plate with a hole, and a disc that isn't solid", () => {
  const found = sketchRegions([rect("r1", [0, 0], [40, 20]), circle("c1", [20, 10], 5)]);
  assert.equal(found.regions.length, 2);
  const plate = found.regions.find((r) => r.holes.length === 1);
  const disc = found.regions.find((r) => r.holes.length === 0);
  near(plate.area, 800 - Math.PI * 25, 0.2);
  assert.equal(plate.solid, true);
  assert.equal(disc.solid, false);
  near(disc.area, Math.PI * 25, 0.2);
  // The default pick is the plate.
  assert.deepEqual(pickRegions(found, null).regions.map((r) => r.key), [plate.key]);
  assert.equal(regionAt(found, [20, 10]).key, disc.key);
  assert.equal(regionAt(found, [2, 2]).key, plate.key);
});

test("every region is covered by its triangles, holes left out", () => {
  const hexagon = { id: "h1", kind: "polygon", c: [30, 20], r: 7, sides: 6, rot: 0 };
  const lines = [[[0, 0], [60, 0]], [[60, 0], [60, 40]], [[60, 40], [0, 40]], [[0, 40], [0, 0]]].map(([a, b], i) => line(`l${i}`, a, b));
  for (const entities of [[rect("r1", [0, 0], [20, 10])], [...lines, hexagon], [rect("r1", [0, 0], [40, 20]), circle("c1", [20, 10], 5)]]) {
    for (const r of sketchRegions(entities).regions) {
      assert.ok(r.tris.length > 0, `${r.key} has triangles`);
      const all = [r.outer, ...r.holes].flat();
      let area = 0;
      for (const [i, j, k] of r.tris) {
        const [a, b, c] = [all[i], all[j], all[k]];
        area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      }
      near(area, r.area, 1e-6 * Math.max(1, r.area));
      // The point inside is really inside, not a corner.
      assert.equal(regionAt(sketchRegions(entities), r.point).key, r.key);
    }
  }
});

test("two overlapping rectangles make solid regions that add up to the T", () => {
  // They share part of the bottom edge: left, middle and right of the bar, and the stem above.
  const found = sketchRegions([rect("a", [0, 0], [30, 10]), rect("b", [10, 0], [20, 30])]);
  assert.equal(found.regions.length, 4);
  assert.ok(found.regions.every((r) => r.solid));
  near(found.regions.reduce((s, r) => s + r.area, 0), 300 + 300 - 100, 1e-6);
});

test("a line across a rectangle splits it in two, each with its own key", () => {
  const found = sketchRegions([rect("r", [0, 0], [40, 20]), line("l", [10, -5], [10, 25])]);
  assert.equal(found.regions.length, 2);
  const areas = found.regions.map((r) => r.area).sort((p, q) => p - q);
  near(areas[0], 200, 1e-6);
  near(areas[1], 600, 1e-6);
  assert.notEqual(found.regions[0].key, found.regions[1].key);
  assert.deepEqual(found.open, []);
});

test("a closed chain of lines is a region; a line on its own closes nothing", () => {
  const L = [line("l1", [0, 0], [30, 0]), line("l2", [30, 0], [30, 5]), line("l3", [30, 5], [5, 5]), line("l4", [5, 5], [5, 20]), line("l5", [5, 20], [0, 20]), line("l6", [0, 20], [0, 0])];
  const found = sketchRegions([...L, line("lone", [50, 50], [60, 60])]);
  assert.equal(found.regions.length, 1);
  near(found.regions[0].area, 30 * 5 + 5 * 15, 1e-6);
  assert.deepEqual(found.open, ["lone"]);
});

test("two overlapping circles: a lens and two crescents, keys stay put when one moves a little", () => {
  const before = sketchRegions([circle("a", [0, 0], 10), circle("b", [12, 0], 10)]);
  assert.equal(before.regions.length, 3);
  const after = sketchRegions([circle("a", [0, 0], 10), circle("b", [12.5, 0.3], 10)]);
  assert.deepEqual(before.regions.map((r) => r.key).sort(), after.regions.map((r) => r.key).sort());
});

test("arcThrough finds the circle and the way round", () => {
  const arc = arcThrough([10, 0], [0, 10], [-10, 0]);
  near(arc.radius, 10, 1e-9);
  near(arc.centre[0], 0, 1e-9);
  near(arc.sweep, Math.PI, 1e-9);
  const cw = arcThrough([10, 0], [0, -10], [-10, 0]);
  near(cw.sweep, -Math.PI, 1e-9);
  assert.equal(arcThrough([0, 0], [1, 0], [2, 0]), null);
});

test("a D shape from a line and an arc closes", () => {
  const found = sketchRegions([line("l", [0, -10], [0, 10]), { id: "a", kind: "arc", a: [0, -10], b: [0, 10], m: [10, 0] }]);
  assert.equal(found.regions.length, 1);
  near(found.regions[0].area, (Math.PI * 100) / 2, 0.3);
});

test("polylines and measurements", () => {
  assert.equal(entityPolyline(line("x", [0, 0], [0, 0])), null);
  const l = withLength(line("l", [0, 0], [3, 4]), 10);
  near(lineLength(l), 10, 1e-9);
  near(l.b[0], 6, 1e-9);
  const hex = { id: "h", kind: "polygon", c: [0, 0], r: radiusForFlats(13, 6), sides: 6, rot: 0 };
  near(acrossFlats(hex), 13, 1e-9);
});
