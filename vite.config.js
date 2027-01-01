import { fileURLToPath } from "node:url";
import { AREAS, areaKeys, areaPath, faqFor, spotFor } from "./src/area/areas.js";
import { contentPages, hubs } from "./src/content/pages.js";
import { shippingWords } from "./src/lib/quoteShipping.js";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import { site, reviews, pricing, stickers, gridfinity } from "./site.config.js";
import { FAQ as gridfinityFaq } from "./src/gridfinity/faq.js";
import { models } from "./src/models/catalog.js";
import { priceLabel } from "./src/models/profile.js";

// Quote requests, uploads and portfolio data are served by the existing store
// backend (filament-shopping). In production vercel.json proxies /api there;
// this does the same for `npm run dev`.
const API_ORIGIN = "https://thomasverigin.ca";
const API_PREFIX = "/3Dprintingstore";

// `npm run build:cf` sets CF_BUILD for the Cloudflare deployment: the browser
// gets Cloudflare stand-ins for Vercel's Blob upload client and analytics
// (see cloudflare/client/). The Vercel build is unaffected.
const cloudflare = Boolean(process.env.CF_BUILD);
const cfClient = (file) => fileURLToPath(new URL(`./cloudflare/client/${file}`, import.meta.url));
const cloudflareAliases = cloudflare
  ? [
      { find: /^@vercel\/blob\/client$/, replacement: cfClient("blob-upload.js") },
      { find: /^@vercel\/analytics(\/react)?$/, replacement: cfClient("analytics.js") },
      { find: /^@vercel\/speed-insights\/react$/, replacement: cfClient("analytics.js") },
    ]
  : [];

const url = site.url.replace(/\/$/, "");
const sameAs = [...Object.values(site.social), reviews.googleUrl].filter(Boolean);

const structuredData = [
  {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${url}/#business`,
    name: site.name,
    description: site.description,
    url,
    image: `${url}/og-image.jpg`,
    logo: `${url}/logo.png`,
    ...(site.email && { email: site.email }),
    address: {
      "@type": "PostalAddress",
      addressLocality: site.city,
      addressRegion: site.region,
      addressCountry: site.country,
    },
    areaServed: [
      { "@type": "City", name: "Vancouver" },
      { "@type": "City", name: "Burnaby" },
      { "@type": "AdministrativeArea", name: "Metro Vancouver" },
      { "@type": "Country", name: "Canada" },
    ],
    knowsAbout: ["3D printing", "Rapid prototyping", "Replacement parts", "FDM printing", "CAD design", "Custom stickers"],
    ...(sameAs.length && { sameAs }),
    priceRange: "$$",
    // The "Services & pricing" cards, so Google can show what's offered and
    // from what price. A price is only given where the card states one.
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "3D printing services",
      itemListElement: pricing.services.map((s) => {
        const from = /^(from )?\$(\d+(?:\.\d+)?)$/.exec(s.price);
        return {
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: s.title, description: s.body },
          ...(from && {
            priceSpecification: {
              "@type": "PriceSpecification",
              priceCurrency: "CAD",
              ...(from[1] ? { minPrice: Number(from[2]) } : { price: Number(from[2]) }),
            },
          }),
        };
      }),
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${url}/#website`,
    name: site.name,
    url: `${url}/`,
    publisher: { "@id": `${url}/#business` },
  },
];

// The most one sticker of this size can cost: one alone, chrome only where
// chrome is sold in that size (src/stickers/pricing.js has the same rules).
function stickerTopPrice(z) {
  const sold = (c) => !c.sizes || c.sizes.includes(z.key) || c.sizes.includes(z.group);
  const chrome = stickers.finishes.some((f) => f.key === "chrome" && f.colours.some(sold));
  const { perSqIn, minEach, chromeExtra } = stickers.pricing;
  return Math.max(minEach, (z.w / 25.4) * (z.h / 25.4) * perSqIn) + (chrome ? chromeExtra : 0);
}

// Home > page, for the pages under it.
const breadcrumbs = (name, path) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: site.name, item: `${url}/` },
    { "@type": "ListItem", position: 2, name, item: `${url}${path}` },
  ],
});

// A pickup-area page: the service there, its questions, and where it sits.
function areaData(key) {
  const a = AREAS[key];
  const spot = spotFor(key);
  const page = `${url}${areaPath(key)}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: a.h1,
      serviceType: "3D printing",
      description: a.description,
      url: page,
      provider: { "@id": `${url}/#business` },
      areaServed: { "@type": "Place", name: `${spot.name}, BC` },
      availableChannel: { "@type": "ServiceChannel", serviceUrl: `${url}/#quote` },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqFor(key).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbs(a.h1, areaPath(key)),
  ];
}

