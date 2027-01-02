import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowRight, Box, CheckCircle2, ChevronDown, Clapperboard, Download, Loader2, LogOut, Mail, Package, Paperclip, PenTool, RotateCcw, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import { PayLink } from "./PayLink.jsx";
import { ACCOUNTS, fetchMe, refreshMe, reorder } from "./client.js";
import { NOT_VERIFIED, turnstileHeaders, useTurnstile } from "../lib/turnstile.js";

// Admins only, so customers never download the charts.
// A failed download (say, the site was updated since this page loaded) shows
// a reload button instead of blanking the page.
const AdminStats = lazy(() =>
  import("./AdminStats.jsx").then(
    (m) => ({ default: m.AdminStats }),
    () => ({
      default: () => (
        <p className="text-sm text-ink/60">
          Couldn't load the stats.{" "}
          <button type="button" onClick={() => location.reload()} className="font-medium underline">
            Reload the page
          </button>
        </p>
      ),
    }),
  ),
);

// /account/: sign in (Google or an emailed link), then your orders with their
// status, and the sticker designs and parts (from /design) you've made. Admins also get every order
// with controls to move it along, and a Stats tab of charts (AdminStats.jsx).
// Viewers (ORDER_VIEWERS) get every order to look at: no prices, contact
// details or controls.
// Server side: cloudflare/accounts.js and cloudflare/stats.js.

const KIND = { quote: "Print quote", email: "Emailed request", club: "Club & team order", sticker: "Sticker order", "sticker-request": "Sticker request" };
// The usual path an order takes, for the progress bar.
const STEPS = {
  quote: ["received", "quoted", "printing", "shipped", "done"],
  club: ["received", "quoted", "printing", "shipped", "done"],
  sticker: ["paid", "printing", "shipped", "done"],
  "sticker-request": ["received", "printing", "shipped", "done"],
};
// One colour per status, used for the badge and the admin card's edge.
const STATUS_STYLE = {
  received: { badge: "bg-amber-100 text-amber-800", edge: "border-l-amber-400", dot: "bg-amber-400" },
  quoted: { badge: "bg-violet-100 text-violet-800", edge: "border-l-violet-400", dot: "bg-violet-400" },
  paid: { badge: "bg-teal-100 text-teal-800", edge: "border-l-teal-400", dot: "bg-teal-400" },
  printing: { badge: "bg-blue-100 text-blue-800", edge: "border-l-blue-500", dot: "bg-blue-500" },
  ready: { badge: "bg-lime-100 text-lime-800", edge: "border-l-lime-500", dot: "bg-lime-500" },
  shipped: { badge: "bg-emerald-100 text-emerald-800", edge: "border-l-emerald-500", dot: "bg-emerald-500" },
  done: { badge: "bg-ink text-white", edge: "border-l-ink", dot: "bg-ink" },
  cancelled: { badge: "bg-ink/10 text-ink/60", edge: "border-l-ink/20", dot: "bg-ink/25" },
};
const styleOf = (status) => STATUS_STYLE[status] || STATUS_STYLE.received;
const date = (s) => new Date(s.replace(" ", "T") + "Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function SignIn({ error }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({});
  const turnstile = useTurnstile();

  async function send(e) {
    e.preventDefault();
    setState({ busy: true });
    if (turnstile.needed && !(await turnstile.wait())) return setState({ error: NOT_VERIFIED });
    try {
      const r = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...turnstileHeaders() },
        body: JSON.stringify({ email, next: "/account/" }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "That didn't send. Try again.");
      setState({ sent: true });
    } catch (err) {
      setState({ error: err.message });
      turnstile.reset();
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-xl shadow-ink/5 ring-1 ring-ink/5 sm:p-8">
      <h2 className="text-2xl font-bold">Sign in</h2>
      <p className="mt-1 text-sm text-ink/60">See your orders, where they're at, and the stickers you've designed. No password needed.</p>
      {error && <p className="mt-4 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">{error}</p>}
      <a href="/api/auth/google?next=/account/" className="btn mt-6 w-full border border-ink/15 bg-white text-ink hover:bg-ink/5">
        <GoogleIcon /> Continue with Google
      </a>
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-widest text-ink/35">
        <span className="h-px flex-1 bg-ink/10" /> or <span className="h-px flex-1 bg-ink/10" />
      </div>
      {state.sent ? (
        <p className="flex items-start gap-2 rounded-xl bg-paper px-4 py-3 text-sm">
          <CheckCircle2 size={18} className="mt-0.5 flex-none text-flame" />
          <span>
            Check <strong>{email}</strong> for a sign-in link. It works once, for 20 minutes.
          </span>
        </p>
      ) : (
        <form onSubmit={send} className="space-y-3">
          <label className="block text-sm font-medium">
            Email me a sign-in link
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="field mt-1.5" autoComplete="email" />
          </label>
          {turnstile.needed && <div ref={turnstile.box} />}
          {state.error && <p className="rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">{state.error}</p>}
          <button type="submit" disabled={state.busy} className="btn-primary w-full disabled:opacity-60">
            {state.busy ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />} Send link
          </button>
        </form>
      )}
      <p className="mt-5 text-xs text-ink/50">Use the email you order with: your orders are matched to it.</p>
    </div>
  );
}

