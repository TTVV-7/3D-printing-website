// "Don't email me again" for the outreach emails Tom sends to businesses.
//
//   /unsubscribe/          -> public/unsubscribe/index.html, a plain form
//   POST /api/unsubscribe  -> adds the address to `unsubscribes` in D1, emails
//                             Tom, and answers with a page (no JavaScript)
//
// Canada's anti-spam law wants this quick and easy, so there's no sign-in,
// bot check or reason asked for. Tom has 10 business days to act on one; check
// the table before every send:
//   npx wrangler d1 execute printyours --remote --command "SELECT * FROM unsubscribes"
import { EMAIL, esc, layout, sendMail } from "../api/_mail.js";
import { site } from "../site.config.js";

// Past this many in a day they're still saved, but Tom isn't emailed each one.
const NOTICES_PER_DAY = 20;

const page = (heading, text, status = 200) =>
  new Response(
    `<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${heading} | Print Yours</title><link rel="icon" type="image/svg+xml" href="/logo.svg"><link rel="stylesheet" href="/unsubscribe/style.css"></head>
<body><main><a class="logo" href="/">printyours<span>.ca</span></a><h1>${heading}</h1><p>${text}</p></main></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );

const writeTo = `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`;

let ready;
function ensureTable(env) {
  ready ??= env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS unsubscribes (email TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  )
    .run()
    .catch((err) => {
      ready = undefined;
      throw err;
    });
  return ready;
}

export default async function unsubscribe(request, env, ctx) {
  if (request.method !== "POST") return Response.redirect(new URL("/unsubscribe/", request.url), 303);

  let email = "";
  try {
    email = String((await request.formData()).get("email") || "").trim().toLowerCase();
  } catch {
    // Not a form: falls through to the message below.
  }
  if (email.length > 254 || !EMAIL.test(email)) {
    return page("That address didn't look right", `<a href="/unsubscribe/">Go back and try again</a>, or email ${writeTo} and I'll take you off myself.`, 400);
  }

  try {
    await ensureTable(env);
    const { meta } = await env.DB.prepare("INSERT OR IGNORE INTO unsubscribes (email) VALUES (?)").bind(email).run();
    if (meta.changes) ctx.waitUntil(tellTom(env, email));
  } catch (err) {
    console.error("unsubscribe:", err);
    return page("That didn't go through", `Sorry, something broke on my end. Email ${writeTo} and I'll take you off myself.`, 500);
  }
  return page("You're off the list", `I won't send any more offers to ${esc(email)}. If you have an order or a quote with me, you'll still hear about that.`);
}

async function tellTom(env, email) {
  try {
    const row = await env.DB.prepare("SELECT count(*) AS n FROM unsubscribes WHERE created_at > datetime('now', '-1 day')").first();
    if (row.n > NOTICES_PER_DAY) return;
    await sendMail({
      to: site.email,
      subject: `Unsubscribe: ${email}`,
      html: layout({ heading: "Someone unsubscribed", intro: `${esc(email)} asked not to get any more outreach emails. Don't email them offers again.`, body: "" }),
      text: `${email} asked not to get any more outreach emails. Don't email them offers again.`,
    });
  } catch (err) {
    console.error("unsubscribe notice:", err);
  }
}