// Search-engine details for each page, by its path. Model pages add their
// own (scripts/model-pages.js).
const pageData = {
  "/index.html": structuredData,
  "/stickers/index.html": [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Custom stickers",
      description:
        "Custom die-cut stickers from your own image or text, thermal printed in Vancouver. Pick a label, size and border and see it to scale before you order.",
      image: `${url}/stickers/sample.png`,
      brand: { "@type": "Brand", name: site.name },
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "CAD",
        lowPrice: Number((stickers.pricing.minEach * (1 - Math.max(...stickers.pricing.breaks.map((b) => b.off)))).toFixed(2)),
        highPrice: Number(Math.max(...stickers.sizes.map(stickerTopPrice)).toFixed(2)),
        offerCount: stickers.sizes.length,
        availability: "https://schema.org/InStock",
        seller: { "@id": `${url}/#business` },
      },
    },
    breadcrumbs("Custom stickers", "/stickers/"),
  ],
  "/bike/index.html": [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: "Bike stickers and 3D-printed bike parts",
      description:
        "Frame name decals, trail stickers and club and team logos, printed in Vancouver with no minimums, plus 3D-printed race plates, mounts and small replacement parts.",
      provider: { "@id": `${url}/#business` },
      areaServed: { "@type": "Country", name: "Canada" },
      url: `${url}/bike/`,
    },
    breadcrumbs("Bike stickers and parts", "/bike/"),
  ],
  "/models/index.html": [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Print Yours shop: 3D printed designs from Vancouver",
      url: `${url}/models/`,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: models
          .filter((m) => m.listed)
          .map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.search || `${m.name} (${m.collection})`, url: `${url}/models/${m.id}/` })),
      },
    },
    breadcrumbs("Shop", "/models/"),
  ],
  "/custom/index.html": [breadcrumbs("Custom 3D printing", "/custom/")],
  "/gridfinity/index.html": [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Gridfinity bins, baseplates and drawer spacers",
      description:
        "3D-printed Gridfinity storage: baseplates and spacers made to fit your drawer, and bins in standard sizes and up to four colours, printed in Vancouver.",
      image: [`${url}/gridfinity/drawer.jpg`, `${url}/gridfinity/exploded.jpg`, `${url}/gridfinity/top.jpg`],
      brand: { "@type": "Brand", name: site.name },
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "CAD",
        lowPrice: Math.min(gridfinity.perCell, ...gridfinity.bins.flatMap((b) => b.prices)),
        highPrice: Math.max(...gridfinity.bins.flatMap((b) => b.prices)),
        offerCount: gridfinity.bins.length * gridfinity.heights.length + 2,
        availability: "https://schema.org/InStock",
        seller: { "@id": `${url}/#business` },
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: gridfinityFaq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbs("Gridfinity", "/gridfinity/"),
  ],
  ...Object.fromEntries(areaKeys.map((k) => [`${areaPath(k)}index.html`, areaData(k)])),
  // The other guide and project pages get theirs in scripts/prerender.js.
  "/guides/index.html": [breadcrumbs(hubs["/guides/"].h1, "/guides/")],
  "/design/index.html": [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: `${site.name} designer`,
      url: `${url}/design/`,
      description:
        "A free parametric 3D modeller in the browser: sketch and extrude parts with an editable feature history, add names in 48 typefaces, dowels, threads, magnet pockets and screw-top jars, then have the design 3D printed in Vancouver.",
      applicationCategory: "DesignApplication",
      featureList: [
        "Parametric feature history: edit any step and the part rebuilds, or roll back to it",
        "Sketch constraints and driving dimensions",
        "Sketch on the bed or any face and extrude; fillets and chamfers",
        "Text in 48 typefaces, raised, engraved or inlaid",
        "Presets for threads, bolts, nuts, dowels, heat-set inserts, magnet pockets and screw-top jars",
        "Up to four colours, by part or by layer height, downloaded as a multi-colour 3MF",
        "Import STL, 3MF and STEP; download STL and 3MF, no account needed",
        "Send the design for a fixed-price 3D printing quote",
      ],
      isAccessibleForFree: true,
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript and WebGL",
      offers: { "@type": "Offer", price: 0, priceCurrency: "CAD" },
      provider: { "@id": `${url}/#business` },
    },
    breadcrumbs("Design your own", "/design/"),
  ],
};
const ldJson = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

