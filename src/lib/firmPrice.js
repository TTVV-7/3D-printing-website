// The firm price: the same rates as the instant estimate (estimateMath.js),
// but on the grams and hours the real slicer measured (slicer/). The browser
// uses this to show the price and the Worker (cloudflare/firm-price.js) to
// work it out again before the request is saved, so both say the same number.
import { estimateOrder, usageOf } from "./estimateMath.js";

// The form's Quality options, as the slicer's profiles name them. Adaptive
// isn't here: the slicer's command line can't do it, so it stays an estimate.
const PROFILE = {
  "": "standard",
  "Draft 0.28mm": "draft",
  "Standard 0.20mm": "standard",
  "Fine 0.12mm": "fine",
  "Extra fine 0.08mm": "extra-fine",
};

// What the slicer needs to know for these form choices, or null if it can't.
export function sliceOptions({ material, quality }, cfg) {
  const profile = Object.hasOwn(PROFILE, quality || "") ? PROFILE[quality || ""] : null;
  if (!profile) return null;
  return { quality: profile, material: Object.hasOwn(cfg.materials, material || "") ? material : cfg.defaultMaterial };
}

export const typeOf = (name) => String(name).toLowerCase().match(/\.(stl|3mf)$/)?.[1] ?? null;

// Prices an order of sliced files. `slices` is [{ grams, hours, colours }],
// one per file, sliced as if in one colour. The file with the most colours sets
// the order's colour fee. Returns { price, each, grams, hours, ... }, or null when the total is
// over the limit Tom prices by hand.
export function firmPrice(slices, options, cfg) {
  const quantity = Math.floor(Number(options.quantity) || 1);
  if (!slices.length || quantity < 1 || quantity > 10_000) return null;
  const counts = slices.map((s) => s.colours || 1);
  const colours = Math.max(...counts);
  const order = estimateOrder(slices.map((sliced) => ({ sliced })), { ...options, quantity, colours }, cfg);
  const price = Math.round(order.total);
  if (!Number.isFinite(price) || price > cfg.firm.maxTotal) return null;
  const each = slices.map((sliced, i) => {
    const u = usageOf({ sliced }, options, cfg);
    return Math.max(1, Math.round(((u.grams * u.perGram + u.hours * cfg.machinePerHour) * quantity + cfg.setupPerPart) * (1 - order.discount))) + (i === counts.indexOf(colours) ? order.colourFee : 0);
  });
  return { ...order, low: price, high: price, price, each };
}

// A sliced price this far from the estimate means one of the two misread the
// file, so a person looks before it's promised.
export function farOff(price, estimate, cfg) {
  return price < estimate * cfg.firm.farLow || price > estimate * cfg.firm.farHigh;
}
