import { test } from "node:test";
import assert from "node:assert/strict";
import { jpegBytes } from "../../cloudflare/gallery.js";

const jpeg = (bytes) => `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
const whole = [0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9];

test("a whole JPEG is kept", () => {
  assert.deepEqual([...jpegBytes(jpeg(whole))], whole);
});

test("a picture whose base64 doesn't decode is refused, not a 500", () => {
  const good = jpeg(whole);
  assert.equal(jpegBytes(good.slice(0, 30) + "A" + good.slice(30)), null); // one stray character
  assert.equal(jpegBytes(good.slice(0, -4)), null); // cut short
});

test("anything that isn't a JPEG is refused", () => {
  assert.equal(jpegBytes(null), null);
  assert.equal(jpegBytes("data:image/png;base64,iVBORw0KGgo="), null);
  assert.equal(jpegBytes(jpeg([1, 2, 3, 4, 5, 6])), null);
});
