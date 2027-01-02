import { useState } from "react";
import { CheckCircle2, Copy, CreditCard, Loader2, Mail } from "lucide-react";
import { clsx } from "clsx";
import { addUp, billable, leavesBC, lineName, pstLabel, shippingShown, startingPrice, toCents } from "../lib/payLink.js";

// Admins: one Stripe payment link for one or more of a customer's requests
// (server: cloudflare/payment-links.js). Prices start from the quote and can be
// changed; PST goes on top. Nothing is sent to the customer from here.

const dollars = (cents) => (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD" });
const SURE = { firm: "firm price from the slicer", estimate: "automatic estimate", set: "price on the order", none: "no price yet" };
const day = (s) => new Date(`${s.replace(" ", "T")}Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric" });

const nameOf = (orders) => orders.map((o) => o.request?.name).find(Boolean);
const compose = (account, link, name) =>
  `https://mail.google.com/mail/?${new URLSearchParams({
    authuser: account,
    view: "cm",
    fs: "1",
    to: link.email,
    su: "Your Print Yours order: payment link",
    body: `Hi ${name?.split(/\s+/)[0] || "there"},\n\nHere's the link to pay for your order, ${dollars(link.cents)} in total${link.pst ? `, including ${dollars(link.pst)} PST` : ""}:\n${link.url}\n\nThanks!`,
  })}`;

// A link that's been made, on each card it covers.
function MadeLink({ link, account, name, onChange }) {
  const [state, setState] = useState(null);
  const total = `${dollars(link.cents)}${link.orders.length > 1 ? ` for ${link.orders.length} requests` : ""}`;
  const test = link.test && <strong className="text-flame-600"> Test link: no real money.</strong>;
  if (link.status === "paid") {
    return (
      <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-teal-800">
        <CheckCircle2 size={15} /> Paid {total} by card{link.paid_at ? `, seen ${day(link.paid_at)}` : ""}.{test}
      </p>
    );
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url);
      setState("Copied");
    } catch {
      setState("Couldn't copy. Select the link instead.");
    }
  }
  async function off() {
    if (!confirm("Turn this link off? Nobody will be able to pay with it.")) return;
    setState("busy");
    const r = await fetch(`/api/account/payment-links?id=${encodeURIComponent(link.id)}`, { method: "DELETE" }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setState(r?.ok ? null : d?.error || "That didn't work. Try again.");
    onChange();
  }
  return (
    <div className="mt-3 rounded-xl bg-violet-100/60 p-3 text-sm">
      <p>
        <strong>Payment link: {total}</strong>, not paid yet.{test}
      </p>
      <input readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Payment link" className="field mt-2 h-9 py-1 text-xs" />
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium">
        <button type="button" onClick={copy} className="inline-flex items-center gap-1 hover:text-flame">
          <Copy size={13} /> Copy link
        </button>
        <a href={compose(account, link, name)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-flame">
          <Mail size={13} /> Write the email in Gmail
        </a>
        <button type="button" onClick={off} disabled={state === "busy"} className="text-ink/60 hover:text-red-600">
          Turn it off
        </button>
        {state && <span role="status" className="font-normal text-ink/60">{state === "busy" ? "Turning it off…" : state}</span>}
      </div>
    </div>
  );
}

// The form: this customer's requests, ticked and priced.
function MakeLink({ order, mine, links, onDone, onClose }) {
  // Ticked to start: this one and anything else of theirs still waiting.
  const [rows, setRows] = useState(() =>
    mine.map((o) => ({
      o,
      on: o.id === order.id || (o.kind !== "sticker-request" && (o.status === "received" || o.status === "quoted")),
      name: lineName(o),
      price: startingPrice(o).cents == null ? "" : (startingPrice(o).cents / 100).toFixed(2),
      sure: startingPrice(o).sure,
    })),
  );
  const picked = rows.filter((r) => r.on);
  // Sent together, so the biggest shipping price on them, until it's typed over.
  const shown = Math.max(0, ...picked.map((r) => shippingShown(r.o)));
  const [typed, setTyped] = useState(null);
  const shipText = typed ?? (shown ? (shown / 100).toFixed(2) : "");
  // PST unless all of it is mailed out of BC, until the box is changed.
  const away = picked.length > 0 && picked.every((r) => leavesBC(r.o.request?.delivery));
  const [pstChoice, setPst] = useState(null);
  const pst = pstChoice ?? !away;
  const [state, setState] = useState({});

  const change = (id, patch) => setRows((rs) => rs.map((r) => (r.o.id === id ? { ...r, ...patch } : r)));
  const shipping = shipText.trim() === "" ? 0 : toCents(shipText);
  const lines = picked.map((r) => ({ id: r.o.id, name: r.name.trim(), cents: toCents(r.price) }));
  const missing = !picked.length
    ? "Tick at least one request."
    : lines.some((l) => !l.cents)
      ? "Every ticked request needs a price."
      : lines.some((l) => !l.name)
        ? "Every ticked request needs a name."
        : shipping == null
          ? "Shipping should be an amount, like 15."
          : null;
  const sums = missing ? null : addUp(lines, shipping, pst);
  const replaces = links.some((l) => l.status === "open" && l.orders.some((id) => picked.some((r) => r.o.id === id)));

  async function make() {
    setState({ busy: true });
    try {
      const r = await fetch("/api/account/payment-links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines, shipping, pst }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "That didn't work. Try again.");
      onDone();
    } catch (err) {
      setState({ error: err.message });
    }
  }

  return (
    <div className="mt-3 rounded-xl bg-paper p-3 text-sm sm:p-4">
      <p className="font-semibold">Payment link for {nameOf(mine) || order.email}</p>
      <p className="text-xs text-ink/60">The names are what the customer sees. Nothing is sent to them until you send the link.</p>
      <ul className="mt-3 space-y-3">
        {rows.map((r) => (
          <li key={r.o.id} className={clsx("grid grid-cols-[auto_1fr_6.5rem] items-center gap-x-2 gap-y-1.5", !r.on && "opacity-60")}>
            <input type="checkbox" checked={r.on} onChange={(e) => change(r.o.id, { on: e.target.checked })} aria-label={`Include ${r.name}`} className="h-4 w-4 accent-flame" />
            <input value={r.name} maxLength={120} onChange={(e) => change(r.o.id, { name: e.target.value })} disabled={!r.on} aria-label="What the customer sees" className="field col-span-2 h-9 min-w-0 py-1 text-sm sm:col-span-1" />
            <input value={r.price} onChange={(e) => change(r.o.id, { price: e.target.value })} disabled={!r.on} inputMode="decimal" placeholder="$" aria-label={`Price for ${r.name}`} className="field col-start-3 h-9 py-1 text-right text-sm" />
            <span className="col-start-2 row-start-2 text-xs text-ink/55">
              {day(r.o.created_at)}, {r.o.statusName.toLowerCase()}, {r.o.quantity > 1 ? `${r.o.quantity} pieces, ` : ""}
              {SURE[r.sure]}
            </span>
          </li>
        ))}
        <li className="grid grid-cols-[1fr_6.5rem] items-center gap-2">
          <label htmlFor={`ship-${order.id}`} className="pl-6">Shipping</label>
          <input id={`ship-${order.id}`} value={shipText} onChange={(e) => setTyped(e.target.value)} inputMode="decimal" placeholder="0" className="field h-9 py-1 text-right text-sm" />
        </li>
        <li className="grid grid-cols-[auto_1fr_6.5rem] items-center gap-2">
          <input id={`pst-${order.id}`} type="checkbox" checked={pst} onChange={(e) => setPst(e.target.checked)} className="h-4 w-4 accent-flame" />
          <label htmlFor={`pst-${order.id}`}>
            {pstLabel()}
            {away && <span className="block text-xs text-ink/55">This is mailed outside BC, so PST is unticked. Keep proof of where it went.</span>}
          </label>
          <span className="pr-3 text-right">{sums ? dollars(sums.pst) : ""}</span>
        </li>
      </ul>
      <p className="mt-3 flex justify-between border-t border-ink/10 pr-3 pt-3 font-semibold">
        <span>Total</span> <span>{sums ? dollars(sums.total) : ""}</span>
      </p>
      {replaces && <p className="mt-2 text-xs text-ink/60">This turns off the earlier link for these requests, so they can't be paid twice.</p>}
      {(missing || state.error) && <p role="alert" className="mt-2 text-xs text-flame-600">{state.error || missing}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={make} disabled={state.busy || Boolean(missing)} className="btn-primary h-10 px-4 text-sm disabled:opacity-40">
          {state.busy ? <Loader2 size={15} className="animate-spin" /> : <CreditCard size={15} />} Create payment link
        </button>
        <button type="button" onClick={onClose} className="btn-outline-dark h-10 px-4 text-sm">Cancel</button>
      </div>
    </div>
  );
}

// On an order's card: who it's from, the links made for it and the form.
// `links` is null until they've loaded; payments may also be off altogether.
export function PayLink({ order, orders, links, account, onChange }) {
  const [open, setOpen] = useState(false);
  const mine = orders.filter((o) => o.email === order.email);
  const name = order.request?.name || nameOf(mine);
  const made = (links || []).filter((l) => l.orders.includes(order.id));
  const toBill = links ? mine.filter((o) => billable(o, links)) : [];
  const can = toBill.some((o) => o.id === order.id);
  const waiting = toBill.filter((o) => o.status === "received" || o.status === "quoted").length;
  return (
    <>
      <p className="mt-1 text-xs text-ink/50">
        {name && (can ? (
          <button type="button" onClick={() => setOpen(true)} title="Make a payment link" className="font-medium text-ink/70 underline decoration-flame underline-offset-2 hover:text-ink">
            {name}
          </button>
        ) : (
          name
        ))}
        {name && ", "}
        {order.email}
      </p>
      {made.map((l) => (
        <MadeLink key={l.id} link={l} account={account} name={name} onChange={onChange} />
      ))}
      {can && !open && (
        <button type="button" onClick={() => setOpen(true)} className="btn-outline-dark mt-3 h-9 px-3 text-sm">
          <CreditCard size={15} /> {made.length ? "Change the payment link" : "Payment link"}
          {!made.length && waiting > 1 && ` (${waiting} requests waiting)`}
        </button>
      )}
      {can && open && (
        <MakeLink order={order} mine={toBill} links={links} onClose={() => setOpen(false)} onDone={() => (setOpen(false), onChange())} />
      )}
    </>
  );
}
