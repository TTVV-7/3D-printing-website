// One-colour silhouettes of text and pictures, and how thin their thinnest
// part is. Works on ImageData-like {width, height, data} so it runs (and is
// tested) without a browser.

const solidFlags = (img, threshold) => {
  const { width, height, data } = img;
  const n = width * height;
  let clear = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 250) clear++;
  // A picture with real transparency keeps its opaque parts; a flat one
  // (a photo, a logo on white) keeps its dark parts.
  const transparent = clear > n * 0.02;
  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
    solid[i] = transparent ? (a >= 128 ? 1 : 0) : 0.299 * r + 0.587 * g + 0.114 * b < threshold ? 1 : 0;
  }
  return solid;
};

// White where solid, fully clear elsewhere.
export function toSilhouette(img, { threshold = 128 } = {}) {
  const solid = solidFlags(img, threshold);
  const data = new Uint8ClampedArray(img.width * img.height * 4);
  solid.forEach((s, i) => {
    if (s) data.set([255, 255, 255, 255], i * 4);
  });
  return { width: img.width, height: img.height, data };
}

const isSolid = (img, i) => img.data[i * 4 + 3] >= 128;

export function bounds(img) {
  const { width, height } = img;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isSolid(img, y * width + x)) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Thinnest stroke as a fraction of the solid area's width: twice the 10th
// percentile of distance-to-edge along the ridges (local maxima of a 3-4
// chamfer distance transform). 0 when nothing is solid.
export function thinnest(img) {
  const box = bounds(img);
  if (!box) return 0;
  const { width: w, height: h } = img;
  const BIG = 1e9;
  const d = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = isSolid(img, i) ? BIG : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    }
  }
  const ridge = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = d[y * w + x];
      if (!v) continue;
      let max = true;
      for (let dy = -1; dy <= 1 && max; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy) > v) { max = false; break; }
      if (max) ridge.push(v / 3);
    }
  }
  ridge.sort((a, b) => a - b);
  const p10 = ridge[Math.floor(ridge.length * 0.1)];
  return (2 * p10) / box.w;
}
