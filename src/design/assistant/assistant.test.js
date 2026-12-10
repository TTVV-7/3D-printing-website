import test from "node:test";
import assert from "node:assert/strict";
import Module from "manifold-3d";
import { createEvaluator, buildResult } from "../kernel/evaluate.js";
import { createEditor } from "../state/editor.js";
import { BED as DOC_BED, MAX_COLOURS as DOC_MAX } from "../model/doc.js";
import { TEMPLATES } from "../model/templates.js";
import { PRESETS } from "../kernel/presets.js";
import { BED, MAX_COLOURS, TEMPLATE_KEYS, TOOLS, presetCatalog, systemPrompt } from "./tools.js";
import { describeDesign, runTool, TOOL_NAMES } from "./run.js";
import { createAssistant } from "./session.js";
import designAssistant, { checkMessages, costOf } from "../../../cloudflare/design-assistant.js";

const wasm = await Module();
wasm.setup();

const FILAMENTS = ["white", "black", "red", "blue", "green", "yellow"].map((key) => ({ key, name: key }));

// The editor with the kernel run here instead of in a worker.
function makeEditor() {
  const ev = createEvaluator(wasm);
  const kernel = {
    status: "ready",
    build: async (doc, { upTo = null } = {}) => buildResult(ev, ev.build(doc, { upTo })),
    meshes: async () => ({ bodies: [], issues: [] }),
  };
  const editor = createEditor({ kernel, filaments: FILAMENTS, storage: null });
  editor.kernelStatus("ready");
  return editor;
}
const run = async (editor, name, input) => {
  const out = await runTool(editor, name, input);
  return { ...out, data: out.is_error ? null : JSON.parse(out.content) };
};
const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test("the copies of the editor's numbers match", () => {
  assert.deepEqual(BED, DOC_BED);
  assert.equal(MAX_COLOURS, DOC_MAX);
  assert.deepEqual(TEMPLATE_KEYS, Object.keys(TEMPLATES));
});

test("every tool described has a runner, and every preset and param is in the catalog", () => {
  assert.deepEqual(TOOLS.map((t) => t.name).sort(), [...TOOL_NAMES].sort());
  const catalog = presetCatalog();
  for (const [key, def] of Object.entries(PRESETS)) {
    assert.ok(catalog.includes(`- ${key}: `), key);
    for (const p of def.params ?? []) assert.ok(catalog.includes(`${p.key} (`), `${key}.${p.key}`);
  }
  const prompt = systemPrompt({ filaments: FILAMENTS });
  assert.ok(prompt.includes("blue (blue)"));
  assert.ok(prompt.length < 30000);
});

test("a box with a countersunk screw hole in its top", async () => {
  const editor = makeEditor();
  const box = await run(editor, "add_shape", { shape: "box", size: [60, 40, 8], name: "Plate" });
  assert.equal(box.is_error, false, box.content);
  const body = box.data.bodies[0];
  assert.deepEqual(body.size, [60, 40, 8]);
  const top = body.faces.find((f) => f.normal[2] === 1);
  assert.ok(top, "the top face is listed");
  near(top.centre[2], 8);

  const hole = await run(editor, "add_preset", { preset: "screw-hole", params: { size: "M4", depth: 8 }, face: top.face, position: [20, 0, 8] });
  assert.equal(hole.is_error, false, hole.content);
  assert.ok(hole.data.ok, hole.content);
  const after = hole.data.bodies.find((b) => b.id === body.id);
  assert.ok(after.volume_cm3 < body.volume_cm3, "the hole took material away");
});

test("a sketched plate with a hole, extruded, then a boss on its face", async () => {
  const editor = makeEditor();
  const plate = await run(editor, "sketch_extrude", {
    plane: "XY",
    shapes: [{ kind: "rect", a: [-30, -20], b: [30, 20] }, { kind: "circle", c: [0, 0], r: 5 }],
    distance: 5,
  });
  assert.equal(plate.is_error, false, plate.content);
  const b = plate.data.bodies[0];
  assert.deepEqual(b.size, [60, 40, 5]);
  near(b.volume_cm3, (60 * 40 * 5 - Math.PI * 25 * 5) / 1000, 0.1);

  const top = b.faces.find((f) => f.normal[2] === 1);
  const boss = await run(editor, "sketch_extrude", { face: top.face, shapes: [{ kind: "circle", c: [20, 0], r: 4 }], distance: 10 });
  assert.equal(boss.is_error, false, boss.content);
  const joined = boss.data.bodies.find((x) => x.id === b.id);
  near(joined.max[2], 15);
  assert.equal(describeDesign(editor).bodies.length, 1, "joined, not a new body");
});

test("mistakes come back as errors the model can fix", async () => {
  const editor = makeEditor();
  const bad = await run(editor, "add_preset", { preset: "screw-hole", params: { size: "M4" } });
  assert.equal(bad.is_error, true);
  assert.match(bad.content, /face/);
  const noFace = await run(editor, "sketch_extrude", { face: "f9:top", shapes: [{ kind: "circle", c: [0, 0], r: 3 }], distance: 2 });
  assert.equal(noFace.is_error, true);
  const open = await run(editor, "sketch_extrude", { plane: "XY", shapes: [{ kind: "line", a: [0, 0], b: [10, 0] }], distance: 2 });
  assert.equal(open.data.ok, false);
});

