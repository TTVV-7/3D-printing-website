// ---------------------------------------------------------------------------
// Everything customer-facing that you'll want to tweak lives here.
// Read by both the React app and the build (index.html meta, sitemap, SEO).
// ---------------------------------------------------------------------------

// Only the build (Node) sees env vars; the browser bundle never uses site.url.
function canonicalUrl() {
  const env = typeof process !== "undefined" ? process.env : {};
  if (env.SITE_URL) return env.SITE_URL;
  return "https://printyours.ca";
}

export const site = {
  name: "Print Yours",
  tagline: "Custom 3D printing in Vancouver, Burnaby & South Surrey",
  description:
    "Vancouver 3D printing service for replacement parts, prototypes and small production runs, with free pickup in Vancouver, Burnaby and South Surrey. " +
    "Send an STL, a link or just a description and get a free quote within one business day.",
  city: "Vancouver",
  region: "BC",
  country: "CA",

  // Canonical address of the live site. SITE_URL overrides it (e.g. to test
  // link previews on a staging domain).
  url: canonicalUrl(),

  // The classic designer (3D-print-sandbox repo): the light-up sign, NFC fob and
  // phone case, linked from the home page's "Design your own" section.
  designerUrl: "https://design.printyours.ca",

  // Google Search Console "HTML tag" verification: paste just the content="..."
  // value here. Leave empty if you verified with a DNS record instead.
  googleSiteVerification: "",

  // Public contact email: shown in the footer, beside the quote form and in the
  // no-JavaScript fallback. Leave empty to rely on the form.
  // Forwards to Gmail through Cloudflare Email Routing (as does
  // orders@printyours.ca, the address order emails come from).
  email: "hello@printyours.ca",

  // Where customers can pick up finished orders, free. The first is the
  // default on the quote form. Only the area is shown on the site: the exact
  // spot goes out by email when an order is ready.
  //   area    the neighbourhood, shown beside the name
  //   note    shown to the customer when they pick it
  //   flag    true: the order email you get is marked loudly with this spot
  // Someone else hands over pickups at a spot? Put their email in the Worker
  // secret PICKUP_NOTIFY_<KEY>, never here (CLOUDFLARE.md, "Pickup contacts").
  pickupSpots: [
    { key: "vancouver", name: "Vancouver", area: "Mount Pleasant" },
    {
      key: "burnaby",
      name: "Burnaby",
      area: "near BCIT / Deer Lake",
      note: "Burnaby pickup isn't available for every order. I'll confirm it with your quote.",
      flag: true,
    },
    {
      key: "south-surrey",
      name: "South Surrey",
      note: "South Surrey pickup isn't available for every order. I'll confirm it with your quote.",
      flag: true,
    },
  ],

  // Who gets the admin tab on /account/ (signed in with Google). The
  // ADMIN_EMAILS Worker variable overrides it.
  admins: ["thomas.verigin@gmail.com"],

  // Cloudflare Web Analytics site token (public; the Cloudflare build loads
  // it). Page views are under Cloudflare dashboard > Web Analytics.
  analytics: {
    cloudflareToken: "bf666f6154e6459c8d97db547e622db5",
  },

  // Social profiles: shown in the footer and linked from search results
  // (schema.org sameAs). Empty entries are hidden.
  social: {
    instagram: "",
    tiktok: "",
    youtube: "https://www.youtube.com/@tom-sp1sx",
    linkedin: "",
    facebook: "",
    makerworld: "",
    // Your Etsy shop (e.g. https://www.etsy.com/shop/PrintYours): shown in the
    // footer, and on the 3D models page as "Shop on Etsy". Each model can also
    // link its own listing (`etsy` in src/models/catalog.js).
    etsy: "",
  },

  // World Drive Build: lay out a construction site on a 3D map. The 3D models
  // page sends people there for construction equipment and site layouts.
  worldDriveBuildUrl: "https://worlddrive.app/build",
};

