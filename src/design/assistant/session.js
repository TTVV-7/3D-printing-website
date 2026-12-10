// A chat with the design assistant. The conversation lives here, in the
// page; each turn goes to /api/design-assistant (which holds the API key, the
// instructions and the limits), and the tool calls that come back run on the
// editor (run.js) until Claude answers in words. Everything one request
// changes undoes as one step.
//
// The messages are kept exactly as the API returned them (thinking blocks
// included) and only ever added to: the API checks that a conversation's
// history isn't edited.

import { runTool } from "./run.js";
import { CHANGES } from "./tools.js";

// Most calls in one request, as the Worker also enforces.
export const MAX_STEPS = 12;

export function createAssistant({ editor, endpoint = "/api/design-assistant", fetchImpl = (...a) => fetch(...a), onChange = () => {} }) {
  let messages = [];
  // What's shown: [{ role: 'user' | 'assistant' | 'note', text }], plus `busy`.
  let view = { items: [], busy: false, left: null, error: null, step: null };
  let stopped = false;

  const update = (patch) => {
    view = { ...view, ...patch };
    onChange(view);
  };
  const say = (item) => update({ items: [...view.items, item] });

  async function call() {
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ messages }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `The assistant isn't answering (${res.status}).`);
    return data;
  }

  // Sends what the person typed and works until Claude answers in words.
  async function ask(text) {
    const words = String(text ?? "").trim().slice(0, 2000);
    if (!words || view.busy) return;
    stopped = false;
    say({ role: "user", text: words });
    update({ busy: true, error: null, step: "Thinking" });
    messages = [...messages, { role: "user", content: [{ type: "text", text: words }] }];

    // One undo step for the whole request: the design before it, on the
    // history as it was.
    const start = editor.get();
    const before = { doc: start.doc, past: start.past };
    let changed = false;

    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        const data = await call();
        if (data.left !== undefined) update({ left: data.left });
        const content = data.content ?? [];
        messages = [...messages, { role: "assistant", content }];
        const words = content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
        const uses = content.filter((b) => b.type === "tool_use");
        if (words) say({ role: "assistant", text: words });
        if (data.stop_reason === "refusal") break;
        if (!uses.length || data.stop_reason !== "tool_use") break;
        if (stopped) {
          messages = [...messages, { role: "user", content: uses.map((u) => ({ type: "tool_result", tool_use_id: u.id, content: "Stopped by the person.", is_error: true })) }];
          say({ role: "note", text: "Stopped." });
          break;
        }
        const results = [];
        for (const u of uses) {
          update({ step: STEP_WORDS[u.name] ?? "Working" });
          const out = await runTool(editor, u.name, u.input);
          if (CHANGES.has(u.name) && !out.is_error) changed = true;
          results.push({ type: "tool_result", tool_use_id: u.id, content: out.content, ...(out.is_error ? { is_error: true } : {}) });
        }
        messages = [...messages, { role: "user", content: results }];
        if (step === MAX_STEPS - 1) say({ role: "note", text: "That took as many steps as one request allows. Say \"keep going\" to carry on." });
      }
    } catch (err) {
      update({ error: err.message });
      // A request that failed half way leaves tool calls without results;
      // start the conversation over so the next one is valid.
      if (messages.length && messages[messages.length - 1].role === "assistant") messages = [];
    } finally {
      const now = editor.get();
      if (changed && now.doc !== before.doc) editor.set({ past: [...before.past, before.doc], future: [] });
      update({ busy: false, step: null });
    }
  }

  return {
    ask,
    stop: () => {
      stopped = true;
    },
    reset() {
      messages = [];
      update({ items: [], error: null });
    },
    get view() {
      return view;
    },
    get messages() {
      return messages;
    },
  };
}

const STEP_WORDS = {
  get_design: "Looking at the design",
  add_shape: "Adding a shape",
  sketch_extrude: "Sketching and extruding",
  add_preset: "Adding a preset",
  edit_feature: "Changing a feature",
  move_body: "Moving a part",
  combine: "Combining parts",
  set_colour: "Setting a colour",
  delete: "Deleting",
  use_template: "Adding a template",
  rename: "Renaming",
};