function Progress({ order }) {
  const steps = STEPS[order.kind] || STEPS.quote;
  const at = order.status === "ready" ? steps.indexOf("shipped") : steps.indexOf(order.status);
  if (order.status === "cancelled" || at < 0) return null;
  return (
    <div className="mt-3 flex gap-1" aria-hidden>
      {steps.map((s, i) => (
        <span key={s} className={clsx("h-1.5 flex-1 rounded-full", i <= at ? "bg-flame" : "bg-ink/10")} />
      ))}
    </div>
  );
}

const megabytes = (n) => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;

// The order's print timelapses (cloudflare/timelapses.js): a player and a
// download link each. `onRemove` is only passed on the admin cards.
// "#t=0.1" makes iPhones show the first frame instead of a black box.
function Timelapses({ items, onRemove }) {
  if (!items?.length) return null;
  return (
    <div className="mt-3 space-y-3">
      {items.map((t) => (
        <figure key={t.id} className="max-w-md">
          <figcaption className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
            <Clapperboard size={15} className="text-flame" /> Watch your print being made
          </figcaption>
          <video src={`${t.url}#t=0.1`} controls playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-ink" />
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink/60">
            <a href={`${t.url}&download=1`} className="inline-flex items-center gap-1 font-medium text-ink hover:text-flame">
              <Download size={13} /> Download{t.size ? ` (${megabytes(t.size)})` : ""}
            </a>
            {onRemove && (
              <>
                <span>
                  Added {date(t.created_at)}
                  {t.emailed ? ", customer emailed" : ""}
                </span>
                <button type="button" onClick={() => onRemove(t)} className="inline-flex items-center gap-1 hover:text-red-600">
                  <Trash2 size={13} /> Remove
                </button>
              </>
            )}
          </div>
        </figure>
      ))}
    </div>
  );
}