// Prices shown in the "Services & pricing" section. All CAD, before tax.
// DRAFT numbers -- adjust to taste; the page reads straight from here.
export const pricing = {
  services: [
    {
      key: "print",
      title: "Print from your file",
      price: "from $10",
      unit: "per order",
      body: "You have an STL, 3MF or a MakerWorld / Printables link. I check it, pick settings and print it, in one colour or up to four.",
      includes: ["Most small parts land between $10 and $40", "Up to four colours in one print: black and white free, +$1 for each other in PLA", "Free reprint if it's not right"],
    },
    {
      key: "design",
      title: "Custom design",
      price: "$30",
      unit: "per design",
      body: "No model? Send photos, measurements or the broken part and I'll model it in CAD. One flat price, simple or complex. Printing is priced separately.",
      includes: ["One test print and one round of fit tweaks", "You keep the file", "Extra revisions $65/hr"],
      featured: true,
    },
    {
      key: "batch",
      title: "Small batches",
      price: "10–20% off",
      unit: "per part",
      body: "A handful to a few hundred identical parts, printed consistently. Good for small businesses and short runs.",
      includes: ["10+ copies: 10% off", "50+ copies: 20% off", "Larger runs quoted individually"],
    },
  ],

  extras: [
    "Rush (under 48 h): +50%",
    "Local pickup in Vancouver, Burnaby or South Surrey: free",
    "Shipping: at cost",
  ],
};

// Text and images customers add to an uploaded model in the quote form
// (src/personalise/). A preview only: I set it up in the slicer. `filaments`
// are the colours offered for the part and for Colour items; `hex` is how it
// looks on screen. One part can use at most `maxColours` (the AMS limit), and
// items smaller than the 0.4 mm nozzle can manage get a warning.
export const personalise = {
  filaments: [
    { key: "black", name: "Black", hex: "#1a1a1a" },
    { key: "white", name: "White", hex: "#f5f5f4" },
    { key: "grey", name: "Grey", hex: "#9ca3af" },
    { key: "red", name: "Red", hex: "#dc2626" },
    { key: "orange", name: "Orange", hex: "#ff5b1f" },
    { key: "yellow", name: "Yellow", hex: "#facc15" },
    { key: "green", name: "Green", hex: "#16a34a" },
    { key: "blue", name: "Blue", hex: "#2563eb" },
  ],
  // More colours the quote form offers (src/colours/), on top of the ones
  // above. Not promised as in stock: some may need ordering in.
  moreFilaments: [
    { key: "charcoal", name: "Charcoal", hex: "#43474d" },
    { key: "silver", name: "Silver", hex: "#c3c8cf" },
    { key: "ivory", name: "Ivory", hex: "#f3ead3" },
    { key: "beige", name: "Beige", hex: "#d9c3a0" },
    { key: "brown", name: "Brown", hex: "#7a4a2b" },
    { key: "gold", name: "Gold", hex: "#cfa22f" },
    { key: "burgundy", name: "Burgundy", hex: "#7f1d2d" },
    { key: "coral", name: "Coral", hex: "#fb7a6a" },
    { key: "pink", name: "Pink", hex: "#f9a8c9" },
    { key: "magenta", name: "Magenta", hex: "#d6248f" },
    { key: "purple", name: "Purple", hex: "#7c3aed" },
    { key: "lavender", name: "Lavender", hex: "#bda9ee" },
    { key: "navy", name: "Navy", hex: "#1e2f5c" },
    { key: "light-blue", name: "Light blue", hex: "#7cc4f5" },
    { key: "teal", name: "Teal", hex: "#0f8b8d" },
    { key: "mint", name: "Mint", hex: "#a5e3c4" },
    { key: "lime", name: "Lime", hex: "#a3d92b" },
    { key: "dark-green", name: "Dark green", hex: "#1f5a3a" },
    { key: "glow", name: "Glow green", hex: "#d3f5a6" },
  ],
  other: { key: "other", name: "Other (tell me)", hex: "#c4b5fd" },
  maxColours: 4,
  minTextMm: 4, // text shorter than this may not print cleanly
  minDetailMm: 0.8, // two nozzle widths
  defaultPartColour: "white",
};

