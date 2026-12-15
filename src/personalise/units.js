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

// Triangles (flat position / normal arrays, 9 numbers each) whose face
// normal points along `dir` by at least `minDot`. Decals are projected onto
// these only, so text on the front of a thin tag doesn't show through on the back.
export function facingTriangles(positions, normals, [dx, dy, dz], minDot) {
  const keepP = [], keepN = [];
  for (let t = 0; t < positions.length; t += 9) {
    let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 9; k += 3) {
      nx += normals[t + k];
      ny += normals[t + k + 1];
      nz += normals[t + k + 2];
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    if ((nx * dx + ny * dy + nz * dz) / len < minDot) continue;
    for (let k = 0; k < 9; k++) {
      keepP.push(positions[t + k]);
      keepN.push(normals[t + k]);
    }
  }
  return { positions: keepP, normals: keepN };
}
