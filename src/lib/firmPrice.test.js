import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { estimate as cfg } from "../../site.config.js";
import { FINE_NOZZLE, farOff, firmPrice, sliceOptions, typeOf } from "./firmPrice.js";
import { withFirmPrice } from "../../cloudflare/firm-price.js";
import slice, { sliceQuery } from "../../cloudflare/slice.js";
import quoteConfirm from "../../api/quote-confirm.js";
import { LIMITS, WORST_SECONDS, add, current, hasRoom } from "../../slicer/worker/usage.js";

// Workers have this built in; Node doesn't.
webcrypto.DigestStream ??= class extends WritableStream {
  constructor() {
    const parts = [];
    let done;
    const digest = new Promise((r) => (done = r));
    super({ write: (c) => void parts.push(c), close: async () => done(await webcrypto.subtle.digest("SHA-256", await new Blob(parts).arrayBuffer())) });
    this.digest = digest;
  }
};
const hex = async (bytes) => Buffer.from(await webcrypto.subtle.digest("SHA-256", bytes)).toString("hex");
const cube = new TextEncoder().encode("a cube");
const link = (key) => `https://printyours.ca/api/sticker-file?p=${encodeURIComponent(key)}`;
const KEY = "requests/1-abcd/cube-x.stl";
const answer = { ok: true, grams: 100, hours: 3.85, plates: 1 };

// A slicer that only knows the cube, in PLA at standard quality.
async function fakeEnv(files = { [KEY]: cube }) {
  const known = await hex(cube);
  return {
    UPLOADS: { get: async (k) => (files[k] ? { body: new Blob([files[k]]).stream() } : null) },
    SLICER: {
      fetch: async (url) => {
        const q = new URL(url).searchParams;
        const hit = q.get("sha256") === known && q.get("material") === "PLA" && q.get("quality") === "standard" && q.get("scale") === "1";
        return hit ? Response.json(answer) : Response.json({ ok: false }, { status: 404 });
      },
    },
  };
}
const entry = (more = {}) => ({
  name: "A", email: "a@example.com", url: null, material: null, quality: null, quantity: 1, details: "A cube", totalCost: 1,
  files: [{ name: "cube.stl", url: link(KEY), estimate: { price: [1, 1] } }],
  estimate: { price: [1, 1], firm: true },
  ...more,
});

test("firm price uses the shop's rates on the sliced figures", () => {
  // 100 g x $0.08 + (3.85 + 0.15) h x $3 + $5 setup
  assert.equal(firmPrice([answer], { quantity: 1 }, cfg).price, 25);
  // Ten copies: (20 x 10 + 5) less 10%, rounded.
  assert.equal(firmPrice([answer], { quantity: 10 }, cfg).price, 185);
  assert.equal(firmPrice([{ grams: 1, hours: 0.1 }], { quantity: 1 }, cfg).price, cfg.orderMinimum);
});

test("big orders and odd quantities get no firm price", () => {
  assert.equal(firmPrice([answer], { quantity: 20 }, cfg), null);
  assert.equal(firmPrice([answer], { quantity: -3 }, cfg), null);
  assert.equal(firmPrice([], { quantity: 1 }, cfg), null);
});

test("adaptive quality can't be sliced; unsure means standard PLA", () => {
  assert.equal(sliceOptions({ quality: "Adaptive" }, cfg), null);
  assert.deepEqual(sliceOptions({}, cfg), { quality: "standard", material: "PLA" });
  assert.equal(typeOf("A.STL"), "stl");
  assert.equal(typeOf("a.step"), null);
  assert.ok(farOff(100, 30, cfg) && farOff(10, 30, cfg) && !farOff(40, 30, cfg));
});

test("the server prices the files itself, whatever the browser said", async () => {
  const out = await withFirmPrice(await fakeEnv(), entry(), { note: true });
  assert.deepEqual(out.estimate.price, [25, 25]);
  assert.equal(out.totalCost, 25);
  assert.equal(out.material, "PLA");
  assert.equal(out.estimate.firm, true);
  assert.match(out.details, /^Firm price given: \$25 .*\n\nA cube$/s);
});

