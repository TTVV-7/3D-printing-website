// Turns a painted Bambu Studio / OrcaSlicer 3MF (every triangle carries its
// filament as a `paint_color` code, which three.js's 3MF loader ignores) into
// a small coloured GLB for the 3D models page:
//
// - each triangle coloured with its filament, from the 3MF's colour group
// - kept in mm; welded per colour, so simplifying keeps every colour border
//   exactly where the printer swaps filament, then Meshopt-compressed
//
// Used by tree-magnet-models.mjs, and on its own for any other painted model:
//
//   node scripts/painted-glb.mjs <in.3mf> <out.glb> [ratio]
//
// which writes it Z-up as printed, turned to stand Y-up in the viewer.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { basename } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { unzipSync, strFromU8 } from "three/examples/jsm/libs/fflate.module.js";

// Bambu Studio / OrcaSlicer per-triangle codes for filaments 1-4 (unsplit).
const PAINT = { "4": 0, "8": 1, "0C": 2, "1C": 3 };

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function parse3mf(buf) {
  const files = unzipSync(new Uint8Array(buf));
  const name = Object.keys(files).find((f) => /^3D\/.*\.model$/i.test(f));
  const xml = strFromU8(files[name]);

  const colours = [...xml.matchAll(/<m:color color="#([0-9A-Fa-f]{6})/g)].map(([, h]) =>
    [0, 2, 4].map((i) => srgbToLinear(parseInt(h.slice(i, i + 2), 16) / 255)));

  const verts = [];
  for (const [, x, y, z] of xml.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)) verts.push(+x, +y, +z);

  const tris = [];
  const paint = [];
  for (const m of xml.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"(?: paint_color="([^"]*)")?/g)) {
    tris.push(+m[1], +m[2], +m[3]);
    const k = PAINT[m[4] ?? "4"];
    if (k === undefined) throw new Error(`unknown paint code ${m[4]}`);
    paint.push(k);
  }
  return { colours, verts, tris, paint };
}

// Smooth normals, shared by every vertex at the same spot whatever its colour,
// so the colour borders don't show up as creases in the shading. The flat back
// is kept apart (its corners get their own vertices), so it stays flat and the
// sharp edge around it stays sharp.
function smoothNormals(doc, prim) {
  const posIn = prim.getAttribute("POSITION").getArray();
  const colIn = prim.getAttribute("COLOR_0").getArray();
  const idx = prim.getIndices().getArray();
  const faceNormal = (i) => {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]].map((v) => v * 3);
    const ux = posIn[b] - posIn[a], uy = posIn[b + 1] - posIn[a + 1], uz = posIn[b + 2] - posIn[a + 2];
    const vx = posIn[c] - posIn[a], vy = posIn[c + 1] - posIn[a + 1], vz = posIn[c + 2] - posIn[a + 2];
    // Its length is twice the face's area, so big faces count for more.
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  const isBack = (n) => n[2] < -0.98 * Math.hypot(n[0], n[1], n[2]);

  // Copy each vertex once per side (front/back) that uses it.
  const remap = new Map();
  const pos = [], col = [], side = [];
  const newIdx = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i += 3) {
    const back = isBack(faceNormal(i)) ? 1 : 0;
    for (let j = 0; j < 3; j++) {
      const v = idx[i + j], k = v * 2 + back;
      if (!remap.has(k)) {
        remap.set(k, pos.length / 3);
        pos.push(posIn[v * 3], posIn[v * 3 + 1], posIn[v * 3 + 2]);
        col.push(colIn[v * 3], colIn[v * 3 + 1], colIn[v * 3 + 2]);
        side.push(back);
      }
      newIdx[i + j] = remap.get(k);
    }
  }

  const count = side.length;
  const spot = new Map();
  const spotOf = new Uint32Array(count);
  for (let v = 0; v < count; v++) {
    const k = `${side[v]}:${pos[v * 3].toFixed(4)},${pos[v * 3 + 1].toFixed(4)},${pos[v * 3 + 2].toFixed(4)}`;
    if (!spot.has(k)) spot.set(k, spot.size);
    spotOf[v] = spot.get(k);
  }
  const sum = new Float32Array(spot.size * 3);
  for (let i = 0; i < idx.length; i += 3) {
    const n = faceNormal(i);
    for (let j = 0; j < 3; j++) {
      const s = spotOf[newIdx[i + j]] * 3;
      sum[s] += n[0]; sum[s + 1] += n[1]; sum[s + 2] += n[2];
    }
  }
  const normal = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    const s = spotOf[v] * 3;
    const len = Math.hypot(sum[s], sum[s + 1], sum[s + 2]) || 1;
    normal.set([sum[s] / len, sum[s + 1] / len, sum[s + 2] / len], v * 3);
  }
  const buffer = doc.getRoot().listBuffers()[0];
  const attr = (array) => doc.createAccessor().setType("VEC3").setArray(array).setBuffer(buffer);
  prim.setAttribute("POSITION", attr(new Float32Array(pos)))
    .setAttribute("COLOR_0", attr(new Float32Array(col)))
    .setAttribute("NORMAL", attr(normal))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(newIdx).setBuffer(buffer));
}

// ratio: share of triangles kept. zUp: the model is Z-up as printed (the
// usual 3MF way); the glTF node gets a quarter turn so it stands Y-up.
export async function build(file, { ratio = 0.15, error = 0.002, zUp = false, name = "model" } = {}) {
  const { colours, verts, tris, paint } = parse3mf(await readFile(file));

  // One vertex per triangle corner, coloured by its triangle; weld() then
  // merges corners that share a position and a colour.
  const n = tris.length;
  const position = new Float32Array(n * 3);
  const colour = new Float32Array(n * 3);
  for (let t = 0; t < n / 3; t++) {
    const c = colours[paint[t]];
    for (let j = 0; j < 3; j++) {
      const i = t * 3 + j, v = tris[i];
      position.set(verts.slice(v * 3, v * 3 + 3), i * 3);
      colour.set(c, i * 3);
    }
  }

  const doc = new Document();
  const buffer = doc.createBuffer();
  const material = doc.createMaterial("matte PLA").setRoughnessFactor(0.75).setMetallicFactor(0);
  const prim = doc.createPrimitive()
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(position).setBuffer(buffer))
    .setAttribute("COLOR_0", doc.createAccessor().setType("VEC3").setArray(colour).setBuffer(buffer))
    .setMaterial(material);
  const mesh = doc.createMesh(name).addPrimitive(prim);
  const node = doc.createNode(name).setMesh(mesh);
  if (zUp) node.setRotation([-Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
  doc.createScene().addChild(node);

  await MeshoptSimplifier.ready;
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: true }),
  );
  smoothNormals(doc, prim);
  const after = prim.getIndices().getCount() / 3;
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  return { glb: await io.writeBinary(doc), before: n / 3, after };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , input, output, ratio = "0.5"] = process.argv;
  if (!input || !output) {
    console.error("usage: node scripts/painted-glb.mjs <in.3mf> <out.glb> [ratio]");
    process.exit(1);
  }
  const { glb, before, after } = await build(input, { ratio: Number(ratio), zUp: true, name: basename(output, ".glb") });
  await writeFile(output, glb);
  console.log(`${output}: ${before} → ${after} triangles, ${(glb.byteLength / 1e6).toFixed(2)} MB`);
}
