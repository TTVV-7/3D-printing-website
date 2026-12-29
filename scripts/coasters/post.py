"""python3 post.py <out>: the World Drive set as printed (yellow instead of orange), one file for Snapmaker Space (U1) and one for MakerWorld (P1S with AMS), with plate pictures."""
import subprocess, sys
import build as B, draw
class Bambu(B.Presets):
    BASE = "https://raw.githubusercontent.com/bambulab/BambuStudio/master/resources/profiles/"; V = "BBL"
    MACHINE, PROCESS, FILAMENT = "Bambu Lab P1S 0.4 nozzle", "0.20mm Standard @BBL X1C", "Bambu PLA Basic @BBL X1C"
    BED, GCODE, SHIFT, TOWER = 256, None, (0, 0), ("214", "105")
    def settings(s, colours, extra):
        n = len(colours); d = super().settings(colours, extra); dark = {"black": 0, "blue": 1, "yellow": 2, "white": 3}     # going lighter takes more purging
        vol = lambda a, b: 0 if a == b else 140 + 130 * max(dark[b] - dark[a], 0)
        return d | {"enable_prime_tower": "1", "flush_volumes_matrix": [str(vol(a, b)) for a in colours for b in colours], "flush_volumes_vector": ["140"] * (2 * n), "flush_multiplier": ["1"]}
C = ["black", "white", "blue", "yellow"]; series, arts = draw.SETS["world-drive"]
pieces = [(n, [({"orange": "yellow"}.get(c, c), m) for c, m in B.coaster(f(), n, series)]) for n, f in arts.items()]
hold = ("World Drive holder", B.holder("world-drive", logo=False))
for site, P, at in (("snapmaker-U1", B.Presets(), [(55, 187), (159, 187), (55, 83), (159, 83)]), ("bambu-P1S", Bambu(), [(54, 183), (158, 183), (54, 77), (158, 77)])):
    raw, f = f"/tmp/coast/{site}.3mf", B.OUT / f"world-drive-coasters-{site}-0.4-nozzle.3mf"
    B.write(raw, "4 coasters: black, white, blue, yellow PLA, 0.4", pieces, at, C, P, {"ironing_type": "top"})
    subprocess.run([sys.executable, str(B.HERE / "previews.py"), raw, str(f)], check=True)
    raw2, f2 = f"/tmp/coast/{site}-2.3mf", B.OUT / f"world-drive-coasters-and-holder-{site}-0.4-nozzle.3mf"          # the same, with the holder on a second plate
    B.write(raw2, "Coasters and holder, 4 colours PLA, 0.4 nozzle", pieces + [hold], at + [(P.BED / 2, P.BED / 2)], C, P, {"ironing_type": "top"}, [0] * 4 + [1], ["4 coasters: black, white, blue, yellow PLA, 0.4", "Holder: black PLA, 0.4 nozzle"])
    subprocess.run([sys.executable, str(B.HERE / "previews.py"), raw2, str(f2)], check=True)
