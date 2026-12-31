import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { contentPages, pageFor } from "./pages.js";
import { customPages } from "./customPages.js";
import { moreGuides } from "./moreGuides.js";

test("each page has its own address, title, heading and description", () => {
  for (const key of ["path", "title", "h1", "description"]) {
    assert.equal(new Set(contentPages.map((p) => p[key])).size, contentPages.length, key);
  }
});

test("related pages exist", () => {
  for (const p of contentPages) for (const r of p.related || []) assert.ok(pageFor(r) && r !== p.path, `${p.path} -> ${r}`);
});

test("photos exist, and none is dropped for a wrong name", () => {
  for (const p of [...customPages, ...moreGuides]) assert.equal(pageFor(p.path).photos.length, p.photos.length, p.path);
  for (const p of contentPages) for (const f of [...p.photos.map((x) => x.photo), p.image].filter(Boolean)) assert.ok(existsSync(new URL(`../../public${f}`, import.meta.url)), f);
});
