import { BufferAttribute, BufferGeometry, Color } from "three";

// A copy of `geometry` (sharing its points) coloured by area.
export function paintedGeometry(geometry, ids, hexFor) {
  const g = new BufferGeometry();
  g.setAttribute("position", geometry.attributes.position);
  const colours = new Float32Array(ids.length * 9);
  const cache = new Map();
  for (let t = 0; t < ids.length; t++) {
    if (!cache.has(ids[t])) cache.set(ids[t], new Color(hexFor(ids[t])));
    const c = cache.get(ids[t]);
    for (let k = 0; k < 3; k++) c.toArray(colours, t * 9 + k * 3);
  }
  g.setAttribute("color", new BufferAttribute(colours, 3));
  return g;
}
