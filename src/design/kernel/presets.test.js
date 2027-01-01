import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { PRESETS, presetParams, presetMode } from "./presets.js";
import { METRIC } from "./threads.js";

const wasm = await Module();
wasm.setup();

// A build context as evaluate.js gives one: face ids by key.
function context(clearance = 0.2) {
  const keys = new Map();
  return { wasm, clearance, id: (k) => (keys.has(k) ? keys.get(k) : (keys.set(k, keys.size + 1), keys.size)), keys };
}

function build(key, params = {}, clearance = 0.2) {
  const ctx = context(clearance);
  const solid = PRESETS[key].build(ctx, presetParams(key, params));
  return { solid, ctx };
}

const ok = (m) => {
  assert.equal(m.status(), "NoError");
  assert.ok(!m.isEmpty(), "not empty");
};

test("every preset builds a valid solid with its defaults", () => {
  // Lettering needs its typefaces: lettering.test.js loads them.
  for (const key of Object.keys(PRESETS).filter((k) => !PRESETS[k].fonts)) {
    const { solid } = build(key);
    ok(solid);
    assert.ok(solid.volume() > 0, key);
    solid.delete();
  }
});

test("every metric size builds bolts, nuts and threaded holes", () => {
  for (const size of Object.keys(METRIC)) {
    for (const key of ["bolt", "nut", "tapped-hole", "nut-trap", "screw-hole"]) {
      const { solid } = build(key, { size });
      ok(solid);
      solid.delete();
    }
  }
});

test("an M8 bolt is as long as its head and shank, and as wide as its head", () => {
  const { solid } = build("bolt", { size: "M8", length: 30, head: "hex" });
  const b = solid.boundingBox();
  assert.ok(Math.abs(b.max[2] - b.min[2] - (5.3 + 30)) < 0.05, `height ${b.max[2] - b.min[2]}`);
  // Across the corners of a 13 mm hex.
  assert.ok(b.max[0] - b.min[0] <= 13 / Math.cos(Math.PI / 6) + 0.01);
  solid.delete();
});

test("a printed M8 nut turns on a printed M8 bolt: no overlap with clearance, overlap when out of phase", () => {
  const bolt = build("bolt", { size: "M8", length: 20, head: "none" }).solid;
  const nut = build("nut", { size: "M8" }).solid;
  // The nut halfway up the rod: the thread repeats every pitch, so a whole
  // number of pitches along it is in phase.
  const placed = nut.translate([0, 0, 8 * 1.25]);
  assert.ok(placed.intersect(bolt).volume() < 1e-3, "fits");
  const wrong = nut.translate([0, 0, 8 * 1.25 + 0.6]);
  assert.ok(wrong.intersect(bolt).volume() > 1, "out of phase overlaps");
  for (const m of [bolt, nut, placed, wrong]) m.delete();
});

test("a jar's lid screws on: lid over the jar's neck doesn't overlap it", () => {
  const jar = build("jar", { diameter: 50, height: 60, pitch: 3, threadLength: 10 }).solid;
  const cap = build("cap", { diameter: 50, pitch: 3, threadLength: 10 }).solid;
  // The lid turned over (its top up) and lowered over the neck, its inside
  // 2 mm above the jar's rim so the threads overlap 8 mm. Turning it is the
  // same as moving it along a helix, so one of twelve turns is in phase.
  const flipped = cap.rotate([180, 0, 0]);
  let best = Infinity;
  for (let i = 0; i < 12; i++) {
    const lid = flipped.translate([0, 0, 60 + 2 + 2]).rotate([0, 0, i * 30]);
    const v = lid.intersect(jar).volume();
    best = Math.min(best, v);
    lid.delete();
  }
  assert.ok(best < 0.01, `overlap ${best}`);
  for (const m of [jar, cap, flipped]) m.delete();
});

test("a dowel hole is the pin's size plus the clearance on each side", () => {
  const { solid } = build("dowel", { style: "hole", diameter: 6, length: 10, chamfer: 0 }, 0.2);
  const b = solid.boundingBox();
  assert.ok(Math.abs(b.max[0] - b.min[0] - 6.4) < 0.02, `width ${b.max[0] - b.min[0]}`);
  assert.ok(Math.abs(b.min[2] + 10.2) < 1e-6, "depth includes the clearance");
  solid.delete();
});

test("modes follow the style", () => {
  assert.equal(presetMode("dowel", { style: "hole" }), "cut");
  assert.equal(presetMode("dowel", { style: "peg" }), "join");
  assert.equal(presetMode("dowel", { style: "pin" }), "new");
  assert.equal(presetMode("bolt", {}), "new");
  assert.equal(presetMode("insert", {}), "cut");
});

test("descriptions read as plain words", () => {
  assert.equal(PRESETS.bolt.describe(presetParams("bolt", { size: "M8", length: 30 }), 0.2), "M8 × 1.25 bolt, 30 mm, hex head");
  assert.equal(PRESETS.insert.describe(presetParams("insert", { size: "M3" }), 0.2), "M3 heat-set insert hole (Ø4 × 6.7 mm)");
});
