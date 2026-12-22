import { useMemo, useState } from "react";
import { ArrowRight, Check, Minus, Plus, Ruler, Sparkles } from "lucide-react";
import { clsx } from "clsx";
import { track } from "@vercel/analytics";
import { gridfinity as G, estimate } from "../../site.config.js";
import { FreeTag } from "../components/Header.jsx";
import { binHeightMm, maxUnits, planDrawer, PITCH } from "./kit.js";
import { FAQ } from "./faq.js";

// The labelled 2 x 1 bin in the gallery, opened as an editable copy.
const DESIGNER_BIN = "/design/?remix=gridfinity-2x1-bin-two-compartments-a73fc8";

const money = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const binKey = (b, h) => `${b.x}x${b.y}-${h}`;


function Stepper({ value, onChange, label }) {
  return (
    <div className="inline-flex items-center rounded-full border border-ink/15 bg-white">
      <button type="button" aria-label={`One fewer ${label}`} onClick={() => onChange(Math.max(0, value - 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-ink/5 disabled:opacity-30" disabled={!value}>
        <Minus size={14} />
      </button>
      <span className="w-7 text-center text-sm font-semibold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label={`One more ${label}`} onClick={() => onChange(Math.min(99, value + 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-ink/5">
        <Plus size={14} />
      </button>
    </div>
  );
}

// A tiny top-down sketch of a bin's footprint, one square per cell.
function Footprint({ x, y }) {
  const s = 9;
  return (
    <svg width={x * s + 2} height={y * s + 2} aria-hidden="true" className="shrink-0">
      {Array.from({ length: x * y }, (_, i) => (
        <rect key={i} x={1 + (i % x) * s} y={1 + Math.floor(i / x) * s} width={s - 1.5} height={s - 1.5} rx="1.5" className="fill-flame/20 stroke-flame" strokeWidth="1" />
      ))}
    </svg>
  );
}

function DrawerSketch({ plan }) {
  const { nx, ny, sideX, sideY } = plan;
  const W = nx * PITCH + 2 * sideX, D = ny * PITCH + 2 * sideY;
  const scale = 220 / Math.max(W, D);
  const pieces = [];
  let x0 = sideX;
  for (const w of plan.cols) {
    let y0 = sideY;
    for (const d of plan.rows) {
      pieces.push({ x: x0, y: y0, w: w * PITCH, d: d * PITCH });
      y0 += d * PITCH;
    }
    x0 += w * PITCH;
  }
  return (
    <svg viewBox={`-2 -2 ${W * scale + 4} ${D * scale + 4}`} className="h-auto w-full max-w-[260px]" role="img" aria-label={`Drawer plan: ${nx} by ${ny} cells in ${plan.plates.length} baseplates`}>
      <rect x="0" y="0" width={W * scale} height={D * scale} rx="3" className="fill-[#e9d6bd] stroke-[#b8925f]" strokeWidth="1.5" />
      {sideX >= 4 && <><rect x="0" y="0" width={sideX * scale} height={D * scale} className="fill-sky/70" /><rect x={(W - sideX) * scale} y="0" width={sideX * scale} height={D * scale} className="fill-sky/70" /></>}
      {sideY >= 4 && <><rect x={sideX * scale} y="0" width={nx * PITCH * scale} height={sideY * scale} className="fill-sky/50" /><rect x={sideX * scale} y={(D - sideY) * scale} width={nx * PITCH * scale} height={sideY * scale} className="fill-sky/50" /></>}
      {pieces.map((p, i) => (
        <g key={i}>
          <rect x={p.x * scale} y={p.y * scale} width={p.w * scale} height={p.d * scale} rx="2" className="fill-white stroke-ink/40" strokeWidth="1" />
          {Array.from({ length: (p.w / PITCH) * (p.d / PITCH) }, (_, k) => {
            const cx = k % (p.w / PITCH), cy = Math.floor(k / (p.w / PITCH));
            return <rect key={k} x={(p.x + cx * PITCH + 4) * scale} y={(p.y + cy * PITCH + 4) * scale} width={(PITCH - 8) * scale} height={(PITCH - 8) * scale} rx="1.5" className="fill-paper-dark" />;
          })}
        </g>
      ))}
    </svg>
  );
}

export function GridfinityPage() {
  const [drawer, setDrawer] = useState({ w: "", d: "", h: "" });
  const [withKit, setWithKit] = useState(true);
  const [qty, setQty] = useState({});
  const [notes, setNotes] = useState("");
  const [design, setDesign] = useState({ key: "none", place: G.designPlaces[0], text: "" });

  const plan = useMemo(() => planDrawer(drawer.w, drawer.d, G), [drawer.w, drawer.d]);
  const tallest = maxUnits(drawer.h);
  const kitPrice = plan && withKit ? plan.price : 0;
  const lines = G.bins.flatMap((b) =>
    G.heights.map((h, i) => ({ b, h, price: b.prices[i], n: qty[binKey(b, h.units)] || 0 })).filter((l) => l.n > 0),
  );
  const binsTotal = lines.reduce((t, l) => t + l.n * l.price, 0);
  const total = Math.round((kitPrice + binsTotal) * 100) / 100;
  const binCount = lines.reduce((t, l) => t + l.n, 0);

  function request() {
    const parts = ["Gridfinity order from the Gridfinity page:"];
    if (plan && withKit) {
      const sizes = plan.plates.map(([w, d]) => `${w}×${d}`).join(", ");
      parts.push(
        `- Drawer kit for a ${drawer.w} × ${drawer.d} mm drawer${drawer.h ? ` (${drawer.h} mm high inside)` : ""}: ${plan.nx} × ${plan.ny} cells as ${plan.plates.length} baseplate${plan.plates.length > 1 ? "s" : ""} (${sizes})` +
          `${plan.spacers.length ? ` and ${plan.spacers.length} spacers` : ""}, listed at ${money(plan.price)}`,
      );
    }
    for (const l of lines) parts.push(`- ${l.n} × bin ${l.b.x}×${l.b.y} ${l.h.label} at ${money(l.price)} each`);
    if (design.key !== "none") {
      const d = G.designs.find((x) => x.key === design.key);
      parts.push(`- Design: ${d.label.replace(/ \(.*\)$/, "")}, ${design.place.toLowerCase()}${design.text ? `: ${design.text}` : ""}`);
    }
    parts.push(`Listed total: ${money(total)} before tax.`);
    parts.push(`Colours / notes: ${notes || ""}`);
    track("Gridfinity order", { kit: Boolean(plan && withKit), bins: binCount, total, design: design.key });
    try {
      sessionStorage.setItem("quote-prefill", JSON.stringify({ details: parts.join("\n"), material: "PLA" }));
    } catch {
      // No storage: the quote form opens empty.
    }
    location.href = "/#quote";
  }

  const field = "field h-11";

  return (
    <>
      <section className="bg-ink pb-14 pt-28 text-white sm:pb-20 sm:pt-32">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="eyebrow">Gridfinity</p>
            <h1 className="mt-3 text-4xl font-bold sm:text-6xl">Gridfinity bins and baseplates, made to fit your drawer.</h1>
            <p className="mt-5 max-w-xl text-white/70 sm:text-lg">
              Tell us your drawer's size and we print the baseplate grid and the spacers to fill it edge to edge, plus as many bins as you want, in any mix of colours. Printed in Vancouver. Free pickup in Vancouver, Burnaby or South Surrey, or shipped anywhere in Canada.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#fit" className="btn-primary">
                <Ruler size={18} /> Fit my drawer
              </a>
              <a href="#bins" className="btn-outline-light">See bin prices</a>
            </div>
            <ul className="mt-8 grid gap-2 text-sm text-white/75 sm:grid-cols-2">
              {["Standard Gridfinity: mixes with any other bins", "Up to four colours at no extra cost", `Baseplates ${money(G.perCell)} a cell, bins from ${money(G.bins[0].prices[0])}`, "Custom bins for anything"].map((t) => (
                <li key={t} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-flame" /> {t}</li>
              ))}
            </ul>
          </div>
          <img src="/gridfinity/drawer.jpg" width="1600" height="1100" alt="An open kitchen drawer organised with Gridfinity: orange, charcoal and white 3D-printed bins on a baseplate grid, holding screwdrivers, batteries, pens and hex bits" className="w-full rounded-2xl shadow-2xl" />
        </div>
      </section>

      <section className="bg-paper py-16 sm:py-20" id="how">
        <div className="container-page">
          <p className="eyebrow">How it fits</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-bold sm:text-4xl">Three layers, no glue, no screws.</h2>
          <div className="mt-10 grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <img src="/gridfinity/exploded.jpg" width="1600" height="1100" loading="lazy" alt="Exploded view of a drawer: blue spacers around the edges, white baseplates on the drawer floor, and bins lifted above them" className="w-full rounded-2xl" />
            <ol className="space-y-6">
              {[
                ["Spacers", "Flat bars printed to the width of the gap around the grid, so the baseplate can't slide. Shown in blue."],
                ["Baseplate", "The 42 mm grid that lines the drawer floor. A big drawer gets several plates that butt together (each up to 6 × 6 cells, 252 mm)."],
                ["Bins", "Any size in whole cells, 21 to 63 mm tall or deeper. They click into the grid, lift straight out, and stack."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-flame font-display font-bold text-white">{i + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{t}</h3>
                    <p className="mt-1 text-ink/70">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20" id="fit">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1fr]">
          <div>
            <p className="eyebrow">Drawer kit</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Fit my drawer</h2>
            <p className="mt-3 text-ink/70">
              Measure the inside of the drawer at the floor. Baseplates are {money(G.perCell)} a cell and spacers {money(G.spacer)} each.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[["w", "Width (mm)", "e.g. 330"], ["d", "Front to back", "e.g. 460"], ["h", "Height (optional)", "e.g. 80"]].map(([k, label, ph]) => (
                <label key={k} className="text-sm font-medium">
                  {label}
                  <input type="number" inputMode="decimal" min="0" placeholder={ph} value={drawer[k]} onChange={(e) => setDrawer((d) => ({ ...d, [k]: e.target.value }))} className={clsx(field, "mt-1 w-full")} />
                </label>
              ))}
            </div>
            {plan ? (
              <div className="mt-6 flex flex-wrap items-start gap-6 rounded-2xl bg-paper p-5">
                <DrawerSketch plan={plan} />
                <div className="min-w-[200px] flex-1 space-y-1.5 text-sm">
                  <p className="text-lg font-semibold">{plan.nx} × {plan.ny} grid, {plan.cells} cells</p>
                  <p>{plan.plates.length} baseplate{plan.plates.length > 1 ? "s" : ""}: {plan.plates.map(([w, d]) => `${w}×${d}`).join(", ")}</p>
                  <p>
                    {plan.spacers.length
                      ? `${plan.spacers.length} spacers (${[...new Set(plan.spacers.map((s) => s.width))].map((w) => `${w} mm`).join(" and ")} wide)`
                      : "No spacers needed: it's a near-perfect fit."}
                  </p>
                  {tallest != null && <p>Bins up to {tallest}u ({binHeightMm(tallest)} mm) fit under the drawer above.</p>}
                  <p className="pt-2 text-xl font-bold">{money(plan.price)}</p>
                  <label className="flex items-center gap-2 pt-1">
                    <input type="checkbox" checked={withKit} onChange={(e) => setWithKit(e.target.checked)} className="h-4 w-4 accent-flame" />
                    Include the kit in my order
                  </label>
                </div>
              </div>
            ) : (
              <p className="mt-6 rounded-2xl bg-paper p-5 text-sm text-ink/60">Enter your drawer's width and depth to see the grid, the plates and the price.</p>
            )}
          </div>
          <img src="/gridfinity/top.jpg" width="1300" height="1500" loading="lazy" alt="Top-down view of a drawer with a 7 by 10 Gridfinity baseplate in four pieces, blue spacers around the edge and bins of several sizes" className="mx-auto w-full max-w-md rounded-2xl" />
        </div>
      </section>

      <section className="bg-paper py-16 sm:py-20" id="bins">
        <div className="container-page">
          <p className="eyebrow">Bins</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Bin prices</h2>
          <p className="mt-3 max-w-2xl text-ink/70">
            Per bin, in PLA, before tax. Sizes are in cells (42 mm), wide × deep. Pick how many of each; it all goes in one request.
          </p>
          <div className="mt-8 overflow-x-auto rounded-2xl bg-white shadow-sm">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink/10">
                  <th className="p-4 font-semibold">Size</th>
                  {G.heights.map((h) => (
                    <th key={h.units} className="p-4 font-semibold">
                      {h.label} <span className="font-normal text-ink/55">({h.mm} mm)</span>
                      <span className="block text-xs font-normal text-ink/55">{h.note}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {G.bins.map((b) => (
                  <tr key={`${b.x}x${b.y}`} className="border-b border-ink/5 last:border-0">
                    <th scope="row" className="p-4">
                      <span className="flex items-center gap-3">
                        <Footprint x={b.x} y={b.y} />
                        <span>
                          <span className="font-semibold">{b.x} × {b.y}</span>
                          <span className="block text-xs font-normal text-ink/55">{b.x * PITCH - 0.5} × {b.y * PITCH - 0.5} mm</span>
                        </span>
                      </span>
                    </th>
                    {G.heights.map((h, i) => {
                      const k = binKey(b, h.units);
                      const over = tallest != null && h.units > tallest;
                      return (
                        <td key={h.units} className={clsx("p-4", over && "opacity-40")}>
                          <span className="flex flex-wrap items-center gap-3">
                            <span className="w-14 font-semibold">{money(b.prices[i])}</span>
                            <Stepper value={qty[k] || 0} onChange={(n) => setQty((q) => ({ ...q, [k]: n }))} label={`${b.x} by ${b.y} ${h.label} bin`} />
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-10 grid items-center gap-8 rounded-2xl bg-white p-6 shadow-sm lg:grid-cols-[1.1fr_1fr]">
            <img src="/gridfinity/designs.jpg" width="1600" height="1100" loading="lazy" alt="Gridfinity bins with labels inlaid in the floor in a second colour: M3, M4 and M5 compartments, NUTS, BITS, CLIPS and TIPS, AA, and an orange hex pattern" className="w-full rounded-xl" />
            <div>
              <h3 className="text-2xl font-bold">Designs inside the bins, free.</h3>
              <p className="mt-3 text-ink/70">
                We print a label, an icon of what goes in it, a pattern or your logo into the floor of the bin (or underneath it) in a second colour. Since multi-colour costs the same, so does this. Pick one when you send your order below.
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div>
              <h3 className="font-semibold">Included on every bin</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink/75">
                {G.included.map((t) => (
                  <li key={t} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-flame" /> {t}</li>
                ))}
                <li className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-flame" /> Magnets fitted for you: {money(G.magnetsFitted)} each</li>
              </ul>
            </div>
            <div className="rounded-2xl bg-ink p-6 text-white">
              <p className="text-sm text-white/60">Your order</p>
              <p className="mt-1 text-3xl font-bold">{money(total)}</p>
              <p className="mt-1 text-sm text-white/60">
                {[plan && withKit && "drawer kit", binCount && `${binCount} bin${binCount > 1 ? "s" : ""}`].filter(Boolean).join(" + ") || "Nothing picked yet"}
                {total > 0 && total < estimate.orderMinimum && ` (orders start at ${money(estimate.orderMinimum)})`}
              </p>
              <fieldset className="mt-4 text-sm">
                <legend>Design inside or under the bins <span className="text-white/50">(free)</span></legend>
                <div className="mt-1 grid gap-2 sm:grid-cols-[1fr_auto]">
                  <select value={design.key} onChange={(e) => setDesign((d) => ({ ...d, key: e.target.value }))} className="field h-11 w-full text-ink">
                    {G.designs.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
                  </select>
                  <select value={design.place} onChange={(e) => setDesign((d) => ({ ...d, place: e.target.value }))} disabled={design.key === "none"} className="field h-11 w-full text-ink disabled:opacity-40" aria-label="Where the design goes">
                    {G.designPlaces.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </div>
                {(design.key === "label" || design.key === "icon") && (
                  <input value={design.text} onChange={(e) => setDesign((d) => ({ ...d, text: e.target.value }))} placeholder={design.key === "label" ? "What it says, e.g. M3 / M4 / M5" : "What goes in each bin, e.g. screws, AA batteries"} className="field mt-2 h-11 w-full text-ink" />
                )}
              </fieldset>
              <label className="mt-4 block text-sm">
                Colours and notes
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. charcoal bins with orange lips, white plates" className="field mt-1 h-11 w-full text-ink" />
              </label>
              <button type="button" onClick={request} disabled={!total} className="btn-primary mt-4 w-full disabled:opacity-40">
                Request this order <ArrowRight size={18} />
              </button>
              <p className="mt-2 text-xs text-white/50">Opens the quote form with your list filled in. Nothing is charged until we confirm.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20" id="custom">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1fr]">
          <img src="/gridfinity/closeup.jpg" width="1600" height="1100" loading="lazy" alt="Close-up of two-tone Gridfinity bins: charcoal with an orange lip, a white bin of AA batteries and a divided tray of hex bits" className="w-full rounded-2xl" />
          <div>
            <p className="eyebrow">Custom bins</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">A bin for basically anything.</h2>
            <p className="mt-4 text-ink/70">
              Cut-outs shaped to a tool, a socket set or a battery pack, a label or logo inlaid in the floor in a second colour, odd sizes, very deep or very shallow bins, magnetic baseplates or a whole-wall layout. Send a photo and a measurement and we'll design it and send you a price.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="/#quote" className="btn-primary" onClick={() => track("Click", { target: "gridfinity-custom" })}>
                Ask for a custom bin <ArrowRight size={18} />
              </a>
              <a href={DESIGNER_BIN} className="btn-outline-dark">
                <Sparkles size={18} /> Design one yourself <FreeTag />
              </a>
            </div>
            <p className="mt-3 text-sm text-ink/55">The free designer has a Gridfinity preset: set the cells, height, compartments and magnet holes, then send it straight to us to print.</p>
          </div>
        </div>
      </section>

      <section className="bg-paper py-16 sm:py-20" id="faq">
        <div className="container-page max-w-3xl">
          <p className="eyebrow">Questions</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Gridfinity questions</h2>
          <div className="mt-8 divide-y divide-ink/10">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="cursor-pointer list-none font-semibold marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {f.q} <Plus size={18} className="shrink-0 transition-transform group-open:rotate-45" />
                  </span>
                </summary>
                <p className="mt-2 text-ink/70">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-10 text-xs text-ink/50">
            Gridfinity is an open-source system created by Zack Freedman and released under the MIT licence. Our baseplates, spacers and bins are our own models built to the published dimensions.
          </p>
        </div>
      </section>
    </>
  );
}
