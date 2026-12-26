import { useEffect, useState } from "react";
import { turnstileHeaders, waitForToken } from "../lib/turnstile.js";
import { groupAreas } from "./regions.js";

// "Let Claude colour it": draws the model with its areas numbered, asks the
// site's Worker (cloudflare/colour.js) and turns the answer into colours.
let status; // one check per page load
const isOn = () => (status ??= fetch("/api/colour").then((r) => r.json()).then((d) => d.on === true).catch(() => false));

// Whether to offer it, asked once there's a model to colour.
export function useClaudeColours(needed) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    isOn().then((v) => live && setOn(v));
    return () => {
      live = false;
    };
  }, [needed]);
  return on;
}

const triangles = (part) => part.geometries.reduce((n, g) => n + g.attributes.position.count / 3, 0);

export async function askClaude({ part, areas, ask }) {
  const [{ MAX_PAINT_TRIANGLES }, { frameOf }, { numberedPictures }] = await Promise.all([import("./paint3mf.js"), import("./freehand.js"), import("./pictures.js")]);
  if (triangles(part) > MAX_PAINT_TRIANGLES) throw Object.assign(new Error("too detailed"), { say: "This model is too detailed for Claude to paint here. Describe the colours in your request instead." });
  const groups = groupAreas(areas);
  const scale = part.inches ? 25.4 : 1;
  const { lo, hi } = frameOf(part.geometries.map((g) => g.attributes.position.array));
  const images = numberedPictures(part.geometries, areas.ids, groups);
  await waitForToken();
  const res = await fetch("/api/colour", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...turnstileHeaders() },
    body: JSON.stringify({ ask, areas: groups.length, parts: areas.kind === "parts", size: hi.map((v, k) => (v - lo[k]) * scale), images }),
  });
  const answer = await res.json();
  if (!res.ok) throw Object.assign(new Error("no answer"), { say: answer.error });
  const { base, paint, names, note } = answer;
  const steps = paint.map((s) => (s.areas ? { ...s, areas: s.areas.flatMap((n) => groups[n - 1] ?? []) } : s));
  if (steps.some((s) => !s.fill)) {
    const { freePaint } = await import("./free.js");
    const free = freePaint(part.geometries, areas, { base, steps, scale });
    return { base: free.base, areas: {}, free, names, note };
  }
  // Whole areas only: the same as colouring by hand, so taps can carry on from it.
  const painted = {};
  for (const s of steps) (s.areas ?? groups.flat()).forEach((id) => (painted[id] = s.colour));
  return { base, areas: painted, free: null, names, note };
}
