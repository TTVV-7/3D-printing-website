import { useMemo } from "react";
import { Package, Store } from "lucide-react";
import { clsx } from "clsx";
import { quoteShipping as cfg } from "../../site.config.js";
import { daysTo, guessGrams, shippingPrice, zoneOf } from "../lib/quoteShipping.js";
import { SPOTS, spotOf } from "../lib/pickup.js";

// Pickup (at one of site.pickupSpots), or shipping at a flat price
// (quoteShipping.js), for the quote form.

export const DELIVERY_EMPTY = { delivery: "pickup", pickupAt: SPOTS[0].key, postal: "" };

const daysText = ([a, b]) => `${a}–${b} business days`;

// What the form sends: { method: "pickup", at }, or { method: "ship" } with
// `kind` "flat", "free" or "quote", or null while there's no measured model to
// tell a small parcel from a big one.
export function useDelivery(form, estimate) {
  return useMemo(() => {
    if (form.delivery !== "ship") {
      const spot = spotOf(form.pickupAt);
      return { method: "pickup", at: spot.key, spot, summary: `Pickup in ${spot.name}` };
    }
    const qty = Math.max(1, Number(form.quantity) || 1);
    const postal = form.postal.trim().toUpperCase();
    const zone = zoneOf(form.postal);
    const days = daysTo(zone);
    const to = `Ship to ${postal || "(no postal code)"}`;
    // A part that couldn't be measured could be any size.
    const sure = estimate.parts.length > 0 && estimate.parts.every((p) => p.status === "ok" && !p.checks.unreliable);
    if (!sure || !estimate.order) {
      return { method: "ship", kind: null, price: null, zone, days, postal, summary: `${to}: $${cfg.flat} flat if it's a small parcel, still to confirm.` };
    }
    const items = estimate.parts.map((p) => ({ size: p.measure.size, qty }));
    const grams = estimate.order.grams || items.reduce((s, i) => s + guessGrams(i.size, qty, form.material), 0);
    const { kind, price } = shippingPrice(items, grams, estimate.order.low);
    const cost = { flat: `$${price} flat, tracked`, free: `free, tracked (printing over $${cfg.freeOver})`, quote: "bigger than a small parcel, shipping to quote" }[kind];
    return { method: "ship", kind, price, zone, days, postal, grams, summary: `${to}: ${cost}. About ${Math.round(grams)} g.` };
  }, [form.delivery, form.pickupAt, form.postal, form.quantity, form.material, estimate]);
}

// For the request: what's chosen, as data for the admin panel and emails.
export function deliveryEntry(d) {
  if (d.method === "pickup") return { method: "pickup", at: d.at };
  return { method: "ship", postal: d.postal || null, by: d.kind, price: d.price, days: d.days, grams: d.grams ? Math.round(d.grams) : null };
}

export function Delivery({ form, setForm, delivery }) {
  const chip = (on) =>
    clsx("flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm ring-1 transition", on ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40");
  const small = (on) => clsx("block text-xs", on ? "text-white/60" : "text-ink/50");
  const ship = form.delivery === "ship";

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Getting it to you" className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        {SPOTS.map((spot) => {
          const on = !ship && spotOf(form.pickupAt).key === spot.key;
          return (
            <button key={spot.key} type="button" onClick={() => setForm((f) => ({ ...f, delivery: "pickup", pickupAt: spot.key }))} aria-pressed={on} className={chip(on)}>
              <Store size={16} className="flex-none" /> <span><span className="block font-semibold">Pick up in {spot.name}</span><span className={small(on)}>Free{spot.area ? ` · ${spot.area}` : ""}</span></span>
            </button>
          );
        })}
        <button type="button" onClick={() => setForm((f) => ({ ...f, delivery: "ship" }))} aria-pressed={ship} className={chip(ship)}>
          <Package size={16} className="flex-none" /> <span><span className="block font-semibold">Ship anywhere in Canada</span><span className={small(ship)}>${cfg.flat} flat for small parcels</span></span>
        </button>
      </div>

      {!ship && (
        <p className="text-xs text-ink/50">
          {spotOf(form.pickupAt).note && <span className="font-medium text-ink/70">{spotOf(form.pickupAt).note} </span>}
          I'll email you the exact pickup spot and a time when it's ready.
        </p>
      )}

      {ship && (
        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink/75">
              Postal code {delivery.zone && <span className="font-normal text-ink/45">· {delivery.zone.name}</span>}
            </span>
            <input className="field block max-w-[12rem] uppercase" value={form.postal} onChange={(e) => setForm((f) => ({ ...f, postal: e.target.value }))} autoComplete="postal-code" placeholder="V5K 0A1" maxLength={7} />
          </label>
          <p className="text-xs text-ink/55">
            {delivery.kind === "quote"
              ? "This is more than a small parcel, so I'll quote shipping when I reply."
              : delivery.kind === "free"
                ? `Free shipping: your printing is over $${cfg.freeOver}.`
                : `Tracked, $${cfg.flat} flat for small parcels (up to about ${cfg.smallGrams / 1000} kg packed), free once printing is over $${cfg.freeOver}. Bigger ones are quoted.`}
            {delivery.days && ` About ${daysText(delivery.days)} in the mail once it's printed.`}
          </p>
        </div>
      )}
    </div>
  );
}
