import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { models } from "./catalog.js";
import { CATEGORIES, IN_SHOP, inShop, profile } from "./profile.js";
import { COLLECTION_NOTES, FILAMENTS, ready } from "./ready.js";

const inPublic = (p) => new URL(`../../public${p}`, import.meta.url);

test("every ready-to-print model has its files, a price and real filament colours", () => {
  assert.ok(ready.length > 0);
  for (const m of ready) {
    assert.ok(existsSync(inPublic(m.file)), m.file);
    assert.ok(existsSync(inPublic(m.preview)), m.preview);
    assert.ok(m.price >= 10, `${m.id} is under the $10 minimum`);
    assert.ok(COLLECTION_NOTES[m.collection], m.collection);
    // The printers hold four colours.
    assert.ok(m.colours.length >= 1 && m.colours.length <= 4, m.id);
    for (const c of m.colours) assert.ok(FILAMENTS[c.colour], `${m.id}: ${c.colour}`);
  }
});

test("model ids are unique, since each is a page address", () => {
  const ids = models.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every model in the shop has its photos, a MakerWorld page and a collection", () => {
  assert.ok(inShop.length > 0);
  assert.equal(inShop.length, IN_SHOP.length, "an id in IN_SHOP isn't in profile.js");
  for (const m of profile) {
    assert.ok(m.photos.length > 0, m.id);
    assert.ok(CATEGORIES.some((c) => c.name === m.collection), m.id);
    for (const p of m.photos) assert.ok(existsSync(inPublic(p)), p);
    assert.ok(Number.isInteger(m.makerworld), m.id);
    assert.ok(m.collection && m.about, m.id);
    assert.ok(m.price === undefined || m.price >= 10, `${m.id} is under the $10 minimum`);
    // A bigger pack costs more in all and, if it's more of the same, less each.
    for (const [i, p] of (m.packs || []).entries()) {
      const last = m.packs[i - 1];
      if (last) assert.ok(p.price > last.price && (!p.count || p.price / p.count < last.price / last.count), `${m.id}: ${p.name}`);
    }
  }
});