// Admins: attach a timelapse video to an order, with a progress bar, and
// email the customer that it's there (ticked by default).
// XMLHttpRequest rather than fetch, for upload progress.
const VIDEO_LIMIT = 95 * 1048576;
function AddTimelapse({ order, onDone }) {
  const [email, setEmail] = useState(true);
  const [state, setState] = useState(null); // null, a 0-1 progress number, or a message
  const busy = typeof state === "number";

  function send(file) {
    if (!file) return;
    if (/\.avi$/i.test(file.name)) return setState("Browsers can't play .avi. Convert it to MP4 first.");
    if (file.size > VIDEO_LIMIT) return setState(`That video is ${megabytes(file.size)}; the limit is 95 MB. Shrink it first.`);
    const q = new URLSearchParams({ order: order.id, name: file.name, ...(email ? { email: "1" } : {}) });
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/account/timelapses?${q}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && setState(e.loaded / e.total);
    xhr.onload = () => {
      let d = {};
      try {
        d = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 300) return setState(d.error || "Upload didn't work");
      setState(d.emailed ? "Added, customer emailed" : email ? "Added, but the email didn't send" : "Added");
      onDone();
    };
    xhr.onerror = () => setState("Upload didn't work. Check the connection and try again.");
    setState(0);
    xhr.send(file);
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
      <label className={clsx("btn-outline-dark h-9 cursor-pointer px-3 text-sm", busy && "pointer-events-none opacity-50")}>
        <Clapperboard size={15} /> Add timelapse
        <input
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            send(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <label className="flex items-center gap-2 text-ink/60">
        <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} disabled={busy} className="accent-flame" />
        Email the customer that it's on their account
      </label>
      {busy ? (
        <span className="flex min-w-[8rem] items-center gap-2 text-ink/60">
          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-ink/10">
            <span className="block h-full bg-flame transition-[width]" style={{ width: `${Math.round(state * 100)}%` }} />
          </span>
          {Math.round(state * 100)}%
        </span>
      ) : (
        state && <span className="text-ink/60">{state}</span>
      )}
    </div>
  );
}

