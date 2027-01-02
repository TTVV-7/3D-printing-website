# Running printyours on Cloudflare

The site can deploy to Cloudflare Workers as well as Vercel, from the same
code. Nothing Vercel uses changed: `api/`, `vercel.json` and `npm run build`
are as they were, so the Vercel deployment keeps working alongside.

## How it fits together

| Vercel | Cloudflare |
| --- | --- |
| `api/*.js` functions | The same files, run by `cloudflare/worker.js` through a small (req, res) adapter (`cloudflare/node-adapter.js`) |
| Vercel Blob (sticker files, quote attachments) | R2 bucket `printyours-uploads`, bound as `UPLOADS`. `@vercel/blob` is aliased to `cloudflare/blob-r2.js` when the Worker is bundled |
| Quote uploads go browser → Blob with a presigned token | Browser → `PUT /api/quote-upload` → R2 (`cloudflare/quote-upload.js`); the Cloudflare build swaps the browser client to match |
| `vercel.json` rewrite of other `/api/*` to thomasverigin.ca | Same forwarding, done in the Worker |
| (none) | Firm prices from a real slicer: a second Worker, `printyours-slicer`, with a container. Off until its binding is uncommented; see `slicer/README.md` |
| (none) | "Let Claude colour it" in the quote form (`cloudflare/colour.js`). Hidden until `CLAUDE_COLOURS` in `wrangler.jsonc` is `"admins"` or `"on"` and the Worker has the secret `ANTHROPIC_API_KEY`; spends at most `COLOUR_DAY_USD` a day |
| `vercel.json` cache headers | `dist/_headers`, written by `build:cf` |
| Vercel Analytics + Speed Insights | Cloudflare Web Analytics (optional token, below), plus our own page views, clicks and `track()` events in D1, charted for admins on `/account/` → Stats (see below) |
| `VERCEL_ENV=production` picks the live Stripe key | Set per request: live key only on printyours.ca / www.printyours.ca, test key on every other host |

## Scripts

- `npm run build:cf` builds `dist/` for Cloudflare (sets `CF_BUILD=1`).
- `npm run dev:cf` builds, then runs the Worker locally with a simulated R2 bucket.
- `npm run deploy:cf` builds and deploys with wrangler.

## One-time setup

1. **R2 bucket**: `printyours-uploads` already exists in the Cloudflare account.
2. **Connect the repo** (done): the Worker `3d-printing-website` builds from
   this repo. Its settings (Worker → Settings → Build) must be:
   - Production branch: `main` (it built `claude/sleepy-einstein-ezricn`
     until that was merged)
   - Build command `npm run build:cf`, deploy command `npx wrangler deploy`
   - Previews off. Cloudflare's default preview deploy (`npx wrangler
     preview`) needs a `previews` block this config doesn't have, so with
     previews on every non-production branch build fails.
   - workers.dev on (Settings → Domains & Routes), for testing:
     https://3d-printing-website.thomas-verigin.workers.dev

   The `name` in `wrangler.jsonc` must stay `3d-printing-website`, or every
   build fails.
3. **Secrets** (Worker → Settings → Variables and Secrets), same values as on Vercel:
   - `STRIPE` (test key) and `STRIPE_PRODUCTION` (live key), or `STRIPE_SECRET_KEY`
   - `RESEND_API_KEY`
   - `MAIL_FROM` if it's set on Vercel
4. **Analytics (optional)**: Cloudflare → Analytics & Logs → Web Analytics →
   add the site, copy the token, and add it as a *build* variable
   `VITE_CF_ANALYTICS_TOKEN`.
   Either way, the site keeps its own counts in D1 (`cloudflare/events.js`):
   every page view and click, with the visitor's country and device, plus
   quotes, checkouts and the rest. Sign in at `/account/` with an admin email
   (`ADMIN_EMAILS`) and open **Stats** for charts: visits and orders over time,
   busiest hours (Vancouver time), top pages and clicks, where visitors come
   from, countries, cities, devices, and who's sending files. Visitors who
   accept the cookie banner also get a random visitor id (so return visits
   count once) and a city; everyone else is counted anonymously. Your own
   visits while signed in as an admin, and bots, aren't counted. The new
   database columns add themselves on first use; nothing to run.
5. **Test on the workers.dev URL first**: a test-mode sticker checkout, a
   quote with an attachment, and a friends & family request. That host always
   uses the Stripe test key.
6. **Switch the domain** only once that's all good: Worker → Settings →
   Domains & Routes → add printyours.ca and www.printyours.ca. Remove them
   from the Vercel project at the same time. Switching back is the reverse.

## AI sticker maker (Cloudflare only)

`/stickers` gets a "Make one with AI" panel in both studios: describe a
sticker, or turn a photo into one. The result goes into the normal upload
flow, so customers still crop, shape and order it as usual. It's only in the
Cloudflare build (`VITE_STICKER_AI=1`); the Vercel site doesn't show it.

- **Model**: FLUX.2 [klein] 4B on Workers AI (`cloudflare/sticker-ai.js`).
  Thermal stickers always get bold black line art; full colour offers
  cartoon, cute, retro, watercolour and line art.
- **Limits**: `AI_PER_VISITOR` (default 5) per visitor per day and
  `AI_PER_DAY` (default 60) site-wide, in `wrangler.jsonc`, counted in the KV
  namespace `printyours-ai-limits` (already created). Visitor IPs are hashed.
  Failed generations don't count.
- **Filter**: prompts naming well-known characters, brands or adult content
  are refused. It's a first line only: check AI designs before printing.
- **Turnstile (recommended)**: Cloudflare → Turnstile → add a widget for
  printyours.ca. Put the site key in the build variable
  `VITE_TURNSTILE_SITE_KEY` and the secret in the Worker secret
  `TURNSTILE_SECRET`. Without them the panel still works, limits only.
- **Cost**: Workers AI's free 10,000 neurons a day covers light use. Raise
  `AI_PER_DAY` only after checking usage in Cloudflare → Workers AI, and
  past the free allowance it needs the $5/month Workers Paid plan.

## Sales in Stats (Cloudflare only)

The Sales card on `/account/` → Stats adds Stripe payments to e-transfers.
Stripe is read with the checkout's live key (`cloudflare/stripe-payments.js`),
so a restricted key needs read access to Charges (and to Balance, to count
payments made in another currency).

Interac's "You've received..." emails become payments on `/account/` → Stats
(`cloudflare/etransfers.js`). Setup, once:

1. Email Routing rule on printyours.ca: a private, hard-to-guess address →
   Send to a Worker → `3d-printing-website`. Keep the address out of this repo.
2. Gmail → Settings → Forwarding: add that address. The Worker passes Gmail's
   confirmation email on to the first of `site.admins`.
3. Gmail filter: from `notify@payments.interac.ca`, subject `You've received`
   → forward to that address. Leave "forward all mail" off.

