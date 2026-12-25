# STL shop

Practical models sold as files on Cults3D. All original, modelled in Python with the helpers in `../shop-models/lib.py`.

- `designs.py`: one function per design. Sizes sit in constants or loops at the top, so a family (more slot widths, animals, textures) is a small edit.
- `listings.json`: title, price (CAD, 0 = free), category, tags, description, and what a test print should prove.
- `build.py <out> [id ...]`: STLs, colour 3MFs and checks (solid, one piece, on the bed, size, overhang).
- `check_fits.py`: do the parts go together, and do the real objects (coins, slabs, toploaders, bobbins, tiles) fit.
- `organizers.py`: screw labels, screw gauge card, stacking parts drawers.
- `magnets.py <out> [id ...]`: small fridge magnets drawn as height maps, one colour or one colour change at 4 mm, with a pocket for a 6 x 3 mm disc magnet. `magnets2.py` and `magnets3.py` hold more of them.
- `quads.py`, `quads2.py [id ...]`: four-colour pieces for the Snapmaker U1 (markers, birds, fruit, butterflies, house plants, bookmarks). Run them to check that every piece is whole and has room for its magnet.
- `relief.py [id ...]`: the same four-colour drawings sculpted (all but the bookmarks): lying flat, up to 9 mm of relief, colours anywhere, ironing on. This is what goes in the U1 files. `render3d.py <out.png> <columns> <az,el> id ...` makes pictures of them.
- `painted.py <src> <out> [id ...]`: hi3D models (`<id>.glb`, or its cheaper relief `<id>.exr` with the picture `<id>.png`) as four-colour magnets: flat back, pocket for a 10 x 2 mm magnet, the name (`NAMES`) engraved in the back with a pale floor, every triangle painted with its filament, saved as U1 project files. Pieces that share filaments also go together on one plate (`SETS4`). Also writes `check-<id>.3mf`, the same paint for PrusaSlicer. The models themselves are not in this repo. Needs `fast-simplification OpenEXR pillow` too.
- `fossils.py <out>`: the four fossils in colour: four colours for the U1, and three or two colours changed by layer for the P1S (0.2 nozzle).
- `green_white.py <out>`: P1S files for a dark green and a white filament: the sets that work in them, and one file with the six pieces that suit them best.
- `grand_forks.py <out>`: five magnets of Grand Forks, BC (City Hall, Black Train Bridge, 1911 courthouse, Observation Mountain, borscht). Each is drawn once: four colours for the U1, light base and one dark filament for the P1S (0.2 nozzle). `tidy` removes the flat triangles that crash Snapmaker Orca.
- `grand_forks_3d.py <out>`: the same five for the U1 as sculpted scenes, 16 to 18 mm deep: small 3D models turned towards the viewer and pressed into a flat-backed relief, so they print lying down without supports. Two sets: with "Grand Forks" on the front, and picture only. A short description of each place is on the back (`ABOUT`).
- `trees.py <pnw-tree-magnets/stl> <out>`: Tom's six painted tree magnets (from the Weave-Trial repo) as one project file for the U1 and one for a P1S with an AMS.
- `painted_p1s.py <dir>`: the same magnets as project files for the P1S with a 0.2 nozzle: black for the first 0.4 mm, then one colour, so the name shows in that colour.
- `u1_code.py <file or folder>`: puts the installed Snapmaker Orca's start, end and filament-change code into U1 project files. Without it they don't slice there. `phone_plates.py` uses it too, and it needs the app's U1 0.4 mm profile (`U1_PROFILE`, not in this repo).
- `drafts.json`: title (with the colours), and text for each private draft. File names match `phone_plates.py`.
- `phone_plates.py <out>`: one project file per design for the printer that suits it (P1S with a 0.2 nozzle, or a Snapmaker U1), to upload as private models and start from the phone app.
- Pictures: `python ../shop-models/render.py <out> <out>/pics 24 1200 [id ...]`. `<id>` is the listing picture, `<id>--files` shows every file in the download.

Needs `manifold3d numpy trimesh scikit-image scipy networkx lxml bpy` (Python 3.13).

Quality bar: something Tom would use or give away, better than the free ones, no filler. For the 0.2 nozzle: small, detailed, one or two colours with a single change by layer height.

Rules: keep Cults' "Made with AI" label on, publish nothing without Tom's OK, don't copy other people's listings, and call a model tested only once it has been printed.
