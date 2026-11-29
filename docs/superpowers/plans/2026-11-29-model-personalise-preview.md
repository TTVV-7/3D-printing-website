# Personalise Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a customer add text and one-colour image items to their uploaded STL/3MF in the quote form, see them wrapped onto the model, and send Thomas snapshots, original images and a per-item summary.

**Architecture:** Pure logic (colours, limits, warnings, summary, mask analysis) lives in small tested modules under `src/personalise/`. A three.js scene (`EditorScene.js`) projects each item onto the mesh with `DecalGeometry`. A lazy-loaded React modal (`Editor.jsx`) drives it, opened from the instant-estimate preview. `QuoteForm.jsx` owns the personalisation state and adds it to the submission.

**Tech Stack:** React 18, Vite 5, Tailwind 3, three.js 0.184 (`three/examples/jsm/geometries/DecalGeometry.js`), Node 22 built-in test runner (`node --test`, no new dependency).

**Spec:** `docs/superpowers/specs/2026-11-29-model-personalise-preview-design.md`

## Global Constraints

- Preview only: never modify or export mesh geometry.
- No AI, no new backend endpoint, no new runtime dependency.
- Editor code (three scene, modal, fonts CSS, background removal) loads only when "Add text or image" is pressed.
- Colours only from `site.config.js` `personalise.filaments` plus "Other (tell me)".
- At most **4** colours per part: part colour + distinct Colour-item colours. Emboss items use the part colour. "Other" counts as one colour.
- Warn, never block, when text height < **4 mm** or thinnest stroke/detail < **0.8 mm** at the chosen size. Thresholds in `site.config.js`.
- Every image item is a one-colour silhouette.
- Submission must still succeed if any personalise snapshot/upload fails.
- Copy says it's a preview ("Preview: I'll set this up in the slicer").
- Personalise attachments go in `entry.files` with `kind: "personalise"` and never set `estimate.partial`.

## Review Focus

- Inches toggle on a part: decal sizes must be shown in the scaled mm, not raw file units. (Task 3 test)
- Customer removes the model file after personalising: its items are not sent. (Task 5 test)
- Background removal fails to load (offline / model 404): fall back to a plain threshold silhouette with a note, don't break the editor. (Task 2 test)
- Dragging past the model's edge onto empty space: the item stays at its last surface point. (Task 3 check)
- An empty text item: not drawn, not counted, not in the summary. (Task 1 test)

---

### Task 1: Config and pure personalise model

**Files:**
- Modify: `site.config.js` (new `personalise` export near `estimate`)
- Modify: `package.json` (add `"test": "node --test src/"`)
- Create: `src/personalise/model.js`
- Test: `src/personalise/model.test.js`

**Interfaces:**
- Produces (`site.config.js`):
  `export const personalise = { filaments: [{key, name, hex}], other: {key: "other", name: "Other (tell me)", hex: "#9ca3af"}, maxColours: 4, minTextMm: 4, minDetailMm: 0.8, defaultPartColour: "white" }` with filaments black `#1a1a1a`, white `#f5f5f4`, grey `#9ca3af`, red `#dc2626`, orange `#ff5b1f`, yellow `#facc15`, green `#16a34a`, blue `#2563eb`.