## Payment links for quotes

On `/account/` → All orders, click a customer's name or **Payment link** on any
of their requests (`src/account/PayLink.jsx`, `cloudflare/payment-links.js`).
Tick the requests to bill, change any price, and it makes one Stripe link for
the lot with PST on top. Nothing is emailed: copy the link, or open a draft in
Gmail. Making a new link for a request turns its old one off.

- **Paid**: Stripe is asked each time the page is opened. Requests on a paid link
  that were still Received or Quote sent become Paid.
- **PST**: the rate and your PST number are `salesTax` in `site.config.js`. It
  starts ticked, except when everything ticked is mailed outside BC.
- **Key**: a restricted Stripe key needs write access to Payment Links, Products,
  Prices and Checkout Sessions, and read access to PaymentIntents.
- **Testing**: on the workers.dev address links are made with the test key, are
  marked as test links, and never change an order.

## Emailed quote requests

New requests sent to hello@, inquiries@, orders@ or info@ show up in **All
orders** as "Emailed request" (`cloudflare/email-quotes.js`). Every email is
forwarded to the first of `site.admins` (which has to be a verified Email
Routing destination) before anything else happens.

Each address's Email Routing rule is Send to a Worker →
`3d-printing-website`. To stop, change it back to Send to an email.

Replies, mail from printyours.ca itself, automated mail and mailing lists are
never added. A Workers AI model sorts the rest, up to 100 emails a day. If it
gets one wrong, use **Not an order, remove it** on the order.

## Pickup contacts

Someone else can hand over the pickups at a spot. Add a Worker secret named
`PICKUP_NOTIFY_` plus the spot's key (`PICKUP_NOTIFY_BURNABY`)
holding their email, or several separated by commas.
They get a short copy of each new request picked up there: what it is, how
many and the customer's first name (`cloudflare/pickup-copy.js`).
inquiries@printyours.ca is copied on the same email. Delete the
secret to stop. Keep the addresses out of this repo.

## Letting someone look at the orders

Add a Worker secret `ORDER_VIEWERS` holding their email (or several, separated
by commas). When they sign in at `/account/` with it, they get an **All orders**
tab: every order, its files and status, the customer's first name and where it's
going. No prices, emails, phones, addresses, notes or tracking numbers
(`src/lib/orderView.js` picks what goes out). They also get a **Stats** tab:
visits, orders and files as counts, with no money, e-transfers, customer list or
latest activity. They can't change anything. Delete the secret to stop. Keep the addresses out of this repo.

## Not carried over

- Files uploaded before the switch stay in Vercel Blob. Their links in old
  order emails point at `/api/sticker-file`, which on Cloudflare reads R2, so
  open old ones from the Vercel deployment URL (or copy them across).
- Vercel Analytics history and the "Quote submitted" event.
- The store backend on thomasverigin.ca (print requests, admin panel) is a
  separate Vercel project and is untouched by this.