test("a price that can't be checked is flagged, not promised", async () => {
  const env = await fakeEnv({ [KEY]: new TextEncoder().encode("something else") });
  const cases = [
    [env, entry()], // not the file that was sliced
    [await fakeEnv(), entry({ material: "TPU" })], // sliced in another material
    [await fakeEnv(), entry({ quantity: 50 })], // over the limit
    [await fakeEnv(), entry({ url: "https://example.com/more" })],
    [await fakeEnv(), entry({ files: [...entry().files, { name: "big.step", url: link("requests/1-abcd/big.step") }] })],
    [{}, entry()], // slicer switched off
  ];
  for (const [e, req] of cases) {
    const out = await withFirmPrice(e, req, { note: true });
    assert.equal(out.estimate.firm, false);
    assert.match(out.details, /^CHECK THE PRICE/);
  }
});

test("requests without a firm price pass through untouched", async () => {
  const plain = entry({ estimate: { price: [8, 12], firm: false } });
  assert.equal(await withFirmPrice(await fakeEnv(), plain, { note: true }), plain);
});

test("without the slicer the form is told to stay on its estimate", async () => {
  const res = await slice(new Request("https://printyours.ca/api/slice"), {});
  assert.deepEqual(await res.json(), { on: false });
  const down = { SLICER: { fetch: async () => { throw new Error("down"); } } };
  assert.deepEqual(await (await slice(new Request("https://printyours.ca/api/slice"), down)).json(), { on: false });
});

test("the customer's email says firm only when it is", async () => {
  const mails = [];
  const realFetch = globalThis.fetch, key = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "test";
  globalThis.fetch = async (_, init) => (mails.push(JSON.parse(init.body)), Response.json({ id: "1" }));
  try {
    const send = (body) =>
      quoteConfirm({ method: "POST", headers: { host: "printyours.ca", "x-forwarded-proto": "https" }, body }, { status: () => ({ json: () => {} }) });
    await send(await withFirmPrice(await fakeEnv(), entry()));
    await send(await withFirmPrice({}, entry({ estimate: { price: [8, 12], firm: true } })));
  } finally {
    globalThis.fetch = realFetch;
    process.env.RESEND_API_KEY = key ?? "";
  }
  assert.match(mails[0].text, /Your firm price: \$25/);
  assert.match(mails[0].html, /Your firm price/);
  assert.match(mails[1].text, /Rough total: \$8–\$12/);
  assert.doesNotMatch(mails[1].html, /firm price/i);
});

test("the caps stop slicing before the paid allowance runs out", () => {
  const now = Date.parse("2026-12-26T12:00:00Z");
  assert.ok(hasRoom(undefined, null, now));
  const full = add(undefined, LIMITS.daySeconds - WORST_SECONDS + 1, now);
  assert.equal(hasRoom(full, null, now), false);
  const tomorrow = now + 86_400_000;
  assert.ok(hasRoom(full, null, tomorrow));
  assert.equal(current(full, tomorrow).monthSeconds, full.monthSeconds);
  const month = { ...current(undefined, now), monthSeconds: LIMITS.monthSeconds - 10 };
  assert.equal(hasRoom(month, null, tomorrow), false);
  assert.ok(hasRoom(month, null, Date.parse("2027-01-01T00:00:00Z")));
  // Time awake but not yet counted is counted too.
  assert.equal(hasRoom(undefined, now - LIMITS.daySeconds * 1000, now), false);
  // 4 GiB and 1 vCPU: under 25 GiB-hours and 375 vCPU-minutes a month.
  assert.ok(LIMITS.monthSeconds * 4 <= 25 * 3600 && LIMITS.monthSeconds <= 375 * 60);
});

