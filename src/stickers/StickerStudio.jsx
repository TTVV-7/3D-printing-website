import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check, CheckCircle2, X, Crosshair, Hand, ImageUp, ImagePlus, Loader2, Pencil, RotateCcw, ShoppingBag, Minus, Plus, Trash2, Type,
  WandSparkles, Bike, Route,
} from "lucide-react";
import { clsx } from "clsx";
import { stickers } from "../../site.config.js";
import { renderThermal, printFile, previewArt, DOTS_PER_MM } from "./thermal.js";
import { DesignControls } from "./DesignControls.jsx";

import { StickerEditor } from "./StickerEditor.jsx";
import { Checkout, uploadArt } from "./Checkout.jsx";
import { DeliveryEstimate } from "./DeliveryEstimate.jsx";
import { priceEach, sizeOf, lineTotal, itemLabel, finishesFor, isColour, itemSizeName } from "./pricing.js";
import { ColourStudio } from "./ColourStudio.jsx";
import { BikeStudio } from "./BikeStudio.jsx";
import { FONTS, fontOf } from "./fonts.js";
import { FontPicker } from "./FontPicker.jsx";
import { removeBackground, warmUp } from "./cutout.js";
import { prepareArt } from "./colour.js";
import { AiSticker, STICKER_AI } from "./AiSticker.jsx";
import { PRESETS, presetOf } from "./presets.js";
import { BIKES } from "./bikes.js";
import { RouteDialog } from "./RouteDialog.jsx";
import { saveDesigns } from "../account/client.js";
import { useHydrated } from "../lib/useHydrated.js";


// The cart lives in this browser, so it survives a reload or a trip to Stripe
// and back. Each line holds its print-ready PNG, a few kB.
const MAX_CART = 20;
function useCart() {
  const [cart, setCart] = useState([]);
  useEffect(() => {
    try {
      // Drop lines for label sizes no longer offered.
      const saved = JSON.parse(localStorage.getItem("sticker-cart")) || [];
      // Full-colour lines only while those are on sale (stickers.colour.available).
      setCart(saved.filter((it) => (isColour(it) ? stickers.colour.available : sizeOf(it.sizeKey))));
    } catch {
      // No storage (private window): the cart just won't outlast the page.
    }
  }, []);
  const save = (next) =>
    setCart((cur) => {
      const value = typeof next === "function" ? next(cur) : next;
      // Signed-in customers keep what they make (src/account/client.js).
      const added = value.filter((it) => !cur.some((c) => c.id === it.id));
      if (added.length) saveDesigns(added);
      try {
        localStorage.setItem("sticker-cart", JSON.stringify(value));
      } catch {
        // Full or blocked storage: keep it in memory.
      }
      return value;
    });
  return [cart, save];
}

let nextId = 1;
const newId = () => `l${nextId++}`;
const imageLayer = (img) => ({ id: newId(), kind: "image", img, x: 0, y: 0, scale: 1, rot: 0 });

const inches = (mm) => (mm / 25.4).toFixed(2).replace(/\.?0+$/, "");

function loadImage(src) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });
}

function useStage(canvasRef) {
  const stage = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./StickerScene.js")
      .then(({ mountStickers }) => mountStickers(canvasRef.current, { reducedMotion }))
      .then((s) => {
        if (cancelled) return s.dispose();
        stage.current = s;
        setReady(true);
      })
      .catch((err) => console.warn("3D preview skipped:", err));
    return () => {
      cancelled = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, [canvasRef]);
  return { stage, ready };
}