// Finishes and grades within each material, shown on the home page's
// Materials section and known to the price chat. Customer-facing claims:
// keep this to what you can actually print. Each variety costs the same as
// the plain filament; specialty ones may need ordering in.
//   { name, varieties: [{ name, note, swatch? }] }  swatch: CSS background
export const filamentTypes = [
  {
    name: "PLA",
    varieties: [
      { name: "Matte", note: "soft, no-shine look that hides layer lines", swatch: "#4b5563" },
      { name: "Silk", note: "shiny, satin-metal sheen", swatch: "linear-gradient(135deg,#fde68a,#b45309 45%,#fef3c7 60%,#92400e)" },
      { name: "Dual-colour silk", note: "two colours twisted together that shift as it turns", swatch: "linear-gradient(135deg,#7c3aed 0 50%,#f59e0b 50% 100%)" },
      { name: "Glow in the dark", note: "charges in light, glows green in the dark", swatch: "radial-gradient(circle,#d9f99d,#84cc16 60%,#3f6212)" },
      { name: "Marble", note: "stone-look speckle", swatch: "radial-gradient(circle at 30% 30%,#1f2937 0 6%,transparent 7%),radial-gradient(circle at 70% 60%,#6b7280 0 5%,transparent 6%),#e7e5e4" },
      { name: "Translucent", note: "lets light through, good for lamps and signs", swatch: "linear-gradient(135deg,rgba(56,189,248,.35),rgba(14,165,233,.75))" },
    ],
  },
  {
    name: "PETG",
    varieties: [
      { name: "Glossy", note: "the standard: tough and water resistant", swatch: "linear-gradient(135deg,#1d4ed8,#60a5fa 55%,#1e3a8a)" },
      { name: "Matte", note: "same toughness with a flat finish", swatch: "#374151" },
      { name: "Translucent", note: "clear and tinted, for covers, diffusers and light pipes", swatch: "linear-gradient(135deg,rgba(244,63,94,.3),rgba(225,29,72,.7))" },
    ],
  },
  {
    name: "TPU",
    varieties: [
      { name: "95A, firm flex", note: "phone cases, bumpers, feet", swatch: "#111827" },
      { name: "90A, medium", note: "straps, hinges, cable guides", swatch: "#475569" },
      { name: "85A, soft", note: "grips, gaskets, squishy parts", swatch: "#94a3b8" },
    ],
  },
];

// Instant estimate shown when someone drops an STL or 3MF in the quote form.
// It's a ballpark only: every request still lands in the admin panel for you
// to review and price. DRAFT numbers -- tune them against a few real slices.
export const estimate = {
  // Per material: density (g/cm³), what you charge per gram of filament, and
  // perColour: $ per order for each colour that isn't black or white, however
  // many copies or files (src/lib/colourPrice.js). That's added on top of
  // everything, the minimum included, and never discounted.
  materials: {
    PLA: { density: 1.24, perGram: 0.08, perColour: 1 },
    PETG: { density: 1.27, perGram: 0.09, perColour: 2 },
    TPU: { density: 1.21, perGram: 0.15, perColour: 5 },
  },
  defaultMaterial: "PLA",
  // Roughly how many grams per hour the printer lays down at each quality.
  // Keys match the Quality options in the quote form ("" = not sure).
  gramsPerHour: {
    "": 28,
    "Draft 0.28mm": 40,
    "Standard 0.20mm": 28,
    "Fine 0.12mm": 16,
    "Extra fine 0.08mm": 10,
    // Varies with the model; somewhere between standard and fine on average.
    Adaptive: 22,
  },
  machinePerHour: 3, // $ per hour of print time
  setupPerPart: 5, // $ per distinct file: checking, slicing, plate removal
  orderMinimum: 10, // $ -- matches "from $10" in Services
  // Slicer assumptions: solid skin this thick (mm) plus this infill inside,
  // plus a bit extra for supports and purge.
  wallMm: 0.9,
  infill: 0.15,
  waste: 1.1,
  // Range shown to the customer around the middle estimate.
  low: 0.8,
  high: 1.25,
  // Same breaks as the Small batches card.
  bulk: [
    { min: 50, off: 0.2 },
    { min: 10, off: 0.1 },
  ],
  // Snapmaker U1 build volume (270 mm cube; the Bambu's is 256). Bigger
  // parts are flagged.
  maxSizeMm: 270,
  // The firm price, once the real slicer (slicer/) has been over the files.
  // Same rates as above on the sliced grams and hours.
  firm: {
    maxTotal: 200, // $ -- bigger orders stay an estimate until you've looked
    // Outside this many times the estimate, it stays an estimate too.
    farLow: 0.4,
    farHigh: 2.5,
  },
};

