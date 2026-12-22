// Filament stock and printer history for the admin Stats tab
// (cloudflare/shop.js, src/account/Shop.jsx).

// Spools of the same kind are counted together, whichever order they came in.
export const filamentKey = (f) => [f.brand, f.material, f.variety, f.colour].map((s) => String(s || "").trim().toLowerCase()).join("|");

// One row per kind of filament, in grams. `used` and `left` are null until
// it's been counted. Spools bought after a count go straight into `left`.
export function stock(bought, counts) {
  const used = new Map(counts.map((c) => [c.key, c]));
  const kinds = new Map();
  for (const f of bought) {
    const key = filamentKey(f);
    const k = kinds.get(key) || { key, brand: f.brand, material: f.material, variety: f.variety, colour: f.colour, spool: 0, spools: 0, bought: 0 };
    k.spools += f.spools;
    k.bought += f.spools * f.grams;
    k.spool = Math.max(k.spool, f.grams);
    kinds.set(key, k);
  }
  return [...kinds.values()]
    .map((k) => {
      const count = used.get(k.key);
      const gone = count ? Math.min(count.grams, k.bought) : null;
      return { ...k, used: gone, left: count ? k.bought - gone : null, counted: count?.counted || null };
    })
    .sort((a, b) => a.material.localeCompare(b.material) || a.brand.localeCompare(b.brand) || (a.variety || "").localeCompare(b.variety || "") || (a.colour || "").localeCompare(b.colour || ""));
}

// How many printers there were from each date on: [{ date, count }].
export function printerSteps(printers, today) {
  const steps = [];
  for (const date of printers.map((p) => p.arrived).filter((d) => d && d <= today).sort()) {
    if (steps.at(-1)?.date === date) steps.at(-1).count += 1;
    else steps.push({ date, count: (steps.at(-1)?.count || 0) + 1 });
  }
  return steps;
}
