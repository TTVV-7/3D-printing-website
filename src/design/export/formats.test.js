import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { strFromU8, unzipSync } from "three/examples/jsm/libs/fflate.module.js";
import { createEvaluator, meshesOf } from "../kernel/evaluate.js";
import { addFeature, emptyDoc, setBody } from "../model/doc.js";
import { DESIGN_ENTRY, designBytes, fileSlug, readDesignBytes, to3mf, toStl } from "./formats.js";

const wasm = await Module();
wasm.setup();

// Two boxes: a 20 mm cube in red and a 10 x 10 x 5 block in blue beside it.
function twoBoxes() {
  let doc = emptyDoc("Two blocks");
  [doc] = addFeature(doc, { type: "box", size: [20, 20, 20], at: { o: [0, 0, 0], n: [0, 0, 1] }, mode: "new" });
  [doc] = addFeature(doc, { type: "box", size: [10, 10, 5], at: { o: [30, 0, 0], n: [0, 0, 1] }, mode: "new" });
  doc = setBody(setBody(doc, "b1", { colour: "red" }), "b2", { colour: "blue" });
  const evaluator = createEvaluator(wasm);
  const meshes = meshesOf(evaluator.build(doc));
  evaluator.dispose();
  return { doc, meshes };
}

// The volume a mesh encloses, from its triangles.
function volumeOf(p, t) {
  let v = 0;
  for (let i = 0; i < t.length; i += 3) {
    const a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2];
    v += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
  }
  return v;
}

test("the STL holds every body's triangles", () => {
  const { meshes } = twoBoxes();
  const bytes = toStl(meshes, "Two blocks");
  const view = new DataView(bytes.buffer);
  const n = view.getUint32(80, true);
  assert.equal(n, meshes.reduce((s, m) => s + m.triangles.length / 3, 0));
  assert.equal(bytes.length, 84 + 50 * n);
  // Volume from the STL's own triangles: 8000 + 500.
  let v = 0;
  for (let i = 0; i < n; i++) {
    const o = 84 + 50 * i + 12;
    const P = Array.from({ length: 9 }, (_, k) => view.getFloat32(o + 4 * k, true));
    v += volumeOf(P, [0, 1, 2]);
  }
  assert.ok(Math.abs(v - 8500) < 0.01, `volume ${v}`);
});

test("the 3MF has an object per body, named with its colour, and the design inside", () => {
  const { doc, meshes } = twoBoxes();
  const parts = meshes.map((mesh) => ({ mesh, name: doc.bodies[mesh.id].name, colour: { red: { key: "red", name: "Red", hex: "#dc2626" }, blue: { key: "blue", name: "Blue", hex: "#2563eb" } }[doc.bodies[mesh.id].colour] }));
  const zip = unzipSync(to3mf(parts, doc));
  assert.ok(zip["[Content_Types].xml"] && zip["_rels/.rels"] && zip[DESIGN_ENTRY]);
  const model = strFromU8(zip["3D/3dmodel.model"]);
  assert.match(model, /<base name="Red" displaycolor="#DC2626FF"\/>/);
  assert.match(model, /<object id="2" type="model" name="Box 1 \(Red\)" pid="1" pindex="0">/);
  assert.match(model, /<object id="3" type="model" name="Box 2 \(Blue\)" pid="1" pindex="1">/);
  assert.equal((model.match(/<item /g) ?? []).length, 2);
  assert.match(model, /transform="1 0 0 0 1 0 0 0 1 128 128 0"/);
  // Each object's mesh encloses its box.
  const objects = model.split("<object ").slice(1);
  const volumes = objects.map((o) => {
    const p = [...o.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)].flatMap((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
    const t = [...o.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)].flatMap((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
    return volumeOf(p, t);
  });
  assert.ok(Math.abs(volumes[0] - 8000) < 0.01 && Math.abs(volumes[1] - 500) < 0.01, volumes.join(", "));
  // And it opens again as the same design.
  const back = readDesignBytes(to3mf(parts, doc), "two-blocks.3mf");
  assert.deepEqual(back.features, doc.features);
});

test("a saved design opens again; other files say why not", () => {
  const { doc } = twoBoxes();
  assert.deepEqual(readDesignBytes(designBytes(doc), "two-blocks.json").bodies, doc.bodies);
  assert.throws(() => readDesignBytes(new TextEncoder().encode("solid cube"), "cube.stl"), /Open a design saved from here/);
  assert.throws(() => readDesignBytes(new TextEncoder().encode('{"a":1}'), "x.json"), /isn't a Print Yours design/);
});

test("file names from design names", () => {
  assert.equal(fileSlug("Shelf bracket #2"), "shelf-bracket-2");
  assert.equal(fileSlug("Crème brûlée jar"), "creme-brulee-jar");
  assert.equal(fileSlug("   "), "print-yours-design");
});
