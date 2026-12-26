import { useEffect, useRef, useState } from "react";
import { Loader2, CheckCircle2, AlertCircle, ArrowRight, ChevronDown } from "lucide-react";
import { clsx } from "clsx";
import { FileDrop } from "./FileDrop.jsx";
import { InstantEstimate, useInstantEstimate } from "./InstantEstimate.jsx";
import { useFirmPrice } from "../lib/useFirmPrice.js";
import { DELIVERY_EMPTY, Delivery, deliveryEntry, useDelivery } from "./Delivery.jsx";
import { track } from "@vercel/analytics";
import { printRequests as api } from "../lib/api.js";
import { NOT_VERIFIED, turnstileHeaders, useTurnstile } from "../lib/turnstile.js";
import { site, estimate as estimateConfig, personalise as personaliseConfig } from "../../site.config.js";
import { personaliseForFiles, summaryLines, isEmpty, needsHandPricing } from "../personalise/model.js";
import { modelScale } from "../personalise/units.js";
import { Swatches } from "../colours/Swatches.jsx";
import { EMPTY_COLOUR, colourNote, nameOf, hexOf as paletteHex } from "../colours/palette.js";
import { coloursPicked, areasOf, useColouredFiles } from "../colours/useColouredFiles.js";
import { pickupBanner, pickupTitle } from "../lib/pickup.js";

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".heic"];

const MATERIALS = [
  { value: "", label: "Not sure, recommend one" },
  { value: "PLA", label: "PLA: general purpose, best detail" },
  { value: "PETG", label: "PETG: tougher, water resistant" },
  { value: "TPU", label: "TPU: flexible" },
];

const QUALITIES = [
  { value: "", label: "Not sure, standard is fine" },
  { value: "Draft 0.28mm", label: "Draft: 0.28 mm, fastest" },
  { value: "Standard 0.20mm", label: "Standard: 0.20 mm" },
  { value: "Fine 0.12mm", label: "Fine: 0.12 mm, best finish" },
  { value: "Extra fine 0.08mm", label: "Extra fine: 0.08 mm, smoothest, slowest" },
  { value: "Adaptive", label: "Adaptive: fine on curves, quick on straight walls" },
];

// The code for measuring, previewing and uploading files, fetched as the form
// comes near the screen: the first estimate is quicker, and the form keeps
// working if the site is updated while the page is open.
function useWarmUp() {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver) return;
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      for (const load of [
        () => import("../lib/meshEstimate.js"),
        () => import("./PreviewScene.js"),
        () => import("../colours/paint.js"),
        () => import("@vercel/blob/client"),
      ]) load().catch(() => {});
    }, { rootMargin: "600px" });
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  return ref;
}

const EMPTY = {
  name: "", email: "", details: "", url: "",
  material: "", quality: "", quantity: "1", deadline: "",
  ...DELIVERY_EMPTY,
};

function Field({ label, required, hint, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink/75">
        {label}
        {required && <span className="text-flame"> *</span>}
        {hint && <span className="font-normal text-ink/40"> {hint}</span>}
      </span>
      {children}
    </label>
  );
}

function Submitted({ entry, onReset }) {
  return (
    <div className="py-10 text-center">
      <CheckCircle2 size={48} className="mx-auto mb-4 text-flame" />
      <h3 className="text-2xl font-semibold">Request received</h3>
      <p className="mx-auto mt-2 max-w-sm leading-relaxed text-ink/65">
        Thanks {entry.name.split(" ")[0]}. I'll reply to{" "}
        <span className="font-medium text-ink">{entry.email}</span> within one business day with{" "}
        {entry.estimate?.firm ? <>a realistic turnaround. Your firm price is ${entry.estimate.price[0]} before tax and shipping.</> : "a quote and a realistic turnaround."}
      </p>
      <p className="mt-3 font-mono text-xs text-ink/40">Ref {entry.id.slice(0, 8).toUpperCase()}</p>
      {import.meta.env.VITE_ACCOUNTS === "1" && (
        <p className="mt-3 text-sm text-ink/60">
          Follow it in{" "}
          <a href="/account/" className="font-medium text-ink underline decoration-flame underline-offset-4 hover:text-flame">
            your account
          </a>
          , signing in with this email.
        </p>
      )}
      <button type="button" className="btn-outline-dark mt-6" onClick={onReset}>
        Send another request
      </button>
    </div>
  );
}

function MaterialField({ value, onChange }) {
  return (
    <Field label="Material">
      <select className="field" value={value} onChange={onChange}>
        {MATERIALS.map((m) => <option key={m.label} value={m.value}>{m.label}</option>)}
      </select>
    </Field>
  );
}