function OrderCard({ order, edge, children, onRemoveTimelapse }) {
  return (
    <li className={clsx("flex gap-4 rounded-2xl bg-white p-4 ring-1 ring-ink/10", edge && ["border-l-4", styleOf(order.status).edge])}>
      <span className="flex h-20 w-20 flex-none items-center justify-center overflow-hidden rounded-xl bg-paper">
        {order.thumbnail ? <img src={order.thumbnail} alt="" loading="lazy" className="h-full w-full object-contain" /> : <Package size={28} className="text-ink/25" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-flame">{KIND[order.kind] || "Order"}</p>
            <p className="font-semibold leading-snug">{order.title || "Order"}</p>
            <p className="text-xs text-ink/50">
              {date(order.created_at)}
              {order.total ? ` · $${Number(order.total).toFixed(2)}` : ""}
            </p>
          </div>
          <span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold", styleOf(order.status).badge)}>
            {order.statusName}
          </span>
        </div>
        <Progress order={order} />
        {order.tracking && <p className="mt-2 text-sm">Tracking: <strong>{order.tracking}</strong></p>}
        {order.note && <p className="mt-2 whitespace-pre-line text-sm text-ink/70">{order.note}</p>}
        <Timelapses items={order.timelapses} onRemove={onRemoveTimelapse} />
        {children}
      </div>
    </li>
  );
}

function Designs({ designs, onChange }) {
  const [busy, setBusy] = useState(null);
  if (!designs.length) {
    return (
      <p className="rounded-2xl bg-white p-6 text-sm text-ink/60 ring-1 ring-ink/10">
        Parts you draw in the designer and stickers you put in your cart while signed in are kept here, ready to open or order again.{" "}
        <a href="/design/" className="font-medium text-ink underline decoration-flame underline-offset-4">Design a part</a>
        {" or "}
        <a href="/stickers/" className="font-medium text-ink underline decoration-flame underline-offset-4">make a sticker</a>
      </p>
    );
  }
  async function remove(d) {
    setBusy(d.id);
    await fetch(`/api/account/designs?id=${encodeURIComponent(d.id)}`, { method: "DELETE" }).catch(() => {});
    setBusy(null);
    onChange();
  }
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {designs.map((d) => (
        <li key={d.id} className="flex flex-col rounded-2xl bg-white p-3 ring-1 ring-ink/10">
          <span className={clsx("flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-paper", d.kind !== "part" && "p-3")}>
            {d.kind === "part" && !d.preview ? (
              <Box size={40} className="text-ink/25" aria-hidden />
            ) : (
              <img src={d.preview || d.data?.art} alt="" loading="lazy" className={clsx("max-h-full max-w-full object-contain", d.kind === "thermal" && "[image-rendering:pixelated]")} />
            )}
          </span>
          <p className="mt-2 line-clamp-2 text-xs text-ink/60">{d.title}</p>
          <div className="mt-auto flex gap-1.5 pt-2">
            {d.kind === "part" ? (
              <a href={`/design/?open=${encodeURIComponent(d.id)}`} className="btn-primary h-9 flex-1 px-2 text-xs">
                <PenTool size={14} /> Open
              </a>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  setBusy(d.id);
                  await reorder(d).catch(() => setBusy(null));
                }}
                disabled={busy === d.id}
                className="btn-primary h-9 flex-1 px-2 text-xs"
              >
                {busy === d.id ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} Order again
              </button>
            )}
            <button type="button" onClick={() => remove(d)} aria-label="Remove design" className="rounded-full p-2 text-ink/45 hover:bg-ink/5 hover:text-ink">
              <Trash2 size={15} />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

// Your Gmail, searched for this customer: every email with them, so you can
// see whether you've replied. `account` (the signed-in admin) picks the right
// Gmail when the browser is signed in to several Google accounts.
const gmailSearch = (account, email) =>
  `https://mail.google.com/mail/?authuser=${encodeURIComponent(account)}#search/${encodeURIComponent(email)}`;

// Admins: everything the customer sent, folded away under the card, a button
// to download all its files and a link to your emails with them. The title is
// only the start of the message; `request` (cloudflare/accounts.js) has the
// rest. Viewers get it without the Gmail link (no `account`). Orders from before it was saved show their title and say so.
function FullRequest({ order, account }) {
  const r = order.request;
  const facts = r
    ? [
        ["Name", r.name],
        ["Material", r.material],
        ["Quality", r.quality],
        ["Quantity", order.quantity],
        ["Needed by", r.deadline],
        ["Delivery", r.delivery],
      ].filter(([, v]) => v)
    : [];
  const [open, setOpen] = useState(false);
  const hasFiles = order.files > 0 || order.images?.length > 0 || r?.files?.length > 0;
  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex items-center gap-1 text-xs font-medium text-ink/70 hover:text-ink"
        >
          <ChevronDown size={14} className={clsx("transition-transform", open && "rotate-180")} />
          {open ? "Hide full request" : "Show full request"}
        </button>
        {hasFiles && <DownloadAll order={order} />}
        {account && (
          <a
            href={gmailSearch(account, order.email)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-ink/70 hover:text-ink"
          >
            <Mail size={13} /> Open in Gmail
          </a>
        )}
      </div>
      {open && (
        <div className="mt-2 space-y-3 rounded-xl bg-paper p-3 text-sm">
          {r ? (
            <>
              {r.details && <p className="whitespace-pre-wrap break-words">{r.details}</p>}
              {facts.length > 0 && (
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                  {facts.map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-ink/50">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {r.url && (
                <p className="text-xs">
                  <span className="text-ink/50">Link: </span>
                  {/^https?:\/\//i.test(r.url) ? (
                    <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline decoration-flame underline-offset-2">
                      {r.url}
                    </a>
                  ) : (
                    <span className="break-all">{r.url}</span>
                  )}
                </p>
              )}
              {r.files?.length > 0 && (
                <ul className="space-y-1 text-xs">
                  {r.files.map((f) => (
                    <li key={f.path}>
                      <a href={f.path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 break-all underline decoration-flame underline-offset-2">
                        <Paperclip size={12} className="flex-none text-ink/45" /> {f.name}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <p className="whitespace-pre-wrap break-words">{order.title}</p>
              <p className="text-xs text-ink/55">
                This one came in before full requests were saved here, so only the first 120 characters show.
                {account && " The whole message is in the store admin panel."}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// "Download all files": fetches every file on the order (the list comes from
// /api/account/order-files) and saves them as one zip, put together here in
// the browser. One file is saved as it is. Zip entries aren't compressed: the
// files are already on this computer by then, so it would only cost time.
function DownloadAll({ order }) {
  const [status, setStatus] = useState(null);
  const busy = status && status.endsWith("…");
  async function run() {
    try {
      setStatus("Finding files…");
      const r = await fetch(`/api/account/order-files?id=${encodeURIComponent(order.id)}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Couldn't find the files");
      const files = d.files || [];
      if (!files.length) return setStatus("No files on this order");
      const got = [];
      for (const [i, f] of files.entries()) {
        setStatus(`Downloading ${i + 1} of ${files.length}…`);
        const res = await fetch(f.path);
        if (!res.ok) throw new Error(`Couldn't download ${f.name}`);
        got.push({ name: f.name, data: new Uint8Array(await res.arrayBuffer()) });
      }
      if (got.length === 1) {
        saveFile(new Blob([got[0].data]), got[0].name);
      } else {
        const { zipSync } = await import("three/examples/jsm/libs/fflate.module.js");
        const entries = {};
        for (const { name, data } of got) entries[uniqueName(entries, name)] = [data, { level: 0 }];
        saveFile(new Blob([zipSync(entries)], { type: "application/zip" }), zipName(order));
      }
      setStatus(null);
    } catch (err) {
      setStatus(err.message || "Download failed");
    }
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <button type="button" onClick={run} disabled={busy} className="inline-flex items-center gap-1 font-medium text-ink/70 hover:text-ink disabled:opacity-60">
        {busy ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} Download all files
      </button>
      {status && <span className="text-ink/50">{status}</span>}
    </span>
  );
}

// "photo.jpg", "photo (2).jpg"... so two files with one name both make it in.
function uniqueName(taken, name) {
  const dot = name.lastIndexOf(".");
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  let out = name;
  for (let n = 2; out in taken; n++) out = `${base} (${n})${ext}`;
  return out;
}
// printyours-2026-11-08-michaelmiller89.zip
const zipName = (o) => `printyours-${o.created_at.slice(0, 10)}-${(o.email || o.id).split("@")[0].replace(/[^\w.-]/g, "_")}.zip`;
function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Admins: every order, with its status, a note the customer sees and tracking.
// Filter by status and sort; the choice is remembered in this browser.
const SORTS = {
  newest: ["Newest first", (a, b) => b.created_at.localeCompare(a.created_at)],
  oldest: ["Oldest first", (a, b) => a.created_at.localeCompare(b.created_at)],
  updated: ["Recently updated", (a, b) => (b.updated_at || "").localeCompare(a.updated_at || "")],
  status: ["Status", null],
  customer: ["Customer (A–Z)", (a, b) => a.email.localeCompare(b.email)],
  total: ["Total (high–low)", (a, b) => (b.total || 0) - (a.total || 0)],
};
const remembered = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};
const remember = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

function StatusFilter({ orders, statuses, value, onPick }) {
  const counts = {};
  for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
  const order = Object.keys(statuses);
  return (
    <div className="flex flex-wrap gap-1.5">
      {[["all", "All", orders.length], ...order.filter((k) => counts[k]).map((k) => [k, statuses[k], counts[k]])].map(([k, label, n]) => (
        <button
          key={k}
          type="button"
          onClick={() => onPick(k)}
          aria-pressed={value === k}
          className={clsx(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 transition",
            value === k ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40",
          )}
        >
          {k !== "all" && <span className={clsx("h-2 w-2 rounded-full", styleOf(k).dot)} />}
          {label} <span className="opacity-60">{n}</span>
        </button>
      ))}
    </div>
  );
}

// Viewers: every order to look at (GET /api/account/orders sends them no
// prices or contact details), by status and by where it's going.
function Viewer({ statuses }) {
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("all");
  const [place, setPlace] = useState("all");
  useEffect(() => {
    fetch("/api/account/orders")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((d) => setOrders(d.orders || []))
      .catch(() => setFailed(true));
  }, []);
  if (failed) return <p className="text-sm text-ink/60">The orders didn't load. Reload the page to try again.</p>;
  if (!orders) return <Loader2 className="animate-spin text-ink/40" />;
  if (!orders.length) return <p className="text-sm text-ink/60">No orders yet. New ones show up here as they come in.</p>;
  const placeOf = (o) => o.request?.delivery || "Not given";
  const places = [...new Set(orders.map(placeOf))].sort();
  const here = orders.filter((o) => place === "all" || placeOf(o) === place);
  const shown = here.filter((o) => filter === "all" || o.status === filter);
  return (
    <>
      <p className="mb-4 text-sm text-ink/60">You can look at every order here. To change one, email Tom.</p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <StatusFilter orders={here} statuses={statuses} value={filter} onPick={setFilter} />
        <label className="flex items-center gap-2 text-xs text-ink/60">
          Where
          <select value={place} onChange={(ev) => (setPlace(ev.target.value), setFilter("all"))} className="field h-9 w-auto py-1 text-sm">
            <option value="all">Everywhere</option>
            {places.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>
      <ul className="space-y-3">
        {shown.map((o) => (
          <OrderCard key={o.id} order={o} edge>
            <p className="mt-2 text-sm text-ink/70">
              {[o.request?.name && `For ${o.request.name}`, o.quantity > 1 && `${o.quantity} pieces`, o.request?.delivery, o.request?.deadline && `needed by ${o.request.deadline}`]
                .filter(Boolean)
                .join(", ")}
            </p>
            <FullRequest order={o} />
          </OrderCard>
        ))}
      </ul>
    </>
  );
}

function Admin({ statuses, account }) {
  const [orders, setOrders] = useState(null);
  const [edits, setEdits] = useState({});
  const [saved, setSaved] = useState({});
  const [filter, setFilter] = useState(() => remembered("py_admin_filter", "all"));
  const [sort, setSort] = useState(() => remembered("py_admin_sort", "newest"));
  const [pay, setPay] = useState({ links: null });
  const load = () =>
    fetch("/api/account/orders")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []));
  // Payment links come on their own: Stripe being slow or down shouldn't hold
  // up the orders. One found paid has changed its orders, so those load again.
  const loadLinks = () =>
    fetch("/api/account/payment-links")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) return setPay({ links: null, error: d.error || "Payment links didn't load. Reload to try again." });
        setPay({ links: d.links, error: d.error });
        if (d.changed) load();
      })
      .catch(() => setPay({ links: null, error: "Payment links didn't load. Reload to try again." }));
  useEffect(() => {
    load();
    loadLinks();
  }, []);
  if (!orders) return <Loader2 className="animate-spin text-ink/40" />;
  if (!orders.length) return <p className="text-sm text-ink/60">No orders yet. New quotes and sticker orders show up here as they come in.</p>;

  async function save(o) {
    const e = { status: o.status, note: o.note || "", tracking: o.tracking || "", notify: true, ...edits[o.id] };
    const wantsEmail = e.status !== o.status && (e.status === "shipped" || e.status === "ready") && e.notify;
    setSaved((s) => ({ ...s, [o.id]: "saving" }));
    const r = await fetch("/api/account/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: o.id, ...e }) });
    const d = await r.json().catch(() => ({}));
    const msg = !r.ok ? d.error || "Didn't save" : d.emailed ? "Saved, customer emailed" : wantsEmail ? "Saved, but the email didn't send" : "Saved";
    setSaved((s) => ({ ...s, [o.id]: msg }));
    setEdits((x) => ({ ...x, [o.id]: undefined }));
    load();
  }
  async function removeTimelapse(t) {
    if (!confirm(`Remove this timelapse? The customer won't see it any more.`)) return;
    await fetch(`/api/account/timelapses?id=${encodeURIComponent(t.id)}`, { method: "DELETE" });
    load();
  }
  async function removeEmailed(o) {
    if (!confirm("Remove this from your orders? The email stays in your inbox.")) return;
    const r = await fetch(`/api/account/orders?id=${encodeURIComponent(o.id)}`, { method: "DELETE" }).catch(() => null);
    if (!r?.ok) return setSaved((s) => ({ ...s, [o.id]: "Didn't remove. Try again." }));
    load();
  }
  const set = (o, k) => (ev) => setEdits((x) => ({ ...x, [o.id]: { ...x[o.id], [k]: ev.target.type === "checkbox" ? ev.target.checked : ev.target.value } }));
  const pickFilter = (f) => {
    setFilter(f);
    remember("py_admin_filter", f);
  };
  const pickSort = (v) => {
    setSort(v);
    remember("py_admin_sort", v);
  };

  const order = Object.keys(statuses);
  const byStatus = (a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.created_at.localeCompare(a.created_at);
  const shown = orders.filter((o) => filter === "all" || o.status === filter).sort((SORTS[sort] || SORTS.newest)[1] || byStatus);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <StatusFilter orders={orders} statuses={statuses} value={filter} onPick={pickFilter} />
        <label className="flex items-center gap-2 text-xs text-ink/60">
          Sort
          <select value={sort} onChange={(ev) => pickSort(ev.target.value)} className="field h-9 w-auto py-1 text-sm">
            {Object.entries(SORTS).map(([k, [label]]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </label>
      </div>
      {pay.error && <p className="mb-4 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">{pay.error}</p>}
      {!shown.length && <p className="text-sm text-ink/60">No orders with that status right now.</p>}
      <ul className="space-y-3">
        {shown.map((o) => {
          const e = { status: o.status, note: o.note || "", tracking: o.tracking || "", notify: true, ...edits[o.id] };
          const emailable = e.status !== o.status && (e.status === "shipped" || e.status === "ready");
          return (
            <OrderCard key={o.id} order={o} edge onRemoveTimelapse={removeTimelapse}>
              <PayLink order={o} orders={orders} links={pay.links} account={account} onChange={() => (loadLinks(), load())} />
              <FullRequest order={o} account={account} />
              <div className="mt-3 grid gap-2 sm:grid-cols-[10rem_1fr_10rem_auto]">
                <select value={e.status} onChange={set(o, "status")} className="field h-10 py-1" aria-label="Status">
                  {Object.entries(statuses).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <input value={e.note} onChange={set(o, "note")} placeholder="Note for the customer (optional)" className="field h-10 py-1" />
                <input value={e.tracking} onChange={set(o, "tracking")} placeholder="Tracking number" className="field h-10 py-1" />
                <button type="button" onClick={() => save(o)} disabled={!edits[o.id]} className="btn-primary h-10 px-4 text-sm disabled:opacity-40">
                  Save
                </button>
              </div>
              {emailable ? (
                <label className="mt-1.5 flex items-center gap-2 text-xs text-flame-600">
                  <input type="checkbox" checked={e.notify} onChange={set(o, "notify")} className="accent-flame" />
                  Email the customer that it's {e.status === "shipped" ? "shipped" : "ready for pickup"}, with your note and tracking
                </label>
              ) : (
                edits[o.id] && <p className="mt-1.5 text-xs text-ink/50">No email for this change. The customer sees the new status and note when they check their account.</p>
              )}
              {saved[o.id] && <p className="mt-1.5 text-xs text-ink/55">{saved[o.id] === "saving" ? "Saving…" : saved[o.id]}</p>}
              <AddTimelapse order={o} onDone={load} />
              {o.kind === "email" && (
                <button type="button" onClick={() => removeEmailed(o)} className="mt-3 inline-flex items-center gap-1 text-xs text-ink/60 hover:text-red-600">
                  <Trash2 size={13} /> Not an order, remove it
                </button>
              )}
            </OrderCard>
          );
        })}
      </ul>
    </>
  );
}

export function AccountPage() {
  const [me, setMe] = useState(null);
  const [tab, setTab] = useState("orders");
  const error = typeof location !== "undefined" ? new URLSearchParams(location.search).get("error") : null;

  useEffect(() => {
    fetchMe().then((m) => {
      setMe(m);
      if (m?.viewer) setTab("viewer");
    });
  }, []);
  const reload = () => refreshMe().then(setMe);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    reload();
  }

  return (
    <>
      <section className="bg-ink pb-12 pt-28 text-white sm:pt-32">
        <div className="container-page flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-flame">Your account</p>
            <h1 className="mt-3 text-4xl font-bold sm:text-5xl">{me?.user ? `Hi${me.user.name ? `, ${me.user.name.split(" ")[0]}` : ""}.` : "Your orders."}</h1>
            {me?.user && <p className="mt-2 text-white/60">{me.user.email}</p>}
          </div>
          {me?.user && (
            <button type="button" onClick={signOut} className="btn-outline-light h-10 px-4 text-sm">
              <LogOut size={15} /> Sign out
            </button>
          )}
        </div>
      </section>

      <section className="min-h-[50vh] bg-paper py-10 sm:py-14">
        <div className="container-page">
          {!ACCOUNTS ? (
            <p className="text-ink/60">Accounts are coming soon. For an order update, email or reply to your confirmation.</p>
          ) : !me ? (
            <Loader2 className="mx-auto animate-spin text-ink/40" />
          ) : !me.user ? (
            <SignIn error={error} />
          ) : (
            <>
              <div className="flex flex-wrap gap-2" role="tablist">
                {[
                  ["orders", `Orders (${me.orders.length})`],
                  ["designs", `My designs (${me.designs.length})`],
                  ...(me.admin ? [["admin", "All orders (admin)"], ["stats", "Stats (admin)"]] : []),
                  ...(me.viewer ? [["viewer", "All orders"], ["stats", "Stats"]] : []),
                ].map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={clsx(
                      "rounded-full px-4 py-1.5 text-sm font-medium ring-1 transition",
                      tab === k ? "bg-ink text-white ring-ink" : "bg-white ring-ink/15 hover:ring-ink/40",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-6">
                {tab === "orders" &&
                  (me.orders.length ? (
                    <ul className="space-y-3">
                      {me.orders.map((o) => (
                        <OrderCard key={o.id} order={o} />
                      ))}
                    </ul>
                  ) : (
                    <div className="rounded-2xl bg-white p-6 ring-1 ring-ink/10">
                      <Box size={28} className="text-ink/25" />
                      <p className="mt-2 font-semibold">No orders yet</p>
                      <p className="mt-1 text-sm text-ink/60">Quotes and sticker orders sent from {me.user.email} show up here, with where they're at.</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <a href="/#quote" className="btn-primary h-10 px-4 text-sm">
                          Get a free quote <ArrowRight size={15} />
                        </a>
                        <a href="/stickers/" className="btn-outline-dark h-10 px-4 text-sm">Make stickers</a>
                      </div>
                    </div>
                  ))}
                {tab === "designs" && <Designs designs={me.designs} onChange={reload} />}
                {tab === "admin" && me.admin && <Admin statuses={me.statuses} account={me.user.email} />}
                {tab === "viewer" && me.viewer && <Viewer statuses={me.statuses} />}
                {tab === "stats" && (me.admin || me.viewer) && (
                  <Suspense fallback={<Loader2 className="animate-spin text-ink/40" />}>
                    <AdminStats viewer={!me.admin} />
                  </Suspense>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
