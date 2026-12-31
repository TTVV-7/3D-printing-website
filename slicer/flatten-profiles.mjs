// Writes slicer/profiles/*.json: the Snapmaker U1 settings the slicer uses,
// each with everything it inherits folded in (the command-line slicer doesn't
// look parents up). Only needed again to move to newer Snapmaker profiles:
//
//   git clone https://github.com/Snapmaker/snapmaker-profiles
//   node slicer/flatten-profiles.mjs snapmaker-profiles/Snapmaker [printer.json] [printer-0.2.json]
//
// The checked-in ones are from commit 655b5b7, the one Snapmaker Orca 2.4.2
// ships, with the printer files from Tom's Mac laid on top.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [src, printer, finePrinter] = process.argv.slice(2);
const out = new URL("./profiles/", import.meta.url).pathname;
const read = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));

const index = {};
for (const kind of ["machine", "process", "filament"]) {
  index[kind] = {};
  for (const f of readdirSync(join(src, kind), { recursive: true })) {
    if (!f.endsWith(".json")) continue;
    const p = read(join(src, kind, f));
    index[kind][p.name] = p;
  }
}

function flatten(kind, profile) {
  const parent = profile.inherits && index[kind][profile.inherits];
  if (profile.inherits && !parent) throw new Error(`${profile.name}: no parent ${profile.inherits}`);
  return { ...(parent ? flatten(kind, parent) : {}), ...profile };
}

// What the shop does on top of the stock settings: supports wherever the part
// needs them (tree, automatic). Nothing here is ever sent to a printer, only
// timed, so the printer's own G-code snippets are left out: they use names
// only Snapmaker's build of the slicer knows, and it stops on them.
const OURS = {
  process: { enable_support: "1", support_type: "tree(auto)", enable_prime_tower: "0" },
  machine: { machine_start_gcode: "G28", machine_end_gcode: "", change_filament_gcode: "", layer_change_gcode: "", before_layer_change_gcode: "", machine_pause_gcode: "" },
};

function save(file, kind, profile) {
  const flat = { ...flatten(kind, profile), ...OURS[kind] };
  for (const k of ["inherits", "setting_id", "instantiation", "description", "compatible_printers", "compatible_printers_condition", "compatible_prints"]) delete flat[k];
  // "system" makes the slicer look for the preset in its own library.
  writeFileSync(join(out, file), JSON.stringify({ ...flat, type: kind, from: "User" }, null, 1) + "\n");
}

const named = (kind, name) => index[kind][name] ?? (() => { throw new Error(`No ${kind} called ${name}`); })();
const U1 = "Snapmaker U1 (0.4 nozzle)";
save("machine.json", "machine", printer ? read(printer) : named("machine", U1));
for (const [file, name] of Object.entries({
  draft: `0.28mm Standard @${U1}`,
  standard: `0.20mm Standard @${U1}`,
  fine: `0.12mm Standard @${U1}`,
  "extra-fine": `0.08mm Standard @${U1}`,
})) save(`process-${file}.json`, "process", named("process", name));
for (const [file, name] of Object.entries({
  PLA: "Generic PLA @U1 0.4 nozzle",
  PETG: "Generic PETG @U1 0.4 nozzle",
  TPU: "Generic TPU @U1 0.4 nozzle",
})) save(`filament-${file}.json`, "filament", named("filament", name));

// The fine-detail choice: a 0.2 mm nozzle. Snapmaker has no TPU profile for
// it (flexible filament jams in a nozzle that small), so neither does the form.
const FINE = "Snapmaker U1 (0.2 nozzle)";
save("machine-fine-nozzle.json", "machine", finePrinter ? read(finePrinter) : named("machine", FINE));
save("process-fine-nozzle.json", "process", named("process", `0.10mm High Quality @${FINE}`));
for (const m of ["PLA", "PETG"]) save(`filament-${m}-fine-nozzle.json`, "filament", named("filament", `Generic ${m} @U1 0.2 nozzle`));
