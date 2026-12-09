// The site chat is about 3D printing only: its prompt must not send people
// to the stickers or bike pages, or quote sticker prices.
import test from "node:test";
import assert from "node:assert/strict";
import { SYSTEM } from "../../cloudflare/price-chat.js";

test("price chat prompt has no stickers page, bike page or sticker prices", () => {
  const prompt = SYSTEM();
  assert.doesNotMatch(prompt, /\/stickers|\/bike|thermal|vinyl|die-cut/i);
  assert.match(prompt, /Never mention stickers/);
});
