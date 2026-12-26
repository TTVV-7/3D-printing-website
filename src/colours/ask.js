// Asks the site's Worker to have Claude colour the model. DRAFT: the endpoint
// isn't built yet. It would get pictures of the model with its areas numbered,
// and answer { base, areas: {[id]: colour}, names: {[colour]: "tires"}, note }.
export async function askClaude({ part, areas, ask }) {
  const res = await fetch("/api/colour", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file: part.file.name, count: areas.count, ask }),
  });
  if (!res.ok) throw new Error("no answer");
  return res.json();
}
