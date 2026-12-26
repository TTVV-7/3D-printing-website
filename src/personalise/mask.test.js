import test from "node:test";
import assert from "node:assert/strict";
import { toSilhouette, bounds, thinnest } from "./mask.js";

function image(w, h, fill) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(fill(x, y), (y * w + x) * 4);
  return { width: w, height: h, data };
}
const solidAt = (img, x, y) => img.data[(y * img.width + x) * 4 + 3] === 255;
const inside = (x, y, r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

test("an opaque picture keeps its dark areas", () => {
  const block = { x: 5, y: 3, w: 10, h: 4 };
  const img = image(20, 10, (x, y) => (inside(x, y, block) ? [0, 0, 0, 255] : [255, 255, 255, 255]));
  const s = toSilhouette(img);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 20; x++) assert.equal(solidAt(s, x, y), inside(x, y, block));
  assert.deepEqual(bounds(s), block);
  const i = (3 * 20 + 5) * 4;
  assert.deepEqual([...s.data.slice(i, i + 3)], [255, 255, 255]);
});

test("a transparent picture keeps its opaque areas whatever their colour", () => {
  const sq = { x: 2, y: 2, w: 6, h: 6 };
  const img = image(10, 10, (x, y) => (inside(x, y, sq) ? [230, 20, 20, 255] : [0, 0, 0, 0]));
  const s = toSilhouette(img);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) assert.equal(solidAt(s, x, y), inside(x, y, sq));
});

test("thinnest finds the thin bar as a fraction of the width", () => {
  const thin = { x: 0, y: 10, w: 100, h: 4 };
  const thick = { x: 0, y: 50, w: 100, h: 20 };
  const img = image(100, 100, (x, y) => (inside(x, y, thin) || inside(x, y, thick) ? [0, 0, 0, 255] : [0, 0, 0, 0]));
  const t = thinnest(toSilhouette(img));
  assert.ok(t >= 0.03 && t <= 0.06, `got ${t}`);
});

test("an empty picture has no bounds and no thickness", () => {
  const s = toSilhouette(image(8, 8, () => [0, 0, 0, 0]));
  assert.equal(bounds(s), null);
  assert.equal(thinnest(s), 0);
});
