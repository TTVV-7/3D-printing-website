import { BufferAttribute, BufferGeometry, Color } from "three";
import { areaColour, hexOf, isFree } from "./palette.js";

// A copy of `geometry` (sharing its points) coloured by area. Without `ids`
// it's all area 0.
export function paintedGeometry(geometry, ids, hexFor) {
  const g = new BufferGeometry();
  g.setAttribute("position", geometry.attributes.position);
  const n = geometry.attributes.position.count / 3;
  const colours = new Float32Array(n * 9);
  const cache = new Map();
  for (let t = 0; t < n; t++) {
    const id = ids?.[t] ?? 0;
    if (!cache.has(id)) cache.set(id, new Color(hexFor(id)));
    const c = cache.get(id);
    for (let k = 0; k < 3; k++) c.toArray(colours, t * 9 + k * 3);
  }
  g.setAttribute("color", new BufferAttribute(colours, 3));
  return g;
}

// The coloured shapes for what paintOf() returned.
export const paintedShapes = (geometries, paint) =>
  geometries.map((g, i) => {
    const cut = paint.cut?.[i];
    if (!cut) return paintedGeometry(g, paint.ids?.[i], paint.hexFor);
    return paintedGeometry({ attributes: { position: new BufferAttribute(cut.p, 3) } }, cut.c, paint.hexFor);
  });

// What the preview needs to show a model's chosen colours, or null for none.
export function paintOf(value, areas) {
  if (value && isFree(value)) return { cut: value.free.cut, hexFor: (n) => hexOf(value.free.colours[n]) };
  if (!value || (!value.base && !Object.keys(value.areas).length)) return null;
  return { ids: value.mode === "one" ? null : areas?.ids, hexFor: (id) => hexOf(areaColour(value, id)) };
}
