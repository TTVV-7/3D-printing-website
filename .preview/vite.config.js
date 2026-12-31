import react from "@vitejs/plugin-react";
import tailwind from "tailwindcss"; import autoprefixer from "autoprefixer"; import tw from "../tailwind.config.js";
import { fileURLToPath } from "node:url";
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
// The preview isn't served from the root of a domain, so /work/x becomes ./work/x.
const relative = { name: "relative", enforce: "pre", transform: (code, id) => (id.includes("/src/") ? code.replace(/(["'`])\/(work|topo|designer)\/(?=[^"'`]*\.(webp|bin|jpg|png|mp4))/g, "$1./$2/") : null) };
const noPrices = { name: "no-shipping-prices", enforce: "pre", transform(code, id) {
  const swap = (pairs) => pairs.reduce((c, [a, b]) => { if (!c.includes(a)) throw new Error("not found: " + a); return c.replace(a, b); }, code);
  if (id.endsWith("/site.config.js")) return swap([["Shipping: $15 flat for small parcels", "Shipping across Canada: quoted with your price"]]);
  // YouTube's pictures can't load in the preview.
  if (id.endsWith("/src/shorts.js")) return swap([["`https://i.ytimg.com/vi/${id}/oar2.jpg`", '"data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="']]);
  // The preview's own addresses (main.jsx) in place of the browser's.
  if (id.endsWith("/models/ModelsPage.jsx")) return swap([
    ['location.href = "/#quote"', 'window.__go("/#quote")'],
    ["location.pathname.replace", "window.__at.pathname.replace"], ["location.pathname !== pathOf(m)", "window.__at.pathname !== pathOf(m)"],
    ['history.pushState(null, "", pathOf(m))', "window.__push(pathOf(m))"], ["URLSearchParams(location.search)", "URLSearchParams(window.__at.search)"],
    ['addEventListener("popstate"', 'addEventListener("preview:pop"'], ['p.startsWith("/")', "/^\\.?\\//.test(p)"],
  ]);
  if (id.endsWith("/components/Delivery.jsx")) return swap([["const { kind, price } = shippingPrice(items, grams, estimate.order.low);", 'const kind = "quote", price = null;'], ["${cfg.flat} flat for small parcels</span>", "Quoted with your price</span>"], ["This is more than a small parcel, so I'll quote shipping when I reply.", "I'll quote shipping when I reply."], [/: delivery\.kind === "free"[\s\S]*?Bigger ones are quoted\.`\}/.exec(code)[0], ': "I\'ll quote shipping when I reply."}']]);
} };
const cf = (f) => at(`../cloudflare/client/${f}`);
export default {
  root: at("."), base: "./", publicDir: false, plugins: [relative, noPrices, react()], assetsInclude: ["**/*.stl"],
  resolve: { alias: [{ find: /^@vercel\/analytics(\/react)?$/, replacement: cf("analytics.js") }, { find: /^@vercel\/blob\/client$/, replacement: cf("blob-upload.js") }] },
  define: { "import.meta.env.VITE_FIRM_PRICE": '"1"', "import.meta.env.VITE_ACCOUNTS": '"1"' },
  css: { postcss: { plugins: [tailwind({ ...tw, content: [at("../src/**/*.{js,jsx}"), at("./*.jsx")] }), autoprefixer()] } },
  build: { outDir: process.env.OUT, emptyOutDir: true, assetsInlineLimit: 0 },
};
