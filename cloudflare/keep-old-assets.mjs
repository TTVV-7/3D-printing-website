// A page that was open before a deploy still asks for the code files it was
// built with, and a deploy replaces them all: on Dec 26, 2026 that left the
// quote form spinning forever. So each build brings along the live site's
// files from the last few days. /asset-list.json says which files a build
// has, and when each was last part of the current site.
//
// Only runs in Cloudflare's own builds (or with KEEP_OLD_ASSETS=1). Whatever
// goes wrong here, the build carries on without the old files.
import { readdir, writeFile } from "node:fs/promises";
import { site } from "../site.config.js";

const KEEP_MS = 7 * 24 * 3600e3;
const MAX_KEPT = 4000; // Cloudflare allows 20,000 files in all
const NAME = /^[\w.-]+-[\w-]{8}\.(js|css|wasm)$/;

const dist = new URL("../dist/", import.meta.url);
const now = new Date().toISOString();
const current = (await readdir(new URL("assets/", dist))).filter((n) => NAME.test(n));
const list = Object.fromEntries(current.map((n) => [n, now]));

const get = (path) => fetch(new URL(path, site.url), { signal: AbortSignal.timeout(15_000), cache: "no-store" });

if (process.env.WORKERS_CI || process.env.KEEP_OLD_ASSETS) {
  try {
    const res = await get("/asset-list.json");
    if (!res.ok) throw new Error(`no list on the live site (${res.status})`);
    const old = Object.entries(await res.json())
      .filter(([n, last]) => NAME.test(n) && !list[n] && Date.now() - Date.parse(last) < KEEP_MS)
      .sort((a, b) => (a[1] < b[1] ? 1 : -1))
      .slice(0, MAX_KEPT);
    let kept = 0;
    await Promise.all(
      Array.from({ length: 12 }, async () => {
        for (let next = old.shift(); next; next = old.shift()) {
          const [name, last] = next;
          try {
            const file = await get(`/assets/${name}`);
            if (!file.ok || /text\/html/.test(file.headers.get("content-type") ?? "")) continue;
            await writeFile(new URL(`assets/${name}`, dist), Buffer.from(await file.arrayBuffer()));
            list[name] = last;
            kept++;
          } catch (err) {
            console.warn(`left out ${name}: ${err.message}`);
          }
        }
      }),
    );
    console.log(`kept ${kept} files from earlier builds`);
  } catch (err) {
    console.warn(`no files kept from earlier builds: ${err.message}`);
  }
}
await writeFile(new URL("asset-list.json", dist), JSON.stringify(list));
