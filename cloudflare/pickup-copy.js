// A short copy of an order to the people who hand over pickups at its spot
// (site.pickupSpots[].notify in site.config.js), e.g. the Burnaby contact.
// Only what they need to know an order is coming: what it is, how many and
// the customer's first name. No email, files or prices.
import { esc, layout, sendMail, EMAIL } from "../api/_mail.js";
import { deliveryOf } from "./accounts.js";
import { spotLabel, spotNamed } from "../src/lib/pickup.js";

export async function sendPickupCopy(entry) {
  const spot = spotNamed(deliveryOf(entry));
  const to = (spot?.notify || []).filter((e) => EMAIL.test(e));
  if (!to.length) return false;
  const what = String(entry.title || "An order").replace(/^\[[^\]]*pickup\]\s*/i, "").slice(0, 160);
  const first = String(entry.name || "").trim().split(/\s+/)[0].slice(0, 40) || "a customer";
  const qty = Number(entry.quantity) || 1;
  const heading = `New ${spot.name} pickup order`;
  const intro = `${esc(first)} asked to pick up their order in ${esc(spotLabel(spot))}. Tom will let you know when it's printed and when they're coming.`;
  const sent = await Promise.all(
    to.map((addr) =>
      sendMail({
        to: addr,
        subject: `${heading}: ${what.slice(0, 60)}`,
        html: layout({
          heading,
          intro,
          body: `<p style="margin:0;font-size:15px;line-height:1.55"><strong>${esc(what)}</strong>${qty > 1 ? ` × ${qty}` : ""}</p>`,
        }),
        text: `${heading}\n\n${first} asked to pick up their order in ${spotLabel(spot)}.\n${what}${qty > 1 ? ` x ${qty}` : ""}\n\nTom will let you know when it's printed and when they're coming.`,
      }),
    ),
  );
  return sent.some(Boolean);
}
