// Builds the web copies of the PNW tree magnets shown on the 3D models page.
//
//   node scripts/tree-magnet-models.mjs ../Weave-Trial/pnw-tree-magnets/stl
//
// Reads each painted half-tree 3MF from the Weave-Trial repo and writes
// public/models/trees/<tree>-magnet.glb (the conversion is in painted-glb.mjs):
//
// - each triangle coloured with its filament, from the 3MF's colour group
// - kept in mm and the way it's printed: flat back on z = 0, the tree standing
//   up along +y, its front facing +z (glTF is Y-up, so it stands on screen)
// - welded per colour, so simplifying keeps every colour border exactly where
//   the printer swaps filament, then Meshopt-compressed (well under 1 MB)
//
// Only needed again when the magnets in Weave-Trial change.
import { readdir, mkdir, writeFile } from "node:fs/promises";
import { build } from "./painted-glb.mjs";

const OUT = new URL("../public/models/trees/", import.meta.url);
const SRC = process.argv[2];
if (!SRC) {
  console.error("usage: node scripts/tree-magnet-models.mjs <Weave-Trial>/pnw-tree-magnets/stl");
  process.exit(1);
}

// Share of triangles kept: ~210k → ~30k still shows the bark and needles.
const RATIO = 0.15;

await mkdir(OUT, { recursive: true });
for (const f of (await readdir(SRC)).filter((f) => f.endsWith("-half.3mf")).sort()) {
  const tree = f.replace(/-half\.3mf$/, "");
  const { glb, before, after } = await build(`${SRC}/${f}`, { ratio: RATIO, name: "magnet" });
  await writeFile(new URL(`${tree}-magnet.glb`, OUT), glb);
  console.log(`${tree}: ${before} → ${after} triangles, ${(glb.byteLength / 1e6).toFixed(2)} MB`);
}
