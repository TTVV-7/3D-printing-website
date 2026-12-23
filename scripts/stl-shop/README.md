# STL shop

Practical models sold as files on Cults3D. All original, modelled in Python with the helpers in `../shop-models/lib.py`.

- `designs.py`: one function per design. Sizes sit in constants or loops at the top, so a family (more slot widths, animals, textures) is a small edit.
- `listings.json`: title, price (CAD, 0 = free), category, tags, description, and what a test print should prove.
- `build.py <out> [id ...]`: STLs, colour 3MFs and checks (solid, one piece, on the bed, size, overhang).
- `check_fits.py`: do the parts go together, and do the real objects (coins, slabs, toploaders, bobbins, tiles) fit.
- `phone_plates.py <out>`: one 9-plate project file per printer (Bambu P1S, Snapmaker U1) for test prints started from a phone.
- Pictures: `python ../shop-models/render.py <out> <out>/pics 24 1200 [id ...]`. `<id>` is the listing picture, `<id>--files` shows every file in the download.

Needs `manifold3d numpy trimesh scikit-image scipy networkx lxml bpy` (Python 3.13).

Rules: keep Cults' "Made with AI" label on, publish nothing without Tom's OK, don't copy other people's listings, and call a model tested only once it has been printed.
