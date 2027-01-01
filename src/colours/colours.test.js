import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "three/examples/jsm/libs/fflate.module.js";
import { findAreas, groupAreas } from "./regions.js";
import { paint3mf } from "./paint3mf.js";
import { colourNote, filamentsOf, settle } from "./palette.js";
import colour, { readAnswer, readAsk } from "../../cloudflare/colour.js";

const geometry = (tris) => ({ attributes: { position: { array: new Float32Array(tris.flat(2)), count: tris.length * 3 } } });
const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
function box([x, y, z], s = 10) {
  const p = (i, j, k) => [x + i * s, y + j * s, z + k * s];
  return [
    ...quad(p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0)), ...quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)),
    ...quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)), ...quad(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)),
    ...quad(p(1, 1, 0), p(0, 1, 0), p(0, 1, 1), p(1, 1, 1)), ...quad(p(0, 1, 0), p(0, 0, 0), p(0, 0, 1), p(0, 1, 1)),
  ];
}
// A ring round the z axis, `inner` 0 for a solid disc.
function ring(inner, outer, n = 24) {
  const at = (r, i, z) => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n), z];
  const out = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.push(...quad(at(outer, i, 0), at(outer, j, 0), at(outer, j, 5), at(outer, i, 5)));
    if (inner) {
      out.push(...quad(at(inner, j, 0), at(inner, i, 0), at(inner, i, 5), at(inner, j, 5)));
      out.push(...quad(at(inner, i, 5), at(outer, i, 5), at(outer, j, 5), at(inner, j, 5)), ...quad(at(inner, j, 0), at(outer, j, 0), at(outer, i, 0), at(inner, i, 0)));
    } else {
      out.push([[0, 0, 5], at(outer, i, 5), at(outer, j, 5)], [[0, 0, 0], at(outer, j, 0), at(outer, i, 0)]);
    }
  }
  return out;
}

test("separate bodies are areas, and copies are found", () => {
  const a = findAreas([geometry([...box([0, 0, 0]), ...box([20, 0, 0]), ...box([40, 0, 0], 5)])]);
  assert.equal(a.kind, "parts");
  assert.equal(a.count, 3);
  assert.deepEqual(a.twins(0), [0, 1]);
  assert.deepEqual(a.twins(2), [2]);
});

test("a single body splits at its sharp edges", () => {
  assert.deepEqual([findAreas([geometry(box([0, 0, 0]))])].map((a) => [a.kind, a.count]), [["faces", 6]]);
  // The round side stays one area: top, bottom, side.
  assert.equal(findAreas([geometry(ring(0, 10))]).count, 3);
});

test("a tire and the hub it touches stay two bodies", () => {
  const hub = ring(0, 6), tire = ring(6, 10);
  const a = findAreas([geometry([...hub, ...tire])]);
  assert.equal(a.count, 2);
  assert.equal(new Set(a.ids[0].slice(0, hub.length)).size, 1);
  assert.equal(new Set(a.ids[0].slice(hub.length)).size, 1);
  // Two blocks sharing a whole face, too.
  assert.equal(findAreas([geometry([...box([0, 0, 0]), ...box([10, 0, 0])])]).count, 2);
});

const parts = (areas, base = "") => ({ mode: "parts", base, areas, ask: "" });

test("filament numbers follow the areas, not which colours were picked", () => {
  const numbers = (v) => [0, 1, 2, 3].map(filamentsOf(v, 4).of);
  assert.deepEqual(numbers(parts({ 0: "red" }, "black")), [2, 1, 1, 1]);
  assert.deepEqual(numbers(parts({ 0: "blue" }, "white")), [2, 1, 1, 1]);
  assert.deepEqual(numbers({ mode: "one", base: "red", areas: { 0: "blue" }, ask: "" }), [1, 1, 1, 1]);
});

test("a finished painting never needs a fifth filament", () => {
  const v = parts({ 0: "red", 1: "red", 2: "blue", 3: "black", 4: "white" });
  assert.equal(settle(v, 6).base, "red");
  assert.equal(filamentsOf(settle(v, 6), 6).keys.length, 4);
  assert.equal(settle(parts({ 0: "red" }), 6).base, "");
});

test("the request says which colour is which filament", () => {
  assert.equal(colourNote("a.stl"), "");
  assert.equal(colourNote("a.stl", { mode: "one", base: "blue", areas: {}, ask: "" }), "Colour for a.stl: Blue.");
  assert.equal(
    colourNote("a.stl", parts({ 0: "red" }, "black"), 3, "a-coloured.3mf"),
    "Colours for a.stl: 1 Black, 2 Red. Those are the filament numbers in a-coloured.3mf.",
  );
});

