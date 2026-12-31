// The browser's side of free painting (freehand.js): turns paint steps into
// what the preview shows and the coloured file holds.
import { UNITS, painter, cutToPaint } from "./freehand.js";

const SIDE = 1024;
const EDGE = 0.4; // mm: how finely the paint is followed, about one line of plastic

function mask(path, line) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.scale(SIDE / UNITS, SIDE / UNITS);
  const shape = new Path2D(path);
  if (line) {
    ctx.lineWidth = line;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.stroke(shape);
  } else ctx.fill(shape);
  const { data } = ctx.getImageData(0, 0, SIDE, SIDE);
  return Uint8Array.from({ length: SIDE * SIDE }, (_, i) => (data[i * 4 + 3] > 127 ? 1 : 0));
}

let made = 0;
// `scale` is mm per unit of the model, `areas` of a step are findAreas' ids.
// Returns { base, steps, scale, colours, cut, id }: `colours` are the ones that
// show, in filament order, and `cut` has cutToPaint's answer for each geometry.
export function freePaint(geometries, areas, { base, steps, scale }) {
  const positions = geometries.map((g) => g.attributes.position.array);
  const colours = [...new Set([base, ...steps.map((s) => s.colour)])];
  const paint = painter({ base, steps, positions, mask, scale });
  const cut = positions.map((position, i) => cutToPaint({ position, areaOf: (t) => areas.ids[i][t], paint, colours, edge: EDGE, scale }));
  const shows = new Set();
  for (const { c } of cut) for (const n of c) shows.add(colours[n]);
  if (shows.size < colours.length) {
    // Paint that ended up under other paint: without it the rest looks the same.
    const left = steps.filter((s) => shows.has(s.colour));
    return freePaint(geometries, areas, { base: shows.has(base) ? base : colours.find((k) => shows.has(k)), steps: left, scale });
  }
  return { base, steps, scale, colours, cut, id: ++made };
}