// The last commit's date for the sitemap (today if git isn't available).
const lastmod = (() => {
  try {
    return execSync("git log -1 --format=%cs", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
})() || new Date().toISOString().slice(0, 10);

// printyours.ca/llms.txt (https://llmstxt.org): who Print Yours is, what it
// costs and how to order, in plain Markdown for AI assistants and search tools.
const SOCIAL_NAMES = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", linkedin: "LinkedIn", facebook: "Facebook", makerworld: "MakerWorld", snapmaker: "Snapmaker Space", etsy: "Etsy" };
function llmsTxt() {
  const services = pricing.services
    .map((s) => `- **${s.title}** (${s.price} ${s.unit}): ${s.body} ${s.includes.join(". ")}.`)
    .join("\n");
  const shown = models.filter((m) => m.listed);
  const shopHas = shown.map((m) => `${m.name}: ${priceLabel(m)}`);
  const links = [
    reviews.googleUrl && `- [Google reviews](${reviews.googleUrl})`,
    ...Object.entries(site.social || {})
      .filter(([, v]) => v)
      .map(([k, v]) => `- [${SOCIAL_NAMES[k] || k}](${v})`),
  ].filter(Boolean);
  return [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `${site.name} is a small custom 3D printing service based in ${site.city}, ${site.region}, Canada, that ships to every province and territory. ` +
      `Shipping is ${shippingWords}; bigger parcels are quoted. Vancouver and Metro Vancouver also get free local pickup in ${site.pickupSpots.map((p) => (p.area ? `${p.name} (${p.area})` : p.name)).join(", ").replace(/, ([^,]*)$/, " and $1")}.`,
    "",
    ...areaKeys.map((k) => `- [${AREAS[k].h1}](${url}${areaPath(k)}): ${AREAS[k].description}`),
    "",
    ...[["What we make to order", "custom"], ["Shop categories", "shop"], ["Guides", "guides"], ["Projects", "work"]].filter(([, section]) => contentPages.some((p) => p.section === section)).flatMap(([name, section]) => [
      `## ${name}`,
      "",
      ...contentPages.filter((p) => p.section === section).map((p) => `- [${p.h1}](${url}${p.path}): ${p.description}`),
      "",
    ]).slice(0, -1),
    "",
    "## Services and prices (CAD, before tax)",
    "",
    services,
    ...pricing.extras.map((e) => `- ${e}`),
    "",
    "## How to order",
    "",
    `- [Get a free quote](${url}/#quote): upload an STL, 3MF, STEP or OBJ file, paste a MakerWorld or Printables link, or describe the part with photos. Quotes come back within one business day.`,
    `- Email: ${site.email}`,
    "",
    "## Pages",
    "",
    `- [Home](${url}/): the quote form, the shop, recent work, reviews and materials`,
    `- [Custom 3D printing](${url}/custom/): send a file, photo or sketch; past jobs, prices and materials`,
    `- [Custom stickers](${url}/stickers/)`,
    `- [Gridfinity](${url}/gridfinity/): 3D-printed Gridfinity baseplates and spacers made to fit a drawer (enter its size for the grid and price; $${gridfinity.perCell.toFixed(2)} a baseplate cell, $${gridfinity.spacer.toFixed(2)} a spacer), bins in standard sizes from $${gridfinity.bins[0].prices[0]}, up to four colours and a label, icon, pattern or logo inlaid inside or under each bin at no extra cost, and custom bins quoted on request`,
    `- [3D models shop](${url}/models/): our own designs, printed to order. ${shopHas.join("; ")}`,
    `- [Designer](${url}/design/): free parametric CAD in the browser, no account needed. Every step stays in an editable history, so changing one size rebuilds the part. Sketch with constraints and driving dimensions, extrude, fillet and chamfer edges, add names in 48 typefaces, threads, dowels, inserts, magnet pockets, Gridfinity bins and screw-top jars, in up to four colours (by part, painted face or layer height); import STL, 3MF or STEP files, download STL or 3MF, share designs in a public [gallery](${url}/gallery/), or send one for a print quote. A lightweight free alternative to apps like Shapr3D for simple printable parts (no lofts, sweeps or STEP export, and fillets only on straight edges and round rims).`,
    ...(site.designerUrl ? [`- [Classic designer](${site.designerUrl}): light-up signs, NFC fobs and phone cases`] : []),
    ...(links.length ? ["", "## Elsewhere", "", ...links] : []),
    "",
  ].join("\n");
}

// Fills %SITE_*% placeholders in index.html and emits robots.txt + sitemap.xml
// with the right absolute URLs for whichever domain the build targets.

// %AREA_*% in a pickup-area page's HTML (3d-printing/<key>/index.html).
const attr = (v) => v.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
// %PAGE_*% in guides/index.html, the guides list (and, via scripts/prerender.js,
// the template for every guide and project page).
function fillPage(html, path) {
  if (path !== "/guides/index.html") return html;
  const h = hubs["/guides/"];
  return html.replaceAll("%PAGE_TITLE%", attr(h.title)).replaceAll("%PAGE_DESCRIPTION%", attr(h.description)).replaceAll("%PAGE_H1%", attr(h.h1));
}
function fillArea(html, path) {
  const key = /^\/3d-printing\/([\w-]+)\/index\.html$/.exec(path)?.[1];
  if (!key || !AREAS[key]) return html;
  const a = AREAS[key];
  return html
    .replaceAll("%AREA_TITLE%", attr(a.title))
    .replaceAll("%AREA_DESCRIPTION%", attr(a.description))
    .replaceAll("%AREA_H1%", attr(a.h1))
    .replaceAll("%AREA_NAME%", attr(spotFor(key).name));
}

function seo() {
  return {
    name: "site-seo",
    // "pre" so placeholders are filled before Vite parses the URLs in <link> tags.
    transformIndexHtml: {
      order: "pre",
      handler: (html, ctx) => fillPage(fillArea(html, ctx.path), ctx.path)
        .replaceAll("%SITE_URL%", url)
        .replaceAll("%SITE_TITLE%", `${site.tagline} | ${site.name}`)
        .replaceAll("%SITE_DESCRIPTION%", site.description)
        .replaceAll("%SITE_EMAIL%", site.email)
        .replace(
          "<!--SITE_VERIFICATION-->",
          site.googleSiteVerification
            ? `<meta name="google-site-verification" content="${site.googleSiteVerification}" />`
            : "",
        )
        .replace("<!--STRUCTURED_DATA-->", "")
        .replace("</head>", pageData[ctx.path] ? `  ${ldJson(pageData[ctx.path])}\n  </head>` : "</head>"),
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: `User-agent: *\nAllow: /\nAllow: /api/model-file\nDisallow: /api/\nDisallow: /account/\n\nSitemap: ${url}/sitemap.xml\nSitemap: ${url}/gallery/sitemap.xml\n`,
      });
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source:
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          `  <url><loc>${url}/</loc><lastmod>${lastmod}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n` +
          `  <url><loc>${url}/stickers/</loc><lastmod>${lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>\n` +
          `  <url><loc>${url}/custom/</loc><lastmod>${lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>\n` +
          `  <url><loc>${url}/gridfinity/</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n` +
          areaKeys.map((k) => `  <url><loc>${url}${areaPath(k)}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n`).join("") +
          [...Object.keys(hubs), ...contentPages.map((p) => p.path)]
            .map((p) => `  <url><loc>${url}${p}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>${p.split("/").length > 3 ? 0.7 : 0.6}</priority></url>\n`)
            .join("") +
          `  <url><loc>${url}/design/</loc><lastmod>${lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>\n` +
          `  <url><loc>${url}/gallery/</loc><lastmod>${lastmod}</lastmod><changefreq>daily</changefreq><priority>0.7</priority></url>\n` +
          // /bike/ is parked (still served, not listed).
          `  <url><loc>${url}/models/</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>\n` +
          models
            .filter((m) => m.show)
            .map((m) => `  <url><loc>${url}/models/${m.id}/</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>\n`)
            .join("") +
          `</urlset>\n`,
      });
      // llms.txt: a plain summary for AI assistants (ChatGPT sends more visits than
      // Google search does), built from the same config as the page so prices stay in step.
      this.emitFile({ type: "asset", fileName: "llms.txt", source: llmsTxt() });
      // printyours.ca/review: a short link to the Google review box for receipts and QR codes.
      if (reviews.googleReviewUrl) {
        const to = reviews.googleReviewUrl.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
        this.emitFile({
          type: "asset",
          fileName: "review/index.html",
          source:
            `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex">` +
            `<meta http-equiv="refresh" content="0; url=${to}">` +
            `<title>Review ${site.name}</title><a href="${to}">Leave a review for ${site.name} on Google</a>\n`,
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), seo()],
  resolve: { alias: cloudflareAliases },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        stickers: fileURLToPath(new URL("./stickers/index.html", import.meta.url)),
        bike: fileURLToPath(new URL("./bike/index.html", import.meta.url)),
        models: fileURLToPath(new URL("./models/index.html", import.meta.url)),
        account: fileURLToPath(new URL("./account/index.html", import.meta.url)),
        design: fileURLToPath(new URL("./design/index.html", import.meta.url)),
        gallery: fileURLToPath(new URL("./gallery/index.html", import.meta.url)),
        custom: fileURLToPath(new URL("./custom/index.html", import.meta.url)),
        gridfinity: fileURLToPath(new URL("./gridfinity/index.html", import.meta.url)),
        guides: fileURLToPath(new URL("./guides/index.html", import.meta.url)),
        ...Object.fromEntries(areaKeys.map((k) => [`area-${k}`, fileURLToPath(new URL(`./3d-printing/${k}/index.html`, import.meta.url))])),
      },
    },
  },
  // The /design editor's geometry worker imports modules (src/design/kernel/worker.js).
  worker: { format: "es" },
  server: {
    proxy: {
      "/api": {
        target: API_ORIGIN,
        changeOrigin: true,
        rewrite: (p) => API_PREFIX + p,
      },
    },
  },
});
