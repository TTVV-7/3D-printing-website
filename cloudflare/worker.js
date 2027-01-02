// The Cloudflare entry point for printyours: the same site and the same api/
// functions that run on Vercel, served by one Worker.
//
//   /api/<name> for a file in api/   -> that file, run through node-adapter.js
//   /api/quote-upload                -> cloudflare/quote-upload.js (R2 upload)
//   /api/slice                       -> cloudflare/slice.js (firm prices, slicer/)
//   /api/colour                      -> cloudflare/colour.js (Claude colours a model)
//   /api/sticker-ai                  -> cloudflare/sticker-ai.js (AI sticker art)
//   /api/event, /api/stats           -> cloudflare/events.js (site analytics)
//   /api/auth/*, /api/account/*      -> cloudflare/accounts.js (customer accounts)
//   /api/account/stats               -> cloudflare/stats.js (admin charts)
//   /api/account/etransfers          -> cloudflare/etransfers.js (payments in Stats)
//   /api/account/payment-links       -> cloudflare/payment-links.js (Stripe links for quotes)
//   /api/unsubscribe                 -> cloudflare/unsubscribe.js (outreach emails)
//   any other /api/...               -> the store backend on thomasverigin.ca,
//                                       as vercel.json's catch-all rewrite does
//   everything else                  -> the built site in dist/ (static assets;
//                                       wrangler.jsonc only sends /api/* here)
//
// Nothing in api/ or vercel.json changes, so the Vercel deployment keeps
// working side by side with this one.
import { AsyncLocalStorage } from "node:async_hooks";
import { toNode } from "./node-adapter.js";
import quoteUpload from "./quote-upload.js";
import requestFile from "./request-file.js";
import slice from "./slice.js";
import { withFirmPrice } from "./firm-price.js";
import colour from "./colour.js";
import stickerAi from "./sticker-ai.js";
import priceChat from "./price-chat.js";
import modelFile from "./model-file.js";
import { event, stats } from "./events.js";
import { passesTurnstile } from "./turnstile.js";
import { accountRoutes, recordOrder } from "./accounts.js";
import { notePickupContact, sendPickupCopy } from "./pickup-copy.js";
import { galleryPage, galleryRoutes } from "./gallery.js";
import { adminStats } from "./stats.js";
import { etransfers, receiveEmail } from "./etransfers.js";
import { isShopMail, receiveShopEmail } from "./email-quotes.js";
import { money } from "./money.js";
import { paymentLinks } from "./payment-links.js";
import { shop } from "./shop.js";
import unsubscribe from "./unsubscribe.js";
import quoteConfirm from "../api/quote-confirm.js";
import stickerCheckout from "../api/sticker-checkout.js";
import stickerConfirm from "../api/sticker-confirm.js";
import stickerRequest from "../api/sticker-request.js";
import stickerUpload from "../api/sticker-upload.js";

const STORE_API = "https://thomasverigin.ca/3Dprintingstore/api";

// Only these hosts count as production. api/_stripe.js picks the live Stripe
// key when VERCEL_ENV is "production" and the test key otherwise, so preview
// and workers.dev URLs can never take real money, as on Vercel.
const PRODUCTION_HOSTS = new Set(["printyours.ca", "www.printyours.ca"]);

// The secrets as they're named in the Cloudflare dashboard, for the names the
// api/ files read. The api/ names win when both are set.
const SECRET_ALIASES = { RESEND_API_KEY: "ReSend", STRIPE_PRODUCTION: "Stripe_Claude" };

// On the real domain these routes take payments; without a live Stripe key
// they'd quietly fall back to the test key, so they're turned off instead.
const PAYMENT_ROUTES = new Set(["sticker-checkout", "sticker-confirm", "account/payment-links"]);
const LIVE_KEY = /^(sk|rk)_live_/;

// Routes that store files, file requests or send email without a payment:
// they need a Turnstile pass (X-Turnstile header) once TURNSTILE_SECRET is set.
const GUARDED = new Set(["slice", "colour", "quote-upload", "print-requests", "notify-request", "quote-confirm", "sticker-request", "auth/email"]);

const routes = {
  "quote-upload": quoteUpload,
  slice,
  colour,
  "sticker-ai": stickerAi,
  "price-chat": priceChat,
  "model-file": modelFile,
  event,
  stats,
  unsubscribe,
  ...accountRoutes,
  ...galleryRoutes,
  "account/stats": adminStats,
  "account/etransfers": etransfers,
  "account/money": money,
  "account/payment-links": paymentLinks,
  "account/shop": shop,
  "quote-confirm": confirmQuote,
  "sticker-checkout": toNode(stickerCheckout),
  "sticker-confirm": toNode(stickerConfirm),
  "sticker-file": requestFile,
  "sticker-request": toNode(stickerRequest),
  "sticker-upload": toNode(stickerUpload),
};

