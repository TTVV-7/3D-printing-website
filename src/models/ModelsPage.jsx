import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Box, Loader2, Play, RotateCcw, ShoppingBag, X } from "lucide-react";
import { clsx } from "clsx";
import { track } from "@vercel/analytics";
import { models, MODELS_REPO } from "./catalog.js";
import { FILAMENTS } from "./ready.js";
import { CATEGORIES, MAKERWORLD, priceLabel } from "./profile.js";
import { ShortPlayer } from "../components/ShortPlayer.jsx";
import { site } from "../../site.config.js";

// The /models page: the models Tom has published on MakerWorld and Snapmaker
// Space (profile.js), each with photos of the real print, a 3D view where there
// is one (ModelScene.js) and a button that turns it into a quote request.
// Models that are shown but not listed (catalog.js) open from their own address. Opening a model moves the address to
// /models/<id>/, its own page (scripts/model-pages.js), so it can be shared
// and found in search; landing on that address opens the model.

const SHOWN = models.filter((m) => m.show);
const LISTED = SHOWN.filter((m) => m.listed);
const COLLECTIONS = ["All", ...CATEGORIES.map((c) => c.name)];
const pathOf = (m) => (m ? `/models/${m.id}/` : "/models/");
const fromPath = () => SHOWN.find((m) => location.pathname.replace(/\/+$/, "") === `/models/${m.id}`) || null;
const extOf = (p) => p.slice(p.lastIndexOf(".") + 1).toLowerCase();

// On Cloudflare the Worker serves (and keeps) the files; elsewhere they come
// straight from GitHub.
const fileUrl = (p) =>
  p.startsWith("/")
    ? p
    : import.meta.env.VITE_MODELS_API === "1"
    ? `/api/model-file?p=${encodeURIComponent(p)}`
    : `https://raw.githubusercontent.com/${MODELS_REPO}/HEAD/${p.split("/").map(encodeURIComponent).join("/")}`;

// The material a model's catalog price assumes.
const priceMaterial = (m) => m.material || "PLA";

const defaultColours = (m) => Object.fromEntries((m.colours || []).map((c) => [c.slot, c.colour]));

// Fills in the quote form with the model and takes them there. `picked` is
// {colours: {slot: filament}, text} for the ready-to-print models.
function requestPrint(m, sizeMm, picked) {
  const { pack } = picked;
  track("Get this printed", { model: m.id });
  const choices = m.colours
    ? `\nColours: ${m.colours.map((c) => `${c.label} ${FILAMENTS[picked.colours[c.slot]].name.toLowerCase()}`).join(", ")}.${m.personal ? `\n${m.personal.label}: ${picked.text.trim() || "(please fill in)"}` : ""}\n`
    : " ";
  const details = `I'd like this printed: ${m.name} (${m.collection}) from the 3D models page${pack ? `, ${pack.name.toLowerCase()} (listed at $${pack.price} in ${priceMaterial(m)})` : m.price ? ` (listed at $${m.price} in ${priceMaterial(m)})` : ""}${sizeMm ? `, about ${sizeMm.join(" × ")} mm${m.scale ? ` (${m.scale} scale)` : ""}` : ""}.${choices}${pack ? "Which ones" : "How many"} / any changes: `;
  try {
    sessionStorage.setItem("quote-prefill", JSON.stringify({ details, ...(m.colours && { material: priceMaterial(m) }) }));
  } catch {
    // No storage: the quote form opens empty.
  }
  location.href = "/#quote";
}

