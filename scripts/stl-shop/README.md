# STL shop

Practical models sold as files on Cults3D. All original, modelled in Python with the helpers in `../shop-models/lib.py`.

- `designs.py`: one function per design. Sizes sit in constants or loops at the top, so a family (more slot widths, animals, textures) is a small edit.
- `listings.json`: title, price (CAD, 0 = free), category, tags, description, and what a test print should prove.
- `build.py <out> [id ...]`: STLs, colour 3MFs and checks (solid, one piece, on the bed, size, overhang).
- `check_fits.py`: do the parts go together, and do the real objects (coins, slabs, toploaders, bobbins, tiles) fit.
- `organizers.py`: screw labels, screw gauge card, stacking parts drawers.
- `magnets.py <out> [id ...]`: small fridge magnets drawn as height maps, one colour or one colour change at 3 mm, with a pocket for a 10 x 2 mm disc magnet.
- `phone_plates.py <out>`: one project file per design for the printer that suits it (P1S with a 0.2 nozzle, or a Snapmaker U1), to upload as private models and start from the phone app.
- Pictures: `python ../shop-models/render.py <out> <out>/pics 24 1200 [id ...]`. `<id>` is the listing picture, `<id>--files` shows every file in the download.

Needs `manifold3d numpy trimesh scikit-image scipy networkx lxml bpy` (Python 3.13).

Quality bar: something Tom would use or give away, better than the free ones, no filler. For the 0.2 nozzle: small, detailed, one or two colours with a single change by layer height.

Rules: keep Cults' "Made with AI" label on, publish nothing without Tom's OK, don't copy other people's listings, and call a model tested only once it has been printed.
