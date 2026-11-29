// Browser check for the personalise editor on the quote form (not part of
// `npm test`). Build the Cloudflare bundle first, without a Turnstile key:
//   CF_BUILD=1 VITE_TURNSTILE_SITE_KEY= npx vite build
// then run: node scripts/personalise-smoke.mjs [screenshot dir]
// Serves dist/ with `vite preview`, attaches a box STL, adds text and a logo,
// checks the colour limit, and submits with every API call stubbed.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const out = process.argv[2] || join(tmpdir(), "personalise-smoke");
mkdirSync(out, { recursive: true });

// A 40 x 20 x 5 mm box as binary STL.
function boxStl([sx, sy, sz]) {
  const v = (x, y, z) => [x * sx, y * sy, z * sz];
  const quads = [
    [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
    [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
  ];
  const tris = quads.flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]]);
  const buf = Buffer.alloc(84 + tris.length * 50);
  buf.writeUInt32LE(tris.length, 80);
  tris.forEach((t, i) => {
    const o = 84 + i * 50 + 12;
    t.forEach((p, k) => v(...p).forEach((n, j) => buf.writeFloatLE(n, o + k * 12 + j * 4)));
  });
  return buf;
}

// A black ring on white, like a simple logo.
function logoPng() {
  const png = new PNG({ width: 200, height: 200 });
  for (let y = 0; y < 200; y++) {
    for (let x = 0; x < 200; x++) {
      const r = Math.hypot(x - 100, y - 100);
      const c = r > 50 && r < 80 ? 0 : 255;
      png.data.set([c, c, c, 255], (y * 200 + x) * 4);
    }
  }
  return PNG.sync.write(png);
}

const stlPath = join(out, "box.stl");
const pngPath = join(out, "ring-logo.png");
writeFileSync(stlPath, boxStl([40, 20, 5]));
writeFileSync(pngPath, logoPng());

const server = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], { stdio: "ignore" });
const fail = (msg) => {
  console.error("FAIL:", msg);
  server.kill();
  process.exit(1);
};

async function run(viewport, label) {
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const uploads = [];
  let entry = null;
  await page.route("**/api/quote-upload**", async (route) => {
    const p = new URL(route.request().url()).searchParams.get("p");
    uploads.push(p);
    await route.fulfill({ json: { pathname: p } });
  });
  await page.route("**/api/print-requests", async (route) => {
    entry = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true, id: entry.id } });
  });
  await page.route(/\/api\/(notify-request|quote-confirm|events|track)/, (route) => route.fulfill({ json: { ok: true } }));

  await page.goto("http://localhost:4173/#quote", { waitUntil: "domcontentloaded" });
  await page.locator('input[type="file"]').first().setInputFiles(stlPath);
  const open = page.getByRole("button", { name: /Add text or image/ });
  await open.waitFor({ timeout: 30000 });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Add text or image" });
  await dialog.waitFor();
  const canvas = dialog.locator("canvas");
  await page.waitForTimeout(1500);
  const box = await canvas.boundingBox();
  const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];

  // Text, placed in the middle, in red.
  await dialog.getByRole("button", { name: "Add text" }).click();
  await dialog.getByLabel("Text", { exact: true }).fill("Freddie");
  await page.mouse.click(...at(0.5, 0.5));
  await dialog.getByRole("radio", { name: /Colour/ }).click();
  await dialog.getByRole("radiogroup", { name: "Item colour" }).getByRole("radio", { name: "Red" }).click();

  // The logo, placed off-centre, embossed.
  await dialog.locator('input[type="file"]').setInputFiles(pngPath);
  await dialog.getByRole("button", { name: /ring-logo\.png/ }).waitFor({ timeout: 20000 });
  await page.mouse.click(...at(0.62, 0.42));
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(out, `${label}-editor.png`) });

  // Two more Colour texts (blue, green) fill the 4 colours; a fourth can't
  // add a fifth.
  for (const colour of ["Blue", "Green"]) {
    await dialog.getByRole("button", { name: "Add text" }).click();
    await page.mouse.click(...at(0.4, 0.6));
    await dialog.getByRole("radio", { name: /Colour/ }).click();
    await dialog.getByRole("radiogroup", { name: "Item colour" }).getByRole("radio", { name: colour }).click();
  }
  await dialog.getByRole("button", { name: "Add text" }).click();
  if (!(await dialog.getByRole("radio", { name: /Colour/ }).isDisabled())) fail("a 5th colour was allowed");
  // Remove the extras again.
  for (let i = 0; i < 3; i++) await dialog.getByRole("button", { name: "Remove" }).click().catch(() => {});
  for (;;) {
    const extra = dialog.getByRole("button", { name: /Your text/ }).first();
    if (!(await extra.count())) break;
    await extra.click();
    await dialog.getByRole("button", { name: "Remove" }).click();
  }

  // Closing with Escape keeps the edits, same as Done.
  if (label === "desktop") await page.keyboard.press("Escape");
  else await dialog.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: /Edit text and images \(2\)/ }).waitFor();

  // The cookie banner stayed up the whole time (the editor must sit above it);
  // answer it now so it doesn't cover the form.
  await page.getByRole("button", { name: "Decline" }).click().catch(() => {});
  await page.getByLabel(/Name/).first().fill("Smoke Test");
  await page.getByLabel(/Email/).first().fill("smoke@example.com");
  await page.locator("textarea").first().fill("Personalise smoke test");
  await page.locator('form button[type="submit"]').first().click();
  for (let i = 0; i < 60 && !entry; i++) await page.waitForTimeout(500);
  if (!entry) fail(`no request sent. errors: ${errors.join(" | ")}`);

  const personaliseFiles = entry.files.filter((f) => f.kind === "personalise");
  if (!/text "Freddie" \(Pacifico\), colour Red/.test(entry.details)) fail(`details missing text line:\n${entry.details}`);
  if (!/image ring-logo\.png, embossed/.test(entry.details)) fail(`details missing image line:\n${entry.details}`);
  if (personaliseFiles.length < 4) fail(`expected 3 snapshots + logo, got ${personaliseFiles.map((f) => f.name)}`);
  if (entry.estimate?.partial) fail("personalise files marked the estimate partial");
  if (!/personalise-1-1\.png/.test(entry.thumbnailUrl || "")) fail(`thumbnail is ${entry.thumbnailUrl}`);
  if (errors.length) fail(`page errors: ${errors.join(" | ")}`);
  console.log(`${label}: details\n${entry.details}\n${label}: files ${personaliseFiles.map((f) => f.name).join(", ")}`);
  await browser.close();
}

try {
  await new Promise((r) => setTimeout(r, 2500));
  await run({ width: 1280, height: 900 }, "desktop");
  await run({ width: 390, height: 844 }, "phone");
  console.log("OK", out);
} catch (err) {
  fail(err.stack || err);
}
server.kill();
