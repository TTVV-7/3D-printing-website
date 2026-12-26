# Ready-to-print shop models

The designs on /models that customers pick, recolour and order. All of them are
modelled in code here, so sizes, colours and wording can be changed and rebuilt.

```sh
python3 -m venv v && . v/bin/activate
pip install numpy scipy scikit-image manifold3d trimesh shapely fonttools pillow bpy

python scripts/shop-models/build.py out              # or: build.py out flexi-*
python scripts/shop-models/render.py out pics 48 960 # Blender Cycles pictures (slow)
node scripts/shop-models/web.mjs out                 # public/models/ready/*.glb
python scripts/shop-models/catalog.py out pics       # src/models/ready.js + card pictures
```

- `m_*.py`: the designs, one function each with its name, description and colours.
- `lib.py`, `scenery.py`: shapes they share. `palette.json`: filament colours.
- `build.py` writes `<id>.3mf` (the print plate, coloured), and checks every
  part is solid, sits on the bed, fits 270 mm, uses four colours or fewer and
  doesn't overlap another. Prices use the quote form's formula.
- `catalog.py` holds the search wording and colour labels.

Parts in different colours never overlap, so the 3MF slices as is. The
`overhang` in `<id>.json` is the area (mm²) likely to need supports.

A design with `personal` text (name plate, house number, herb markers, heart
box) is built with example text. For an order, change the text in its function
and build that one.

To hide a design, or add photos of a real print, use `READY_EXTRAS` in
`src/models/catalog.js`; `catalog.py` overwrites `ready.js`.
