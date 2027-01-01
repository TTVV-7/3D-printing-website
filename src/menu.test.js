import test from "node:test";
import assert from "node:assert/strict";
import { menu, top } from "./menu.js";
import { profile } from "./models/profile.js";
import { contentPages } from "./content/pages.js";
import { areaKeys, areaPath } from "./area/areas.js";

const pages = new Set([
  "/models/", "/custom/", "/gallery/", "/design/", "/gridfinity/", "/guides/", "/work/",
  ...profile.map((m) => `/models/${m.id}/`),
  ...contentPages.map((p) => p.path),
  ...areaKeys.map(areaPath),
]);
const home = new Set(["about", "reviews", "materials"]);
const all = [...top.map((l) => l.href), ...menu.flatMap((g) => [g.href, ...g.links.map((l) => l.href)])].filter(Boolean);

test("every menu link goes to a real page", () => {
  for (const href of all) {
    if (href.startsWith("https://")) continue;
    if (href.startsWith("/#")) assert.ok(home.has(href.slice(2)), href);
    else assert.ok(pages.has(href.split(/[?#]/)[0]), href);
  }
});

test("every guide and project page is in the menu", () => {
  for (const p of contentPages) assert.ok(all.includes(p.path), p.path);
});
