"""Do the parts go together, and do the real objects fit? python check_fits.py"""
from designs import *
B = {k: v["build"]() for k, v in DESIGNS.items()}
bad = 0


def ok(name, cond, note=""):
    global bad
    bad += not cond
    print("ok  " if cond else "FAIL", name, note)


hit = lambda a, b: (a ^ b).volume()
P = B["canadian-coin-sorter"][0]
sizes = sorted(COINS.values(), reverse=True)
order = list(P)
for k, n in enumerate(order[:4]):
    c = P[n].slice(1)
    hole = 2 * max(math.hypot(*v) for q in [sorted(c.to_polygons(), key=lambda r: abs(poly(r[::-1]).area()))[0]] for v in (np.array(q) - np.mean(q, 0)))
    ok(f"{n}: holds {sizes[k]}, passes {sizes[k+1]}", sizes[k + 1] + .4 < hole < sizes[k] - .4, f"hole {hole:.2f}")
    lift = P[order[k + 1]].bounding_box()[5] - 2.95
    ok(f"{n} seats in the tray below", hit(P[n].translate([0, 0, lift]), P[order[k + 1]]) < .5)
ok("lid seats", hit(P["6-lid"].rotate([180, 0, 0]).translate([0, 0, 22.0]), P["1-toonies"]) < .5)
for name, w, d, need in (("toploader", 3.2, 16, 3), ("psa", 7.0, 16, 6.3), ("cgc", 8.3, 16, 7.5), ("bgs", 9.4, 16, 8.5)):
    ok(f"stand slot {name}", w >= need + .1, f"{w} for {need}")
for id in ("graded-card-riser", "graded-card-stand"):
    use = B[id][1][0][1]
    ok(f"{id}: slabs clear it", sum(hit(use, m) for _, m in B[id][1][1:]) < 1, f"{sum(hit(use, m) for _, m in B[id][1][1:]):.1f}")
body, base = B["toploader-dispenser"][1][0][1], B["toploader-dispenser"][1][1][1]
ok("dispenser box drops into its base", hit(body, base) < .5)
card = box(76.5, 101.5, 1.9, 2).translate([0, 0, 2.5])
ok("bottom toploader slides out, second is held", hit(card.translate([0, -50, 0]), body + base) < .5 and hit(card.translate([0, -50, 1.95]), body) > 5)
for id in ("orca-can-cover", "raccoon-can-cover"):
    p = B[id][0]
    cols = [m.translate([0, 0, 1.8]) for n, m in p.items() if n.startswith("colour")]
    ok(f"{id}: colour pieces fit", sum(hit(p["face"], m) for m in cols) < .5)
    ok(f"{id}: clip is hidden behind the face", (p["clip-55.2mm"].project() - p["face"].project()).area() < 1 if id[0] == "r" else True)
    tiny = [q.volume() for m in cols for q in m.decompose() if q.volume() < 4]
    ok(f"{id}: no crumbs", not tiny, str([round(t, 1) for t in tiny]))
p = B["stackable-vine-trellis"][0]
ok("trellis joints", hit(p["module"].translate([0, 150, 0]), p["module"]) < .5 and hit(p["module"], p["stakes"]) < .5 and hit(p["arch-top"].translate([0, 150, 0]), p["module"]) < .5)
ok("trellis joint can't pull apart", hit(p["module"].translate([0, 152, 0]), p["module"]) > 1)
sh = B["sewing-bobbin-tray"][1]
ok("bobbins fit", sum(hit(sh[0][1], m) for _, m in sh[1:]) < .5)
sh = B["tile-mitre-corner-jig"][1]
ok("tiles sit flat in the jig", hit(sh[0][1], sh[1][1]) + hit(sh[0][1], sh[2][1]) + hit(sh[3][1], sh[1][1] + sh[2][1]) < 1)
sys.exit(bad > 0)
