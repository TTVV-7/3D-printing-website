import react from "@vitejs/plugin-react";
import tailwind from "tailwindcss"; import autoprefixer from "autoprefixer"; import tw from "../tailwind.config.js";
import { fileURLToPath } from "node:url";
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
// The preview isn't served from the root of a domain, so /work/x becomes ./work/x.
const relative = { name: "relative", enforce: "pre", transform: (code, id) => (id.includes("/src/") ? code.replace(/(["'`])\/(work|topo|designer)\/(?=[^"'`]*\.(webp|bin|jpg|png|mp4))/g, "$1./$2/") : null) };
const swaps = { name: "preview-swaps", enforce: "pre", transform(code, id) {
  const swap = (pairs) => pairs.reduce((c, [a, b]) => { if (!c.includes(a)) throw new Error("not found: " + a); return c.replace(a, b); }, code);
  // YouTube's pictures can't load in the preview.
  if (id.endsWith("/src/shorts.js")) return swap([["`https://i.ytimg.com/vi/${id}/oar2.jpg`", '"data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="']]);
  // The preview's own addresses (main.jsx) in place of the browser's.
  if (id.endsWith("/models/ModelsPage.jsx")) return swap([
    ['location.href = "/#quote"', 'window.__go("/#quote")'],
    ["location.pathname.replace", "window.__at.pathname.replace"], ["location.pathname !== pathOf(m)", "window.__at.pathname !== pathOf(m)"],
    ['history.pushState(null, "", pathOf(m))', "window.__push(pathOf(m))"], ["URLSearchParams(location.search)", "URLSearchParams(window.__at.search)"],
    ['addEventListener("popstate"', 'addEventListener("preview:pop"'], ['p.startsWith("/")', "/^\\.?\\//.test(p)"],
  ]);
} };
const cf = (f) => at(`../cloudflare/client/${f}`);
export default {
  root: at("."), base: "./", publicDir: false, plugins: [relative, swaps, react()], assetsInclude: ["**/*.stl"],
  resolve: { alias: [{ find: /^@vercel\/analytics(\/react)?$/, replacement: cf("analytics.js") }, { find: /^@vercel\/blob\/client$/, replacement: cf("blob-upload.js") }] },
  define: { "import.meta.env.VITE_FIRM_PRICE": '"1"', "import.meta.env.VITE_ACCOUNTS": '"1"' },
  css: { postcss: { plugins: [tailwind({ ...tw, content: [at("../src/**/*.{js,jsx}"), at("./*.jsx")] }), autoprefixer()] } },
  build: { outDir: process.env.OUT, emptyOutDir: true, assetsInlineLimit: 0 },
};