test("the coloured 3MF keeps the shape and paints the triangles", async () => {
  const g = geometry([...box([0, 0, -3]), ...box([20, 0, -3])]);
  const { ids } = findAreas([g]);
  const make = (scale) => paint3mf([g], { ids, filament: (id) => id + 1, scale });
  const bytes = await make(1);
  assert.deepEqual(bytes, await make(1));
  const files = unzipSync(bytes);
  const model = strFromU8(files["3D/3dmodel.model"]);
  assert.equal(model.match(/<vertex /g).length, 16);
  assert.equal(model.match(/<triangle /g).length, 24);
  assert.equal(model.match(/paint_color="8"/g).length, 12);
  assert.match(model, /0 0 3" printable/); // lifted onto the bed
  assert.match(strFromU8(files["Metadata/model_settings.config"]), /extruder" value="1"/);
  assert.match(strFromU8(unzipSync(await make(25.4))["3D/3dmodel.model"]), /x="254"/);
});

test("copies share a number when Claude is asked", () => {
  const a = findAreas([geometry([...box([0, 0, 0]), ...box([20, 0, 0]), ...box([40, 0, 0], 5)])]);
  assert.deepEqual(groupAreas(a), [[0, 1], [2]]);
});

test("only the shop's colours come back from Claude", () => {
  const read = (a, n = 2) => readAnswer(`Sure: ${JSON.stringify(a)}`, n);
  const fill = (colour, ...areas) => ({ colour, fill: true, areas });
  assert.deepEqual(read({ base: "Yellow", paint: [fill("black", 2, 9), fill("red", 9)], names: { black: "tires", pink: "x" }, note: "Done." }), {
    base: "yellow", paint: [{ colour: "black", areas: [2], fill: true }], names: { black: "tires" }, note: "Done.",
  });
  assert.equal(read({ base: "plaid", paint: [] }), null);
  assert.equal(read({ base: "red", paint: ["blue", "black", "white", "grey"].map((k) => fill(k, 1)) }), null);
  const path = "M0 0 L9 9 Z";
  const step = (s) => read({ base: "red", paint: [{ colour: "black", ...s }] })?.paint[0] ?? null;
  assert.deepEqual(step({ draw: { view: "left", path, through: true }, within: { front: path } }).within, { front: path });
  assert.deepEqual(step({ stripes: { along: [0, 0, 1], width: 0.1, gap: 3, wavy: 5 } }).stripes, { along: [0, 0, 1], width: 0.8, gap: 3, wavy: 1 });
  for (const bad of [{}, { draw: { view: "inside", path } }, { draw: { view: "left", path: "url(x)" } }, { draw: { view: "left", path }, within: { up: path } }, { spots: { size: "big", gap: 1 } }, { stripes: { along: [0, 0, 0], width: 2, gap: 2 } }]) {
    assert.equal(step(bad), null, JSON.stringify(bad));
  }
  assert.equal(readAnswer("I can't", 2), null);
});

const jpeg = "data:image/jpeg;base64,AAAA";
const good = { ask: "yellow with black tires", areas: 2, parts: true, size: [80, 60, 68], images: [jpeg] };
test("requests for Claude are checked", () => {
  assert.equal(readAsk(good).count, 2);
  for (const bad of [{ ask: "" }, { areas: 0 }, { size: [1, 2] }, { areas: 999 }, { images: [] }, { images: ["https://x/y.jpg"] }, { images: Array(8).fill(jpeg) }]) {
    assert.equal(readAsk({ ...good, ...bad }), null);
  }
  assert.equal(readAsk(null), null);
});

test("Claude's colouring stays off without the switch and the key, and keeps to its budget", async () => {
  const kept = {};
  const env = (more) => ({ AI_LIMITS: { get: async (k) => kept[k] ?? null, put: async (k, v) => void (kept[k] = v) }, ...more });
  const get = async (e) => (await (await colour(new Request("https://x/api/colour"), e)).json()).on;
  assert.equal(await get(env({ ANTHROPIC_API_KEY: "k", CLAUDE_COLOURS: "off" })), false);
  assert.equal(await get(env({ ANTHROPIC_API_KEY: "k", CLAUDE_COLOURS: "admins" })), false);
  assert.equal(await get(env({ CLAUDE_COLOURS: "on" })), false);
  const on = env({ ANTHROPIC_API_KEY: "k", CLAUDE_COLOURS: "on" });
  assert.equal(await get(on), true);

  let calls = 0;
  const reply = async () => {
    calls++;
    return { stop_reason: "end_turn", usage: { input_tokens: 5000, output_tokens: 2000 }, content: [{ type: "text", text: '{"base":"red","paint":[{"colour":"black","fill":true,"areas":[2]}]}' }] };
  };
  const post = (e, body = good) => colour(new Request("https://x/api/colour", { method: "POST", body: JSON.stringify(body) }), e, null, reply);
  assert.equal((await post(env({ CLAUDE_COLOURS: "off", ANTHROPIC_API_KEY: "k" }))).status, 503);
  assert.equal(calls, 0);
  assert.deepEqual((await (await post(on)).json()).paint, [{ colour: "black", areas: [2], fill: true }]);
  const spent = Object.entries(kept).find(([k]) => k.endsWith("usd-micro"));
  assert.equal(spent[1], "30000"); // 5,000 in and 2,000 out: 3 US cents
  assert.equal((await post({ ...on, COLOUR_DAY_USD: "0.15" })).status, 429);
  assert.equal((await post({ ...on, COLOUR_PER_VISITOR: "1" })).status, 429);
  assert.equal(calls, 1);
});

test("a colour from the picker is named by its code", () => {
  assert.equal(colourNote("a.stl", { mode: "one", base: "#ff88aa", areas: {} }), "Colour for a.stl: Custom #FF88AA.");
  assert.equal(colourNote("a.stl", { mode: "one", base: "teal", areas: {} }), "Colour for a.stl: Teal.");
});
