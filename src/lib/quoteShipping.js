// Shipping for quote requests: flat prices for small parcels anywhere in
// Canada, a quote for anything bigger. Prices in site.config.js
// (quoteShipping); zones are the stickers' (src/stickers/shipping.js).
import { estimate as estimateConfig, quoteShipping as cfg } from "../../site.config.js";
import { zoneOf } from "../stickers/shipping.js";

export { zoneOf };

// What post would bill the packed parts at, in grams. `items` are
// { size: [x, y, z] mm, qty }; `grams` is what they weigh altogether.
export function billedGrams(items, grams) {
  const pad = 2 * cfg.packing.padMm;
  const sides = items.map(({ size }) => [...size].sort((a, b) => b - a));
  // The biggest part with padding round it, or room for all of them with
  // some slack, whichever is more (cm³).
  const biggest = [0, 1, 2].reduce((v, i) => (v * (Math.max(...sides.map((s) => s[i])) + pad)) / 10, 1);
  const all = (items.reduce((v, { size, qty }) => v + size[0] * size[1] * size[2] * Math.max(1, qty), 0) * 1.4) / 1000;
  return Math.max(grams + cfg.packing.boxGrams, (Math.max(biggest, all) / cfg.divisor) * 1000);
}

// { kind, price }: "flat", or "quote" (price null) for more than a small parcel.
export function shippingPrice(items, grams) {
  const billed = billedGrams(items, grams);
  const tier = cfg.tiers.find((t) => billed <= t.upToGrams);
  return tier ? { kind: "flat", price: tier.price } : { kind: "quote", price: null };
}

// The two prices in words, for the form and the shipping guide.
const [light, parcel] = cfg.tiers;
export const shippingWords = `$${light.price} for small light orders like magnets, $${parcel.price} for other small parcels`;

// Without a price for it: its rough weight from its size (mm) and material.
export function guessGrams(size, qty, material) {
  const density = (estimateConfig.materials[material] || estimateConfig.materials[estimateConfig.defaultMaterial]).density;
  return ((size[0] * size[1] * size[2]) / 1000) * density * cfg.solidGuess * qty;
}

// Business days in the mail to `zone`, or null without one.
export const daysTo = (zone) => (zone ? cfg.days[zone.key] : null);
