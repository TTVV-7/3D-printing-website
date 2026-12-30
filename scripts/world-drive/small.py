"""Small magnets for a Bambu P1S with its 0.2 mm nozzle, coloured by height.

python3 small.py <captures> <out.3mf> <id ...>        ids from deep.json that have a `fourth` filament

The P1S swaps one filament at a time, so the pieces are built like stacked cards: all of the black first, then silver, red
and white, each standing a little over the one before. That is three filament swaps a plate, however many pieces are on it.
"""
import json, sys
from pathlib import Path
import numpy as np
from manifold3d import CrossSection, Manifold
import print_files as f, relief
from relief import COLOURS, EDGE_H, MAG_H, MAG_R, P

ORDER = ["black", "grey", "red", "white"]
STEP, SIZE = [2.0, 3.8, 5.0, 6.2, 7.8], 58            # where each colour starts and the last one ends (mm), and the longer side


class P1S(f.Presets):
    VENDOR, BASE = "BBL", "https://raw.githubusercontent.com/bambulab/BambuStudio/master/resources/profiles/"
    MACHINE, PROCESS, FILAMENT = "Bambu Lab P1S 0.2 nozzle", "0.10mm Standard @BBL X1C 0.2 nozzle", "Bambu PLA Basic @BBL X1C 0.2 nozzle"

    def settings(s, colours):
        n = len(colours)
        return super().settings(colours) | {"ironing_type": "no ironing", "enable_prime_tower": "0", "different_settings_to_system": ["enable_prime_tower;wall_generator"] + [""] * (n + 1),
            "flush_volumes_matrix": ["0" if i == j else "280" for i in range(n) for j in range(n)], "flush_volumes_vector": ["140"] * (2 * n)}


def solids(id, cap):
    deep = json.loads((f.HERE / "deep.json").read_text())[id]; more, swap = deep["fourth"]
    p = relief.plan(f.catalog()[id] | {"make": {"size": SIZE, "colours": ORDER, "base": "black", "swap": deep.get("swap", {}) | swap, "wipe": deep.get("wipe", []), "near": deep.get("near", .12), "least": deep.get("least", 2) * .4}}, cap)
    m, out, idx = p["model"], p["out"], p["idx"]
    r = np.where(m, p["H"], 0); lo, hi = np.percentile(r[m], [2, 99]); r = np.clip((r - lo) / (hi - lo), 0, 1)
    H = np.where(out, EDGE_H, 0.)
    for i in range(4):
        a, b = STEP[i], STEP[i + 1]; foot = .5 if i else .3   # enough of a colour to hide the one under it, and .1 mm short of the next
        H = np.where(m & (idx == i), a + foot + r * (b - a - foot - .1), H)
    pins, room, H = relief.pocket(H, out)
    whole = f.outline(f.signed(out)); x, y = pins[0]; parts = []
    hole = Manifold.extrude(CrossSection.circle(MAG_R, 72), MAG_H + 1).translate([x, (m.shape[0] - 1) * P - y, -1]) + Manifold.extrude(f.made_in(out, pins, 2.8), 1.4).translate([0, 0, -1])
    reach = [whole] + [f.outline(f.signed(m & (idx >= i))) ^ whole for i in range(1, 4)] + [CrossSection()]          # where the plate is at least this colour high
    for i, c in enumerate(ORDER):
        z = STEP[i] if i else 0; full, own = reach[i] ^ reach[i + 1], reach[i] - reach[i + 1]
        s = (Manifold.extrude(own, 40).translate([0, 0, z]) ^ f.surface(H, out & (idx <= 0) if i == 0 else m & (idx == i))) + Manifold.extrude(full, STEP[i + 1] - z).translate([0, 0, z])
        parts.append((c, (s - hole).simplify(.008).translate([-whole.bounds()[0], -whole.bounds()[1], 0])))
    return p, H, parts


if __name__ == "__main__":
    cap, dst, *ids = sys.argv[1:]; f.BED = 256
    f.write(Path(dst), Path(dst).stem, [(f.catalog()[i]["name"], solids(i, cap)[2]) for i in ids], P1S())