// Shipping on quote requests (src/lib/quoteShipping.js): a guide price and
// time on the form, from the model's size or the customer's rough one. Never
// binding; the real price goes in the quote. Prices are Canada Post's
// consumer prices (canadapost.ca/prices, effective September 7, 2026), before
// tax. Zones and days in the mail are the stickers' (stickers.shipping,
// stickers.delivery).
export const quoteShipping = {
  // Around the parts in their envelope or box (mm each side), and what the
  // packaging weighs (g).
  packing: { padMm: 10, envelopeGrams: 25, boxGrams: 180 },
  // Untracked, flat in a padded envelope (Oversized Lettermail): the most it
  // can measure (mm, packed) and weigh (g), and the stamp price up to each weight.
  envelope: {
    maxMm: [380, 270, 20],
    maxGrams: 500,
    rates: [[100, 2.61], [200, 4.29], [300, 5.98], [400, 6.85], [500, 7.36]],
    daysLike: "lettermail",
  },
  // Tracked, cheapest for small boxes: Regular Parcel. Billed on the actual
  // weight or the size weight (cm³ / divisor, in kg), whichever is more.
  // Its price depends on a rate code for the two postal codes, which Canada
  // Post doesn't publish, so the form shows the lowest and highest price
  // across all rate codes for each weight: [up to g, low $, high $]. `days`
  // is a rough guide to business days in the mail, by stickers.shipping zone.
  regular: {
    divisor: 6000,
    rates: [
      [500, 11.24, 16.23], [750, 11.49, 17.12], [1000, 12.41, 18.92],
      [1500, 12.5, 19.75], [2000, 12.62, 19.89], [2500, 12.81, 21.01],
      [3000, 12.99, 21.42], [3500, 13.25, 22.23], [4000, 13.43, 22.99],
      [4500, 13.61, 23.74], [5000, 13.98, 24.73],
    ],
    days: { local: [2, 3], bc: [2, 4], prairies: [3, 6], central: [5, 8], atlantic: [6, 9], north: [8, 12] },
  },
  // Tracked: Canada Post flat rate boxes, one price anywhere in Canada, up to
  // 5 kg. The parts go in the smallest box they fit (inside size, mm).
  boxes: {
    sizes: [
      { key: "xs", name: "extra small", mm: [241, 165, 89], price: 18.99 },
      { key: "s", name: "small", mm: [350, 260, 50], price: 21.99 },
      { key: "m", name: "medium", mm: [390, 260, 120], price: 24.99 },
      { key: "l", name: "large", mm: [400, 300, 190], price: 32.99 },
    ],
    maxGrams: 5000,
    daysLike: "tracked",
  },
  // Without a model: how solid a print is, roughly, to guess its weight from
  // its size (walls and infill, by volume of its bounding box).
  solidGuess: 0.25,
};

// Customer reviews. The section (and its nav link) stays hidden until there's at
// least one review or one link. Copy reviews word-for-word from where they were left
// and only post ones you have permission to share -- first name + initial is plenty.
export const reviews = {
  // Your Facebook Marketplace seller profile (Marketplace → your profile → Share → Copy link).
  marketplaceUrl: "",
  // Your Google Business Profile, where people read your reviews: search "Print Yours"
  // on Google Maps, open the listing, Share → Copy link.
  googleUrl: "https://g.page/r/Cfy-tqRciC8XEBM",
  // The "write a review" link that opens the Google star-rating box straight away:
  // Google Business Profile → "Ask for reviews" (or "Get more reviews") → copy the link.
  // Also served at printyours.ca/review, a short link for receipts, cards and QR codes.
  googleReviewUrl: "https://g.page/r/Cfy-tqRciC8XEBM/review",
  items: [
    // Copied from Google reviews (Dec 8 2026; "…" marks a cut). Add new ones at the top.
    { name: "Michael P.", rating: 5, text: "Quick, helpful, flexible, good detail quality, and very good rates. Would recommend for hobbyists.", source: "Google" },
    { name: "Alwin M.", rating: 5, text: "Had three custom media keycaps 3D-printed from my own STL files for my FiiO KB1K. The seller was friendly, accommodating, and reasonably priced. The finished keycaps turned out great, especially with the RGB lighting! … Would definitely recommend him for custom 3D-printing projects!", source: "Google" },
    // { name: "Sarah K.", rating: 5, text: "Printed a replacement dishwasher clip in two days. Fits perfectly.", source: "Facebook Marketplace" },
  ],
};

