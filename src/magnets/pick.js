// What the picked pieces come to, and the request that goes to the quote form.

export const isCoaster = (piece, collections) => collections[piece.in] === "Coasters";

// The price each at a given count: tiers are [{ from, price }], smallest first.
export const priceAt = (tiers, n) => tiers.filter((t) => n >= t.from).at(-1)?.price ?? tiers[0].price;

/** @param {Record<string, number>} picked piece id -> how many */
export function total(picked, { pieces, collections }, prices) {
  let magnets = 0, coasters = 0;
  for (const p of pieces) {
    const n = picked[p.id] || 0;
    if (isCoaster(p, collections)) coasters += n;
    else magnets += n;
  }
  const each = { magnet: priceAt(prices.magnet, magnets), coaster: priceAt(prices.coaster, coasters) };
  return { magnets, coasters, count: magnets + coasters, each, price: magnets * each.magnet + coasters * each.coaster };
}

export function search(pieces, collections, words, only) {
  const want = words.toLowerCase().split(/\s+/).filter(Boolean);
  return pieces.filter((p) => {
    if (only != null && p.in !== only) return false;
    const text = `${p.name} ${collections[p.in]} ${p.colours.join(" ")}`.toLowerCase();
    return want.every((w) => text.includes(w));
  });
}

export function requestText(picked, catalog, prices, wish) {
  const t = total(picked, catalog, prices);
  const lines = ["World Drive magnets, from the magnets page:"];
  for (const p of catalog.pieces) {
    const n = picked[p.id];
    if (n) lines.push(`- ${n} × ${p.name} (${p.id}) at $${isCoaster(p, catalog.collections) ? t.each.coaster : t.each.magnet} each`);
  }
  if (wish.trim()) lines.push(`- Something new: ${wish.trim()}`);
  if (t.count) lines.push(`Listed total: $${t.price} before tax.`);
  lines.push("Colour changes / notes: ");
  return lines.join("\n");
}
