# Add text or an image to an uploaded model (preview only)

## Why

Customers often want their name, a logo or a picture on a part. Today they can
only describe it in the quote form's details box. Thomas does the real emboss or
colour work himself in the slicer (Bambu Studio / OrcaSlicer). What's missing is
a way for the customer to **see** it and show exactly where it goes, so the
request arrives unambiguous and the customer is confident before ordering.

This is the first of three jobs. Later and separate: (2) refresh the Design
section around this tool, (3) re-curate the /models page. Neither is in scope.

## Goals

- On an uploaded STL / 3MF in the quote form, the customer can add any number of
  **text** items and **image** items (PNG, JPG, SVG; a logo or any picture).
- Each item can be dragged anywhere on the model's surface, including onto
  other faces, and scaled and rotated.
- Each item has a finish: **Emboss** (raised look, same colour as the part) or
  **Colour** (flat, printed in a second colour chosen by the customer).
- The customer can pick the part's colour for the preview.
- The request Thomas receives carries enough to redo it exactly in the slicer.

## Non-goals

- No print-ready geometry. Nothing is actually raised or cut into the mesh.
- No AI. Everything runs in the browser; no Claude or Workers AI usage.
- No pricing change for personalisation (Thomas prices it when quoting).
- Not on the /models page or Design section yet.

## Anti-goals

- Must not slow down or break the quote form for people who don't use it:
  the editor's code loads only when someone opens it.
- Must not make the submission fail. If snapshots or uploads for the editor
  fail, the request still goes through with whatever text summary exists.
- Must not look like a finished-product promise: label it as a preview.

## Approaches considered

- **A. Wrapped decal (chosen).** Click a point on the model; the text or image
  is projected onto the surface there with three.js `DecalGeometry`, curving
  with it like a sticker. Dragging re-projects at the new surface point, so it
  flows across faces without a separate "choose a face" step. Emboss gets a
  raised, shaded look (bump/normal from the item's alpha, slight darker edge);
  Colour is flat in its own colour. Works on any mesh.
- **B. Flat label snapped to a face.** Simpler, but floats off or cuts through
  curved parts (mugs, figurines, rounded keyrings). Rejected.
- **C. Real raised geometry (CSG).** Rejected: Thomas only wants a preview, and
  it fails on messy uploads.

## How it works (decided)

- **Where:** the quote form (`src/components/QuoteForm.jsx`) already shows a
  small spinning preview per uploaded model (`InstantEstimate.jsx` →
  `PreviewScene.js`). Under it goes an **"Add text or image"** button that
  opens a larger editor for the selected part. The editor reuses the part's
  already-parsed `geometries`.
- **Editor contents:** the 3D view (orbit to rotate the model; click / drag on
  the surface to place the selected item), a list of items, and for the
  selected item: text and font (or image), size, rotation, finish
  (Emboss / Colour) and colour for Colour items, delete. Part colour picker.
  "Done" closes it and keeps the items; reopening resumes editing.
- **Sizes in mm:** the model is already measured in mm, so each item's size is
  shown in mm (e.g. "about 40 mm wide").
- **Sent with the request** (via the existing upload path, `uploadPresigned` to
  `requests/<id>/…`, like today's `preview-N.png`):
  - 3 or so snapshots of the personalised model from different angles
    (PNG), the first used as the request's thumbnail when present;
  - each original image file the customer added;
  - a plain-text summary appended to `details`, one line per item, e.g.
    `Personalise model.stl: text "Freddie" (Pacifico), embossed, ~40 mm wide,
    rotated 0°, front` and `image logo.png, colour #1a1a1a, ~25 mm wide, top`;
  - the same as structured data on the file entry (`item.personalise = [...]`)
    with the surface point, normal, size and rotation, so a future tool could
    use it. The store backend ignores fields it doesn't know.

## Constraints

- Existing stack: React 18, Vite, Tailwind, three.js 0.184 (already a
  dependency; `DecalGeometry` ships in `three/examples/jsm`). No new runtime
  dependencies unless clearly needed.
- Fonts: reuse the sticker maker's font list (`src/stickers/fonts.js`) so text
  renders to a canvas texture with the same typefaces.
- Must work on phones (touch: one finger on the item drags it, on empty space
  rotates; pinch or slider to scale).
- Uploads go through the existing private store; no new backend endpoint.

## Left to the builder

- Exact editor layout (modal vs. full-screen sheet on phones), icons, copy.
- How the emboss look is achieved, as long as it reads as raised vs. flat.
- How the face label ("front", "top") is derived from the surface normal.
- Default text size and font; snapshot angles and resolution.
- Handling very large meshes (e.g. decimating only for the decal projection)
  if decal building is too slow.