test("moving, colouring, combining and deleting", async () => {
  const editor = makeEditor();
  const a = (await run(editor, "add_shape", { shape: "box", size: [20, 20, 20] })).data.bodies[0];
  const c = (await run(editor, "add_shape", { shape: "cylinder", diameter: 10, height: 30, position: [0, 0, -5] })).data.bodies[0];
  near(c.min[2], -5);
  const dropped = await run(editor, "move_body", { body: c.id, move: [40, 0, 0], drop_to_bed: true });
  const moved = dropped.data.bodies[0];
  near(moved.min[2], 0);
  near(moved.min[0], 35);
  assert.equal((await run(editor, "set_colour", { body: c.id, colour: "red" })).data.bodies[0].colour, "red");
  const back = await run(editor, "move_body", { body: c.id, move: [-40, 0, 0] });
  assert.equal(back.is_error, false);
  const cut = await run(editor, "combine", { target: a.id, tools: [c.id], op: "cut" });
  near(cut.data.bodies[0].volume_cm3, (8000 - Math.PI * 25 * 20) / 1000, 0.1);
  assert.equal(describeDesign(editor).bodies.length, 1);
  const gone = await run(editor, "delete", { body: a.id });
  assert.deepEqual(gone.data.bodies_now, []);
});

test("five colours are refused", async () => {
  const editor = makeEditor();
  const colours = ["white", "black", "red", "blue", "green"];
  for (let i = 0; i < 5; i++) {
    const b = (await run(editor, "add_shape", { shape: "box", size: [10, 10, 10], position: [i * 15, 0, 0] })).data.bodies[0];
    const out = await run(editor, "set_colour", { body: b.id, colour: colours[i] });
    assert.equal(out.is_error, i === 4, out.content);
  }
});

// A scripted Claude: answers each step from the list.
function fakeServer(steps) {
  const seen = [];
  return {
    seen,
    fetch: async (url, init) => {
      seen.push(JSON.parse(init.body));
      const step = steps.shift();
      return { ok: true, json: async () => ({ left: 0.9, ...step }) };
    },
  };
}

test("a request runs its tool calls on the editor and undoes as one step", async () => {
  const editor = makeEditor();
  await run(editor, "add_shape", { shape: "box", size: [10, 10, 10], position: [-50, 0, 0] });
  const pastBefore = editor.get().past.length;
  const server = fakeServer([
    { stop_reason: "tool_use", content: [{ type: "thinking", thinking: "", signature: "sig" }, { type: "tool_use", id: "t1", name: "get_design", input: {} }] },
    { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t2", name: "add_shape", input: { shape: "box", size: [30, 20, 5] } }, { type: "tool_use", id: "t3", name: "add_shape", input: { shape: "cylinder", diameter: 6, height: 10, position: [30, 0, 0] } }] },
    { stop_reason: "end_turn", content: [{ type: "text", text: "Made a 30 × 20 × 5 mm plate and a peg." }] },
  ]);
  const views = [];
  const assistant = createAssistant({ editor, fetchImpl: server.fetch, onChange: (v) => views.push(v) });
  await assistant.ask("make a plate");
  assert.equal(describeDesign(editor).bodies.length, 3);
  assert.equal(editor.get().past.length, pastBefore + 1, "one undo step");
  editor.undo();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(editor.get().doc.features.length, 1);

  // The conversation went back whole, thinking block and all, with results for every call.
  const last = server.seen[2].messages;
  assert.equal(last[1].content[0].type, "thinking");
  assert.deepEqual(last[4].content.map((b) => b.tool_use_id), ["t2", "t3"]);
  assert.equal(assistant.view.items.at(-1).text, "Made a 30 × 20 × 5 mm plate and a peg.");
  assert.equal(assistant.view.left, 0.9);
});

test("the Worker checks the chat and prices calls", () => {
  assert.ok(checkMessages([]).error);
  assert.ok(checkMessages([{ role: "assistant", content: [{ type: "text", text: "hi" }] }]).error);
  assert.ok(checkMessages([{ role: "user", content: [{ type: "image", source: {} }] }]).error);
  assert.ok(checkMessages([{ role: "user", content: [{ type: "text", text: "x".repeat(2001) }] }]).error);
  assert.ok(checkMessages([{ role: "user", content: [{ type: "text", text: "a bracket" }] }]).messages);
  near(costOf("claude-haiku-5-5", { input_tokens: 2000, cache_read_input_tokens: 10000, cache_creation_input_tokens: 0, output_tokens: 700 }), 0.00065, 1e-6);
  near(costOf("claude-sonnet-5-5", { input_tokens: 1e6 }), 2, 1e-9);
  // Cloudflare's model names price the same as Anthropic's.
  near(costOf("anthropic/claude-haiku-5.5", { output_tokens: 1e6 }), 0.5, 1e-9);
});

test("the Worker says it's off without the Cloudflare AI binding", async () => {
  const req = () => new Request("https://x/api/design-assistant", { method: "POST", body: "{}" });
  assert.equal((await designAssistant(req(), { AI_LIMITS: {} })).status, 503);
  assert.equal((await designAssistant(req(), { AI: {}, AI_LIMITS: {} })).status, 503);
});
