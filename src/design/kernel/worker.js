// The kernel worker: Manifold (WebAssembly) and the history rebuild, off the
// page's thread so the view keeps turning while a thread or a boolean builds.
// client.js talks to it:
//   { type: 'build', seq, doc, upTo }  ->  { type: 'built', seq, result }
//   { type: 'export', seq, doc, split }       ->  { type: 'exported', seq, bodies }
// and it says { type: 'ready' } once the wasm is up, or { type: 'fatal' }.
// Lettering's typefaces are fetched the first time a design uses them.

import Module from "manifold-3d";
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { faceUrl } from "../text/faces.js";
import { buildResult, createEvaluator, meshesOf } from "./evaluate.js";
import { createFonts } from "./fonts.js";
import { fontsNeeded } from "./presets.js";

let evaluator = null;

const fonts = createFonts(async (key) => {
  const res = await fetch(faceUrl(key));
  if (!res.ok) throw new Error(`The typeface didn't load (${res.status}).`);
  return res.arrayBuffer();
});

const ready = (async () => {
  const wasm = await Module({ locateFile: () => wasmUrl });
  wasm.setup();
  evaluator = createEvaluator(wasm, { fonts });
})();

ready.then(
  () => self.postMessage({ type: "ready" }),
  (err) => self.postMessage({ type: "fatal", message: String(err?.message ?? err) }),
);

self.onmessage = async (event) => {
  const msg = event.data;
  try {
    await ready;
  } catch {
    return;
  }
  try {
    if (msg.doc) await fonts.load(fontsNeeded(msg.doc));
    if (msg.type === "build") {
      const t0 = performance.now();
      const state = evaluator.build(msg.doc, { upTo: msg.upTo ?? null });
      const result = buildResult(evaluator, state);
      result.ms = Math.round(performance.now() - t0);
      const transfer = [];
      for (const b of result.bodies) if (!b.empty) transfer.push(b.positions.buffer, b.normals.buffer, b.triFace.buffer, b.edges.buffer, b.edgeFaces.buffer);
      self.postMessage({ type: "built", seq: msg.seq, result }, transfer);
    } else if (msg.type === "export") {
      const state = evaluator.build(msg.doc);
      const bodies = meshesOf(state, { doc: msg.doc, faceInfo: evaluator.faceInfo, wasm: evaluator.wasm, split: !!msg.split });
      const transfer = bodies.flatMap((b) => [b.vertices.buffer, b.triangles.buffer]);
      self.postMessage({ type: "exported", seq: msg.seq, bodies, issues: state.issues }, transfer);
    }
  } catch (err) {
    self.postMessage({ type: "failed", seq: msg.seq, message: String(err?.message ?? err) });
  }
};