test("several colours get a firm price only when COLOUR_PRICES is on", async () => {
  const env = await fakeEnv();
  const known = env.SLICER.fetch;
  env.SLICER.fetch = async (url) => ((await known(url)).ok ? Response.json({ ...answer, colours: 4, filaments: [null, null, null, null] }) : Response.json({}, { status: 404 }));
  assert.equal((await withFirmPrice(env, entry(), { note: true })).estimate.firm, false);
  const on = await withFirmPrice({ ...env, COLOUR_PRICES: "on" }, entry(), { note: true });
  assert.match(on.details, /\$28 .*PLA in 4 colours \(colour \+\$3\)/);
  assert.deepEqual(on.files[0].estimate.price, [28, 28]);
});

test("black and white are free; every other colour is a flat dollar per order", () => {
  const price = (slices, picked, quantity = 1) => firmPrice(slices, { quantity, picked }, cfg).price;
  const two = { ...answer, colours: 2 };
  assert.equal(price([two], [["black", "white"]]), 25);
  assert.equal(price([answer], [["red"]]), 26);
  assert.equal(price([two], [["black", "red"]]), 26);
  assert.equal(price([two], [["red", "blue"]]), 27);
  assert.equal(price([answer], [[""]]), 25); // any colour will do
  assert.equal(price([answer], [["#ff88aa"]]), 26);
  assert.equal(price([answer], [["#101010"]]), 25);
  // Once for all ten copies, and not discounted with them.
  assert.equal(price([two], [["red", "blue"]], 10), 187);
  // On top of the minimum, so it's never swallowed by it.
  assert.equal(price([{ grams: 1, hours: 0.1 }], [["red"]]), cfg.orderMinimum + 1);
  // Not picked: what the file says, or black or white plus the rest.
  assert.equal(price([{ ...two, filaments: ["#F2A900", "#1E1E1E"] }], [null]), 26);
  assert.equal(price([{ ...answer, colours: 3, filaments: [null, null, null] }], [null]), 27);
  // The same red in two files is paid for once.
  const both = firmPrice([answer, two], { quantity: 1, picked: [["red"], ["#dc2626", "blue"]] }, cfg);
  assert.equal(both.price, 52);
  assert.deepEqual(both.each, [26, 26]);
});

test("the Worker charges for the colours picked, and doubts too few", async () => {
  const withColours = (colours) => {
    const e = entry();
    e.files[0].estimate.colours = colours;
    return e;
  };
  const red = await withFirmPrice(await fakeEnv(), withColours(["red"]), { note: true });
  assert.match(red.details, /\$26 .*PLA \(colour \+\$1\)/);
  assert.equal((await withFirmPrice(await fakeEnv(), withColours(null))).totalCost, 25);
  for (const bad of [[], "red", ["<b>"], ["a", "b", "c", "d", "e"]]) {
    assert.equal((await withFirmPrice(await fakeEnv(), withColours(bad))).estimate.firm, false);
  }
});

test("a colour costs more in PETG and TPU; black and white stay free", () => {
  const add = (material, picked) => firmPrice([answer], { quantity: 1, material, picked: [picked] }, cfg).colourFee;
  assert.deepEqual(["PLA", "PETG", "TPU", "", null].map((m) => add(m, ["red"])), [1, 2, 5, 1, 1]);
  assert.deepEqual(["PLA", "PETG", "TPU"].map((m) => add(m, ["black", "white"])), [0, 0, 0]);
  assert.equal(add("TPU", ["red", "blue"]), 10);
});

test("fine detail is sliced on the 0.2 mm nozzle, and never in TPU", () => {
  assert.deepEqual(sliceOptions({ quality: FINE_NOZZLE, material: "PETG" }, cfg), { quality: "fine-nozzle", material: "PETG" });
  assert.equal(sliceOptions({ quality: FINE_NOZZLE, material: "TPU" }, cfg), null);
  assert.ok(cfg.gramsPerHour[FINE_NOZZLE], "the estimate knows its speed");
  assert.ok(sliceQuery({ type: "stl", quality: "fine-nozzle", material: "PLA", scale: 1 }));
});
