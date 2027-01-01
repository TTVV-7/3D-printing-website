// The firm price on a quote request, worked out again here before the request
// is saved or emailed. The browser says which price it showed, but anyone can
// send anything, so nothing it says is used: each file is read back from R2,
// matched by its contents to the slicer's own answer, and priced with the same
// maths the form uses (src/lib/firmPrice.js).
import { estimate as cfg } from "../site.config.js";
import { firmPrice, sliceOptions, typeOf } from "../src/lib/firmPrice.js";
import { isPhoto } from "../src/lib/photos.js";
import { findSlice, sliceQuery } from "./slice.js";

const FILE = /^requests\/[\w-]{1,40}\/[^/\\]{1,140}$/;
const COLOUR = /^(#[0-9a-f]{6}|[a-z-]{0,20})$/i;
const MAX_MODELS = 10;

// The R2 key in a file's link (/api/sticker-file?p=...), or null.
function keyOf(file) {
  try {
    const p = new URL(file.url).searchParams.get("p") || "";
    return FILE.test(p) ? p : null;
  } catch {
    return null;
  }
}

async function sha256(env, key) {
  const obj = key && (await env.UPLOADS.get(key));
  if (!obj) return null;
  // Hashed as it streams past: a 90 MB model wouldn't fit in memory.
  const digest = new crypto.DigestStream("SHA-256");
  await obj.body.pipeTo(digest);
  const bytes = new Uint8Array(await digest.digest);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function priceOf(env, entry) {
  const files = Array.isArray(entry.files) ? entry.files : [];
  // Anything besides sliced models and photos needs a look first.
  if (!env.SLICER || entry.url || files.some((f) => f?.kind === "personalise")) return null;
  const models = files.filter((f) => !isPhoto(f?.name));
  const options = sliceOptions(entry, cfg);
  if (!options || !models.length || models.length > MAX_MODELS) return null;

  const slices = [], picked = [];
  for (const f of models) {
    const query = sliceQuery({ ...options, type: typeOf(f.name), scale: f.estimate?.inches ? 25.4 : 1 });
    const hash = query && (await sha256(env, keyOf(f)));
    const found = hash && (await findSlice(env, hash, query));
    if (!found?.ok) return null;
    // Fewer colours picked than the file prints in: something's off.
    const keys = f.estimate?.colours ?? null;
    if (keys && !(Array.isArray(keys) && keys.length >= (found.colours || 1) && keys.length <= 4 && keys.every((k) => COLOUR.test(k)))) return null;
    slices.push(found);
    picked.push(keys);
  }
  const firm = firmPrice(slices, { ...options, quantity: entry.quantity, picked }, cfg);
  return firm && { ...firm, options, models, slices };
}

const round2 = (n) => Math.round(n * 100) / 100;

// The request with its firm price checked. `note` adds a line about it to the
// details, for the admin panel and the notification email.
export async function withFirmPrice(env, entry, { note = false } = {}) {
  if (!entry?.estimate?.firm) return entry;
  const shown = Math.round(Number(entry.estimate.price?.[0])) || 0;
  let firm = null;
  try {
    firm = await priceOf(env, entry);
  } catch (err) {
    console.error("firm price:", err.message);
  }
  const say = (line) => (note ? [line, entry.details].filter(Boolean).join("\n\n") : entry.details);

  if (!firm) {
    return {
      ...entry,
      estimate: { ...entry.estimate, firm: false },
      details: say(`CHECK THE PRICE: the form said a firm price of $${shown}, but it couldn't be confirmed when this was sent.`),
    };
  }
  const { quantity, price, options, colours, colourFee } = firm;
  return {
    ...entry,
    quantity,
    // "Not sure" was priced in this, so that's what the price is for.
    material: entry.material || options.material,
    files: entry.files.map((f) => {
      const i = firm.models.indexOf(f);
      if (i < 0) return f;
      const { grams, hours } = firm.slices[i];
      return { ...f, estimate: { ...f.estimate, grams: round2(grams * quantity), hours: round2(hours * quantity), price: [firm.each[i], firm.each[i]] } };
    }),
    weightG: Math.round(firm.grams),
    printTimeHrs: round2(firm.hours),
    filamentCost: round2(firm.filamentCost),
    timeCost: round2(firm.timeCost),
    totalCost: price,
    estimate: { ...entry.estimate, firm: true, partial: false, price: [price, price] },
    details: say(
      `Firm price given: $${price} before tax and shipping. Sliced at ${Math.round(firm.grams)} g and ${firm.hours.toFixed(1)} h for ${quantity} ${quantity === 1 ? "copy" : "copies"}, ${options.material}${colours > 1 ? ` in ${colours} colours` : ""}${colourFee ? ` (colour +$${colourFee})` : ""}, ${options.quality === "fine-nozzle" ? "0.2 mm nozzle" : `${options.quality.replace("-", " ")} quality`}.${colours > 1 ? " Grams and hours are for one colour: swapping colours takes longer." : ""}`,
    ),
  };
}