// One colour part of a model: its name and a row of filament colours.
function ColourRow({ label, value, onPick }) {
  return (
    <fieldset>
      <legend className="text-sm">
        <span className="font-medium">{label}</span> <span className="text-ink/60">{FILAMENTS[value].name}</span>
      </legend>
      <div className="mt-1 flex flex-wrap gap-0.5">
        {Object.entries(FILAMENTS).map(([key, f]) => (
          <button
            key={key}
            type="button"
            onClick={() => onPick(key)}
            aria-label={f.name}
            aria-pressed={value === key}
            title={f.name}
            className="group flex h-8 w-8 items-center justify-center rounded-full"
          >
            <span
              className={clsx("h-6 w-6 rounded-full ring-offset-2 ring-offset-paper transition", value === key ? "ring-2 ring-ink" : "ring-1 ring-ink/20 group-hover:ring-ink/60")}
              style={{ background: f.hex }}
            />
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Viewer({ model, onClose }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const [colours, setColours] = useState(() => defaultColours(model));
  const [text, setText] = useState("");
  const [pack, setPack] = useState(model.packs?.[0]);
  const [state, setState] = useState({ loading: Boolean(model.file) });
  const [watching, setWatching] = useState(false);
  const photos = model.photos || [];
  // Index into photos, or null for the 3D view. Real photos come first.
  const [photo, setPhoto] = useState(model.listed && photos.length ? 0 : null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    let stage, cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (model.file) import("./ModelScene.js")
      // Closed before it loaded (or React's development double mount): a second
      // stage on the same canvas would scramble the first.
      .then(({ mountModel }) => !cancelled && mountModel(canvasRef.current, { url: fileUrl(model.file), ext: extOf(model.file), reducedMotion, plastic: Boolean(model.colours) }))
      .then((s) => {
        if (!s) return;
        if (cancelled) return s.dispose();
        stage = stageRef.current = s;
        setState({ sizeMm: s.sizeMm });
      })
      .catch((err) => {
        console.warn("3D view:", err);
        if (!cancelled) setState({ error: true });
      });
    const onKey = (e) => e.key === "Escape" && !document.querySelector("[data-short-player]") && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      stage?.dispose();
      window.removeEventListener("keydown", onKey);
    };
  }, [model]);

  // Repaint the 3D model as colours are picked (and once it has loaded).
  useEffect(() => {
    if (!model.colours || state.loading) return;
    stageRef.current?.setColours(Object.fromEntries(Object.entries(colours).map(([slot, c]) => [slot, FILAMENTS[c].hex])));
  }, [colours, state.loading, model]);
  const recoloured = model.colours?.some((c) => colours[c.slot] !== c.colour);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={model.name}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-paper shadow-2xl sm:rounded-3xl"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 rounded-full bg-white/80 p-2 hover:bg-white">
          <X size={18} />
        </button>
        <div className={clsx("relative bg-gradient-to-b from-[#eef2ee] to-[#dfe6df]", model.colours ? "h-[38vh] flex-none sm:h-[46vh]" : "aspect-[4/3]")}>
          {model.file ? (
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing" />
          ) : (
            photo === null && <Box size={56} className="absolute inset-0 m-auto text-ink/25" />
          )}
          {state.loading && (
            <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink/60">
              <Loader2 size={16} className="animate-spin" /> Loading the model ({model.mb} MB)…
            </p>
          )}
          {state.error && (
            <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-ink/60">
              This one couldn't be shown in 3D. Ask about it in a free quote and I'll send pictures.
            </p>
          )}
          {model.file && !state.loading && !state.error && photo === null && (
            <p className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-ink/70 px-3 py-1 text-xs text-white">
              <RotateCcw size={12} /> Drag to turn, scroll or pinch to zoom
            </p>
          )}
          {photo !== null && (
            <img src={photos[photo]} alt={`${model.name}, printed`} className="absolute inset-0 h-full w-full bg-ink object-contain" />
          )}
          {photos.length > (model.file ? 0 : 1) && (
            // Switch between the 3D view and photos of the real print.
            <div className="absolute bottom-3 right-3 flex gap-1.5 rounded-full bg-ink/70 p-1" role="group" aria-label="3D view or photos">
              {model.file && (
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  aria-pressed={photo === null}
                  className={clsx("flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold", photo === null ? "bg-white text-ink" : "text-white hover:bg-white/15")}
                >
                  <Box size={14} /> 3D
                </button>
              )}
              {photos.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setPhoto(i)}
                  aria-pressed={photo === i}
                  aria-label={`Photo ${i + 1} of the printed ${model.name.toLowerCase()}`}
                  className={clsx("h-9 w-9 overflow-hidden rounded-full ring-2", photo === i ? "ring-white" : "ring-transparent hover:ring-white/50")}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        {model.colours && (
          // The ready-to-print models: what it is, colours, and its text if it has any.
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto border-b border-ink/10 p-5">
            <p className="text-sm text-ink/75">{model.about}</p>
            {model.personal && (
              <label className="block text-sm font-medium">
                {model.personal.label}
                <input
                  className="field mt-1"
                  value={text}
                  maxLength={model.personal.max}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={`e.g. ${model.personal.example}`}
                />
                <span className="mt-1 block text-xs font-normal text-ink/60">The 3D view shows an example. I'll put yours on before printing.</span>
              </label>
            )}
            <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {model.colours.map((c) => (
                <ColourRow key={c.slot} label={c.label} value={colours[c.slot]} onPick={(key) => setColours((v) => ({ ...v, [c.slot]: key }))} />
              ))}
            </div>
            <p className="text-xs text-ink/60">
              Any colours, same price. Want one that isn't here, or silk or glow in the dark? Say so in your request.{" "}
              {recoloured && (
                <button type="button" onClick={() => setColours(defaultColours(model))} className="font-medium text-ink underline underline-offset-2">
                  Back to the original colours
                </button>
              )}
            </p>
          </div>
        )}
        {model.listed && (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto border-b border-ink/10 p-5 text-sm">
            <p className="text-ink/75">{model.about}</p>
            <p className="text-ink/60">
              Have a printer? Get the file on{" "}
              <a href={`${MAKERWORLD}${model.makerworld}`} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-2">
                MakerWorld
              </a>
              {model.snapmaker && (
                <>
                  {" "}or{" "}
                  <a href={model.snapmaker} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-2">
                    Snapmaker Space
                  </a>
                </>
              )}
              .
            </p>
          </div>
        )}
        <div className="flex flex-none flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-flame">{model.collection}</p>
            <p className="text-lg font-semibold">{model.name}</p>
            {state.sizeMm && <p className="text-sm text-ink/55">{model.scale ? `${model.scale} scale, about` : "About"} {state.sizeMm.join(" × ")} mm</p>}
            {model.listed && !model.price && <p className="mt-1 text-sm text-ink/55">Priced on request</p>}
            {model.packs && (
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="How many">
                {model.packs.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    aria-pressed={pack === p}
                    onClick={() => setPack(p)}
                    className={clsx(
                      "rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition",
                      pack === p ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40",
                    )}
                  >
                    {p.name}, ${p.price}
                  </button>
                ))}
              </div>
            )}
            {model.price && (
              <p className="mt-1 text-sm">
                {model.pieces && <span className="text-ink/75">{model.pieces}, </span>}
                <span className="font-semibold text-ink">${pack ? pack.price : model.price}</span>{" "}
                <span className="text-ink/55">printed in {priceMaterial(model)}, before tax</span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {model.video && (
              <button type="button" onClick={() => setWatching(true)} className="btn-outline-dark">
                <Play size={16} fill="currentColor" /> Watch it print
              </button>
            )}
            {model.etsy && (
              <a
                href={model.etsy}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("Buy on Etsy", { model: model.id })}
                className="btn-outline-dark"
              >
                <ShoppingBag size={16} /> Buy on Etsy
              </a>
            )}
            <button type="button" onClick={() => requestPrint(model, state.sizeMm || model.sizeMm, { colours, text, pack })} className="btn-primary">
              {model.etsy ? "Custom version" : model.price ? "Get this printed" : "Ask for a price"} <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
      {watching && <ShortPlayer id={model.video.id} title={model.name} onClose={() => setWatching(false)} />}
    </div>
  );
}

export function ModelsPage() {
  const [filter, setFilter] = useState("All");
  // Opened after the first render, so the page matches its prerendered HTML.
  const [open, setOpenState] = useState(null);
  // Everything, one heading per category, or just the chosen category.
  const groups = CATEGORIES.filter((c) => filter === "All" || c.name === filter).map((c) => ({
    ...c,
    cards: LISTED.filter((m) => m.collection === c.name),
  }));

  // Keep the address in step with the open model, and follow back/forward.
  function setOpen(m) {
    setOpenState(m);
    if (m) track("Model opened", { model: m.id });
    if (location.pathname !== pathOf(m)) history.pushState(null, "", pathOf(m));
  }
  useEffect(() => {
    const category = CATEGORIES.find((c) => c.slug === new URLSearchParams(location.search).get("category"));
    if (category) setFilter(category.name);
    setOpenState(fromPath());
    const onPop = () => setOpenState(fromPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return (
    <>
      <section className="bg-ink pb-14 pt-28 text-white sm:pb-16 sm:pt-32">
        <div className="container-page">
          <p className="eyebrow text-flame">Shop</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold sm:text-6xl">My designs, printed for you.</h1>
          <p className="mt-5 max-w-2xl text-white/70 sm:text-lg">
            The models I share on MakerWorld and Snapmaker Space, made to order in Vancouver. Pick one, tell me your
            colours and I'll print it.
          </p>
          <p className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
            {[["MakerWorld", site.social.makerworld], ["Snapmaker Space", site.social.snapmaker]].map(
              ([name, href]) =>
                href && (
                  <a key={name} href={href} target="_blank" rel="noopener noreferrer" onClick={() => track("Maker profile", { site: name })} className="inline-flex items-center gap-1 underline decoration-flame underline-offset-4 hover:text-flame">
                    Follow on {name} <ArrowUpRight size={14} />
                  </a>
                ),
            )}
          </p>
          {site.social.etsy && (
            <a
              href={site.social.etsy}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("Shop on Etsy")}
              className="btn-primary mt-7 inline-flex"
            >
              <ShoppingBag size={16} /> Shop on Etsy
            </a>
          )}
          {site.worldDriveBuildUrl && (
            // Construction equipment and site layouts live in World Drive Build,
            // which does them far better than a gallery of models here. Up in
            // the hero so it's seen without scrolling past every model.
            <a
              href={site.worldDriveBuildUrl}
              target="_blank"
              rel="noopener"
              onClick={() => track("World Drive Build")}
              className="group mt-8 flex max-w-2xl items-center justify-between gap-4 rounded-2xl bg-white/[0.06] p-5 ring-1 ring-inset ring-white/15 transition hover:bg-white/10 hover:ring-white/30 sm:p-6"
            >
              <span>
                <span className="block text-xs font-medium uppercase tracking-wider text-flame">World Drive Build</span>
                <span className="mt-1 block font-display text-lg font-semibold">Planning a construction site?</span>
                <span className="mt-1 block text-sm text-white/65">
                  Lay it out in 3D on a real map, with excavators, trailers, fencing and more, at worlddrive.app/build.
                </span>
              </span>
              <ArrowUpRight size={22} className="flex-none text-flame transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          )}
        </div>
      </section>

      <section className="bg-paper py-12 sm:py-16">
        <div className="container-page">
          {COLLECTIONS.length > 2 && (
            // One row that scrolls sideways on phones; wraps from sm up.
            <div
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
              role="tablist"
              aria-label="Collections"
            >
              {COLLECTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={filter === c}
                  onClick={() => setFilter(c)}
                  className={clsx(
                    "flex-none whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ring-1 ring-inset transition",
                    filter === c ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {/* Two small cards a row on phones: full-width cards made the page very long. */}
          {groups.map((g) => (
          <section key={g.slug} aria-labelledby={`category-${g.slug}`} className="mt-10 first-of-type:mt-8">
          <h2 id={`category-${g.slug}`} className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{g.name}</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-5 lg:grid-cols-3">
            {g.cards.map((m) => (
                  <li key={m.id}>
                    <a
                      href={pathOf(m)}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
                        e.preventDefault();
                        setOpen(m);
                      }}
                      className="group flex h-full w-full flex-col overflow-hidden rounded-2xl bg-white sm:rounded-3xl text-left ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-ink/5"
                    >
                      <span className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-gradient-to-b from-[#eef2ee] to-[#dfe6df]">
                        {m.preview ? (
                          <img src={fileUrl(m.preview)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                        ) : (
                          <Box size={40} className="text-ink/25" />
                        )}
                        {m.video && (
                          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-medium text-white sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-xs">
                            <Play size={10} fill="currentColor" /> Video
                          </span>
                        )}
                      </span>
                      <span className="flex flex-1 items-end justify-between gap-3 p-3 sm:p-5">
                        <span className="min-w-0">
                          <span className="mt-0.5 block text-sm font-semibold leading-snug sm:mt-0 sm:text-lg">{m.name}</span>
                          <span className="mt-0.5 block text-sm font-semibold text-ink/70 sm:text-base">{priceLabel(m)}</span>
                        </span>
                        <span className="hidden flex-none text-sm font-semibold text-ink/60 group-hover:text-flame sm:block">See it</span>
                      </span>
                    </a>
                  </li>
            ))}
          </ul>
          </section>
          ))}

          <p className="mt-10 max-w-2xl text-sm text-ink/60">
            Prices are in CAD for one of each design or set, in the colours in the photo, before tax and shipping. Black and white are free
            and each other colour adds $1 in PLA, $2 in PETG or $5 in TPU. I'll confirm the price when I reply. Photos are of
            real prints, so you'll see fine layer lines.
          </p>

          <p className="mt-4 max-w-2xl text-sm text-ink/60">
            Want something like these, but your own? I design custom parts and gifts from a photo, a sketch or a few
            measurements.{" "}
            <a href="/#quote" className="font-medium text-ink underline decoration-flame underline-offset-4 hover:text-flame">
              Get a free quote
            </a>
            .
          </p>
        </div>
      </section>

      {open && <Viewer model={open} onClose={() => setOpen(null)} />}
    </>
  );
}
