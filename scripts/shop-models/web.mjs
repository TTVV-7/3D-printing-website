// The shop's web copies of the ready-to-print models:
//
//   node scripts/shop-models/web.mjs <build.py out dir> [id ...]
//
// Writes public/models/ready/<id>.glb: one mesh per colour, its material named
// after the colour slot so the viewer can recolour it, simplified to about
// 0.05 mm and Meshopt-compressed. Y-up, in mm.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { unzipSync } from "three/examples/jsm/libs/fflate.module.js";

const [dir, ...only] = process.argv.slice(2);
const OUT = new URL("../../public/models/ready/", import.meta.url);
await mkdir(OUT, { recursive: true });
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

// One .npy array: floats, ints or fixed-width strings.
function npy(bytes) {
  const buf = bytes.slice().buffer;
  const n = new DataView(buf).getUint16(8, true);
  const head = new TextDecoder().decode(new Uint8Array(buf, 10, n));
  const type = head.match(/'descr': '([^']+)'/)[1];
  const data = buf.slice(10 + n);
  if (type === "<f4") return new Float32Array(data);
  if (type === "<i4") return new Int32Array(data);
  const w = Number(type.slice(2)); // <U7: UTF-32 text
  const c = new Uint32Array(data);
  return Array.from({ length: c.length / w }, (_, i) => String.fromCodePoint(...c.slice(i * w, i * w + w)).replace(/\0+$/, ""));
}

const linear = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

// Smooth shading that keeps edges sharper than `deg` crisp: each corner
// averages the faces round its vertex that lean less than that from its own.
function creased(pos, idx, deg) {
  const nf = idx.length / 3, min = Math.cos((deg * Math.PI) / 180);
  const N = new Float32Array(nf * 3), A = new Float32Array(nf);
  const around = new Map();
  for (let f = 0; f < nf; f++) {
    const [a, b, c] = [0, 1, 2].map((k) => idx[f * 3 + k] * 3);
    const u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    A[f] = Math.hypot(...n);
    for (let k = 0; k < 3; k++) {
      N[f * 3 + k] = n[k] / (A[f] || 1);
      const i = idx[f * 3 + k];
      if (!around.has(i)) around.set(i, []);
      around.get(i).push(f);
    }
  }
  const P = [], Q = [], I = new Uint32Array(idx.length), seen = new Map();
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const i = idx[f * 3 + k];
    let x = 0, y = 0, z = 0;
    for (const g of around.get(i)) {
      if (N[f * 3] * N[g * 3] + N[f * 3 + 1] * N[g * 3 + 1] + N[f * 3 + 2] * N[g * 3 + 2] < min) continue;
      x += N[g * 3] * A[g]; y += N[g * 3 + 1] * A[g]; z += N[g * 3 + 2] * A[g];
    }
    const l = Math.hypot(x, y, z) || 1;
    const n = [x / l, y / l, z / l];
    const key = `${i},${n.map((c) => Math.round(c * 60)).join()}`;
    if (!seen.has(key)) {
      seen.set(key, P.length / 3);
      P.push(pos[i * 3], pos[i * 3 + 2], -pos[i * 3 + 1]); // Z-up to Y-up
      Q.push(n[0], n[2], -n[1]);
    }
    I[f * 3 + k] = seen.get(key);
  }
  return { P: new Float32Array(P), Q: new Float32Array(Q), I };
}

for (const file of (await readdir(dir)).filter((f) => f.endsWith(".npz")).sort()) {
  const id = basename(file, ".npz");
  if (only.length && !only.includes(id)) continue;
  const info = JSON.parse(await readFile(join(dir, `${id}.json`), "utf8"));
  const z = Object.fromEntries(Object.entries(unzipSync(new Uint8Array(await readFile(join(dir, file))))).map(([k, v]) => [k.replace(/\.npy$/, ""), npy(v)]));
  const doc = new Document().setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
  const buffer = doc.createBuffer();
  const scene = doc.createScene();
  let before = 0, after = 0;
  z.slots.forEach((slot, i) => {
    const pos = z[`v${i}`], idx = new Uint32Array(z[`f${i}`]);
    // To about 0.05 mm; a very busy surface (knitting) gives up a little more.
    const thin = (count, mm) => MeshoptSimplifier.simplify(idx, pos, 3, Math.min(count, idx.length), mm, ["ErrorAbsolute"])[0];
    let out = thin(3000, 0.06);
    if (out.length > 150000) out = thin(150000, 0.4);
    before += idx.length / 3; after += out.length / 3;
    const { P, Q, I } = creased(pos, out, info.view?.flat ? 1 : 32);
    const attr = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buffer);
    const material = doc.createMaterial(slot).setBaseColorFactor([...linear(z.hexes[i]), 1]).setRoughnessFactor(0.6).setMetallicFactor(0);
    const prim = doc.createPrimitive().setAttribute("POSITION", attr(P, "VEC3")).setAttribute("NORMAL", attr(Q, "VEC3")).setIndices(attr(I, "SCALAR")).setMaterial(material);
    scene.addChild(doc.createNode(slot).setMesh(doc.createMesh(slot).addPrimitive(prim)));
  });
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  const glb = await io.writeBinary(doc);
  await writeFile(new URL(`${id}.glb`, OUT), glb);
  console.log(`${id}: ${before} -> ${after} triangles, ${(glb.byteLength / 1e6).toFixed(2)} MB`);
}
