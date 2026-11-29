// Item sizes are in mm; a part read as inches is drawn in its file's units,
// so the editor divides by this scale.
export const modelScale = (inches) => (inches ? 25.4 : 1);

// [width, height, depth] of an item's decal box in file units. Depth matches
// the larger side so the projection reaches round curved surfaces.
export function decalSize(item, scale) {
  const w = item.widthMm / scale;
  const h = w * item.aspect;
  return [w, h, Math.max(w, h)];
}