function proxyToStore(request, url, body) {
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("cookie");
  if (body !== undefined) headers.delete("content-length"); // it may have changed
  const hasBody = !["GET", "HEAD"].includes(request.method);
  return fetch(`${STORE_API}${url.pathname.slice("/api".length)}${url.search}`, {
    method: request.method,
    headers,
    body: hasBody ? (body ?? request.body) : undefined,
    redirect: "manual",
  });
}

// The same text with the pickup contact noted (pickup-copy.js).
function withPickupNote(text) {
  try {
    return JSON.stringify(notePickupContact(JSON.parse(text)));
  } catch {
    return text;
  }
}

// A quote form request with its firm price worked out again (firm-price.js).
// Anything that isn't JSON goes through as it came.
async function checkedPrice(request, env, options) {
  const text = await request.text();
  try {
    return JSON.stringify(await withFirmPrice(env, JSON.parse(text), options));
  } catch {
    return text;
  }
}

const sendConfirmation = toNode(quoteConfirm);
async function confirmQuote(request, env, ctx) {
  if (request.method !== "POST") return sendConfirmation(request, env, ctx);
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  const body = await checkedPrice(request, env);
  return sendConfirmation(new Request(request.url, { method: "POST", headers, body }), env, ctx);
}

// A quote request on its way to the store backend: once it's saved there,
// it's also recorded for the customer's account (cloudflare/accounts.js).
async function quoteRequest(request, env, url) {
  const text = withPickupNote(await checkedPrice(request, env, { note: true }));
  const res = await proxyToStore(request, url, text);
  if (res.ok) {
    try {
      const entry = JSON.parse(text);
      await recordOrder(env, entry, request.cf);
      await sendPickupCopy(entry);
    } catch {
      // Not JSON: the store backend will have said so.
    }
  }
  return res;
}

// The request being handled, for code that runs deep inside an api/ file
// (api/_sticker-order.js records orders through a global). One isolate serves
// many requests at once, so a per-request value can't sit in a global itself.
const current = new AsyncLocalStorage();

export default {
  fetch(request, env, ctx) {
    return current.run({ cf: request.cf }, () => handle(request, env, ctx));
  },
  // Sent here by Email Routing rules: mail to the shop's addresses
  // (cloudflare/email-quotes.js), and Interac's (cloudflare/etransfers.js).
  email: (message, env) => (isShopMail(message.to) ? receiveShopEmail(message, env) : receiveEmail(message, env)),
};

async function handle(request, env, ctx) {
  const url = new URL(request.url);
  // Gallery pages are written with the post's title and picture in them.
  if (/^\/gallery(\/|$)/.test(url.pathname) && request.method === "GET") return galleryPage(request, env);
  if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

  // What the api/ files read through process.env and @vercel/blob.
  globalThis.__PRINTYOURS_R2 = env.UPLOADS;
  // Sticker orders filed by api/_sticker-order.js go into accounts too.
  globalThis.__PRINTYOURS_RECORD = async (entry) => {
    await recordOrder(env, entry, current.getStore()?.cf);
    await sendPickupCopy(entry).catch(() => {});
  };
  const production = PRODUCTION_HOSTS.has(url.hostname);
  process.env.VERCEL_ENV = production ? "production" : "preview";
  for (const [name, alias] of Object.entries(SECRET_ALIASES)) {
    if (!process.env[name] && env[alias]) process.env[name] = env[alias];
  }

  const name = url.pathname.slice("/api/".length);
  if (production && PAYMENT_ROUTES.has(name) && !LIVE_KEY.test(process.env.STRIPE_SECRET_KEY || process.env.STRIPE_PRODUCTION || "")) {
    console.error("payments: no live Stripe key (STRIPE_PRODUCTION) on the production domain");
    return Response.json({ error: "Payments are not set up yet" }, { status: 503 });
  }
  if (GUARDED.has(name) && request.method !== "GET" && !(await passesTurnstile(env, request.headers.get("x-turnstile"), request, { count: name !== "slice" && name !== "colour" }))) {
    return Response.json({ error: "Couldn't confirm you're not a bot. Refresh the page and try again." }, { status: 403 });
  }
  const route = Object.hasOwn(routes, name) ? routes[name] : null;
  if (route) return route(request, env, ctx);
  if (name === "print-requests" && request.method === "POST") return quoteRequest(request, env, url);
  if (name === "notify-request" && request.method === "POST") return proxyToStore(request, url, withPickupNote(await checkedPrice(request, env, { note: true })));
  return proxyToStore(request, url);
}