// The sticker shop (/stickers). Thermal printing on a Nelko PL70E-BT: one
// ink, black, on whatever label stock is loaded. DRAFT numbers -- adjust to taste.
export const stickers = {
  // Die-cut label stock for the Nelko PL70E-BT, from the in-shop Sticker
  // Printer app's size list (TTVV-7/Stickers). `code` is the printer's
  // PageSize; `crop` is the shape a round label starts with.
  sizes: [
    // Every `code` must be a page size the printer offers (the Sticker Printer
    // app's SIZES list, from the PL70e's PPD), or it can't be printed. The 3"
    // round shares w216h216 with the 3" square.
    { key: "round-2in", group: "Round", name: '2" round', w: 50.8, h: 50.8, code: "w144h144", crop: "circle" },
    { key: "round-3in", group: "Round", name: '3" round', w: 76.2, h: 76.2, code: "w216h216", crop: "circle" },
    { key: "sq-50", group: "Square", name: "50 × 50 mm", w: 50, h: 50, code: "w141h141" },
    { key: "sq-2in", group: "Square", name: '2" square', w: 50.8, h: 50.8, code: "w144h144" },
    { key: "sq-53", group: "Square", name: "53 × 53 mm", w: 53, h: 53, code: "w150h150" },
    { key: "sq-3in", group: "Square", name: '3" square', w: 76.2, h: 76.2, code: "w216h216" },
    { key: "sq-4in", group: "Square", name: '4" square', w: 101.6, h: 101.6, code: "w288h288" },
    { key: "40x30", group: "Small", name: "40 × 30 mm", w: 40, h: 30, code: "w113h85" },
    { key: "50x30", group: "Small", name: "50 × 30 mm", w: 50, h: 30, code: "w141h85" },
    { key: "50x40", group: "Small", name: "50 × 40 mm", w: 50, h: 40, code: "w141h113" },
    { key: "60x40", group: "Small", name: "60 × 40 mm", w: 60, h: 40, code: "w170h113" },
    { key: "70x50", group: "Small", name: "70 × 50 mm", w: 70, h: 50, code: "w198h141" },
    { key: "2x4in", group: "Large", name: '2" × 4"', w: 50.8, h: 101.6, code: "w144h288" },
    { key: "4x2in", group: "Large", name: '4" × 2"', w: 101.6, h: 50.8, code: "w288h144" },
    { key: "4x3in", group: "Large", name: '4" × 3"', w: 101.6, h: 76.2, code: "w288h216" },
    { key: "3x4in", group: "Large", name: '3" × 4.4"', w: 75, h: 112, code: "w212h317" },
  ],
  // Label stock on hand, by finish. Each finish has its colours; `hex` is how
  // it looks on screen. A finish with one colour shows no colour choice.
  // `sizes` limits a colour to the label sizes it's sold in: size keys or
  // whole groups ("Round", "Small"). No `sizes` = every size. Kept
  // conservative: white is everywhere; colours and chrome only where rolls
  // are easy to find. Widen as you stock more.
  finishes: [
    {
      key: "matte",
      name: "Matte",
      body: "Plain paper label. No glare, easy to write on.",
      colours: [
        { key: "white", name: "White", hex: "#f7f6f2" },
        { key: "yellow", name: "Yellow", hex: "#f7d84a", sizes: ["Round", "Small"] },
        { key: "pink", name: "Pink", hex: "#f4a7c0", sizes: ["Round", "Small"] },
        { key: "orange", name: "Orange", hex: "#f59a4a", sizes: ["Round", "Small"] },
        { key: "green", name: "Green", hex: "#9ed49a", sizes: ["Round", "Small"] },
        { key: "blue", name: "Blue", hex: "#8fc3ea", sizes: ["Round", "Small"] },
      ],
    },
    {
      key: "chrome",
      name: "Chrome silver",
      body: "Mirror-shiny metallic label.",
      colours: [{ key: "silver", name: "Silver", hex: "#e6e9ed", sizes: ["round-2in"] }],
    },
  ],
  // Offered at checkout, in CAD. `freeOver` waives it on bigger orders.
  // `days` is business days in the mail to each `shipping.zones` zone, for the
  // arrival estimate. `limit` is the most an order can weigh (g) and how thick
  // its envelope can be (mm) to go that way; bigger orders can't pick it.
  delivery: [
    // `pickup` marks a free pickup (no address needed): its site.pickupSpots key.
    { key: "pickup", name: "Pickup in Vancouver", amount: 0, pickup: "vancouver", body: "Free, in Mount Pleasant. You'll get an email when it's ready." },
    { key: "pickup-burnaby", name: "Pickup in Burnaby", amount: 0, pickup: "burnaby", body: "Free, near BCIT / Deer Lake. You'll get an email when it's ready." },
    { key: "pickup-south-surrey", name: "Pickup in South Surrey", amount: 0, pickup: "south-surrey", body: "Free. You'll get an email when it's ready." },
    {
      key: "lettermail",
      name: "Lettermail, untracked",
      amount: 2.5,
      freeOver: 25,
      body: "Flat in an envelope. Free on orders over $25.",
      limit: { grams: 50, mm: 5 },
      days: { local: [2, 3], bc: [2, 4], prairies: [3, 5], central: [4, 6], atlantic: [4, 7], north: [6, 10] },
    },
    {
      key: "tracked",
      name: "Tracked mail",
      amount: 12,
      body: "Canada Post with a tracking number.",
      days: { local: [1, 2], bc: [1, 3], prairies: [2, 4], central: [3, 5], atlantic: [3, 6], north: [4, 8] },
    },
  ],
  // Delivery estimates (src/stickers/shipping.js), in the cart and at checkout.
  shipping: {
    // Business days to print an order before it's posted or ready for pickup.
    printDays: [1, 2],
    // Where a postal code is, by how it starts. The first match wins.
    zones: [
      { key: "local", name: "Lower Mainland", starts: ["V3", "V4", "V5", "V6", "V7"] },
      { key: "bc", name: "BC", starts: ["V"] },
      { key: "prairies", name: "the Prairies", starts: ["T", "S", "R"] },
      { key: "central", name: "Ontario and Quebec", starts: ["K", "L", "M", "N", "P", "G", "H", "J"] },
      { key: "atlantic", name: "Atlantic Canada", starts: ["A", "B", "C", "E"] },
      { key: "north", name: "the North", starts: ["X", "Y"] },
    ],
    // Rough weights, to tell when an order outgrows an envelope. Tune them
    // after weighing a real order. Per square cm of sticker on its backing:
    label: { gPerSqCm: 0.017, mm: 0.15 }, // thermal label
    vinyl: { gPerSqCm: 0.025, mm: 0.25 }, // full-colour vinyl
    // The envelope with a card to keep it flat, and how much sticker lies
    // flat in it per layer.
    envelope: { grams: 10, mm: 1.5, sqCm: 300 },
  },
  // Price per sticker = max(minEach, square inches x perSqIn), then the
  // biggest quantity break that applies.
  pricing: {
    perSqIn: 0.15,
    minEach: 0.5,
    chromeExtra: 0.1, // per sticker
    breaks: [
      { qty: 25, off: 0.15 },
      { qty: 100, off: 0.3 },
    ],
  },
  // Full-colour, custom-cut stickers: printed on the inkjet and cut on the
  // Cricut with Print Then Cut. DRAFT prices -- tune once you've made a few.
  colour: {
    // false: the tab shows "Coming soon" and lets people design and preview,
    // but nothing can be added to the cart or checked out (the server refuses
    // colour items too). Set to true to start taking orders.
    available: false,
    // Print Then Cut's largest printable area on letter paper (mm), and the
    // smallest sticker worth cutting. Either orientation fits.
    maxMm: [171, 235],
    minMm: 25,
    finishes: [
      { key: "gloss", name: "Gloss vinyl", body: "Bright, shiny colours. Water resistant." },
      { key: "matte", name: "Matte vinyl", body: "Soft look, no glare. Water resistant." },
    ],
    // Per sticker = max(minEach, square inches x perSqIn), then the biggest
    // quantity break that applies.
    pricing: {
      perSqIn: 0.35,
      minEach: 1.25,
      breaks: [
        { qty: 10, off: 0.1 },
        { qty: 25, off: 0.2 },
        { qty: 50, off: 0.3 },
      ],
    },
  },
  // Full-colour bike stickers on the Bike tab: a name with a flag, or a
  // ride's route from addresses, shown on a real bike model. Printed and cut
  // like the full-colour stickers. false: "Coming soon", design and preview
  // only, no ordering.
  bikeColour: {
    available: false,
  },
};

