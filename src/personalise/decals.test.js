import test from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry } from "three";
import { mergeParts, decalGeometry } from "./decals.js";

// A 60 x 30 x 4 mm plate in file coordinates (Z up), corner at the origin.
const plate = () => new BoxGeometry(60, 30, 4).translate(30, 15, 2);

test("decalGeometry sits on the face it was placed on, in file coordinates", () => {
  const merged = mergeParts([plate()]);
  const item = { point: [30, 15, 4], normal: [0, 0, 1], widthMm: 20, aspect: 0.5, rotationDeg: 0 };
  const g = decalGeometry(merged, item, 1);
  const pos = g.getAttribute("position");
  assert.ok(pos.count > 0);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Math.abs(pos.getZ(i) - 4) < 1e-3, `z ${pos.getZ(i)}`);
    assert.ok(pos.getX(i) > 19.9 && pos.getX(i) < 40.1, `x ${pos.getX(i)}`);
    assert.ok(pos.getY(i) > 9.9 && pos.getY(i) < 20.1, `y ${pos.getY(i)}`);
  }
});

test("decalGeometry is null for an unplaced item", () => {
  assert.equal(decalGeometry(mergeParts([plate()]), { point: null, normal: null, widthMm: 20, aspect: 0.5, rotationDeg: 0 }, 1), null);
});
