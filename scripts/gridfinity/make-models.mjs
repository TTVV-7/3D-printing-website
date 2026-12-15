// Writes the Gridfinity shop parts as STLs: node scripts/gridfinity/make-models.mjs <out dir>
// Baseplates 1x1 to 6x6 (6 cells = 252 mm, the most one fits the 270 mm bed),
// the bins in the price list at 3, 6 and 9 units, and sample spacers.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { baseplate, spacer, bin, toSTL } from "./geometry.mjs";
import { gridfinity } from "../../site.config.js";

const out = process.argv[2] || "gridfinity-models";
mkdirSync(join(out, "baseplates"), { recursive: true });
mkdirSync(join(out, "bins"), { recursive: true });
mkdirSync(join(out, "spacers"), { recursive: true });

const write = (file, m) => {
  writeFileSync(join(out, file), toSTL(m));
  m.delete();
  console.log(file);
};

for (let n = 1; n <= 6; n++) for (let k = 1; k <= n; k++) write(`baseplates/baseplate-${n}x${k}.stl`, baseplate(n, k));
for (const b of gridfinity.bins) for (const u of gridfinity.heights.map((h) => h.units)) {
  write(`bins/bin-${b.x}x${b.y}-${u}u.stl`, bin({ x: b.x, y: b.y, units: u }));
}
for (const w of [10, 15, 20, 25, 30, 40]) write(`spacers/spacer-250x${w}.stl`, spacer(250, w));
