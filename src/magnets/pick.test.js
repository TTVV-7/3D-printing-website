import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { requestText, search, total } from "./pick.js";
import { magnets as prices } from "../../site.config.js";

const catalog = JSON.parse(readFileSync(new URL("./catalog.json", import.meta.url)));
const { pieces, collections } = catalog;

test("every piece has its picture, four filaments at most, and an id of its own", () => {
  assert.equal(new Set(pieces.map((p) => p.id)).size, pieces.length);
  for (const p of pieces) {
    assert.ok(existsSync(new URL(`../../public/magnets/${p.id}.webp`, import.meta.url)), p.id);
    assert.ok(p.colours.length >= 1 && p.colours.length <= 4, p.id);
    assert.ok(collections[p.in], p.id);
  }
});

test("models made by other people carry a credit", () => {
  for (const id of ["muscle-car", "orca", "wheel-loader", "colony-hq", "jupiter"]) {
    const [title, author, url] = pieces.find((p) => p.id === id).by;
    assert.ok(title && author && url.startsWith("https://"), id);
  }
});

test("the price each drops with the number of pieces, coasters counted apart", () => {
  const [first] = prices.magnet, best = prices.magnet.at(-1);
  assert.equal(total({ moon: 1 }, catalog, prices).price, first.price);
  assert.equal(total({ moon: best.from - 1, mars: 1 }, catalog, prices).price, best.from * best.price);
  const mixed = total({ moon: 1, "moon-coaster": 1 }, catalog, prices);
  assert.deepEqual([mixed.magnets, mixed.coasters, mixed.price], [1, 1, first.price + prices.coaster[0].price]);
  assert.equal(total({}, catalog, prices).price, 0);
});

test("search looks at names, collections and colours", () => {
  assert.ok(search(pieces, collections, "excav").length >= 3);
  assert.deepEqual(search(pieces, collections, "moon coaster").map((p) => p.id), ["moon-coaster"]);
  assert.ok(search(pieces, collections, "", 0).every((p) => p.in === 0));
  assert.equal(search(pieces, collections, "zzz").length, 0);
});

test("the request names each piece, its price and the wish", () => {
  const text = requestText({ orca: 2, "mars-coaster": 1 }, catalog, prices, "my own car");
  assert.match(text, /- 2 × Orca \(orca\) at \$\d+ each/);
  assert.match(text, /Mars coaster/);
  assert.match(text, /Something new: my own car/);
});
