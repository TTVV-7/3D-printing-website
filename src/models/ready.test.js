import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { models } from "./catalog.js";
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
