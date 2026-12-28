// Pickup spots (site.pickupSpots in site.config.js): looking them up, and the
// loud line that goes at the top of the order email for a flagged spot.
import { site } from "../../site.config.js";

export const SPOTS = site.pickupSpots;

// The spot for a key, or the first (the default) for anything else.
export const spotOf = (key) => SPOTS.find((s) => s.key === key) || SPOTS[0];

// The spot a "Pickup in Burnaby" line names, or null.
export const spotNamed = (text) => {
  const name = /^Pickup in (.+)$/.exec(String(text || "").trim())?.[1];
  return (name && SPOTS.find((s) => s.name === name)) || null;
};

// "Burnaby (near BCIT / Deer Lake)"
export const spotLabel = (spot) => (spot.area ? `${spot.name} (${spot.area})` : spot.name);

const forwardLine = (spot) => `Remember to forward this to whoever hands over ${spot.name} pickups.`;

// For the order email you get: lines to put first in the details when the
// order is picked up at a flagged spot, else none.
export function pickupBanner(spot) {
  if (!spot?.flag) return [];
  return [
    `>>> ${spot.name.toUpperCase()} PICKUP: ${spotLabel(spot)} <<<`,
    ...(spot.note ? ["Check this order can go there before you quote it."] : []),
    forwardLine(spot),
    "",
  ];
}

// "[Burnaby pickup] " before the title of a flagged spot's order, so it
// stands out in the inbox.
export const pickupTitle = (spot) => (spot?.flag ? `[${spot.name} pickup] ` : "");

// The same details once the spot has a contact who gets their own copy: no
// need to forward it. Only the server knows (api/_pickup.js).
export const contactNoted = (details, spot) =>
  String(details || "").replace(forwardLine(spot), `Your ${spot.name} contact gets their own short copy of this.`);

// The details without those lines, for the customer's own email.
export function withoutBanner(details, spot) {
  const banner = pickupBanner(spot).filter(Boolean);
  if (!banner.length) return String(details || "");
  const drop = new Set([...banner, ...banner.map((line) => contactNoted(line, spot))]);
  return String(details || "").split("\n").filter((line) => !drop.has(line)).join("\n").trim();
}
