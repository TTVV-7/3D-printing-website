import test from "node:test";
import assert from "node:assert/strict";
import { emailText, looksLikeRequest, readAnswer, skipReason } from "./emailQuote.js";
import { isShopMail, receiveShopEmail } from "../../cloudflare/email-quotes.js";

const headers = (h = {}) => (name) => h[name] ?? null;
const reason = (from, subject = "Quote please", h) => skipReason({ from, subject, header: headers(h), domain: "printyours.ca", own: ["owner@example.com"] });

test("only a stranger's first email gets read", () => {
  assert.equal(reason("pat@example.com"), null);
  assert.equal(reason("pat@example.com", "Fwd: bracket"), null);
  assert.equal(reason("orders@printyours.ca"), "from us");
  assert.equal(reason("bounce@send.printyours.ca"), "from us");
  assert.equal(reason("Owner@example.com"), "from us");
  assert.equal(reason("pat@notprintyours.ca"), null);
  assert.equal(reason("pat@example.com", "Re: Quote"), "a reply");
  assert.equal(reason("pat@example.com", "Quote", { "in-reply-to": "<1@x>" }), "a reply");
  assert.equal(reason("workspace-noreply@example.com"), "automated");
  assert.equal(reason("pat@example.com", "Away", { "auto-submitted": "auto-replied" }), "automated");
  assert.equal(reason("pat@example.com", "Deals", { "list-unsubscribe": "<https://x>" }), "a mailing list");
});

test("reads the model's answer, however it's wrapped", () => {
  const want = { request: true, quantity: 6, material: "PLA", deadline: "January 5" };
  assert.deepEqual(readAnswer(want), want);
  assert.deepEqual(readAnswer('Sure:\n```json\n{"request": true, "quantity": 6, "material": "PLA", "deadline": "January 5"}\n```'), want);
  assert.deepEqual(readAnswer({ request: true, quantity: null, material: "null", deadline: null }), { request: true, quantity: 1, material: null, deadline: null });
  assert.equal(readAnswer("I can't tell"), null);
  assert.equal(readAnswer(undefined), null);
});

test("the fallback wants a price and something to print", () => {
  assert.ok(looksLikeRequest({ subject: "Quote", text: "Two PETG clips" }));
  assert.ok(!looksLikeRequest({ subject: "Hello", text: "I like your prints" }));
});

test("reads an email that only has HTML", () => {
  assert.equal(emailText({ html: "<p>One &amp; two</p><br><br><br><p>three</p>" }).replace(/\s+/g, " "), "One & two three");
});

// ---- The whole way through, with a made-up email and stand-in bindings ----

const raw = ({ from = "Pat Sample <pat@example.com>", subject = "Quote for a bracket", extra = "" } = {}) =>
  [
    `From: ${from}`, "To: hello@printyours.ca", `Subject: ${subject}`, "Message-ID: <abc@example.com>", ...(extra ? [extra] : []),
    "MIME-Version: 1.0", 'Content-Type: multipart/mixed; boundary="b"', "",
    "--b", "Content-Type: text/plain; charset=utf-8", "", "Could you quote 2 of these in PETG?", "",
    "--b", 'Content-Type: application/octet-stream; name="my bracket.stl"', 'Content-Disposition: attachment; filename="my bracket.stl"', "Content-Transfer-Encoding: base64", "", btoa("solid x"), "",
    "--b", 'Content-Type: text/html; name="page.html"', 'Content-Disposition: attachment; filename="page.html"', "", "<b>x</b>", "",
    "--b", 'Content-Type: image/png; name="logo.png"', 'Content-Disposition: attachment; filename="logo.png"', "Content-Transfer-Encoding: base64", "", btoa("tiny"), "",
    "--b--", "",
  ].join("\r\n");

