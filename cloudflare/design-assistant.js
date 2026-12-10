// POST /api/design-assistant (Cloudflare only): one step of the design
// assistant in the /design editor. A prototype, switched on in the editor
// with /design/?assistant.
//
//   { messages }  -> { content, stop_reason, left }
//
// The page keeps the conversation and runs the tool calls on its editor
// (src/design/assistant/); this holds the API key, adds the instructions and
// the tool list (so neither can be changed from the browser), checks the
// limits and calls Claude once. Each step's real cost, from the usage the API
// reports, is added up in the AI_LIMITS KV namespace:
//
//   ASSISTANT_USER_DAY_USD  what one account may spend a UTC day (default 0.50)
//   ASSISTANT_DAY_USD       what the whole site may spend a UTC day (default 3)
//   ASSISTANT_MODEL         default claude-haiku-5-5
//   ASSISTANT_EFFORT        low | medium | high (default medium)
//   ASSISTANT_OPEN          "1" lets any signed-in account use it; otherwise
//                           only admins (ADMIN_EMAILS) can, while it's a prototype
//   ANTHROPIC_API_KEY       the secret; without it the route says it's off
import Anthropic from "@anthropic-ai/sdk";
import { personalise } from "../site.config.js";
import { TOOLS, systemPrompt } from "../src/design/assistant/tools.js";
import { admins, currentUser } from "./accounts.js";

const MAX_MESSAGES = 120;
const MAX_BYTES = 400_000;
const MAX_WORDS = 2000;
const BLOCKS = new Set(["text", "tool_use", "tool_result", "thinking", "redacted_thinking"]);

// US dollars per million tokens: input, output, cache read, cache write (5 minutes).
export const PRICES = {
  "claude-haiku-5-5": { in: 0.1, out: 0.5, read: 0.01, write: 0.125 },
  "claude-sonnet-5-5": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-opus-5-5": { in: 4, out: 20, read: 0.2, write: 5 },
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8" } });

// What a call cost, in US dollars, from the usage the API reports.
export function costOf(model, usage = {}) {
  const p = PRICES[model] ?? PRICES["claude-sonnet-5-5"];
  return (
    ((usage.input_tokens ?? 0) * p.in +
      (usage.output_tokens ?? 0) * p.out +
      (usage.cache_read_input_tokens ?? 0) * p.read +
      (usage.cache_creation_input_tokens ?? 0) * p.write) /
    1e6
  );
}

// The conversation from the page, checked: the right shape, not too long, and
// ending with the person's turn. Returns the messages or a reason.
export function checkMessages(messages) {
  if (!Array.isArray(messages) || !messages.length) return { error: "Say what you'd like to make." };
  if (messages.length > MAX_MESSAGES || JSON.stringify(messages).length > MAX_BYTES) {
    return { error: "This chat is long now. Start a new one (the design stays as it is)." };
  }
  for (const m of messages) {
    if (m?.role !== "user" && m?.role !== "assistant") return { error: "That chat isn't valid." };
    if (!Array.isArray(m.content) || !m.content.length) return { error: "That chat isn't valid." };
    if (m.content.some((b) => !BLOCKS.has(b?.type))) return { error: "That chat isn't valid." };
  }
  if (messages[0].role !== "user" || messages[messages.length - 1].role !== "user") return { error: "That chat isn't valid." };
  const last = messages[messages.length - 1].content.filter((b) => b.type === "text");
  if (last.some((b) => typeof b.text !== "string" || b.text.length > MAX_WORDS)) return { error: `Keep a message under ${MAX_WORDS} characters.` };
  return { messages };
}

const today = () => new Date().toISOString().slice(0, 10);
const micro = (usd) => Math.round(usd * 1e6);
async function spent(kv, key) {
  return Number((await kv.get(key)) || 0) / 1e6;
}
async function add(kv, key, usd) {
  const now = Number((await kv.get(key)) || 0) + micro(usd);
  await kv.put(key, String(now), { expirationTtl: 3 * 24 * 60 * 60 });
  return now / 1e6;
}

export default async function designAssistant(request, env) {
  if (request.method !== "POST") return json({ error: "POST only" }, 405);
  if (!env.ANTHROPIC_API_KEY || !env.AI_LIMITS) return json({ error: "The design assistant isn't switched on here yet." }, 503);

  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in to use the design assistant.", signIn: true }, 401);
  if (env.ASSISTANT_OPEN !== "1" && !admins(env).includes(String(user.email).toLowerCase())) {
    return json({ error: "The design assistant is still being tested. It's coming soon." }, 403);
  }

  const body = await request.json().catch(() => ({}));
  const checked = checkMessages(body.messages);
  if (checked.error) return json({ error: checked.error }, 400);

  const perUser = Number(env.ASSISTANT_USER_DAY_USD || 0.5);
  const perDay = Number(env.ASSISTANT_DAY_USD || 3);
  const day = today();
  const mine = `assist:${day}:u${user.id}`;
  const all = `assist:${day}:all`;
  const [usedMine, usedAll] = await Promise.all([spent(env.AI_LIMITS, mine), spent(env.AI_LIMITS, all)]);
  if (usedAll >= perDay) return json({ error: "The design assistant is resting until tomorrow. Everything in the editor still works by hand.", left: 0 }, 429);
  if (usedMine >= perUser) return json({ error: "You've used today's share of the design assistant. It resets at midnight UTC.", left: 0 }, 429);

  const model = env.ASSISTANT_MODEL || "claude-haiku-5-5";
  const params = {
    model,
    max_tokens: 16000,
    system: systemPrompt({ filaments: personalise.filaments }),
    tools: TOOLS,
    messages: checked.messages,
    output_config: { effort: env.ASSISTANT_EFFORT || "medium" },
    // Caches the instructions, the tools and the chat so far for the next step.
    cache_control: { type: "ephemeral" },
  };

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 90_000 });
  let res;
  try {
    // Haiku has no server-side fallback; the larger models fall back on a
    // policy decline to the model Anthropic picks.
    res = model.startsWith("claude-haiku")
      ? await client.messages.create(params)
      : await client.beta.messages.create({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
  } catch (err) {
    console.error("design-assistant:", err?.status ?? "", err?.message ?? err);
    if (err instanceof Anthropic.RateLimitError) return json({ error: "The assistant is busy. Try again in a minute." }, 503);
    if (err instanceof Anthropic.BadRequestError) return json({ error: "The assistant couldn't read this chat. Start a new one (the design stays as it is)." }, 400);
    return json({ error: "The assistant couldn't answer just now. Try again in a moment." }, 502);
  }

  const cost = costOf(res.model ?? model, res.usage);
  const [nowMine] = await Promise.all([add(env.AI_LIMITS, mine, cost), add(env.AI_LIMITS, all, cost)]);
  console.log(
    `design-assistant: ${res.model} ${res.stop_reason} in=${res.usage?.input_tokens} read=${res.usage?.cache_read_input_tokens} write=${res.usage?.cache_creation_input_tokens} out=${res.usage?.output_tokens} $${cost.toFixed(5)}`,
  );
  return json({
    content: res.content,
    stop_reason: res.stop_reason,
    // How much of today's share is left, 0 to 1, for the panel's bar.
    left: Math.max(0, Math.round((1 - nowMine / perUser) * 100) / 100),
  });
}