// The Gridfinity line at /gridfinity/: set prices (CAD, before tax) for
// baseplates, drawer spacers and bins, in PLA, any colours (up to four a
// part at the same price). Dec 2026: Tom asked for prices lower than the first
// proposal; these are close to the quote form's own rates, awaiting his OK.
// The order minimum (estimate.orderMinimum) still applies.
export const gridfinity = {
  // One baseplate cell (42 mm); a plate is up to 6 x 6 cells (252 mm) so it
  // fits the 270 mm bed. Bigger drawers get several plates side by side.
  perCell: 0.5,
  maxCells: 6,
  // One spacer, any width, up to 250 mm long.
  spacer: 2,
  spacerMaxMm: 250,
  heights: [
    { units: 3, label: "3u", mm: 21, note: "Shallow: bits, screws, SD cards" },
    { units: 6, label: "6u", mm: 42, note: "Standard: tools, cables, batteries" },
    { units: 9, label: "9u", mm: 63, note: "Deep: spray cans, tall tools" },
  ],
  // Bins by footprint (cells wide x deep), a price per height above: about
  // the quote form's own rate for each bin, rounded to 50 cents.
  bins: [
    { x: 1, y: 1, prices: [3, 4, 5] },
    { x: 1, y: 2, prices: [4.5, 6.5, 8.5] },
    { x: 1, y: 3, prices: [6, 9, 11.5] },
    { x: 2, y: 2, prices: [7, 10, 12.5] },
    { x: 2, y: 3, prices: [10, 13, 16.5] },
    { x: 2, y: 4, prices: [12.5, 16.5, 20.5] },
    { x: 3, y: 3, prices: [13.5, 17.5, 21.5] },
    { x: 4, y: 4, prices: [22, 27.5, 33] },
  ],
  // A design inlaid in a second colour on the bin's inside floor or its
  // underside, at no extra cost (multi-colour is the same price).
  designs: [
    { key: "none", label: "No design" },
    { key: "label", label: "A word or label (e.g. SCREWS, M3, a name)" },
    { key: "icon", label: "An icon of what goes in it (screw, battery, bit...)" },
    { key: "pattern", label: "A pattern (hex, grid, waves)" },
    { key: "logo", label: "Your logo or artwork (send it with the request)" },
  ],
  designPlaces: ["Inside floor", "Underside", "Both"],
  // At no extra cost on any bin.
  included: [
    "Dividers: up to 8 compartments each way",
    "Magnet holes in the feet (6 × 2 mm magnets, yours or ours)",
    "Up to four colours, e.g. a coloured lip or one colour per drawer",
    "A design inlaid inside or underneath: a label, an icon, a pattern or your logo",
    "A stacking lip, so bins stack",
  ],
  magnetsFitted: 0.25, // $ per magnet, glued in
};

// The World Drive magnets at /magnets/ (CAD each, before tax). Dec 2026:
// proposals, awaiting Tom's OK. Tiers count every piece in the order.
export const magnets = {
  magnet: [{ from: 1, price: 9 }, { from: 3, price: 8 }, { from: 10, price: 7 }],
  coaster: [{ from: 1, price: 14 }, { from: 4, price: 12 }],
};