function setup({ source = raw(), rawSize, inbox = "inbox@example.com", refuse = [], answer = { request: true, quantity: 2, material: "PETG", deadline: null }, dbDown } = {}) {
  const got = { forwards: [], orders: new Map(), files: new Map(), asked: 0 };
  const bytes = new TextEncoder().encode(source);
  const head = new Headers();
  for (const line of source.split("\r\n\r\n")[0].split("\r\n")) head.append(line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim());
  const message = {
    from: /<([^>]+)>/.exec(head.get("from"))?.[1] || head.get("from"), to: "hello@printyours.ca", headers: head, rawSize: rawSize ?? bytes.length,
    raw: new Response(bytes).body,
    forward: async (to) => {
      if (refuse.includes(to)) throw new Error("refused");
      got.forwards.push(to);
    },
  };
  const run = (sql, args) => {
    if (dbDown) throw new Error("D1 is down");
    if (/^INSERT OR IGNORE INTO orders/.test(sql)) {
      const cols = /\(([^)]+)\)/.exec(sql)[1].split(", ");
      const row = Object.fromEntries(cols.map((c, i) => [c, args[i]]));
      if (!got.orders.has(row.id)) got.orders.set(row.id, row);
    }
    return /^SELECT 1 FROM orders/.test(sql) && got.orders.has(args[0]) ? { 1: 1 } : null;
  };
  const statement = (sql, args = []) => ({ bind: (...a) => statement(sql, a), first: async () => run(sql, args), run: async () => run(sql, args), all: async () => (run(sql, args), { results: [] }) });
  const env = {
    SHARED_INBOX: inbox,
    DB: { prepare: (sql) => statement(sql), batch: async (list) => Promise.all(list.map((s) => s.all())) },
    UPLOADS: { put: async (key, body) => void got.files.set(key, body) },
    AI: {
      run: async () => {
        got.asked += 1;
        if (answer instanceof Error) throw answer;
        return { response: answer };
      },
    },
  };
  return { message, env, got };
}

test("a new request is forwarded, then becomes an order with its files", async () => {
  const { message, env, got } = setup();
  await receiveShopEmail(message, env);
  assert.deepEqual(got.forwards, ["inbox@example.com"]);
  const [order] = [...got.orders.values()];
  assert.match(order.id, /^email-[0-9a-f]{24}$/);
  assert.deepEqual([order.email, order.kind, order.title, order.status, order.quantity, order.files], ["pat@example.com", "email", "Quote for a bracket", "received", 2, 1]);
  const sent = JSON.parse(order.request);
  assert.equal(sent.name, "Pat Sample");
  assert.equal(sent.material, "PETG");
  assert.match(sent.details, /Could you quote 2[\s\S]*Not copied here, see the email: page\.html\)$/);
  assert.equal(sent.files.length, 1);
  assert.equal(sent.files[0].name, "my bracket.stl");
  const [key] = [...got.files.keys()];
  assert.equal(new URL(sent.files[0].path, "https://x").searchParams.get("p"), key);
  assert.equal(new TextDecoder().decode(got.files.get(key)), "solid x");
});

test("everything else is forwarded and not added", async () => {
  for (const options of [
    { source: raw({ from: "Print Yours <orders@printyours.ca>" }) },
    { source: raw({ extra: "In-Reply-To: <1@example.com>" }) },
    { answer: { request: false } },
    { answer: new Error("model down"), source: raw({ subject: "Hello" }).replace("Could you quote 2 of these in PETG?", "Lovely shop!").replace("my bracket.stl", "a.stl").replace("my bracket.stl", "a.stl") },
  ]) {
    const { message, env, got } = setup(options);
    await receiveShopEmail(message, env);
    assert.deepEqual(got.forwards, ["inbox@example.com"]);
    assert.equal(got.orders.size, 0);
  }
});

test("the email still arrives when tracking breaks", async () => {
  const { message, env, got } = setup({ dbDown: true });
  await receiveShopEmail(message, env);
  assert.deepEqual(got.forwards, ["inbox@example.com"]);
});

test("falls back to the owner, and fails loudly when nobody can take it", async () => {
  const one = setup({ refuse: ["inbox@example.com"] });
  await receiveShopEmail(one.message, one.env);
  assert.equal(one.got.forwards.length, 1);
  const unset = setup({ inbox: undefined });
  unset.env.SHARED_INBOX = undefined;
  await receiveShopEmail(unset.message, unset.env);
  assert.equal(unset.got.forwards.length, 1);
  const none = setup();
  none.message.forward = async () => {
    throw new Error("refused");
  };
  await assert.rejects(receiveShopEmail(none.message, none.env));
  assert.equal(none.got.orders.size, 0);
});

test("a second delivery isn't a second order, and a huge email keeps its words", async () => {
  const a = setup();
  await receiveShopEmail(a.message, a.env);
  const b = setup();
  await receiveShopEmail(b.message, { ...b.env, DB: a.env.DB });
  assert.equal(a.got.orders.size, 1);
  assert.equal(b.got.asked, 0);

  const big = setup({ rawSize: 24 * 1024 * 1024 });
  await receiveShopEmail(big.message, big.env);
  const [order] = [...big.got.orders.values()];
  assert.match(JSON.parse(order.request).details, /too big to copy its files/);
  assert.equal(big.got.files.size, 0);
});

test("only the shop's own addresses come this way", () => {
  assert.ok(isShopMail("Hello@printyours.ca"));
  assert.ok(!isShopMail("something-private@printyours.ca"));
});
