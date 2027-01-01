import { estimate } from "../../site.config.js";

export const money = (n) => `$${n.toFixed(2)}`;

// What a simple part costs before any discount, the way the instant estimate
// works it out: filament by weight, printer time, and one setup per file.
export function partPrice(grams, material = "PLA", quality = "Standard 0.20mm") {
  const filament = grams * estimate.materials[material].perGram;
  const hours = grams / estimate.gramsPerHour[quality];
  const machine = hours * estimate.machinePerHour;
  const total = Math.max(estimate.orderMinimum, filament + machine + estimate.setupPerPart);
  return { filament, hours, machine, setup: estimate.setupPerPart, total };
}
