// A ballpark price for the design as it stands, from the same maths and
// numbers as the quote form's instant estimate (src/lib/estimateMath.js,
// site.config.js `estimate`): every part's filament and print time, and the
// setup once, as the design goes in as one file. Extra colours aren't
// counted: each adds perExtraColour to the order, which the firm price includes.

import { partUsage } from "../../lib/estimateMath.js";
import { estimate as CFG } from "../../../site.config.js";

export const MATERIALS = Object.keys(CFG.materials);

// bodies: [{ volume, area }] (the built bodies shown). Null for nothing to price.
export function designPrice(bodies, { material = CFG.defaultMaterial, quantity = 1 } = {}, cfg = CFG) {
  const parts = bodies.filter((b) => b && !b.empty && b.volume > 0);
  if (!parts.length) return null;
  const q = Math.max(1, Math.round(quantity) || 1);
  let grams = 0, hours = 0, each = 0;
  for (const b of parts) {
    const u = partUsage({ volume: b.volume, area: b.area }, { material, quality: "" }, cfg);
    grams += u.grams;
    hours += u.hours;
    each += u.grams * u.perGram + u.hours * cfg.machinePerHour;
  }
  const off = cfg.bulk.find((b) => q >= b.min)?.off ?? 0;
  const raw = (each * q + cfg.setupPerPart) * (1 - off);
  const atMinimum = raw < cfg.orderMinimum;
  const total = Math.max(cfg.orderMinimum, raw);
  return {
    grams: grams * q,
    hours: hours * q,
    atMinimum,
    low: atMinimum ? cfg.orderMinimum : Math.max(cfg.orderMinimum, Math.floor(total * cfg.low)),
    high: atMinimum ? cfg.orderMinimum : Math.max(cfg.orderMinimum, Math.ceil(total * cfg.high)),
  };
}

export function priceText(p) {
  if (!p) return "";
  return p.low === p.high ? `$${p.low}` : `$${p.low}–${p.high}`;
}
