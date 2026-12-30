// Quote requests that arrive by email, added to the orders on /account/.
//
// Email Routing rules hand hello@, inquiries@, orders@ and info@ to this
// Worker (SHOP_MAILBOXES). Every email is forwarded to the shop's inbox first,
// whatever it is; only then is it read. New requests become orders of kind
// "email", with their files in R2 like the quote form's. Replies, our own
// mail, automated mail and mailing lists are skipped by their headers, and a
// Workers AI model sorts the rest (src/lib/emailQuote.js).
//
// SHARED_INBOX (a Worker secret: this repo is public) is where the mail goes.
// It has to be a verified Email Routing destination.
import PostalMime from "postal-mime";
import { QUOTE_EXTENSIONS } from "../api/quote-upload.js";
import { EMAIL } from "../api/_mail.js";
import { site } from "../site.config.js";
import { INSTRUCTIONS, emailText, looksLikeRequest, question, readAnswer, skipReason } from "../src/lib/emailQuote.js";
import { recordOrder } from "./accounts.js";
import { withRandomSuffix } from "./blob-r2.js";

const DOMAIN = "printyours.ca";
const SHOP_MAILBOXES = new Set(["hello", "inquiries", "orders", "info"].map((n) => `${n}@${DOMAIN}`));
export const isShopMail = (to) => SHOP_MAILBOXES.has(String(to || "").trim().toLowerCase());

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const READ_PER_DAY = 100;
// Decoding a huge email could run the Worker out of memory, so past this only
// its start is read: the words come before the files.
const WHOLE = 14 * 1024 * 1024;
const START = 512 * 1024;
const LOGO = 20 * 1024; // pictures in a signature are smaller than this

export async function receiveShopEmail(message, env) {
  await deliver(message, env);
  try {
    await track(message, env);
  } catch (err) {
    console.error("email quotes:", err?.message || err);
  }
}

// An error thrown from here makes the sender's mail server try again later,
// so an email that can't be delivered is never dropped silently.
async function deliver(message, env) {
  const owner = site.admins[0];
  const inbox = env.SHARED_INBOX?.trim();
  if (!inbox) return message.forward(owner);
  try {
    await message.forward(inbox);
  } catch (err) {
    console.error("email quotes: shared inbox refused it, sending to the owner:", err?.message || err);
    await message.forward(owner);
  }
}

async function track(message, env) {
  if (!env.DB) return;
  const header = (name) => message.headers.get(name);
  const own = [...site.admins, env.SHARED_INBOX?.trim()].filter(Boolean);
  const whole = message.rawSize <= WHOLE;
  const mail = await PostalMime.parse(whole ? message.raw : await startOf(message.raw, START));
  const from = mail.from?.address?.trim().toLowerCase() || "";
  const reason = EMAIL.test(from) ? skipReason({ from, subject: mail.subject, header, domain: DOMAIN, own }) : "no sender";
  if (reason) return console.log(`email quotes: skipped, ${reason}`);

  // The same email sent to two of our addresses, or delivered again, is one order.
  const id = `email-${await hash(`${from} ${mail.messageId || `${mail.date} ${mail.subject}`}`)}`;
  if (await env.DB.prepare("SELECT 1 FROM orders WHERE id = ?").bind(id).first()) return;

  const attached = (mail.attachments || []).filter((a) => a.filename && !(a.mimeType?.startsWith("image/") && a.content.byteLength < LOGO));
  const text = emailText(mail);
  const request = await sort(env, { from, subject: mail.subject, text, attachments: attached.map((a) => a.filename) });
  if (!request) return console.log("email quotes: skipped, not a new request");

  const { files, missed } = await store(env, id, whole ? attached : []);
  const note = !whole
    ? "(This email was too big to copy its files here. They're in the inbox.)"
    : missed.length
      ? `(Not copied here, see the email: ${missed.join(", ")})`
      : "";
  await recordOrder(env, {
    id,
    email: from,
    name: mail.from.name || "",
    title: mail.subject?.trim() || text.split("\n")[0].slice(0, 120) || "Emailed request",
    details: [text.slice(0, 9000), note].filter(Boolean).join("\n\n"),
    quantity: request.quantity,
    material: request.material,
    deadline: request.deadline,
    files,
  });
}

// {quantity, material, deadline} for a new request, or null for anything else.
async function sort(env, email) {
  const day = `email-quotes:${new Date().toISOString().slice(0, 10)}`;
  const read = Number((await env.AI_LIMITS?.get(day)) || 0);
  if (read >= READ_PER_DAY) {
    console.error("email quotes: daily limit reached");
    return null;
  }
  await env.AI_LIMITS?.put(day, String(read + 1), { expirationTtl: 2 * 86400 });

  const earlier = await env.DB.prepare("SELECT title FROM orders WHERE email = ? AND created_at > datetime('now', '-60 days') ORDER BY created_at DESC LIMIT 5").bind(email.from).all();
  let answer = null;
  try {
    const out = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: INSTRUCTIONS },
        { role: "user", content: question({ ...email, earlier: earlier.results.map((o) => o.title) }) },
      ],
      max_tokens: 200,
      temperature: 0,
    });
    answer = readAnswer(out?.response);
  } catch (err) {
    console.error("email quotes: model:", err?.message || err);
  }
  answer ??= { request: looksLikeRequest(email), quantity: 1, material: null, deadline: null };
  return answer.request ? answer : null;
}

// Files the quote form would take, kept where it keeps them.
async function store(env, id, attachments) {
  const files = [];
  const missed = [];
  for (const a of attachments) {
    const name = a.filename.replace(/[^\w.() -]+/g, "_").slice(-100);
    const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
    if (!env.UPLOADS || files.length >= 20 || !QUOTE_EXTENSIONS.includes(ext)) {
      missed.push(name);
      continue;
    }
    const key = withRandomSuffix(`requests/${id}/${name}`);
    try {
      await env.UPLOADS.put(key, a.content, { httpMetadata: { contentType: a.mimeType || "application/octet-stream" } });
      files.push({ name, url: `/api/sticker-file?p=${encodeURIComponent(key)}` });
    } catch (err) {
      console.error("email quotes: file:", err?.message || err);
      missed.push(name);
    }
  }
  return { files, missed };
}

async function hash(text) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...d.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function startOf(stream, limit) {
  const reader = stream.getReader();
  const parts = [];
  let size = 0;
  while (size < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}
