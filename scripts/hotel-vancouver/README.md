# Hotel Vancouver, 1:800, four colours

One-piece model for a Snapmaker U1 with four 0.4 mm nozzles: beige, teal, black, gold PLA, no supports. Drawn from the City of Vancouver building footprint (2015) and photos; heights are estimated from window rows, with the roof tip at 111 m.

- `model.py`: the solids. `overhang.py`: finds spots with nothing under them. `export.py <out.3mf>`: print file (uses `scripts/coasters/build.py`). `render.py <prefix> [front back roof side street]`: pictures (needs `bpy`).

`pip install numpy manifold3d matplotlib`
