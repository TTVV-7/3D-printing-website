// What colours add to an order: black and white are free, and every other colour
// is a flat `perColour` (site.config.js `estimate`), once per order, however many
// copies or files. A colour is a key from `personalise.filaments` or a hex code
// ("#ff88aa"); "" means any colour will do, which is free too.
import { estimate, personalise } from "../../site.config.js";

const HEX = /^#[0-9a-f]{6}/i;
// Red picked here and the same red in a file are one colour.
const plain = (key) => (HEX.test(key) ? key.slice(0, 7) : [...personalise.filaments, ...(personalise.moreFilaments ?? [])].find((f) => f.key === key)?.hex ?? key).toLowerCase();

export function isFree(key) {
  if (!key || key === "black" || key === "white") return true;
  const hex = plain(key);
  if (!HEX.test(hex)) return false;
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...rgb) <= 0x38 || Math.min(...rgb) >= 0xe8;
}

const paid = (keys) => [...new Set(keys.filter((k) => !isFree(k)).map(plain))];

export const colourFee = (keys, cfg = estimate) => paid(keys).length * cfg.perColour;

// The colours one file prints in: what was picked in the form, or, when nothing
// was (null), what the slicer found in the file. A file that uses several
// without saying which counts as black or white plus the rest.
export const fileColours = (picked, sliced) =>
  picked ?? (sliced?.colours > 1 ? Array.from({ length: sliced.colours }, (_, i) => sliced.filaments?.[i] || (i ? `colour ${i + 1}` : "")) : []);

// The fee split over files ([[keys], ...]): a colour is paid for by the first
// file that uses it.
export function feePerFile(files, cfg = estimate) {
  const seen = new Set();
  return files.map((keys) => {
    const fresh = paid(keys).filter((k) => !seen.has(k));
    fresh.forEach((k) => seen.add(k));
    return fresh.length * cfg.perColour;
  });
}
