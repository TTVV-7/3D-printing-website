import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRight, Minus, Plus, Search, X } from "lucide-react";
import { clsx } from "clsx";
import { track } from "@vercel/analytics";
import { estimate, magnets as PRICES } from "../../site.config.js";
import catalog from "./catalog.json";
import { requestText, search, total } from "./pick.js";

const { pieces: PIECES, collections: COLLECTIONS } = catalog;
const COUNTS = COLLECTIONS.map((_, i) => PIECES.filter((p) => p.in === i).length);
const CREDITED = PIECES.filter((p) => p.by);
const single = PRICES.magnet[0].price;

function Piece({ piece, n, onChange }) {
  return (
    <li className={clsx("group relative flex flex-col rounded-2xl bg-[#f4f6f8] ring-1 transition", n ? "ring-2 ring-flame" : "ring-ink/5 hover:ring-ink/20")}>
      <button type="button" onClick={() => onChange(n ? 0 : 1)} aria-pressed={n > 0} aria-label={`${n ? "Take out" : "Pick"} ${piece.name}`} className="relative aspect-square overflow-hidden rounded-t-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame">
        <img src={`/magnets/${piece.id}.webp`} width={piece.w} height={piece.h} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03]" />
      </button>
      <div className="flex min-h-[4.25rem] items-center justify-between gap-2 rounded-b-2xl bg-white px-3 py-2.5">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold leading-tight">{piece.name}</h3>
          <p className="mt-0.5 text-xs text-ink/55">{piece.size[0]} × {piece.size[1]} mm</p>
        </div>
        {n ? (
          <div className="flex shrink-0 items-center rounded-full bg-ink text-white">
            <button type="button" aria-label={`One fewer ${piece.name}`} onClick={() => onChange(n - 1)} className="grid h-9 w-8 place-items-center"><Minus size={14} /></button>
            <span className="min-w-4 text-center text-sm font-semibold tabular-nums" aria-live="polite">{n}</span>
            <button type="button" aria-label={`One more ${piece.name}`} onClick={() => onChange(Math.min(99, n + 1))} className="grid h-9 w-8 place-items-center"><Plus size={14} /></button>
          </div>
        ) : (
          <button type="button" aria-label={`Add ${piece.name}`} onClick={() => onChange(1)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ink/15 hover:border-flame hover:text-flame"><Plus size={16} /></button>
        )}
      </div>
    </li>
  );
}

