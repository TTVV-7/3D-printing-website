// Fits a Gridfinity grid to a drawer: how many 42 mm cells fit, how the
// baseplate splits into pieces that fit the bed, and the spacers that fill
// the gap to the drawer's walls. Prices from site.config.js `gridfinity`.

export const PITCH = 42;
// A bin's height from the drawer floor: its 7 mm units plus the stacking lip
// (4.4 mm, cut back to 4). The open baseplate it stands in adds nothing.
export const binHeightMm = (units) => units * 7 + 4;
export const PLATE_MM = 4.65;
// Gaps narrower than this a side are left as a little play, not a spacer.
export const MIN_SPACER = 4;

// n cells as near-equal pieces of at most max cells: 13 -> [5, 4, 4].
export function splitCells(n, max) {
  if (n <= 0) return [];
  const k = Math.ceil(n / max);
  const base = Math.floor(n / k);
  return Array.from({ length: k }, (_, i) => base + (i < n % k ? 1 : 0));
}

// A length as near-equal spacers of at most max mm.
function splitLength(mm, max) {
  const k = Math.ceil(mm / max);
  return Array.from({ length: k }, () => Math.round((mm / k) * 10) / 10);
}

// Inside width and depth of the drawer in mm (width across the front).
export function planDrawer(widthMm, depthMm, cfg) {
  const W = Number(widthMm), D = Number(depthMm);
  if (!(W >= PITCH) || !(D >= PITCH)) return null;
  // Half a millimetre of play so the plates drop in.
  const nx = Math.floor((W - 0.5) / PITCH), ny = Math.floor((D - 0.5) / PITCH);
  const sideX = (W - nx * PITCH) / 2, sideY = (D - ny * PITCH) / 2;
  // Plate columns (cells wide) and rows (cells deep); a plate per pair.
  const cols = splitCells(nx, cfg.maxCells), rows = splitCells(ny, cfg.maxCells);
  const plates = [];
  for (const w of cols) for (const d of rows) plates.push([w, d]);
  const spacers = [];
  // Left and right run the drawer's full depth; front and back fit between them.
  const sideW = Math.floor((sideX - 0.25) * 10) / 10, endW = Math.floor((sideY - 0.25) * 10) / 10;
  if (sideW >= MIN_SPACER) for (const len of splitLength(D, cfg.spacerMaxMm)) spacers.push({ len, width: sideW }, { len, width: sideW });
  const between = sideW >= MIN_SPACER ? nx * PITCH : W;
  if (endW >= MIN_SPACER) for (const len of splitLength(between, cfg.spacerMaxMm)) spacers.push({ len, width: endW }, { len, width: endW });
  const cells = nx * ny;
  const price = cells * cfg.perCell + spacers.length * cfg.spacer;
  return { nx, ny, cells, sideX, sideY, cols, rows, plates, spacers, price: Math.round(price * 100) / 100 };
}

// The tallest bin (in 7 mm units) that fits under a drawer's inside height,
// with a few mm to spare so the drawer still closes.
export function maxUnits(heightMm, spare = 3) {
  const h = Number(heightMm);
  if (!(h > 0)) return null;
  return Math.max(0, Math.floor((h - spare - 4) / 7));
}
