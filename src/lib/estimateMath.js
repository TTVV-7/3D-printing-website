// The quote form's price maths for one part, from its measurements: kept
// apart from meshEstimate.js (which needs three.js to read model files) so
// the price chat on the server (cloudflare/price-chat.js) prices the same way.

// Grams and hours for one copy of one part.
export function partUsage(m, { material, quality }, cfg) {
  const mat = cfg.materials[material] || cfg.materials[cfg.defaultMaterial];
  const shell = Math.min(m.volume, m.area * cfg.wallMm);
  const printed = (shell + (m.volume - shell) * cfg.infill) * cfg.waste; // mm³
  const grams = (printed / 1000) * mat.density;
  const rate = cfg.gramsPerHour[quality] ?? cfg.gramsPerHour[""];
  // A little fixed time per part for heating, homing and first layer.
  const hours = grams / rate + 0.15;
  return { grams, hours, perGram: mat.perGram };
}

// The same from the real slicer's answer ({ grams, hours } for one print of the
// file), at the same rates, plus the same fixed time for heating and homing.
export function usageOf({ measure, sliced }, options, cfg) {
  if (!sliced) return partUsage(measure, options, cfg);
  const mat = cfg.materials[options.material] || cfg.materials[cfg.defaultMaterial];
  return { grams: sliced.grams, hours: sliced.hours + 0.15, perGram: mat.perGram };
}

// Price range for one part on its own, all copies, setup included. The order
// minimum applies to the whole order only, so it isn't in here.
export function partEstimate(m, options, cfg) {
  const quantity = Math.max(1, Number(options.quantity) || 1);
  const off = cfg.bulk.find((b) => quantity >= b.min)?.off ?? 0;
  const u = partUsage(m, options, cfg);
  const each = u.grams * u.perGram + u.hours * cfg.machinePerHour;
  const total = (each * quantity + cfg.setupPerPart) * (1 - off);
  const round1 = (n) => Math.round(n * 10) / 10;
  return {
    grams: round1(u.grams * quantity),
    hours: round1(u.hours * quantity),
    low: Math.max(1, Math.floor(total * cfg.low)),
    high: Math.max(1, Math.ceil(total * cfg.high)),
  };
}

// Prices a whole order: `parts` is [{ measure }] or, once the
// slicer has been over a file, [{ sliced }] (see usageOf). Options are the form's
// material / quality / quantity, plus how many `colours` it's in. Returns
// totals for the order.
export function estimateOrder(parts, options, cfg) {
  const quantity = Math.max(1, Number(options.quantity) || 1);
  const discount = cfg.bulk.find((b) => quantity >= b.min)?.off ?? 0;

  // Per-copy cost of one set of parts, plus setup once per file.
  let gramsEach = 0, hoursEach = 0, filamentEach = 0, timeEach = 0, setup = 0;
  for (const part of parts) {
    const u = usageOf(part, options, cfg);
    gramsEach += u.grams;
    hoursEach += u.hours;
    filamentEach += u.grams * u.perGram;
    timeEach += u.hours * cfg.machinePerHour;
    setup += cfg.setupPerPart;
  }
  const costFor = (q) => {
    const off = cfg.bulk.find((b) => q >= b.min)?.off ?? 0;
    return ((filamentEach + timeEach) * q + setup) * (1 - off);
  };

  const raw = costFor(quantity);
  const base = Math.max(cfg.orderMinimum, raw);
  // A flat fee on top of all that, so an extra colour always adds the same.
  const colours = Math.max(1, Number(options.colours) || 1);
  const colourFee = (colours - 1) * cfg.perExtraColour;
  const total = base + colourFee;

  // Under the minimum the customer is paying for unused capacity: find how
  // many copies the same price would cover (capped so it stays sensible).
  let sameCopies = quantity;
  while (sameCopies < 20 && costFor(sameCopies + 1) <= cfg.orderMinimum) sameCopies += 1;

  const grams = gramsEach * quantity, hours = hoursEach * quantity;
  const filamentCost = filamentEach * quantity, timeCost = timeEach * quantity;
  return {
    quantity,
    discount,
    belowMinimum: raw < cfg.orderMinimum,
    sameCopies,
    grams,
    hours,
    filamentCost,
    timeCost,
    colours,
    colourFee,
    total,
    // At the minimum the price is simply the minimum, no range.
    low: colourFee + (raw < cfg.orderMinimum ? cfg.orderMinimum : Math.max(cfg.orderMinimum, Math.floor(base * cfg.low))),
    high: colourFee + (raw < cfg.orderMinimum ? cfg.orderMinimum : Math.max(cfg.orderMinimum, Math.ceil(base * cfg.high))),
  };
}
