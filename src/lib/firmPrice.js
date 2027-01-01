// The firm price: the same rates as the instant estimate (estimateMath.js),
// but on the grams and hours the real slicer measured (slicer/). The browser
// uses this to show the price and the Worker (cloudflare/firm-price.js) to
// work it out again before the request is saved, so both say the same number.
import { feePerFile, fileColours } from "./colourPrice.js";
import { estimateOrder, usageOf } from "./estimateMath.js";

// The form's fine-detail choice. Flexible filament doesn't go through it.
export const FINE_NOZZLE = "Fine detail 0.2mm nozzle";
export const fitsFineNozzle = (material) => material !== "TPU";

// The form's Quality options, as the slicer's profiles name them. Adaptive
// isn't here: the slicer's command line can't do it, so it stays an estimate.
const PROFILE = {
  "": "standard",
  "Draft 0.28mm": "draft",
  "Standard 0.20mm": "standard",
  "Fine 0.12mm": "fine",
  "Extra fine 0.08mm": "extra-fine",
  [FINE_NOZZLE]: "fine-nozzle",
};

// What the slicer needs to know for these form choices, or null if it can't.
export function sliceOptions({ material, quality }, cfg) {
  const profile = Object.hasOwn(PROFILE, quality || "") ? PROFILE[quality || ""] : null;
  if (!profile || (quality === FINE_NOZZLE && !fitsFineNozzle(material))) return null;
  return { quality: profile, material: Object.hasOwn(cfg.materials, material || "") ? material : cfg.defaultMaterial };
}

export const typeOf = (name) => String(name).toLowerCase().match(/\.(stl|3mf)$/)?.[1] ?? null;

// Prices an order of sliced files. `slices` is the slicer's answers, one per
// file, sliced as if in one colour, and options.picked the colours chosen for
// each in the form (null: as in the file). Returns { price, each, grams, hours, ... }, or null when the total is
// over the limit Tom prices by hand.
export function firmPrice(slices, options, cfg) {
  const quantity = Math.floor(Number(options.quantity) || 1);
  if (!slices.length || quantity < 1 || quantity > 10_000) return null;
  const fees = feePerFile(slices.map((s, i) => fileColours(options.picked?.[i], s)), options.material, cfg);
  const colourFee = fees.reduce((a, b) => a + b, 0);
  const colours = Math.max(...slices.map((s) => s.colours || 1));
  const order = estimateOrder(slices.map((sliced) => ({ sliced })), { ...options, quantity, colourFee }, cfg);
  const price = Math.round(order.total);
  if (!Number.isFinite(price) || price > cfg.firm.maxTotal) return null;
  const each = slices.map((sliced, i) => {
    const u = usageOf({ sliced }, options, cfg);
    return Math.max(1, Math.round(((u.grams * u.perGram + u.hours * cfg.machinePerHour) * quantity + cfg.setupPerPart) * (1 - order.discount))) + fees[i];
  });
  return { ...order, low: price, high: price, price, each, colours };
}

// A sliced price this far from the estimate means one of the two misread the
// file, so a person looks before it's promised.
export function farOff(price, estimate, cfg) {
  return price < estimate * cfg.firm.farLow || price > estimate * cfg.firm.farHigh;
}

// How long to wait for the slicer before keeping the estimate: it answers in
// about 20 s when it has to wake up, then in 4 to 9 s a file.
export const sliceLimitMs = (files) => 45_000 + 10_000 * (files - 1);
