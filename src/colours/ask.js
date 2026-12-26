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

export async function askClaude({ part, areas, ask }) {
  const groups = groupAreas(areas);
  const { numberedPictures } = await import("./pictures.js");
  const images = numberedPictures(part.geometries, areas.ids, groups);
  await waitForToken();
  const res = await fetch("/api/colour", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...turnstileHeaders() },
    body: JSON.stringify({ ask, areas: groups.length, parts: areas.kind === "parts", images }),
  });
  const answer = await res.json();
  if (!res.ok) throw Object.assign(new Error("no answer"), { say: answer.error });
  const painted = {};
  groups.forEach((ids, i) => ids.forEach((id) => answer.areas[i + 1] && (painted[id] = answer.areas[i + 1])));
  // Anything it wasn't asked about, or missed, takes the colour of the biggest area.
  return { base: answer.areas[1] ?? Object.values(answer.areas)[0], areas: painted, names: answer.names, note: answer.note };
}
