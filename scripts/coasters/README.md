# Themed coasters

Three sets of four coasters with a holder each (World Drive, West Coast, Log slices) for a Snapmaker U1 with a 0.4 mm nozzle. Our own drawings. Not test printed yet.

- `draw.py`: the pictures on the front. `backs.py`: the messages on the back, level with the surface.
- `build.py <out>`: solids, holders and the 3MF print files. `preview.py`: quick flat pictures. `render.py <set> [backs]`: pictures (needs `bpy`).

```sh
pip install numpy shapely manifold3d matplotlib scikit-image
python3 build.py ./out
```
