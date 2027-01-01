import { CATEGORIES, profile } from "./profile.js";

// The shop on the home page, read from the shop's own list (profile.js), so a
// new model, price or category there shows up here too. The older of two
// near-identical key holders stays on the shop page.
const NOT_HERE = new Set(["keyholders-bucket"]);
const PER_SHELF = 4;

export const shelves = CATEGORIES.map((c) => {
  const all = profile.filter((m) => m.show && m.collection === c.name);
  return { ...c, count: all.length, items: all.filter((m) => m.preview && !NOT_HERE.has(m.id)).slice(0, PER_SHELF) };
}).filter((s) => s.items.length);
