import { useEffect, useMemo, useRef, useState } from "react";
import { estimate as cfg } from "../../site.config.js";
import { farOff, firmPrice, sliceLimitMs, sliceOptions, typeOf } from "./firmPrice.js";
import { MAX_FILE_BYTES } from "./limits.js";
import { turnstileHeaders, waitForToken } from "./turnstile.js";

// Swaps the instant estimate for a firm price once the real slicer has been
// over every file (/api/slice, cloudflare/slice.js). Only in the Cloudflare
// build. Whatever goes wrong, a cap reached or a slow slicer included, the
// estimate just stays.
const ENABLED = import.meta.env.VITE_FIRM_PRICE === "1";
const MAX_FILES = 10;
const SETTLE_MS = 700; // wait for someone to finish choosing options
// Answers that would be the same next time; anything else can be retried.
const FINAL = new Set(["too-big", "too-detailed", "too-many-parts", "wont-slice", "unreadable", "file-size", "colours"]);

let status; // one check per page load
const isOn = () => (status ??= fetch("/api/slice").then((r) => r.json()).then((d) => Boolean(d.on)).catch(() => false));

const hashes = new WeakMap(); // File -> its SHA-256
async function hashOf(file) {
  if (!hashes.has(file)) {
    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
    hashes.set(file, [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(""));
  }
  return hashes.get(file);
}

async function sliceFile(file, query, signal) {
  // The slicer remembers its answers, so an unchanged file isn't sent twice.
  const hash = await hashOf(file);
  const known = await fetch(`/api/slice?${query}&sha256=${hash}`, { signal });
  if (known.ok) return known.json();
  await waitForToken();
  const res = await fetch(`/api/slice?${query}`, { method: "POST", signal, headers: { "Content-Type": "application/octet-stream", ...turnstileHeaders() }, body: file });
  return res.json();
}

const queryFor = (part, options) =>
  new URLSearchParams({ type: typeOf(part.file.name), ...options, scale: part.inches ? "25.4" : "1" }).toString();

// `blocked` is true when the request holds something a slicer can't price (a
// link, added text or images, a file that isn't a model or a photo).
// Returns { state, order }: state is "off", "working", "firm" or "estimate",
// and order is estimateOrder's answer from the sliced figures when firm.
export function useFirmPrice(estimate, form, blocked) {
  const [on, setOn] = useState(false);
  const [answers, setAnswers] = useState({}); // "<hash of choices>" -> answer
  const ids = useRef({ map: new WeakMap(), next: 1 });
  const idOf = (file) => {
    const { map } = ids.current;
    if (!map.has(file)) map.set(file, ids.current.next++);
    return map.get(file);
  };

  const { parts, order } = estimate;
  const hasParts = parts.length > 0;
  useEffect(() => {
    if (!ENABLED || !hasParts) return;
    let live = true;
    isOn().then((v) => live && setOn(v));
    return () => {
      live = false;
    };
  }, [hasParts]);

  const options = sliceOptions(form, cfg);
  const measuring = parts.some((p) => p.status === "loading");
  const eligible =
    on && !blocked && !measuring && Boolean(options && order) && parts.length <= MAX_FILES &&
    parts.every((p) => p.status === "ok" && !p.checks.unreliable && !p.checks.tooBig && p.file.size <= MAX_FILE_BYTES) &&
    order.total <= cfg.firm.maxTotal * cfg.firm.farHigh;
  const jobs = eligible ? parts.map((p) => ({ file: p.file, query: queryFor(p, options), key: `${idOf(p.file)}?${queryFor(p, options)}` })) : [];
  const jobsKey = jobs.map((j) => j.key).join(" ");

  useEffect(() => {
    const todo = jobs.filter((j) => !answers[j.key] || (!answers[j.key].ok && !FINAL.has(answers[j.key].reason)));
    if (!todo.length) return;
    const stop = new AbortController();
    let limit;
    let late = false;
    const timer = setTimeout(async () => {
      limit = setTimeout(() => {
        late = true;
        stop.abort();
      }, sliceLimitMs(todo.length));
      for (const job of todo) {
        let answer;
        try {
          answer = await sliceFile(job.file, job.query, stop.signal);
        } catch {
          answer = { ok: false, reason: "down" };
        }
        if (late) answer = { ok: false, reason: "slow" };
        else if (stop.signal.aborted) return;
        setAnswers((a) => ({ ...a, [job.key]: answer }));
        if (!answer.ok) break; // one file without an answer: no firm price
      }
      clearTimeout(limit);
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(limit);
      stop.abort();
    };
    // Starts over only when the files or choices change, not on each answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobsKey]);

  return useMemo(() => {
    if (!jobs.length) return { state: "off", order: null };
    const got = jobs.map((j) => answers[j.key]);
    if (got.some((a) => a && !a.ok)) return { state: "estimate", order: null };
    if (got.some((a) => !a)) return { state: "working", order: null };
    const firm = firmPrice(got, { ...form, picked: parts.map((p) => p.picked) }, cfg);
    if (!firm || farOff(firm.price, order.total, cfg)) return { state: "estimate", order: null };
    return { state: "firm", order: firm };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobsKey, answers, order, form.quantity, form.material, form.quality]);
}
