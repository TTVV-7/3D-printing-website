// Artwork for personalise items, as white-on-clear canvases the 3D editor
// uses as decal masks: text in the sticker maker's fonts, and pictures turned
// into one-colour silhouettes.
import { FONTS } from "../stickers/fonts.js";
import { toSilhouette, bounds, thinnest } from "./mask.js";
import { withTimeout } from "./model.js";

const MAX_SIDE = 1024;

let fontsLoading = null;
// The editor's fonts come from Google Fonts, only once someone opens it.
export function ensureFonts() {
  if (!fontsLoading) {
    const families = FONTS.map((f) => `family=${f.family.replace(/ /g, "+")}${f.weight !== 400 ? `:wght@${f.weight}` : ""}`);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
    document.head.appendChild(link);
    fontsLoading = new Promise((resolve) => {
      link.onload = resolve;
      link.onerror = resolve; // falls back to the browser's own fonts
    }).then(() => Promise.all(FONTS.map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`).catch(() => {}))));
    // A stalled font request shouldn't keep text from showing: after 4 s the
    // browser's own fonts stand in until the real ones arrive.
    fontsLoading = withTimeout(fontsLoading, 4000);
  }
  return fontsLoading;
}

function canvasOf(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// The silhouette cropped to its solid area, plus its shape numbers.
function finish(imageData) {
  const s = toSilhouette(imageData);
  const box = bounds(s);
  if (!box) return { canvas: canvasOf(1, 1), aspect: 1, thinnest: 0, empty: true };
  const full = canvasOf(s.width, s.height);
  full.getContext("2d").putImageData(new ImageData(s.data, s.width, s.height), 0, 0);
  const pad = 2;
  const out = canvasOf(box.w + pad * 2, box.h + pad * 2);
  out.getContext("2d").drawImage(full, box.x, box.y, box.w, box.h, pad, pad, box.w, box.h);
  return { canvas: out, aspect: box.h / box.w, thinnest: thinnest(s), empty: false };
}

export function textArt(text, family) {
  const font = FONTS.find((f) => f.family === family) || FONTS[0];
  const size = 200;
  const css = `${font.weight} ${size}px "${font.family}"`;
  const probe = canvasOf(1, 1).getContext("2d");
  probe.font = css;
  const w = probe.measureText(text).width + size;
  const c = canvasOf(w, size * 1.8);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.font = css;
  ctx.fillStyle = "#000";
  ctx.textBaseline = "middle";
  ctx.fillText(text, size / 2, c.height / 2);
  return finish(ctx.getImageData(0, 0, c.width, c.height));
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't open that picture"));
    img.src = url;
  });
}

// The picture drawn at most MAX_SIDE on its longer side (SVGs at MAX_SIDE wide).
function rasterise(img) {
  const iw = img.naturalWidth || MAX_SIDE, ih = img.naturalHeight || MAX_SIDE;
  const k = Math.min(1, MAX_SIDE / Math.max(iw, ih)) || 1;
  const svgK = !img.naturalWidth ? 1 : k;
  const c = canvasOf(iw * svgK, ih * svgK);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}

function pixels(canvas) {
  return canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);
}

function hasTransparency({ data }) {
  let clear = 0;
  const n = data.length / 4;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 250) clear++;
  return clear > n * 0.02;
}

// A logo on a plain light background: most of the edge is near white.
function lightBorder({ width, height, data }) {
  let light = 0, total = 0;
  const check = (x, y) => {
    const i = (y * width + x) * 4;
    total++;
    if (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] > 200) light++;
  };
  for (let x = 0; x < width; x++) check(x, 0), check(x, height - 1);
  for (let y = 0; y < height; y++) check(0, y), check(width - 1, y);
  return light > total * 0.9;
}

export async function imageArt(file) {
  const raster = rasterise(await loadImage(file));
  const px = pixels(raster);
  if (hasTransparency(px) || lightBorder(px)) return { ...finish(px), note: null };
  try {
    const { removeBackground } = await import("../stickers/cutout.js");
    const cut = await removeBackground(raster);
    return { ...finish(pixels(cut)), note: null };
  } catch (err) {
    console.warn("background removal skipped:", err);
    return { ...finish(px), note: "Couldn't separate the background, so dark areas are used" };
  }
}
