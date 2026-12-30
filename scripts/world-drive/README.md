# World Drive magnets

Turns World Drive's own 3D models and planet maps into small fridge magnets and coasters for a Snapmaker U1 with a
0.2 mm nozzle: a carved relief in up to four solid filaments, a 1 mm border, and a pocket in the back for a
6 x 3 mm disc magnet. They make the catalog at /magnets/.

**Nothing here has been test printed yet.** Slicing was checked in PrusaSlicer.

| File | What it does |
| --- | --- |
| `items.py`, `tune.py` | The list of pieces, then what looking at them changed: left out, turned, recoloured. `python3 items.py` writes `items.json` |
| `capture.mjs`, `capture-page.js` | Runs World Drive's code in a browser and saves each model's depth and flat colours from one side |
| `relief.py` | Depth and colours to a height map, filaments, border and magnet pocket; also draws the pictures |
| `worlds.py` | The planets, Mars's volcanoes and canyons, and the coasters, from World Drive's NASA maps |
| `print_files.py` | A 3MF project per piece (or `--plate`), with the U1's 0.2 mm printer and 0.10 mm layer settings filled in and tops ironed (`<id>:plain` leaves one un-ironed) |
| `u1-0.2-nozzle.json` | The U1 0.2 mm profile from Snapmaker Orca 2.4.2; print_files.py takes its start, end and tool-change code |
| `check.py` | Builds every print file's solids and checks them; its output feeds `catalog.py` |
| `catalog.py`, `scene.py` | The website's `src/magnets/catalog.json`, `public/magnets/*.webp`, and the page's top picture |

You need a checkout of the World Drive repository (`npm ci` in it), Node with Playwright, and Python with
`numpy scipy scikit-image pillow manifold3d fonttools`.

```sh
WD=~/Neptune-digital-twin
python3 items.py
node capture.mjs $WD /tmp/cap
python3 relief.py /tmp/cap /tmp/pic
python3 worlds.py $WD /tmp/pic
python3 check.py $WD /tmp/cap /tmp/checks.json
python3 catalog.py $WD /tmp/pic /tmp/checks.json
python3 scene.py $WD /tmp/cap
python3 print_files.py $WD /tmp/cap ./out orca monster-truck                    # one file each
python3 print_files.py $WD /tmp/cap ./out --plate first orca cow curiosity      # one plate, four filaments at most
python3 print_files.py --mono $WD /tmp/cap ./out --plate mono moon orca         # 0.4 mm nozzle, black, silver and white
```

Magnets with real depth stand 15 to 19 mm off the fridge, like the front half of a model, with room for one 6 x 3 mm magnet.
`deep.json` lists them with a view that looks at each nearly level; the Moon comes from `ball()` in `worlds.py`.
Its `swap` picks the filament for each of the model's own colours by hand. The Eiffel Tower is drawn in `eiffel.js`, with girders thick enough to print.

```sh
node capture.mjs --3d $WD /tmp/cap3
python3 print_files.py --3d $WD /tmp/cap3 ./out --plate 3d moon lunar-rover base-observatory science-world orca
python3 print_files.py --3d $WD /tmp/cap3 ./out --plate 3d-2 astronaut flying-saucer planetarium cow semi-truck ship-tug statue-of-liberty eiffel-tower
```

To add a piece: a line in `items.py`, run the steps, look at its picture, and fix its angle or colours in `tune.py`.

## What's left out

- `WEAK` in `tune.py`: too plain, too busy or too thin.
- `GUARDED` in `tune.py`: buildings whose owners are known for guarding the name or outline on souvenirs (CN Tower,
  Space Needle, Tokyo Tower and others). This is caution, not legal advice.

The `--3d` pieces carry their name on the back in white, three layers deep and level with the black, and where they were
made as a groove (`back()`). A plate too full for rows is fitted together by `nest()`.

The `glow-` pieces in `deep.json` are the same models with glow-in-the-dark green as the fourth filament. `of` names the model,
`glow.js` draws what is added round it (water, a beam, a star), and only the pure green `#00ff66` in the picture becomes that filament.
The glow filament is abrasive, so it needs a hardened 0.4 mm nozzle:

```
node capture.mjs --3d $WD /tmp/cap3
python3 print_files.py --3d $WD /tmp/cap3 ./out --plate glow glow-orca glow-saucer glow-moon glow-astronaut glow-statue glow-tug glow-science-world glow-semi
```

`bright.js` holds eight pieces drawn for blue, yellow, black and white (macaw, king penguin, honeybee, excavator, sailboat,
research submarine, hot air balloon, a scene after van Gogh's Starry Night). They are our own drawings. A piece in
`deep.json` with `colours` uses those filaments; `keep` is how much of its depth is kept.

## Credits

Pieces from other people's models are CC BY 4.0. `catalog.py` stops if a licence is anything else, and the page lists
each one with its author, which the licence asks for.