function Choice({ active, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "rounded-xl px-3 py-2 text-sm font-medium ring-1 transition",
        active ? "bg-ink text-white ring-ink" : "bg-white text-ink ring-ink/15 hover:ring-ink/40",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Label({ children, hint }) {
  return (
    <p className="mb-2 flex items-baseline justify-between text-sm font-semibold">
      {children}
      {hint && <span className="font-normal text-ink/50">{hint}</span>}
    </p>
  );
}

// The tabs on this page: thermal labels (one ink, preset label sizes, the
// quickest and cheapest), full-colour stickers cut to any shape on the Cricut
// (ColourStudio.jsx), and bike stickers: the thermal maker with ready-made
// bike templates (presets.js) to start from, or full-colour bike stickers
// (BikeStudio.jsx, coming soon). #colour, #bike or #bike-colour in the
// address opens those.
//
// Parked for now (Dec 2026): only thermal labels are offered. Set `parked`
// back to false on a tab to bring it back; its code is all still here.
const ALL_MODES = [
  { key: "thermal", name: "Thermal labels", sub: "Black ink on die-cut labels · cheapest" },
  { key: "colour", name: "Full colour, custom cut", sub: "Any image, any shape, cut to fit", soon: !stickers.colour.available, parked: true },
  { key: "bike", name: "Bike", sub: "Frame names, trail stickers, ID", parked: true },
];
const MODES = ALL_MODES.filter((m) => !m.parked);
const offered = (key) => MODES.some((m) => m.key === key);

export function StickerStudio() {
  const [maker, setMakerState] = useState("thermal");
  useEffect(() => {
    // Old links to a parked tab open the thermal maker.
    if (location.hash === "#colour" && offered("colour")) setMakerState("colour");
    if ((location.hash === "#bike" || new URLSearchParams(location.search).has("preset")) && offered("bike")) setMakerState("bike");
    if (location.hash === "#bike-colour" && offered("bike")) {
      setMakerState("bike");
      setBikeKind("colour");
    }
  }, []);
  const setMaker = (m) => {
    setMakerState(m);
    history.replaceState(null, "", m === "thermal" ? location.pathname + location.search : `#${m}`);
  };
  // The Bike tab's two kinds: black thermal templates, or full colour.
  const [bikeKind, setBikeKindState] = useState("thermal");
  const setBikeKind = (k) => {
    setBikeKindState(k);
    history.replaceState(null, "", k === "colour" ? "#bike-colour" : "#bike");
  };
  const bikeColour = maker === "bike" && bikeKind === "colour";
  // Thermal labels and Bike share the thermal maker.
  const thermal = maker !== "colour" && !bikeColour;
  const canvasRef = useRef(null);
  const flatRef = useRef(null);
  const fileRef = useRef(null);
  const editFileRef = useRef(null);
  const { stage, ready } = useStage(canvasRef);

  const [layers, setLayers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [fontsReady, setFontsReady] = useState(0); // bumps when a typeface arrives
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [finishKey, setFinishKey] = useState(stickers.finishes[0].key);
  const [colourKeys, setColourKeys] = useState({}); // last colour picked per finish
  const [realCard, setRealCard] = useState(false);
  // Shown on a bike (BikeScene.js) instead of beside a card: the Bike tab
  // starts there; anyone can switch.
  const [onBike, setOnBike] = useState(null); // null = follow the tab
  const [bikeType, setBikeType] = useState("road");
  const [bikePlace, setBikePlace] = useState("top");
  const showBike = onBike ?? maker === "bike";
  // Label size, background design and edge ring (DesignControls).
  const [d, setD] = useState({ sizeKey: "round-2in", pattern: "none", patternSeed: 7, ring: "none" });
  // Only the label colours sold in this size; a pick that isn't falls back
  // to the first that is (white matte).
  const finishes = finishesFor(d.sizeKey);
  const finishDef = finishes.find((f) => f.key === finishKey) || finishes[0];
  const colour = finishDef.colours.find((c) => c.key === colourKeys[finishDef.key]) || finishDef.colours[0];
  const finish = finishDef.key;
  const paper = colour.hex;
  const setDesign = (patch) => setD((cur) => ({ ...cur, ...patch }));
  const [mode, setMode] = useState("solid");
  const [threshold, setThreshold] = useState(140);
  const [invert, setInvert] = useState(false);
  const [qty, setQty] = useState(10);
  const [checkout, setCheckout] = useState(false);
  // For the delivery estimate; checkout starts from it too.
  const [postal, setPostal] = useState("");
  const [cart, setCart] = useCart();
  const [added, setAdded] = useState(false);

  // A ready-made start (/stickers/?preset=trail, presets.js), or the sample
  // image.
  useEffect(() => {
    const preset = presetOf(new URLSearchParams(location.search).get("preset"));
    if (preset) return applyPreset(preset);
    loadImage("/stickers/sample.png")
      .then((img) => setLayers((ls) => (ls.length ? ls : [imageLayer(img)])))
      .catch(() => {});
  }, []);

  // A bike template replaces the design (label, background, ring and layers).
  function applyPreset(preset) {
    setD((cur) => ({ ...cur, ...preset.design }));
    setLayers(preset.layers.map((l) => ({ ...l, id: newId() })));
    setSelected(null);
    setFileName("");
  }

  const stock = sizeOf(d.sizeKey);
  const size = useMemo(() => ({ w: stock.w, h: stock.h }), [stock]);
  // No cutting: the sticker is the shape of its label.
  const crop = stock.crop || "none";


  const hydrated = useHydrated();
  const art = useMemo(
    () =>
      !hydrated
        ? null
        : renderThermal({ ...d, crop, layers }, { w: size.w, h: size.h, mode, threshold, invert, paper }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layers, size, d, mode, threshold, invert, paper, fontsReady, hydrated],
  );
  // What the 3D view and editor show: the same dots, smooth at screen size.
  const view = useMemo(() => art && previewArt(art, paper), [art, paper]);

  useEffect(() => {
    if (ready && !thermal) stage.current.stop();
  }, [ready, thermal, stage]);

  useEffect(() => {
    // While editing, the 3D view is hidden: catch it up when editing ends.
    // On the full-colour maker it's hidden too, and paused.
    if (!ready || !view || editing || !thermal) return;
    stage.current.update({ art: view, w: size.w, h: size.h, crop, finish, paper });
    stage.current.onCardClick(() => setRealCard((r) => !r));
    stage.current.onStickerClick(() => setEditing(true));
    stage.current.start();
  }, [ready, view, size, crop, finish, paper, stage, editing, thermal]);

  useEffect(() => {
    if (ready) stage.current.cardLook(realCard);
  }, [ready, realCard, stage]);

  useEffect(() => {
    if (ready) stage.current.setBike(showBike ? bikeType : null, bikePlace);
  }, [ready, showBike, bikeType, bikePlace, stage]);

  // The flat, dot-for-dot print preview.
  useEffect(() => {
    const c = flatRef.current;
    if (!c || !art) return;
    c.width = art.width;
    c.height = art.height;
    c.getContext("2d").drawImage(art, 0, 0);
  }, [art]);

  // A new image replaces the current one (keeping any text), or is added
  // as a second image while editing.
  function pick(file, add = false) {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    loadImage(url).then((img) => {
      const layer = imageLayer(img);
      setLayers((ls) => {
        const i = ls.findIndex((l) => l.kind === "image");
        if (add || i === -1) return [...ls, layer];
        return ls.map((l, j) => (j === i ? layer : l));
      });
      setSelected(layer.id);
      setFileName(file.name);
    });
  }

  // A route (route.js): drawn or from a GPX, new or replacing one.
  const [routeFor, setRouteFor] = useState(null); // null, "new" or a layer id
  function placeRoute(r) {
    if (routeFor && routeFor !== "new") {
      setLayers((ls) => ls.map((l) => (l.id === routeFor ? { ...l, ...r } : l)));
    } else {
      const layer = { id: newId(), kind: "route", ...r, x: 0, y: 0, scale: 0.85, rot: 0 };
      setLayers((ls) => [...ls, layer]);
      setSelected(layer.id);
    }
    setRouteFor(null);
  }

  // Each new text lands somewhere new, so they don't stack up unseen.
  const TEXT_SPOTS = [0.3, -0.3, 0, 0.15, -0.15];
  function addText() {
    const font = FONTS[0];
    const n = layers.filter((l) => l.kind === "text").length;
    const layer = { id: newId(), kind: "text", text: "Your text", font: font.family, weight: font.weight, size: 0.14, x: 0, y: TEXT_SPOTS[n % TEXT_SPOTS.length] * (size.h / size.w), scale: 1, rot: 0 };
    setLayers((ls) => [...ls, layer]);
    setSelected(layer.id);
    setEditing(true);
  }

  // Cuts the subject out of an image layer's photo (cutout.js), trimmed to
  // it so it fills the label; `orig` keeps the photo to put back.
  const [cuttingId, setCuttingId] = useState(null);
  const [cutError, setCutError] = useState("");
  async function toggleCutout(id) {
    const layer = layers.find((l) => l.id === id);
    if (!layer || cuttingId) return;
    setCutError("");
    if (layer.orig) {
      setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, img: l.orig, orig: null } : l)));
      return;
    }
    setCuttingId(id);
    try {
      const trimmed = prepareArt(await removeBackground(layer.img), { removeBackdrop: false });
      if (!trimmed) throw new Error("nothing left");
      const img = await loadImage(trimmed.toDataURL("image/png"));
      setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, img, orig: l.img } : l)));
    } catch (err) {
      console.warn("background removal:", err);
      setCutError("The background couldn't be removed. Check your connection and try again.");
    }
    setCuttingId(null);
  }
  const mainImage = layers.find((l) => l.kind === "image");
  const cutButton = (layer, className) =>
    layer && (
      <button
        type="button"
        onClick={() => toggleCutout(layer.id)}
        onPointerEnter={warmUp}
        disabled={!!cuttingId}
        className={clsx("btn-outline-dark text-sm disabled:opacity-60", className)}
      >
        {cuttingId === layer.id ? <Loader2 size={15} className="animate-spin" /> : layer.orig ? <RotateCcw size={15} /> : <WandSparkles size={15} />}
        {cuttingId === layer.id ? "Removing the background…" : layer.orig ? "Put the background back" : "Remove photo background"}
      </button>
    );

  // Removes a layer and selects the one next to it, so the next Remove works.
  function removeLayer(id) {
    const i = layers.findIndex((l) => l.id === id);
    const rest = layers.filter((l) => l.id !== id);
    setLayers(rest);
    setSelected(rest[Math.min(i, rest.length - 1)]?.id ?? null);
  }

  // Delete / Backspace removes the selected layer while editing (not while typing).
  useEffect(() => {
    if (!editing) return;
    const onKey = (e) => {
      if (!["Delete", "Backspace"].includes(e.key) || !selected) return;
      if (e.target.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      removeLayer(selected);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Images re-fit whenever the label or ring changes, so they always fill it.
  useEffect(() => {
    setLayers((ls) => ls.map((l) => (l.kind === "image" ? { ...l, scale: 1, x: 0, y: 0 } : l)));
  }, [d.sizeKey, d.ring]);

  const sel = layers.find((l) => l.id === selected);
  const patchSel = (patch) => setLayers((ls) => ls.map((l) => (l.id === selected ? { ...l, ...patch } : l)));

  // Draw again once a typeface has downloaded.
  useEffect(() => {
    const fams = [...new Set(layers.filter((l) => l.kind === "text").map((l) => l.font))];
    if (!fams.length || !document.fonts) return;
    Promise.all(fams.map((f) => document.fonts.load(`${fontOf(f).weight} 40px "${f}"`)))
      .then(() => setFontsReady((n) => n + 1))
      .catch(() => {});
  }, [layers.map((l) => l.font).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back from Stripe: /stickers/?paid=<session id>.
  const [paid, setPaid] = useState(false);
  useEffect(() => {
    const session = new URLSearchParams(location.search).get("paid");
    if (!session) return;
    setPaid(true);
    setCart([]); // paid for: start fresh
    // Files the order and emails it (api/sticker-confirm.js). Only once per
    // order, however often this runs.
    fetch("/api/sticker-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session }),
    }).catch(() => {});
    history.replaceState(null, "", location.pathname);
  }, []);

  const each = priceEach(size, finish, qty);
  const total = each * qty;
  const nextBreak = stickers.pricing.breaks.find((b) => qty < b.qty);

  // The sticker on screen, as a cart line: its print-ready image and every
  // setting needed to price, print and make it again.
  const cartItem = () => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    art: art.toDataURL("image/png"), // the preview, for the cart
    print: printFile(art), // what gets printed (thermal.js)
    sizeKey: d.sizeKey,
    ring: d.ring,
    finishKey: finishDef.key,
    colourKey: colour.key,
    qty,
    ink: { mode, threshold, invert },
    fileName,
  });
  // The image on the sticker, as the customer gave it (cut out, if they
  // removed its background), uploaded alongside the print file so it can be
  // printed from the in-shop app at full quality. Not for the sample image.
  async function uploadOriginal() {
    const layer = layers.find((l) => l.kind === "image");
    if (!layer || !fileName) return "";
    let side = 2400;
    for (let tries = 0; tries < 5; tries++, side = Math.round(side * 0.75)) {
      const iw = layer.img.naturalWidth || layer.img.width, ih = layer.img.naturalHeight || layer.img.height;
      const k = Math.min(1, side / Math.max(iw, ih));
      const c = document.createElement("canvas");
      c.width = Math.round(iw * k);
      c.height = Math.round(ih * k);
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(layer.img, 0, 0, c.width, c.height);
      const png = c.toDataURL("image/png");
      // Under api/sticker-upload.js's 3 MB limit.
      if (png.length * 0.75 < 2.9 * 1024 * 1024) return uploadArt(png, `${sizeOf(d.sizeKey).code}-original`);
    }
    return "";
  }
  const [adding, setAdding] = useState(false);
  async function addToCart() {
    const item = cartItem();
    setAdding(true);
    const sourceUrl = await uploadOriginal();
    setAdding(false);
    setCart((c) => [...c, sourceUrl ? { ...item, sourceUrl } : item].slice(-MAX_CART));
    setAdded(true);
  }
  // Something changed since it went in: the button offers to add it again.
  useEffect(() => setAdded(false), [art, qty, finishDef, colour]);
  const cartTotal = cart.reduce((sum, it) => sum + lineTotal(it), 0);

  // Shared by both makers: thermal labels and full-colour stickers check out
  // together.
  const cartPanel = cart.length > 0 && (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-ink/10" id="sticker-cart">
      <p className="flex items-baseline justify-between text-sm font-semibold">
        Your cart
        <span className="font-normal text-ink/50">
          {cart.length} design{cart.length > 1 ? "s" : ""} · {cart.reduce((n, it) => n + it.qty, 0)} stickers
        </span>
      </p>
      <ul className="mt-3 divide-y divide-ink/10">
        {cart.map((it) => (
          <li key={it.id} className="flex items-center gap-3 py-2">
            <img src={it.art} alt="" className={clsx("h-11 w-11 flex-none rounded-lg bg-paper-dark object-contain p-1", !isColour(it) && "[image-rendering:pixelated]")} />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-medium">{it.qty} × {itemSizeName(it)}</span>
              <span className="block truncate text-xs text-ink/55">{itemLabel(it)}</span>
            </span>
            <span className="text-sm font-semibold">${lineTotal(it).toFixed(2)}</span>
            <button
              type="button"
              onClick={() => setCart((c) => c.filter((x) => x.id !== it.id))}
              aria-label="Remove from cart"
              className="rounded-lg p-1.5 text-ink/50 hover:bg-flame hover:text-white"
            >
              <X size={14} />
            </button>
          </li>
        ))}
      </ul>
      <DeliveryEstimate items={cart} postal={postal} onPostal={setPostal} />
      <button type="button" onClick={() => setCheckout(true)} className="btn-primary mt-3 w-full">
        <ShoppingBag size={18} /> Check out · ${cartTotal.toFixed(2)}
      </button>
    </div>
  );

  return (
    <section className="bg-paper pb-16 pt-24 sm:pb-24 sm:pt-28">
      <div className="container-page">
        {paid && (
          <div className="mb-8 flex items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-flame/40">
            <CheckCircle2 size={22} className="mt-0.5 flex-none text-flame" />
            <p className="text-sm">
              <span className="font-semibold">Order received, thank you!</span> A receipt is on its
              way by email. Your card is charged when the stickers are printed, usually within two
              business days.
            </p>
          </div>
        )}
        <div className="max-w-2xl">
          <p className="eyebrow">Stickers</p>
          <h1 className="mt-3 text-4xl font-bold sm:text-5xl">Your image, as a sticker.</h1>
          <p className="mt-4 text-ink/65 sm:text-lg">
            {bikeColour
              ? "Your name and flag for the top tube, or a favourite ride's route for the down tube. Printed in full colour and shown on a real-size bike."
              : maker === "bike"
              ? "Stickers for your bike: start from a template, make it yours, and see it to scale. Printed in crisp black on die-cut labels."
              : maker === "thermal"
              ? "Thermal printed in crisp black on die-cut labels. Drop in an image or type some text, pick a label and a border, and see it to scale."
              : "Printed in full colour on vinyl and cut to any shape: around your design, or as a circle or square. Pick a size and see it to scale."}
          </p>
        </div>

        {MODES.length > 1 && (
        <div className="mt-8 grid max-w-3xl grid-cols-1 gap-2 rounded-2xl sm:grid-cols-3 bg-white p-1.5 ring-1 ring-ink/10" role="tablist">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={maker === m.key}
              onClick={() => setMaker(m.key)}
              className={clsx(
                "rounded-xl px-3 py-2.5 text-left transition",
                maker === m.key ? "bg-ink text-white" : "text-ink hover:bg-paper",
              )}
            >
              <span className="flex flex-wrap items-center gap-x-2 text-sm font-semibold">
                {m.name}
                {m.soon && (
                  <span className={clsx("rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider", maker === m.key ? "bg-flame text-white" : "bg-flame/10 text-flame")}>
                    Coming soon
                  </span>
                )}
              </span>
              <span className={clsx("block text-xs", maker === m.key ? "text-white/60" : "text-ink/50")}>{m.sub}</span>
            </button>
          ))}
        </div>
        )}

        {/* Both makers stay mounted (the other one hidden), so switching tabs
            keeps each design as it was. */}
        <div className={clsx(maker !== "colour" && "hidden")}>
          <ColourStudio
            setCart={setCart}
            cartPanel={maker === "colour" && cartPanel}
            cartEmpty={!cart.length}
            openCheckout={() => setCheckout(true)}
          />
        </div>

        {/* Thermal maker: kept mounted (hidden) on the colour tab so its 3D
            stage survives the switch. */}
        {maker === "bike" && (
          <div className="mt-6 inline-flex flex-wrap gap-1 rounded-2xl bg-white p-1 ring-1 ring-ink/10" role="radiogroup" aria-label="Kind of bike sticker">
            {[
              ["thermal", "Black, from a template"],
              ["colour", "Full colour: name + flag, route"],
            ].map(([k, name]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={bikeKind === k}
                onClick={() => setBikeKind(k)}
                className={clsx("flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition", bikeKind === k ? "bg-ink text-white" : "hover:bg-paper")}
              >
                {name}
                {k === "colour" && !stickers.bikeColour.available && (
                  <span className={clsx("rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider", bikeKind === k ? "bg-flame text-white" : "bg-flame/10 text-flame")}>
                    Coming soon
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {bikeColour && <BikeStudio />}

        {maker === "bike" && !bikeColour && (
          <div className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold">Start from a template</p>
              <a href="/bike/#clubs" className="text-sm font-medium text-ink/60 underline decoration-flame underline-offset-4 hover:text-flame">
                Ordering for a club or team?
              </a>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {Object.entries(PRESETS).map(([key, p]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="flex items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-ink/10 transition hover:ring-ink/40"
                >
                  <span className="flex h-14 w-16 flex-none items-center justify-center rounded-xl bg-[#e9efe9] p-1.5">
                    <img src={`/bike/${key}.png`} alt="" className="max-h-full max-w-full" />
                  </span>
                  <span className="min-w-0 text-sm">
                    <span className="block font-semibold">{p.name}</span>
                    <span className="block text-xs text-ink/55">{p.blurb}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={clsx("grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:gap-10", maker === "bike" ? "mt-6" : "mt-10", !thermal && "hidden")}>
          {/* Stage: stays in view while the options scroll past */}
          <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
            <div className="relative aspect-square overflow-hidden rounded-3xl bg-ink ring-1 ring-ink/10 sm:aspect-[4/3]">
              <canvas
                ref={canvasRef}
                role="img"
                aria-label="3D preview of the sticker beside a credit card for scale. Drag to turn it."
                className="absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
              />
              {!ready && !editing && (
                <p className="absolute inset-0 flex items-center justify-center font-mono text-xs uppercase tracking-widest text-white/40">
                  Loading 3D preview…
                </p>
              )}
              {editing && (
                <StickerEditor
                  art={view}
                  sticker={{ w: size.w, h: size.h, crop, ring: d.ring }}
                  layers={layers}
                  selected={selected}
                  onSelect={setSelected}
                  onChange={setLayers}
                />
              )}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4 text-white">
                <p className="rounded-full bg-ink/70 px-3 py-1 font-mono text-xs backdrop-blur">
                  {size.w} × {size.h} mm · {inches(size.w)} × {inches(size.h)} in
                </p>
                {editing ? (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-flame px-4 py-1.5 text-sm font-semibold hover:bg-flame-600"
                  >
                    <Check size={15} /> Done, show in 3D
                  </button>
                ) : (
                  <span className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-ink hover:bg-paper"
                    >
                      <Pencil size={14} /> Edit design
                    </button>
                    <button
                      type="button"
                      onClick={() => stage.current?.resetView()}
                      className="pointer-events-auto rounded-full bg-ink/70 p-2 backdrop-blur hover:bg-ink"
                      aria-label="Reset view"
                    >
                      <RotateCcw size={15} />
                    </button>
                  </span>
                )}
              </div>
              <p className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-white/55">
                {editing ? (
                  <>
                    <Hand size={14} /> Drag to move · corner to scale and turn
                    <span className="hidden sm:inline"> · scroll to resize</span>
                  </>
                ) : (
                  <>
                    <Hand size={14} /> Click the sticker to edit · drag to turn
                    <span className="hidden sm:inline">{showBike ? " · scroll to zoom out" : " · grid is 1 cm"}</span>
                  </>
                )}
              </p>
            </div>
            <p className="-mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-sm text-ink/60">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm ring-1 ring-ink/20" style={{ background: paper }} /> Your sticker
              </span>
              {!showBike && (
              <button
                type="button"
                onClick={() => setRealCard((r) => !r)}
                aria-pressed={realCard}
                className="flex items-center gap-2 rounded-full py-0.5 hover:text-ink"
              >
                <span
                  className={clsx(
                    "h-3 w-4 rounded-sm",
                    realCard ? "bg-gradient-to-br from-ink-600 to-ink" : "border border-dashed border-ink/40 bg-ink/5",
                  )}
                />
                A credit card, for scale
                <span className="text-flame underline-offset-2 hover:underline">
                  {realCard ? "show as outline" : "show as a real card"}
                </span>
              </button>
              )}
              <button type="button" onClick={() => setOnBike(!showBike)} className="flex items-center gap-1.5 rounded-full py-0.5 hover:text-ink">
                <Bike size={15} className="text-flame" />
                <span className="text-flame underline-offset-2 hover:underline">{showBike ? "Show beside a credit card" : "Show it on a bike"}</span>
              </button>
            </p>
            {showBike && (
              <div className="-mt-1 space-y-2 rounded-2xl bg-white p-3 ring-1 ring-ink/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-ink/50">Bike</span>
                  {Object.entries(BIKES).map(([k, b]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setBikeType(k)}
                      aria-pressed={bikeType === k}
                      className={clsx("rounded-full px-3 py-1 text-sm ring-1 transition", bikeType === k ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40")}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-ink/50">On the</span>
                  {[
                    ["top", "Top tube"],
                    ["down", "Down tube"],
                    ["seat", "Seat tube"],
                  ].map(([k, name]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setBikePlace(k)}
                      aria-pressed={bikePlace === k}
                      className={clsx("rounded-full px-3 py-1 text-sm ring-1 transition", bikePlace === k ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40")}
                    >
                      {name}
                    </button>
                  ))}
                  <span className="text-xs text-ink/50">· scroll out to see the whole bike</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-ink/10">
              <div
                className="flex h-24 w-24 flex-none items-center justify-center rounded-xl bg-[repeating-conic-gradient(#ebe6dc_0_25%,#fff_0_50%)] bg-[length:12px_12px]"
              >
                <canvas ref={flatRef} className="max-h-20 max-w-20 [image-rendering:pixelated]" />
              </div>
              <div className="text-sm">
                <p className="font-semibold">Print preview, dot for dot</p>
                <p className="mt-1 text-ink/60">
                  What the printer puts down at {Math.round(DOTS_PER_MM * 25.4)} dpi:{" "}
                  {art?.width} × {art?.height} dots. Thermal is one ink, so greys become solid
                  black or a dot pattern.
                </p>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex min-w-0 flex-col gap-6">
            {editing && (
              <div className="rounded-2xl bg-white p-4 ring-2 ring-flame/60">
                <p className="mb-3 text-sm font-semibold">Editing your design</p>
                <div className="flex flex-wrap items-center gap-2">
                  {layers.map((l) => (
                    <span
                      key={l.id}
                      data-layer-chip
                      className={clsx(
                        "inline-flex max-w-[12rem] items-center rounded-xl text-sm font-medium ring-1 transition",
                        l.id === selected ? "bg-ink text-white ring-ink" : "bg-white text-ink ring-ink/15 hover:ring-ink/40",
                      )}
                    >
                      <button type="button" onClick={() => setSelected(l.id)} className="truncate py-2 pl-3 pr-1.5">
                        {l.kind === "image" ? "Image" : l.kind === "route" ? "Route" : `“${l.text.split("\n")[0] || "Text"}”`}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeLayer(l.id)}
                        aria-label="Remove"
                        className="mr-1 rounded-lg p-1 opacity-70 hover:bg-flame hover:text-white hover:opacity-100"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                  <button type="button" onClick={addText} className="btn-outline-dark h-9 px-3 text-sm">
                    <Type size={15} /> Add text
                  </button>
                  <button type="button" onClick={() => editFileRef.current?.click()} className="btn-outline-dark h-9 px-3 text-sm">
                    <ImagePlus size={15} /> Add image
                  </button>
                  <button type="button" onClick={() => setRouteFor("new")} className="btn-outline-dark h-9 px-3 text-sm">
                    <Route size={15} /> Add route
                  </button>
                  <input
                    ref={editFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      pick(e.target.files[0], true);
                      e.target.value = "";
                    }}
                  />
                </div>

                {sel ? (
                  <div className="mt-4 space-y-3">
                    {sel.kind === "text" && (
                      <>
                        <textarea
                          value={sel.text}
                          onChange={(e) => patchSel({ text: e.target.value })}
                          rows={sel.text.includes("\n") ? 2 : 1}
                          className="field resize-none text-base"
                          aria-label="Text"
                        />
                        <FontPicker value={sel.font} onPick={(f) => patchSel({ font: f.family, weight: f.weight })} />
                      </>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm">
                        <span className="flex justify-between">
                          Size <span className="text-ink/50">{Math.round(sel.scale * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0.1}
                          max={3}
                          step={0.01}
                          value={sel.scale}
                          onChange={(e) => patchSel({ scale: +e.target.value })}
                          className="mt-1 w-full accent-flame"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="flex justify-between">
                          Turn <span className="text-ink/50">{Math.round((sel.rot * 180) / Math.PI)}°</span>
                        </span>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          value={Math.round((sel.rot * 180) / Math.PI)}
                          onChange={(e) => patchSel({ rot: (+e.target.value * Math.PI) / 180 })}
                          className="mt-1 w-full accent-flame"
                        />
                      </label>
                    </div>
                    {sel.kind === "image" && cutButton(sel, "h-9 px-3")}
                    {sel.kind === "route" && (
                      <button type="button" onClick={() => setRouteFor(sel.id)} className="btn-outline-dark h-9 px-3 text-sm">
                        <Route size={15} /> Change the route
                      </button>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => patchSel({ x: 0, y: 0 })} className="btn-outline-dark h-9 px-3 text-sm">
                        <Crosshair size={15} /> Centre
                      </button>
                      <button type="button" onClick={() => patchSel({ scale: 1, rot: 0, x: 0, y: 0 })} className="btn-outline-dark h-9 px-3 text-sm">
                        <RotateCcw size={15} /> Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => removeLayer(selected)}
                        className="btn-outline-dark h-9 px-3 text-sm text-flame-600"
                      >
                        <Trash2 size={15} /> Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-ink/55">Click something on the sticker to move, size or turn it.</p>
                )}
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pick(e.dataTransfer.files[0]);
              }}
              onClick={() => fileRef.current?.click()}
              className={clsx(
                "flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed p-4 transition",
                dragging ? "border-flame bg-flame-100" : "border-ink/20 bg-white hover:border-ink/40",
              )}
            >
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-flame/10 text-flame">
                <ImageUp size={20} />
              </span>
              <span className="min-w-0 text-sm">
                <span className="block font-semibold">{fileName ? "Change image" : "Upload your image"}</span>
                <span className="block truncate text-ink/55">
                  {fileName || "PNG, JPG or SVG. Drop it here or click. Line art prints best."}
                </span>
              </span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pick(e.target.files[0])}
              />
            </div>

            {STICKER_AI && (
              <div className="-mt-3">
                <AiSticker maker="thermal" onImage={(file) => pick(file)} />
              </div>
            )}
            {cutButton(mainImage, "-mt-3 h-11 w-full")}
            {cutError && <p className="-mt-3 text-sm text-flame-600">{cutError}</p>}
            <button type="button" onClick={addText} className="btn-outline-dark -mt-3 h-11 w-full text-sm">
              <Type size={16} /> Add text to your sticker
            </button>
            <button
              type="button"
              onClick={() => {
                const r = layers.find((l) => l.kind === "route");
                setRouteFor(r ? r.id : "new");
              }}
              className="btn-outline-dark -mt-3 h-11 w-full text-sm"
            >
              <Route size={16} /> {layers.some((l) => l.kind === "route") ? "Change the route" : "Add a route: draw, GPX or addresses"}
            </button>

            <div>
              <Label hint="for your image; designs and text stay crisp">Image ink</Label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["solid", "Solid black", "Bold and clean. Best for logos and drawings."],
                  ["dither", "Dotted", "Shades as dot patterns. Best for photos."],
                ].map(([k, name, body]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMode(k)}
                    aria-pressed={mode === k}
                    className={clsx(
                      "rounded-xl p-3 text-left ring-1 transition",
                      mode === k ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40",
                    )}
                  >
                    <span className="block text-sm font-semibold">{name}</span>
                    <span className={clsx("mt-0.5 block text-xs", mode === k ? "text-white/60" : "text-ink/55")}>{body}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label hint={finishes.length === 1 && finishDef.colours.length === 1 ? `only ${colour.name.toLowerCase()} in this size` : "ink is always black"}>
                Finish
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {finishes.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFinishKey(f.key)}
                    aria-pressed={finish === f.key}
                    className={clsx(
                      "rounded-xl p-3 text-left ring-1 transition",
                      finish === f.key ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40",
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <span
                        className="h-4 w-4 rounded-full ring-1 ring-black/10"
                        style={{
                          background:
                            f.key === "chrome"
                              ? "linear-gradient(135deg,#f4f5f7 0%,#9aa1ab 45%,#eef0f3 60%,#7d848f 100%)"
                              : f.colours[0].hex,
                        }}
                      />
                      {f.name}
                    </span>
                    <span className={clsx("mt-0.5 block text-xs", finish === f.key ? "text-white/60" : "text-ink/55")}>
                      {f.body}
                    </span>
                  </button>
                ))}
              </div>

              {finishDef.colours.length > 1 && (
                <div className="mt-3">
                  <div className="flex flex-wrap gap-2">
                    {finishDef.colours.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setColourKeys((k) => ({ ...k, [finishDef.key]: c.key }))}
                        aria-pressed={colour.key === c.key}
                        title={c.name}
                        className={clsx(
                          "h-9 w-9 rounded-full ring-2 ring-offset-2 ring-offset-paper transition",
                          colour.key === c.key ? "ring-flame" : "ring-transparent hover:ring-ink/20",
                        )}
                        style={{ background: c.hex, boxShadow: "inset 0 0 0 1px rgb(12 26 46 / 0.15)" }}
                      >
                        <span className="sr-only">{c.name}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-ink/50">{colour.name}</p>
                </div>
              )}
            </div>

            <DesignControls d={d} set={setDesign} />

            <details className="rounded-2xl bg-white p-4 ring-1 ring-ink/10">
              <summary className="cursor-pointer text-sm font-semibold">Darkness and invert</summary>
              <div className="mt-4 space-y-4">
                <label className="block text-sm">
                  <span className="flex justify-between">
                    Darkness <span className="text-ink/50">{threshold}</span>
                  </span>
                  <input
                    type="range"
                    min={20}
                    max={240}
                    value={threshold}
                    onChange={(e) => setThreshold(+e.target.value)}
                    className="mt-1 w-full accent-flame"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={invert} onChange={(e) => setInvert(e.target.checked)} className="accent-flame" />
                  Invert (light design on a black sticker)
                </label>
              </div>
            </details>

            <div className="rounded-2xl bg-ink p-5 text-white">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center rounded-full bg-white/10">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-2.5" aria-label="One fewer">
                    <Minus size={16} />
                  </button>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Math.floor(+e.target.value) || 1))}
                    className="w-14 bg-transparent text-center font-mono [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
                    aria-label="Quantity"
                  />
                  <button type="button" onClick={() => setQty((q) => q + 1)} className="p-2.5" aria-label="One more">
                    <Plus size={16} />
                  </button>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-bold">${total.toFixed(2)}</p>
                  <p className="text-xs text-white/55">${each.toFixed(2)} each · CAD</p>
                </div>
              </div>
              {nextBreak && (
                <p className="mt-3 text-xs text-white/55">
                  Order {nextBreak.qty}+ for {Math.round(nextBreak.off * 100)}% off each.
                </p>
              )}
              <button
                type="button"
                onClick={addToCart}
                disabled={added || adding}
                className={clsx("btn mt-4 w-full", added ? "bg-white/10 text-white/70" : "bg-white text-ink hover:bg-paper")}
              >
                {added ? (
                  <><Check size={18} /> In your cart. Design another?</>
                ) : adding ? (
                  <><Loader2 size={18} className="animate-spin" /> Adding…</>
                ) : (
                  <><Plus size={18} /> Add to cart</>
                )}
              </button>
            </div>

            {thermal && cartPanel}
            {!cart.length && (
              <button
                type="button"
                onClick={() => {
                  addToCart();
                  setCheckout(true);
                }}
                className="btn-primary -mt-3 w-full"
              >
                <ShoppingBag size={18} /> Check out just this one
              </button>
            )}
          </div>
        </div>
      </div>

      {routeFor && (

        <RouteDialog route={routeFor === "new" ? null : layers.find((l) => l.id === routeFor)} onDone={placeRoute} onClose={() => setRouteFor(null)} />

      )}

      {checkout && (
        <Checkout
          onClose={() => setCheckout(false)}
          items={cart}
          postal={postal}
          onPostal={setPostal}
          onRemove={(id) => setCart((c) => c.filter((x) => x.id !== id))}
          onSent={() => {
            setCheckout(false);
            setCart([]); // requested: start fresh
          }}
        />
      )}
    </section>
  );
}