export function MagnetsPage() {
  const [only, setOnly] = useState(null);
  const [words, setWords] = useState("");
  const [picked, setPicked] = useState({});
  const [wish, setWish] = useState("");

  const shown = useMemo(() => search(PIECES, COLLECTIONS, words, only), [words, only]);
  const sum = total(picked, catalog, PRICES);
  const ready = sum.count > 0 || wish.trim().length > 0;

  function request() {
    track("Magnet order", { pieces: sum.count, total: sum.price, wish: wish.trim().length > 0 });
    try {
      sessionStorage.setItem("quote-prefill", JSON.stringify({ details: requestText(picked, catalog, PRICES, wish), material: "PLA" }));
    } catch {
      // No storage: the quote form opens empty.
    }
    location.href = "/#quote";
  }

  // The catalog comes back above the form, so scroll once it's there.
  function askFor(e) {
    e.preventDefault();
    flushSync(() => {
      setWish(words);
      setWords("");
      setOnly(null);
    });
    document.getElementById("ask").scrollIntoView();
  }

  const chip = (on) => clsx("shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors lg:px-3 lg:py-1.5", on ? "bg-ink text-white" : "bg-white text-ink/75 ring-1 ring-ink/10 hover:text-ink");

  return (
    <>
      <section className="bg-ink pb-12 pt-24 text-white sm:pb-16 sm:pt-28">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.25fr]">
          <div>
            <h1 className="text-4xl font-bold sm:text-6xl">Tiny fridge magnets of nearly everything.</h1>
            <p className="mt-5 max-w-xl text-white/75 sm:text-lg">
              {PIECES.length} pieces from <a href="https://worlddrive.app" className="underline decoration-white/40 underline-offset-4 hover:decoration-white">World Drive</a>, our driving game: its cars, diggers, rovers, landmarks and planets, carved in up to four solid colours. Pick the ones you like and we print them in Vancouver.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a href="#pick" className="btn-primary">Pick your magnets</a>
              <p className="text-sm text-white/75">
                ${single} each, {PRICES.magnet.slice(1).map((t) => `$${t.price} each for ${t.from} or more`).join(", ")}
              </p>
            </div>
          </div>
          <img src="/magnets/door.jpg" width="1600" height="1050" alt="Thirteen magnets laid out: a monster truck, the Earth, a rocket, Science World, the Gastown steam clock, an excavator, Saturn, an orca, a tuk-tuk, a Mars rover, a robot, Olympus Mons and a waving astronaut" className="w-full rounded-2xl" />
        </div>
      </section>

      <section className="bg-paper pb-32 pt-10" id="pick" aria-label="The catalog">
        <div className="sticky top-16 z-30 border-b border-ink/10 bg-paper/95 py-3 backdrop-blur">
          <div className="container-page flex flex-col gap-3 lg:flex-row-reverse lg:items-center">
            <label className="relative lg:w-56 lg:shrink-0">
              <span className="sr-only">Search the magnets</span>
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/45" />
              <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Search: truck, Paris, orca" className="field h-10 rounded-full pl-10" />
            </label>
            <div className="-mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible" role="group" aria-label="Collections">
              <button type="button" aria-pressed={only === null} onClick={() => setOnly(null)} className={chip(only === null)}>All {PIECES.length}</button>
              {COLLECTIONS.map((c, i) => (
                <button key={c} type="button" aria-pressed={only === i} onClick={() => setOnly(i)} className={chip(only === i)}>
                  {c} <span className="opacity-60">{COUNTS[i]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="container-page">
          {COLLECTIONS.map((c, i) => {
            const group = shown.filter((p) => p.in === i);
            return group.length > 0 && (
              <div key={c} className="pt-10">
                <h2 className="text-2xl font-bold">{c}</h2>
                {c === "Coasters" && <p className="mt-1 text-ink/65">94 mm across, with a raised rim so a glass sits level over the craters. ${PRICES.coaster[0].price} each, ${PRICES.coaster[1].price} each for {PRICES.coaster[1].from} or more. Best with cold drinks: a hot mug can soften the plastic.</p>}
                <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {group.map((p) => (
                    <Piece key={p.id} piece={p} n={picked[p.id] || 0} onChange={(n) => setPicked((q) => ({ ...q, [p.id]: n }))} />
                  ))}
                </ul>
              </div>
            );
          })}
          {shown.length === 0 && (
            <div className="py-20 text-center">
              <p className="text-lg font-semibold">We haven't made that one yet.</p>
              <p className="mt-2 text-ink/65">Tell us what it is and we'll make it.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <a href="#ask" onClick={askFor} className="btn-primary">Ask for “{words}”</a>
                <button type="button" onClick={() => { setWords(""); setOnly(null); }} className="btn-outline-dark">Show everything</button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20" id="ask">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Want one that isn't here?</h2>
            <p className="mt-4 max-w-lg text-ink/70">Your own car, your dog, your building, another crater on Mars, or any of these in different colours. Tell us and we'll send a price.</p>
            <label className="mt-6 block text-sm font-medium">
              What should we make?
              <textarea rows={3} value={wish} onChange={(e) => setWish(e.target.value)} placeholder="e.g. my blue 1992 pickup with a canoe on top" className="field mt-1" />
            </label>
            <button type="button" onClick={request} disabled={!ready} className="btn-primary mt-4 disabled:opacity-40">Send this request <ArrowRight size={18} /></button>
          </div>
          <dl className="divide-y divide-ink/10 text-sm sm:text-base">
            {[
              ["Size", "Most are 5 to 7 cm on the long side and 5 to 7 mm thick."],
              ["Colours", "Up to four solid filament colours each, printed with a fine 0.2 mm nozzle. No paint, no stickers. Swap any colour at no extra cost."],
              ["Magnet", "One 10 × 2 mm magnet, glued into the back. Small magnets are dangerous if swallowed, so keep these away from young children."],
              ["Pictures", "These are computer pictures of the print files, so the printed piece will show fine layer lines."],
              ["Ordering", `Pick your pieces and send the list. We confirm by email before anything is charged. Orders start at $${estimate.orderMinimum}.`],
            ].map(([t, d]) => (
              <div key={t} className="grid gap-1 py-4 sm:grid-cols-[7rem_1fr]">
                <dt className="font-semibold">{t}</dt>
                <dd className="text-ink/70">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-paper py-10 text-xs text-ink/60">
        <div className="container-page">
          <details>
            <summary className="cursor-pointer font-semibold text-ink/75">Credits for the 3D models and maps</summary>
            <p className="mt-3 max-w-3xl">
              Planets and craters use maps from NASA, the USGS, ESA and DLR. The pieces below are carved from models and pictures by other makers, shared under <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; we turned them into reliefs in a few colours. Everything else was made for World Drive. Landmarks and vehicles are shown as they look; none of their owners are connected with us.
            </p>
            <ul className="mt-3 columns-1 gap-8 sm:columns-2 lg:columns-3">
              {CREDITED.map((p) => (
                <li key={p.id} className="mb-1 break-inside-avoid">{p.name}: <a className="underline" href={p.by[2]} rel="noopener">{p.by[0]}</a> by {p.by[1]}</li>
              ))}
            </ul>
          </details>
        </div>
      </section>

      {sum.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink text-white" role="region" aria-label="Your magnets">
          <div className="container-page flex items-center gap-3 py-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="hidden min-w-0 gap-1.5 overflow-hidden sm:flex">
                {PIECES.filter((p) => picked[p.id]).slice(0, 8).map((p) => (
                  <img key={p.id} src={`/magnets/${p.id}.webp`} alt={p.name} className="h-11 w-11 shrink-0 rounded-lg bg-[#f4f6f8] object-contain p-0.5" />
                ))}
              </div>
              <p className="whitespace-nowrap">
                <span className="block font-semibold">{sum.count} {sum.count > 1 ? "pieces" : "piece"}, ${sum.price}</span>
                <span className="block text-xs text-white/60">{sum.price < estimate.orderMinimum ? `Orders start at $${estimate.orderMinimum}` : "Before tax"}</span>
              </p>
            </div>
            <button type="button" onClick={() => setPicked({})} aria-label="Clear my picks" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10"><X size={18} /></button>
            <button type="button" onClick={request} className="btn-primary h-11 shrink-0 px-5">Request these <ArrowRight size={18} /></button>
          </div>
        </div>
      )}
    </>
  );
}