function QuantityField({ value, onChange }) {
  return (
    <Field label="Quantity">
      <input className="field" type="number" min="1" value={value} onChange={onChange} />
    </Field>
  );
}

// The quote request form in the Quote section. Quote.jsx swaps the wording
// when someone arrives from "Send my design". `titlePrefix` tags the request
// in the admin panel so you can tell where it came from.
// `initialFiles` and `initialDetails` start it filled in
// (the /design editor sends its 3MF and a summary of the part this way).
export function QuoteForm({
  detailsLabel = "Describe the part",
  detailsPlaceholder = "e.g. Replacement bracket for a shelf, about 8 cm wide, needs to hold ~2 kg.",
  filesHint = "(a model file, or just a photo or sketch)",
  submitLabel = "Send my request",
  titlePrefix = "",
  initialFiles = [],
  initialDetails = "",
}) {
  const [form, setForm] = useState(() => ({ ...EMPTY, details: initialDetails }));

  // An estimate sent over from the price chat (PriceChat.jsx), on arrival or
  // while already on the page.
  useEffect(() => {
    const take = () => {
      try {
        const p = JSON.parse(sessionStorage.getItem("quote-prefill"));
        if (!p) return;
        sessionStorage.removeItem("quote-prefill");
        setForm((f) => ({ ...f, details: p.details || f.details, material: p.material || f.material, quantity: p.quantity || f.quantity }));
      } catch {
        // Nothing to fill in.
      }
    };
    take();
    window.addEventListener("quote:prefill", take);
    return () => window.removeEventListener("quote:prefill", take);
  }, []);
  const [files, setFiles] = useState(initialFiles);
  // Text and images added to each model, by part key (src/personalise/).
  const [personalise, setPersonalise] = useState({});
  // Colours: per model once one is attached, or just a wish list without one.
  const [colours, setColours] = useState({});
  const [wish, setWish] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState(null);
  const turnstile = useTurnstile();
  const warmUp = useWarmUp();
  // Phones get the four fields that matter; the rest opens on request.
  // Wider screens always show everything.
  const [more, setMore] = useState(false);

  const estimate = useInstantEstimate(files, form, colours);
  // The text and image editor has a part colour of its own: keep it and the
  // colour picked here the same.
  const withText = Object.fromEntries(
    estimate.parts.map((p) => {
      const base = colours[p.key]?.base;
      return [p.key, base ? { ...personalise[p.key], partColour: base } : personalise[p.key]];
    }),
  );
  function onPersonalise(key, v) {
    setPersonalise((p) => ({ ...p, [key]: v }));
    const now = colours[key] ?? EMPTY_COLOUR;
    if (v.items.length && now.mode === "one" && v.partColour !== personaliseConfig.other.key) {
      setColours((c) => ({ ...c, [key]: { ...now, base: v.partColour } }));
    }
  }

  // Painted models are sliced, and sent, as coloured 3MFs made here.
  const sentAs = useColouredFiles(estimate.parts, colours);
  const toSlice = estimate.parts.map((p) => {
    if (p.status !== "ok") return p;
    const { file, inches, state } = sentAs(p);
    return { ...p, file, inches, picked: coloursPicked(p, colours[p.key]), status: state === "making" ? "loading" : "ok" };
  });
  // Things the slicer can't put a price on keep the whole request an estimate.
  const needsALook =
    Boolean(form.url.trim()) ||
    files.some((f) => ![...IMAGE_EXTENSIONS, ".stl", ".3mf"].some((x) => f.name.toLowerCase().endsWith(x))) ||
    estimate.parts.some((p) => p.status === "ok" && sentAs(p).state === "failed") ||
    Object.values(personalise).some((v) => v?.items?.some((it) => !isEmpty(it)));
  const firm = useFirmPrice({ ...estimate, parts: toSlice }, form, needsALook);
  const delivery = useDelivery(form, firm.order ? { ...estimate, order: firm.order } : estimate);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const printOptions = (
    <div className="grid gap-4 sm:grid-cols-3">
      <MaterialField value={form.material} onChange={set("material")} />
      <Field label="Quality">
        <select className="field" value={form.quality} onChange={set("quality")}>
          {QUALITIES.map((q) => <option key={q.label} value={q.value}>{q.label}</option>)}
        </select>
      </Field>
      <QuantityField value={form.quantity} onChange={set("quantity")} />
    </div>
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (delivery.method === "ship" && !delivery.zone) {
      return setError("Add your postal code (like V5K 0A1) so I can work out shipping.");
    }
    setSubmitting(true);
    if (turnstile.needed && !(await turnstile.wait())) {
      setSubmitting(false);
      return setError(NOT_VERIFIED);
    }

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const uploaded = [];
    const colourNotes = !estimate.parts.length && wish.length ? [`Colours wanted: ${wish.map(nameOf).join(", ")}.`] : [];
    try {
      // ~100 KB of client SDK, only loaded when something is attached.
      const { uploadPresigned } = files.length ? await import("@vercel/blob/client") : { uploadPresigned: null };

      for (const [i, file] of files.entries()) {
        setProgress(`Uploading ${i + 1} of ${files.length}: ${file.name}`);
        // Private store (api/quote-upload.js); the link opens it through this site.
        const put = async (f) => {
          const blob = await uploadPresigned(`requests/${id}/${f.name}`, f, { access: "private", handleUploadUrl: "/api/quote-upload" });
          return `${location.origin}/api/sticker-file?p=${encodeURIComponent(blob.pathname)}`;
        };
        const part = estimate.parts.find((p) => p.file === file && p.status === "ok");
        const sent = part ? sentAs(part) : { file };
        const url = await put(sent.file);
        uploaded.push({ name: sent.file.name, size: sent.file.size, url });
        if (!part) continue;
        const colour = colours[part.key];
        const note = colourNote(file.name, colour, colour && colour.mode !== "one" ? areasOf(part).count : 0, sent.coloured ? sent.file.name : null);
        if (note) colourNotes.push(note);
        // The coloured copy holds an STL's whole shape. A 3MF can hold more
        // (plates, settings), so the original comes along as a link. It isn't
        // in `files`, because everything there gets a price.
        if (sent.coloured && /\.3mf$/i.test(file.name)) colourNotes.push(`${file.name} as it was sent: ${await put(file)}`);
      }
    } catch {
      setProgress(null);
      setSubmitting(false);
      setError(
        `Couldn't upload ${files[uploaded.length]?.name ?? "your files"}. ` +
          "You can remove the file and send the request with a link instead.",
      );
      return;
    }

    // Each model gets its own price range and a still of it, for the admin
    // panel, your notification email and the customer's confirmation email.
    // A preview that fails is skipped quietly.
    const est = firm.order ?? estimate.order;
    const models = estimate.parts.filter((p) => p.status === "ok" || p.status === "error");
    if (models.length) {
      // Without this code the request still goes, just without its own figures.
      const lib = await import("../lib/meshEstimate.js").catch(() => null);
      const { snapshot } = await import("./PreviewScene.js").catch(() => ({ snapshot: null }));
      const { paintOf } = await import("../colours/paint.js").catch(() => ({ paintOf: () => null }));
      for (const [i, part] of models.entries()) {
        const item = uploaded[files.indexOf(part.file)];
        if (!item || !lib) continue;
        if (part.status !== "ok" || part.checks.unreliable) {
          item.estimate = { error: part.status === "ok" ? "measurements look off" : "couldn't read the file" };
          continue;
        }
        const p = lib.partEstimate(part.measure, form, estimateConfig);
        item.estimate = {
          sizeMm: part.measure.size.map((d) => Math.round(d)),
          grams: p.grams,
          hours: p.hours,
          price: [p.low, p.high],
          inches: sentAs(part).inches,
          // null: the ones in the file. The Worker charges by these.
          colours: coloursPicked(part, colours[part.key]),
          tooBig: part.checks.tooBig,
        };
        try {
          setProgress(`Saving a preview of ${part.file.name}`);
          const colour = colours[part.key];
          const png = snapshot?.(part.geometries, { paint: paintOf(colour, colour && colour.mode !== "one" ? areasOf(part) : null) });
          if (png) {
            const { uploadPresigned } = await import("@vercel/blob/client");
            const blob = await uploadPresigned(`requests/${id}/preview-${i + 1}.png`, await (await fetch(png)).blob(), {
              access: "private",
              handleUploadUrl: "/api/quote-upload",
            });
            item.previewUrl = `${location.origin}/api/sticker-file?p=${encodeURIComponent(blob.pathname)}`;
          }
        } catch (err) {
          console.warn("model preview skipped:", err);
        }
      }
    }
    // Text and images added to models: snapshots, the original pictures and a
    // line per item for me to redo in the slicer. Best effort: a failed
    // upload here never stops the request.
    const personaliseNotes = [];
    let personaliseThumb = null;
    const toPersonalise = personaliseForFiles(files, estimate.parts.filter((p) => p.status === "ok"), withText);
    if (toPersonalise.length) {
      const { renderSnapshots } = await import("../personalise/EditorScene.js").catch(() => ({ renderSnapshots: null }));
      const { uploadPresigned } = await import("@vercel/blob/client");
      const hexOf = (key) => (key === personaliseConfig.other.key ? personaliseConfig.other.hex : paletteHex(key));
      const put = async (name, blob) => {
        const res = await uploadPresigned(`requests/${id}/${name}`, blob, { access: "private", handleUploadUrl: "/api/quote-upload" });
        const url = `${location.origin}/api/sticker-file?p=${encodeURIComponent(res.pathname)}`;
        uploaded.push({ name, size: blob.size, url, kind: "personalise" });
        return url;
      };
      for (const [i, { file, part, value }] of toPersonalise.entries()) {
        personaliseNotes.push(summaryLines(file.name, value.partColour, value.items, personaliseConfig).join("\n"));
        setProgress(`Saving your text and images on ${file.name}`);
        const real = value.items.filter((it) => !isEmpty(it));
        try {
          const shots = renderSnapshots?.(part.geometries, modelScale(part.inches), hexOf(value.partColour),
            real.map((item) => ({ item, art: value.art[item.id], hex: hexOf(item.colour) }))) ?? [];
          for (const [n, png] of shots.entries()) {
            const url = await put(`personalise-${i + 1}-${n + 1}.png`, await (await fetch(png)).blob());
            personaliseThumb ??= url;
          }
        } catch (err) {
          console.warn("personalise snapshots skipped:", err);
        }
        for (const item of real) {
          const original = value.art[item.id]?.file;
          if (!original) continue;
          try {
            await put(`personalise-${i + 1}-${original.name}`, original);
          } catch (err) {
            console.warn("personalise image skipped:", err);
          }
        }
      }
    }
    const thumbnailUrl = personaliseThumb ?? uploaded.find((f) => f.previewUrl)?.previewUrl ?? null;

    setProgress(null);

    // The instant estimate, if any, rides along in the cost fields so it
    // shows next to the request in the admin panel, and as a range in
    // `estimate` for the emails. It only binds as a firm price.
    const firstMesh = estimate.parts[0]?.file.name ?? null;
    const round2 = (n) => Math.round(n * 100) / 100;

    // Same shape the store backend has always accepted.
    const entry = {
      id,
      mode: form.url.trim() ? "url" : "description",
      name: form.name.trim(),
      email: form.email.trim(),
      // How it gets to them, in the details too, so it shows wherever the
      // request does (the store backend keeps only the fields it knows).
      // A flagged pickup spot (Burnaby) goes first, loudly, for the order email.
      details: [...pickupBanner(delivery.spot), form.details.trim(), colourNotes.join("\n"), ...personaliseNotes, `Delivery: ${delivery.summary}`].filter(Boolean).join("\n\n"),
      url: form.url.trim() || null,
      material: form.material || null,
      quality: form.quality || null,
      quantity: Number(form.quantity) || 1,
      deadline: form.deadline || null,
      budget: null,
      files: uploaded,
      title: pickupTitle(delivery.spot) + titlePrefix + (form.details.trim().slice(0, 120) || form.url.trim()),
      stlName: firstMesh,
      thumbnailUrl,
      weightG: est ? Math.round(est.grams) : null,
      printTimeHrs: est ? round2(est.hours) : null,
      filamentCost: est ? round2(est.filamentCost) : null,
      timeCost: est ? round2(est.timeCost) : null,
      totalCost: est ? round2(est.total) : null,
      estimate: est
        ? {
            price: [est.low, est.high],
            // The Worker prices the files again before this counts
            // (cloudflare/firm-price.js).
            firm: Boolean(firm.order),
            setupPerPart: estimateConfig.setupPerPart,
            minimumOrder: estimateConfig.orderMinimum,
            // Some of what was sent still needs pricing by hand.
            partial:
              Boolean(form.url.trim()) ||
              uploaded.some((f) => needsHandPricing(f, IMAGE_EXTENSIONS)),
          }
        : null,
      shipping: deliveryEntry(delivery),
      submittedAt: new Date().toISOString(),
    };

    try {
      await api.create(entry);
      api.notify(entry);
      // The customer's confirmation email (api/quote-confirm.js).
      fetch("/api/quote-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...turnstileHeaders() },
        keepalive: true,
        body: JSON.stringify(entry),
      }).catch(() => {});
      // Shows up under Analytics → Events in Vercel. No personal details sent.
      track("Quote submitted", {
        form: titlePrefix ? "design your own" : "quote",
        material: entry.material || "unsure",
        quantity: entry.quantity,
        hasFiles: uploaded.length > 0,
        hasLink: Boolean(entry.url),
        hasEstimate: Boolean(est),
        firmPrice: Boolean(firm.order),
      });
      setSubmitted(entry);
      setForm(EMPTY);
      setFiles([]);
      setPersonalise({});
      setColours({});
      setWish([]);
      turnstile.reset();
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) return <Submitted entry={submitted} onReset={() => setSubmitted(null)} />;

  return (
    <form ref={warmUp} onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" required>
          <input className="field" value={form.name} onChange={set("name")} autoComplete="name" required />
        </Field>
        <Field label="Email" required>
          <input className="field" type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
        </Field>
      </div>

      <Field label={detailsLabel} required>
        <textarea
          className="field resize-y"
          rows={4}
          value={form.details}
          onChange={set("details")}
          required
          placeholder={detailsPlaceholder}
        />
      </Field>

      <Field label="Files" hint={filesHint}>
        <FileDrop files={files} onChange={setFiles} disabled={submitting} />
      </Field>

      {!estimate.parts.length && (
        <div className="rounded-2xl bg-white p-4 ring-1 ring-ink/10">
          <p className="mb-3 flex items-baseline justify-between gap-3">
            <span className="font-display text-lg font-semibold">What colour?</span>
            <span className="text-xs text-ink/50">Pick up to 4</span>
          </p>
          <Swatches
            size="named"
            label="Colours"
            material={form.material}
            value={wish}
            onPick={(k) => setWish((w) => (!k ? [] : w.includes(k) ? w.filter((x) => x !== k) : [...w, k]))}
            isAllowed={() => wish.length < 4}
          />
        </div>
      )}

      {/* With a model attached, material / quality / quantity sit inside the
          estimate so the price visibly follows them. */}
      <InstantEstimate
        estimate={estimate}
        firm={firm}
        material={form.material}
        quality={form.quality}
        onQuantity={(q) => setForm((f) => ({ ...f, quantity: String(q) }))}
        personalise={withText}
        colours={colours}
        onColour={(key, v) => setColours((c) => ({ ...c, [key]: v }))}
        onPersonalise={onPersonalise}
      >
        {printOptions}
      </InstantEstimate>

      <Delivery form={form} setForm={setForm} delivery={delivery} hasModel={estimate.parts.some((p) => p.status === "ok" && !p.checks.unreliable)} />

      <button
        type="button"
        onClick={() => setMore((m) => !m)}
        aria-expanded={more}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-dashed border-ink/15 px-3.5 py-2.5 text-left text-sm font-medium text-ink/70 sm:hidden"
      >
        More details ({estimate.parts.length ? "link, date" : "link, material, quantity, date"})
        <ChevronDown size={16} className={clsx("transition-transform", more && "rotate-180")} />
      </button>

      <div className={clsx("space-y-4 sm:block", !more && "hidden")}>
        <Field label="Reference link" hint="(MakerWorld, Printables, Thingiverse…)">
          <input className="field" type="url" value={form.url} onChange={set("url")} placeholder="https://" />
        </Field>
        {/* Model sites don't allow fetching their files from here, so point
            people at the upload for an instant price. */}
        {form.url.trim() && !estimate.parts.length && (
          <p className="-mt-2 text-xs text-ink/55">
            Want an instant estimate? Download the STL or 3MF from that page and add it under Files.
            Otherwise I'll price it from the link.
          </p>
        )}

        {!estimate.parts.length && printOptions}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Needed by" hint="(optional)">
            <input className="field" type="date" value={form.deadline} onChange={set("deadline")} />
          </Field>
        </div>
      </div>

      {error && (
        <p className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
          <span>
            {error}
            {site.email && (
              <> You can also email <a href={`mailto:${site.email}`} className="font-medium underline">{site.email}</a> directly.</>
            )}
          </span>
        </p>
      )}

      {turnstile.needed && <div ref={turnstile.box} />}

      <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-60">
        {submitting ? (
          <><Loader2 size={18} className="animate-spin" /> {progress || "Sending…"}</>
        ) : (
          <>{submitLabel} <ArrowRight size={18} /></>
        )}
      </button>
      <p className="text-center text-xs text-ink/45">
        Your details are only used to reply to this request.
      </p>
    </form>
  );
}
