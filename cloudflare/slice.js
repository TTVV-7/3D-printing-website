// /api/slice: the quote form's way to the real slicer (slicer/, a Worker of
// its own, reached through the SLICER binding in wrangler.jsonc).
//
//   GET                              -> { on } : is it switched on, with room left?
//   GET  ?sha256&type&quality&...    -> an earlier answer for that very file, or 404
//   POST ?type&quality&material&scale, the file as the body -> its grams and hours
//
// The file streams through to the slicer and isn't kept. Without the binding,
// or once a cap in slicer/worker/usage.js is reached, the form simply stays on
// its instant estimate.
import { estimate as cfg } from "../site.config.js";
import { MAX_FILE_BYTES } from "../src/lib/limits.js";

const QUALITIES = ["draft", "standard", "fine", "extra-fine", "fine-nozzle"];
const json = (obj, status = 200) => Response.json(obj, { status, headers: { "cache-control": "no-store" } });
const refuse = (reason, status) => json({ ok: false, reason }, status);

// The query for the slicer from anything that names a slice, or null.
export function sliceQuery({ type, quality, material, scale }) {
  const by = Number(scale ?? 1);
  if (!["stl", "3mf"].includes(type) || !QUALITIES.includes(quality) || !Object.hasOwn(cfg.materials, material) || ![1, 25.4].includes(by)) return null;
  return new URLSearchParams({ type, quality, material, scale: String(by) });
}

// Until COLOUR_PRICES is "on" (wrangler.jsonc), a file sliced in several colours
// gets no firm price and stays an estimate. So does one from a slicer that hasn't
// been updated yet, which counts the colour changes in its grams and hours.
const priced = (env, answer) => (answer.ok && answer.colours > 1 && (env.COLOUR_PRICES !== "on" || !answer.filaments) ? { ok: false, reason: "colours" } : answer);

// An earlier answer for a file with this hash, or null.
export async function findSlice(env, sha256, query) {
  const q = new URLSearchParams(query);
  q.set("sha256", sha256);
  const res = await env.SLICER.fetch(`https://slicer/result?${q}`);
  return res.ok ? priced(env, await res.json()) : null;
}

// Counts one visitor's slices without the slicer ever seeing their address.
async function visitor(request) {
  const text = `slice:${request.headers.get("cf-connecting-ip") || "unknown"}`;
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...bytes.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default async function slice(request, env) {
  const url = new URL(request.url);
  const asked = Object.fromEntries(url.searchParams);
  try {
    if (request.method === "GET" && !asked.sha256) {
      if (!env.SLICER) return json({ on: false });
      const { on } = await (await env.SLICER.fetch("https://slicer/status")).json();
      return json({ on: Boolean(on) });
    }
    if (!env.SLICER) return refuse("off", 503);
    const query = sliceQuery(asked);
    if (!query) return refuse("bad-request", 400);

    if (request.method === "GET") {
      const found = /^[0-9a-f]{64}$/.test(asked.sha256) && (await findSlice(env, asked.sha256, query));
      return found ? json(found) : refuse("unknown", 404);
    }
    if (request.method !== "POST") return refuse("bad-request", 405);

    const size = Number(request.headers.get("content-length"));
    if (!(size > 0) || size > MAX_FILE_BYTES || !request.body) return refuse("file-size", 413);
    const res = await env.SLICER.fetch(`https://slicer/slice?${query}`, {
      method: "POST",
      headers: { "x-size": String(size), "x-visitor": await visitor(request) },
      body: request.body,
      signal: request.signal,
    });
    return json(priced(env, await res.json()), res.status);
  } catch (err) {
    console.error("slice:", err.message);
    return request.method === "GET" && !asked.sha256 ? json({ on: false }) : refuse("down", 503);
  }
}
