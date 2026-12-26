"""python green_white.py <out>: P1S files (0.2 nozzle) for a dark green and a white filament."""
import sys, os
import phone_plates as pp
from fossils import build
from magnets3 import MAGNETS

PAL = ["#F4F3EE", "#1F4A34"]
SETS = ["block-print-magnets", "block-print-magnets-2", "tiny-things-magnets", "kitchen-magnets", "retro-magnets"]
BEST = {"mountain": "Mountain", "pickle-jar": "Dill pickles", "camper-van": "Camper van", "typewriter": "Typewriter", "rotary-phone": "Rotary phone"}

if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); P = pp.PRINTERS["bambu-p1s-0.2"]
    for i in SETS: pp.write(f"{out}/{i}-green-white-bambu-p1s-0.2.3mf", P, pp.plan(i)[2], PAL)
    five = [(n + " magnet", [(k + 1, m) for k, (_, m) in enumerate(MAGNETS[i]["build"]()[0])]) for i, n in BEST.items()]
    # the fern goes back to white where the others turn green, so it gets a plate of its own
    pp.write(f"{out}/dark-green-magnets-bambu-p1s-0.2.3mf", P, [("Five green and white magnets", five), ("Fern fossil", [("Fern fossil magnet", build("fern-fossil", True)[-1])])], PAL)
