// Writes dist/_headers for the Cloudflare build: the same cache rules
// vercel.json sets, in the format Cloudflare's static assets read. Written
// into dist only, so the Vercel build never sees it.
import { writeFile } from "node:fs/promises";
import { CATEGORIES, shopCategories } from "../src/models/profile.js";

await writeFile(
  new URL("../dist/_headers", import.meta.url),
  [
    "/work/*",
    "  Cache-Control: public, max-age=604800",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ].join("\n"),
);
console.log("wrote dist/_headers");

// Shop category pages that are off for now go to the shop. Temporary (302), so
// search engines keep the address for when the category is back.
const off = CATEGORIES.filter((c) => !shopCategories.includes(c));
await writeFile(new URL("../dist/_redirects", import.meta.url), off.map((c) => `${c.path} /models/ 302\n`).join(""));
console.log(`wrote dist/_redirects (${off.length})`);