- Produces (`model.js`), all pure, no DOM:
  - `newTextItem(id: string) -> Item` / `newImageItem(id, {fileName, aspect, thinnest}) -> Item`.
    `Item = {id, type: "text"|"image", text?, font?, fileName?, finish: "emboss"|"colour", colour: key, widthMm, rotationDeg, point: [x,y,z]|null, normal: [x,y,z]|null, aspect (h/w), thinnest (fraction of width, 0–1)}`. Defaults: text `""`, font `"Pacifico"`, finish `"emboss"`, colour `"black"`, widthMm `30`, rotationDeg `0`.
  - `isEmpty(item) -> boolean` (text item with blank text).
  - `coloursUsed(partColour: key, items: Item[]) -> key[]` (unique, part colour first, ignores emboss and empty items).
  - `canUseColour(partColour, items, itemId, key) -> boolean` (would choosing `key` for `itemId` keep ≤ maxColours).
  - `sizeWarning(item, cfg) -> string|null`: text height (`widthMm * aspect`) < minTextMm → `"Text under 4 mm tall may not print cleanly"`; else `widthMm * thinnest` < minDetailMm → `"Some details are thinner than 0.8 mm and may not print"`.
  - `faceLabel(normal: [x,y,z]) -> "front"|"back"|"left"|"right"|"top"|"bottom"` (largest axis; +Z top, −Y front, in the model's print orientation where Z is up).
  - `colourName(key, cfg) -> string`.
  - `summaryLines(fileName, partColour, items, cfg) -> string[]`, first line `Personalise <file>: part colour <Name>`, then one per non-empty item, e.g.
    `- text "Freddie" (Pacifico), embossed, ~40 mm wide, rotated 0°, front`
    `- image logo.png, colour Black, ~25 mm wide, rotated 15°, top`.
    Items with no `point` say `not placed`. Returns `[]` if no non-empty items.

- [ ] **Step 1: Write failing tests** in `src/personalise/model.test.js` (`import test from "node:test"; import assert from "node:assert/strict";`, import `personalise` from `../../site.config.js`):
  - `coloursUsed("white", [colour black, colour black, emboss red, empty text colour blue])` deep-equals `["white","black"]`.
  - with part white and items coloured black, red, blue: `canUseColour(..., newId, "green")` false; `canUseColour(..., idOfBlue, "green")` true; `canUseColour(..., newId, "red")` true.
  - `sizeWarning({widthMm: 10, aspect: 0.3, thinnest: 0.2})` matches `/4 mm/`; `{widthMm: 40, aspect: 0.3, thinnest: 0.01}` matches `/0.8 mm/`; `{widthMm: 40, aspect: 0.3, thinnest: 0.05}` is null.
  - `faceLabel([0,0,1])==="top"`, `faceLabel([0,-0.9,0.2])==="front"`, `faceLabel([-1,0,0])==="left"`.
  - `summaryLines("tag.stl","white",[text "Freddie" emboss widthMm 40.4 point set normal [0,-1,0]], cfg)` deep-equals `["Personalise tag.stl: part colour White", '- text "Freddie" (Pacifico), embossed, ~40 mm wide, rotated 0°, front']`.
  - `summaryLines` with only an empty text item returns `[]`.
- [ ] **Step 2:** Run `node --test src/personalise/` → FAIL (module not found).
- [ ] **Step 3:** Add the config block and implement `model.js` to the signatures above.
- [ ] **Step 4:** Run `npm test` → all PASS.
- [ ] **Step 5:** Commit `feat(personalise): colour, size and summary rules`.

### Task 2: Item artwork (text and image masks)

**Files:**
- Create: `src/personalise/mask.js` (pure: works on `{width, height, data: Uint8ClampedArray}` RGBA)
- Create: `src/personalise/art.js` (browser: canvas, fonts, background removal)
- Test: `src/personalise/mask.test.js`

**Interfaces:**
- Produces (`mask.js`):
  - `toSilhouette(img: ImageDataLike, {threshold = 128} = {}) -> ImageDataLike` — output pixels are white `rgb(255,255,255)` with alpha 255 where the source is solid (alpha ≥ 128 and, for fully opaque images, luminance < threshold), else alpha 0.
  - `bounds(img) -> {x, y, w, h} | null` of solid pixels.
  - `thinnest(img) -> number` — thinnest solid feature as a fraction of the solid bounds' width: 2 × the 10th-percentile of per-pixel distance-to-edge over skeleton-ish pixels (pixels whose distance is a local max in a 3×3), divided by bounds width. Use a two-pass chamfer distance transform.
- Produces (`art.js`):
  - `ensureFonts() -> Promise<void>` — injects the Google Fonts `<link>` for `FONTS` (`src/stickers/fonts.js`) once and awaits `document.fonts.ready`.
  - `textArt(text: string, family: string) -> {canvas, aspect, thinnest}` — draws at 200 px font size on a canvas, crops to bounds, white glyphs on transparent.
  - `imageArt(file: File) -> Promise<{canvas, aspect, thinnest, note: string|null}>` — loads the image (SVG via `<img>` at 1024 px wide). If it has real transparency (any alpha < 250 on > 2 % of pixels) silhouette it directly; else run `removeBackground` from `src/stickers/cutout.js` first; if that throws, silhouette by luminance threshold and set `note = "Couldn't separate the background, so dark areas are used"`. Downscale so the longer side ≤ 1024 px.

- [ ] **Step 1: Failing tests** in `mask.test.js` using hand-built images:
  - 20×10 fully opaque, black 10×4 block on white: `toSilhouette` → solid exactly in the block; `bounds` → `{x:5,y:3,w:10,h:4}` (place block there).
  - transparent image with an opaque red 6×6 square: solid in the square regardless of colour.
  - 100×100 with a solid 100×4 bar plus a 100×20 bar: `thinnest` between `0.03` and `0.06`.
  - all-transparent image: `bounds` null, `thinnest` returns `0`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `mask.js`, then `art.js` on top of it (art.js has no unit test; it's exercised in Task 6).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(personalise): text and silhouette artwork`.

### Task 3: Editor 3D scene with decals

**Files:**
- Create: `src/personalise/EditorScene.js`
- Create: `src/personalise/units.js` + Test: `src/personalise/units.test.js`

**Interfaces:**
- Consumes: part `geometries` (BufferGeometry[]) and `inches` flag from `useInstantEstimate` parts; `Item` from Task 1; `{canvas, aspect}` from Task 2.
- Produces (`units.js`): `modelScale(inches: boolean) -> number` (25.4 or 1) and `decalSize(item, scale) -> [w, h, depth]` in file units: `w = widthMm / scale`, `h = w * aspect`, `depth = max(w, h)` (so it wraps over curves). Test: `decalSize({widthMm: 25.4, aspect: 0.5}, 25.4)` → `[1, 0.5, 1]`; scale 1 → `[25.4, 12.7, 25.4]`.
- Produces (`EditorScene.js`): `mountEditor(canvas, {geometries, scale}) -> Editor` where
  - `setPartColour(hex)`
  - `setItem(item, art|null, hex)` — (re)builds that item's decal at `item.point/normal` with `DecalGeometry(mesh, point, orientation, size)`; orientation from the normal plus `rotationDeg` about it. Emboss: `MeshStandardMaterial` in part colour with the art as `alphaMap` and as `bumpMap` (bumpScale ~3) plus a slightly darker 1px offset copy for an edge. Colour: flat `MeshStandardMaterial` in `hex`, `alphaMap` art. `polygonOffset` to avoid z-fighting. Nothing drawn if `point` is null.
  - `removeItem(id)`
  - `pick(clientX, clientY) -> {point, normal} | null` (raycast against the part, normal in world space of the part).
  - `onPick` usage pattern: pointerdown on the selected item's decal or on the part → drag mode, calling `pick` on move; pointerdown elsewhere → orbit (OrbitControls from `three/examples/jsm/controls/OrbitControls.js`, disabled during drag). If `pick` returns null mid-drag the item keeps its last point.
  - `snapshots(n = 3, {width: 800, height: 600}) -> string[]` (PNG data URLs from front-left, front-right and top-down).
  - `dispose()`
  - The part is shown in the same orientation as `PreviewScene` (rotated −90° about X so file Z is up, centred). Item `point`/`normal` are stored in the part's own (file) coordinates so `faceLabel` reads them with Z up.
- [ ] **Step 1:** Write `units.test.js` with the two `decalSize` cases and `modelScale` → FAIL, implement `units.js` → PASS.
- [ ] **Step 2:** Implement `EditorScene.js`. If decal building on a part over 300k triangles takes > 300 ms, build decals against a cached `BufferGeometry` that has only triangles within the decal's bounding sphere (filter once per drag start).
- [ ] **Step 3:** `npm run build` → succeeds.
- [ ] **Step 4:** Commit `feat(personalise): decal editor scene`.

### Task 4: Editor modal and entry point

**Files:**
- Create: `src/personalise/Editor.jsx`
- Modify: `src/components/InstantEstimate.jsx` (button under `<Preview>`, new props)
- Modify: `src/components/QuoteForm.jsx` (own the state, pass props)

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `Personalisation = { partColour: key, items: Item[], art: {[itemId]: {canvas, file?: File}} }`, held in QuoteForm as `personalise: {[partKey]: Personalisation}` via `useState({})`.
- `InstantEstimate` new props: `personalise`, `onPersonalise(partKey, Personalisation)`. Under the preview (only when the preview mounted, i.e. WebGL works) show a button "Add text or image" (or "Edit text and images (N)" when items exist) that lazy-imports `Editor.jsx` and opens it for `shown`.
- `Editor` props: `{part, value: Personalisation|undefined, onDone(Personalisation), onClose()}`. Full-screen sheet on phones, centered modal ≥ sm. Contents: 3D canvas (mount `mountEditor` with `scale = modelScale(part.inches)`); "Add text" / "Add image" (accept `.png,.jpg,.jpeg,.svg,.webp`); item list; for the selected item: text input + font select (FONTS) or file name, width slider in mm (range 5 mm to the part's largest dimension in mm, shown "~40 mm wide"), rotation slider (−180…180), Emboss/Colour toggle, colour swatches (filaments + Other) with swatches disabled when `!canUseColour(...)` and a line "Up to 4 colours per part", `sizeWarning` text in amber, delete. Part colour swatches at the top. First click on the model after adding an item places it. Footer note: "Preview: I'll set this up in the slicer." "Done" calls `onDone`.
- [ ] **Step 1:** Implement `Editor.jsx` and wire both components.
- [ ] **Step 2:** `npm run build` → succeeds, and confirm the Editor chunk is separate: `ls dist/assets | grep -i editor` shows its own file, and the main entry chunk does not import `DecalGeometry` (`grep -L DecalGeometry dist/assets/index-*.js` lists it).
- [ ] **Step 3:** Commit `feat(personalise): editor modal in the quote form`.

### Task 5: Submission

**Files:**
- Modify: `src/personalise/model.js` + `src/personalise/model.test.js`
- Modify: `src/components/QuoteForm.jsx` (submit handler around lines 195–275, and reset after submit)

**Interfaces:**
- Produces (`model.js`):
  - `personaliseForFiles(files: File[], parts, personalise) -> [{file, part, value}]` — only parts whose file is still in `files` and whose value has a non-empty item. Test: a personalisation keyed to a part whose file was removed is dropped; one with only an empty text item is dropped.
  - `needsHandPricing(fileEntry, imageExtensions) -> boolean` — false when `fileEntry.kind === "personalise"`, else the existing rule (`estimate ? estimate.error : not an image`). Test both branches.
- In the submit handler, after existing model previews: for each `personaliseForFiles` entry, open an offscreen `mountEditor` (or reuse an exported `renderSnapshots(geometries, scale, value)` helper in `EditorScene.js`) to get 3 snapshots; upload them as `requests/<id>/personalise-<i>-<n>.png` and each item's original file as `requests/<id>/personalise-<i>-<file name>`, pushing `{name, size, url, kind: "personalise"}` into `uploaded`. Wrap each upload in try/catch (log and continue). Use the first personalise snapshot as `thumbnailUrl` when present. Append `"\n\n" + summaryLines(...).join("\n")` per part to `entry.details` (before `Delivery:`). Replace the inline `partial` rule with `uploaded.some((f) => needsHandPricing(f, IMAGE_EXTENSIONS))`. Clear `personalise` with the form reset.
- [ ] **Step 1:** Add failing tests for `personaliseForFiles` and `needsHandPricing` → `npm test` FAIL.
- [ ] **Step 2:** Implement them → PASS.
- [ ] **Step 3:** Wire the submit handler. `npm run build` → succeeds.
- [ ] **Step 4:** Commit `feat(personalise): send snapshots, images and summary with the quote`.

### Task 6: Browser check

**Files:**
- Create: `scripts/personalise-smoke.mjs` (Playwright, uses the preinstalled `require('playwright')`; not part of `npm test`)

- [ ] **Step 1:** Script: `npm run build && npx vite preview --port 4173` in background; open `/`, attach a small STL (generate a 40×20×5 mm box STL in the script), wait for "Add text or image", open it, add text "Freddie", click the model centre, set Colour + red, add an image (generate a PNG: black circle on white), place it on another face, pick a 5th colour to confirm it's disabled. Intercept `/api/quote-upload` and the store `api.create` call (route-fulfil with success) and submit with test name/email; assert the captured entry's `details` contains `text "Freddie"` and `image`, `files` includes ≥ 3 `kind: "personalise"` entries, and `estimate.partial` is false. Save screenshots of the editor to the scratchpad.
- [ ] **Step 2:** Run `node scripts/personalise-smoke.mjs` → prints `OK`. Look at the screenshots: text visibly wraps on the surface; emboss and colour look different.
- [ ] **Step 3:** Also run at a 390×844 viewport: the editor fills the screen and the sliders are usable.
- [ ] **Step 4:** Commit `test(personalise): browser smoke test` and push.
