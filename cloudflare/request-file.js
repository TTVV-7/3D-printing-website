// GET /api/sticker-file?p=requests/... on Cloudflare: a quote's attachment,
// streamed from R2. api/sticker-file.js reads the whole file into memory first,
// which is fine for sticker art but not for a 90 MB model; it still serves
// everything else. Same paths and headers.
import { QUOTE_EXTENSIONS } from "../api/quote-upload.js";
import stickerFile from "../api/sticker-file.js";
import { toNode } from "./node-adapter.js";

const QUOTE = /^requests\/[\w-]{1,40}\/[^/\\]{1,140}$/;
const MODELS = [".stl", ".3mf", ".obj", ".step", ".stp", ".gcode", ".zip"];
const other = toNode(stickerFile);

export default async function requestFile(request, env, ctx) {
  const p = new URL(request.url).searchParams.get("p") || "";
  const ext = p.slice(p.lastIndexOf(".")).toLowerCase();
  if (request.method !== "GET" || !QUOTE.test(p) || !MODELS.includes(ext) || !QUOTE_EXTENSIONS.includes(ext)) return other(request, env, ctx);
  const file = await env.UPLOADS.get(p);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(file.body, {
    headers: {
      "content-type": "application/octet-stream",
      "content-length": String(file.size),
      "content-disposition": `attachment; filename="${p.split("/").pop().replace(/[^\w.-]/g, "_")}"`,
      "cache-control": "private, max-age=86400",
    },
  });
}
