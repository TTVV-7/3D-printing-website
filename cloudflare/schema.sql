-- The printyours D1 database (bound as DB in wrangler.jsonc). Already
-- created; to set up a fresh one:
--   npx wrangler d1 execute printyours --remote --file cloudflare/schema.sql

-- Analytics events from track() (cloudflare/events.js).
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT NOT NULL,
  page TEXT,
  detail TEXT,
  source TEXT,
  visitor TEXT,                  -- random browser id, only after cookie consent
  visit TEXT,                    -- random id for one visit (tab), same
  country TEXT,                  -- from Cloudflare (request.cf)
  region TEXT,                   -- region and city: consenting visitors only
  city TEXT,
  device TEXT                    -- phone, tablet or computer
);
CREATE INDEX IF NOT EXISTS events_at ON events(at);
CREATE INDEX IF NOT EXISTS events_name ON events(name, at);
CREATE INDEX IF NOT EXISTS events_visitor ON events(visitor, at);
-- Older databases get the newer columns added automatically
-- (ensureColumns in cloudflare/events.js).

-- Customer accounts (cloudflare/accounts.js): people sign in with Google or
-- an emailed link; sessions are cookies holding a random token, stored here
-- hashed.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  picture TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen TEXT
);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS login_links (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, next TEXT, expires_at TEXT NOT NULL);

-- Every quote and sticker order, by the email it was sent from, so the
-- customer sees it in their account and the status can be updated.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  kind TEXT NOT NULL,            -- quote, email, club, sticker, sticker-request
  title TEXT,
  status TEXT NOT NULL,          -- see STATUSES in cloudflare/accounts.js
  quantity INTEGER,
  total REAL,
  thumbnail TEXT,
  images TEXT,                   -- JSON list of picture links
  note TEXT,                     -- shown to the customer
  tracking TEXT,
  files INTEGER,                 -- how many files were attached
  country TEXT,                  -- rough place it was sent from (request.cf)
  region TEXT,
  city TEXT,
  request TEXT,                  -- JSON: everything the customer sent (admins only)
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS orders_email ON orders(email, created_at);
CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);

-- Sticker designs a signed-in customer put in their cart, to order again, and
-- parts they drew in the /design editor (kind "part", data is the editor's
-- design file and preview a small JPEG data URL).
CREATE TABLE IF NOT EXISTS designs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT,
  preview TEXT,
  data TEXT NOT NULL,            -- the cart item, with links in place of images, or a part's design
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS designs_user ON designs(user_id, created_at);

-- Print timelapses on orders (cloudflare/timelapses.js, which also makes this
-- table on first use). The video itself is in R2 (UPLOADS) at `key`.
CREATE TABLE IF NOT EXISTS timelapses (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  key TEXT NOT NULL,
  name TEXT,                     -- file name for the customer's download
  type TEXT,
  size INTEGER,
  emailed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS timelapses_order ON timelapses(order_id, created_at);

-- Businesses that asked for no more outreach emails (cloudflare/unsubscribe.js,
-- which also makes this table on first use).
CREATE TABLE IF NOT EXISTS unsubscribes (email TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')));


-- Interac e-transfers received (cloudflare/etransfers.js, which also makes this
-- table on first use). `id` is Interac's reference number; `kind` is sale,
-- other (not a sale) or new (not sorted yet).
CREATE TABLE IF NOT EXISTS etransfers (id TEXT PRIMARY KEY, at TEXT NOT NULL, name TEXT NOT NULL, cents INTEGER NOT NULL, message TEXT, kind TEXT NOT NULL DEFAULT 'new');

-- Costs and cash sales typed in on the Stats tab (cloudflare/money.js, which
-- also makes this table on first use). `kind` is supplies, printer, other
-- (rent, wifi), cash or missing (a note about costs still to come). `monthly` is
-- costs that repeat: each adds a ledger row when its month (`next`) comes due.
CREATE TABLE IF NOT EXISTS ledger (id TEXT PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL, what TEXT NOT NULL, cents INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS monthly (id TEXT PRIMARY KEY, kind TEXT NOT NULL, what TEXT NOT NULL, cents INTEGER NOT NULL, day INTEGER NOT NULL, next TEXT NOT NULL);

-- Filament and printers on the Stats tab (cloudflare/shop.js, which also makes
-- these tables on first use). `filament` is spools bought; `filament_used` is
-- grams used of one kind (its key), from Tom's last count of what's left.
-- A printer counts from `arrived`, which is empty while it's on its way.
CREATE TABLE IF NOT EXISTS filament (id TEXT PRIMARY KEY, date TEXT NOT NULL, brand TEXT NOT NULL, material TEXT NOT NULL, variety TEXT NOT NULL DEFAULT '', colour TEXT NOT NULL DEFAULT '', grams INTEGER NOT NULL, spools INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS filament_used (key TEXT PRIMARY KEY, grams INTEGER NOT NULL, counted TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS printers (id TEXT PRIMARY KEY, name TEXT NOT NULL, ordered TEXT, arrived TEXT);

-- Stripe payment links made from quotes (cloudflare/payment-links.js, which
-- also makes this table on first use). `orders` is a JSON list of order ids;
-- `cents` is the total and `pst_cents` the PST in it. `live` is 0 for links made
-- with the test key. Status: open, paid or off.
CREATE TABLE IF NOT EXISTS payment_links (id TEXT PRIMARY KEY, url TEXT NOT NULL, email TEXT NOT NULL, orders TEXT NOT NULL, cents INTEGER NOT NULL, pst_cents INTEGER NOT NULL, live INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (datetime('now')), checked_at TEXT, paid_at TEXT);
