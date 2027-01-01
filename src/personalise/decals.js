// Decals for personalise items, built in the model file's own coordinates
// (Z up) so any scene that shows the part can carry them as children of the
// part: the editor (EditorScene.js) and the small estimate preview
// (PreviewScene.js).
import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Object3D, Vector3, Color,
  CanvasTexture, SRGBColorSpace,
} from "three";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";
import { decalSize, facingTriangles } from "./units.js";

// Above this many triangles, decals are cut from just the nearby ones.
const NEARBY_FROM = 50000;

// All of the part's geometries as one non-indexed geometry with face normals.
export function mergeParts(geometries) {
  let count = 0;
  const parts = geometries.map((g) => {
    const p = g.index ? g.toNonIndexed() : g;
    count += p.getAttribute("position").count;
    return p;
  });
  const pos = new Float32Array(count * 3);
  let at = 0;
  for (const p of parts) {
    const a = p.getAttribute("position");
    for (let i = 0; i < a.count; i++, at++) pos.set([a.getX(i), a.getY(i), a.getZ(i)], at * 3);
    if (p !== geometries[parts.indexOf(p)]) p.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute("position", new Float32BufferAttribute(pos, 3));
  merged.computeVertexNormals();
  return merged;
}

// Triangles of `geometry` within `radius` of `centre` (all in mesh-local units).
function nearby(geometry, centre, radius) {
  const pos = geometry.getAttribute("position");
  const nor = geometry.getAttribute("normal");
  const r2 = radius * radius;
  const keepP = [], keepN = [];
  const v = new Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    let near = false;
    for (let k = 0; k < 3 && !near; k++) if (v.fromBufferAttribute(pos, t + k).distanceToSquared(centre) < r2) near = true;
    if (!near) continue;
    for (let k = 0; k < 3; k++) {
      keepP.push(pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k));
      keepN.push(nor.getX(t + k), nor.getY(t + k), nor.getZ(t + k));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(keepP, 3));
  g.setAttribute("normal", new Float32BufferAttribute(keepN, 3));
  return g;
}

// Emboss artwork: the shape in white over a soft dark rim offset down and
// right, so a raised item reads as raised even in the part's own colour.
// Cached per artwork canvas.
const embossCache = new WeakMap();
export function embossed(art) {
  if (embossCache.has(art)) return embossCache.get(art);
  const o = Math.max(2, Math.round(Math.max(art.width, art.height) * 0.025));
  const c = document.createElement("canvas");
  c.width = art.width + o;
  c.height = art.height + o;
  const ctx = c.getContext("2d");
  ctx.drawImage(art, o, o);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "rgba(40, 40, 40, 0.85)";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(art, 0, 0);
  embossCache.set(art, c);
  return c;
}

// The decal's geometry for `item` on the merged part, in file coordinates,
// or null if the item isn't placed. Only faces turned toward the item (and,
// on big parts, only nearby ones) are used, so it never shows through on the
// far side.
const helper = new Object3D();
export function decalGeometry(merged, item, scale) {
  if (!item.point || !item.normal) return null;
  const p = new Vector3(...item.point);
  const n = new Vector3(...item.normal);
  helper.position.copy(p);
  // Text reads upright from the front: Z is up, and on a top or bottom face
  // "up" is toward the back.
  helper.up.set(0, 0, 1);
  if (Math.abs(n.z) > 0.99) helper.up.set(0, 1, 0);
  helper.lookAt(p.clone().add(n));
  helper.rotateZ((-item.rotationDeg * Math.PI) / 180);
  const [w, h, d] = decalSize(item, scale);
  const source = merged.getAttribute("position").count / 3 > NEARBY_FROM ? nearby(merged, p, Math.hypot(w, h, d)) : merged;
  const facing = facingTriangles(source.getAttribute("position").array, source.getAttribute("normal").array, item.normal, 0.2);
  if (source !== merged) source.dispose();
  const near = new BufferGeometry();
  near.setAttribute("position", new Float32BufferAttribute(facing.positions, 3));
  near.setAttribute("normal", new Float32BufferAttribute(facing.normals, 3));
  const geometry = new DecalGeometry(new Mesh(near), p, helper.rotation, new Vector3(w, h, d));
  near.dispose();
  return geometry;
}

// The picture a decal shows: the artwork, or for Emboss its raised-rim version.
export const decalImage = (item, art) => (item.finish === "emboss" ? embossed(art.canvas) : art.canvas);

export function decalTexture(image) {
  const t = new CanvasTexture(image);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Emboss: the part's own colour with bump shading, so it reads as raised.
// Colour: flat in its filament colour, not washed out by tone mapping.
export function decalMaterial(item, texture, hex, partHex) {
  const emboss = item.finish === "emboss";
  const dark = new Color(partHex).getHSL({}).l < 0.25;
  const colour = emboss ? new Color(partHex).offsetHSL(0, 0, dark ? 0.1 : -0.04) : new Color(hex);
  return new MeshStandardMaterial({
    map: texture, color: colour, transparent: true, alphaTest: 0.4, depthWrite: false,
    roughness: emboss ? 0.45 : 0.7, metalness: 0,
    bumpMap: emboss ? texture : null, bumpScale: emboss ? 12 : 0,
    toneMapped: emboss,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
}
