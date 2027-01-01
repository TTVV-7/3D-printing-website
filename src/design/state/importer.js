// Reads a part made elsewhere for the editor to import: STL, 3MF, or STEP
// (and IGES), the last through OpenCascade (occt-import-js), a large
// download fetched only the first time someone imports one.

import { MAX_TRIANGLES, findFaces, makeAsset, settle, weld } from "../model/assets.js";

export const IMPORT_ACCEPT = ".stl,.3mf,.step,.stp,.iges,.igs";
const STEP = /\.(step|stp|iges|igs)$/i;

async function trianglesOf(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const lower = file.name.toLowerCase();
  if (STEP.test(lower)) {
    const [{ default: occtimportjs }, { default: wasmUrl }] = await Promise.all([import("occt-import-js"), import("occt-import-js/dist/occt-import-js.wasm?url")]);
    const occt = await occtimportjs({ locateFile: () => wasmUrl });
    const params = { linearUnit: "millimeter", linearDeflectionType: "bounding_box_ratio", linearDeflection: 0.001, angularDeflection: 0.35 };
    const result = /\.(iges|igs)$/i.test(lower) ? occt.ReadIgesFile(bytes, params) : occt.ReadStepFile(bytes, params);
    if (!result?.success || !result.meshes?.length) throw new Error("That STEP file couldn't be read.");
    const positions = [], index = [], faces = [];
    let face = 0;
    for (const m of result.meshes) {
      const base = positions.length / 3;
      const p = m.attributes.position.array, ix = m.index.array;
      for (const v of p) positions.push(v);
      for (const v of ix) index.push(v + base);
      const tri = new Int32Array(ix.length / 3).fill(-1);
      for (const bf of m.brep_faces ?? []) {
        for (let t = bf.first; t <= bf.last; t++) tri[t] = face;
        face++;
      }
      for (let t = 0; t < tri.length; t++) faces.push(tri[t] >= 0 ? tri[t] : face++);
    }
    return { positions: Float64Array.from(positions), index: Uint32Array.from(index), faces: Uint32Array.from(faces), exact: true };
  }
  const three = await import("../../lib/meshEstimate.js");
  if (lower.endsWith(".3mf")) {
    const geometries = three.parse3mf(bytes.buffer);
    const all = [];
    for (const g of geometries) {
      const p = g.getAttribute("position").array;
      for (const v of p) all.push(v);
    }
    return { positions: Float64Array.from(all), index: null, faces: null };
  }
  const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
  const g = new STLLoader().parse(bytes.buffer);
  return { positions: Float64Array.from(g.getAttribute("position").array), index: null, faces: null };
}

// A file as an asset: { asset, size } or throws with a plain reason.
export async function importFile(file) {
  if (!/\.(stl|3mf|step|stp|iges|igs)$/i.test(file.name)) throw new Error("Import an STL, 3MF or STEP file.");
  const raw = await trianglesOf(file);
  const count = raw.index ? raw.index.length / 3 : raw.positions.length / 9;
  if (!count) throw new Error("There's nothing in that file to import.");
  if (count > MAX_TRIANGLES) throw new Error(`That model has ${count.toLocaleString()} triangles; the editor takes up to ${MAX_TRIANGLES.toLocaleString()}. Export it a little coarser and try again.`);
  const welded = weld(raw.positions, raw.index, raw.faces);
  const { positions, size } = settle(welded.positions);
  const faces = welded.faces ?? findFaces(positions, welded.triangles);
  const name = file.name.replace(/\.[^.]+$/, "") || "Import";
  return { asset: makeAsset(name, positions, welded.triangles, faces), size, name };
}
