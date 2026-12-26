"""Do the parts go together, and do the real objects fit? python check_fits.py"""
from organizers import *
B = {k: v["build"]() for k, v in DESIGNS.items()}
bad = 0


def ok(name, cond, note=""):
    global bad
    bad += not cond
    print("ok  " if cond else "FAIL", name, note)


hit = lambda a, b: (a ^ b).volume()
p = B["stacking-parts-drawers"][0]
stand = lambda m: m.rotate([90, 0, 0]).translate([0, D, 0])
cx = ((W - 3 * SIDE) / 2 + SIDE) / 2
for case, dr, xs in (("case-1-drawer", "drawer-wide", (0,)), ("case-2-drawers", "drawer-half", (-cx, cx))):
    c, ds = stand(p[case]), [p[dr].translate([x, 0, FLOOR + .01]) for x in xs]
    ok(f"{case}: drawers sit inside", sum(hit(c, d) for d in ds) < .5, f"{sum(hit(c, d) for d in ds):.2f}")
    ok(f"{case}: drawer slides out freely", all(hit(c, d.translate([0, -y, 0])) < .5 for d in ds for y in (20, 60, 100, 114)))
    ok(f"{case}: the lip stops it", hit(c, ds[0].translate([0, -117.5, 0])) > 5)
    d0, bd = ds[0].translate([0, 0, -FLOOR]), D - BACK - .5
    tilt = lambda a, y, z: d0.translate([0, -bd, 0]).rotate([-a, 0, 0]).translate([0, bd - y, FLOOR + .02 - z])
    path = [min(hit(c, tilt(a, y, z)) for a in (8, 11, 14, 17) for z in (0, 1, 2, 4)) for y in range(110, 134, 2)]
    ok(f"{case}: lifted by the front, it comes out", max(path) < .5, f"{max(path):.1f}")
    up = c.translate([0, 0, PITCH])
    ok(f"{case}: cases lock together", hit(c, up) < .5 and hit(c, up.translate([0, 0, 1])) > 20 and hit(c, up.translate([0, -5, 0])) < 200)
    ok(f"{case}: fronts clear each other", hit(ds[0], ds[0].translate([0, 0, PITCH])) == 0 and hit(ds[0], up) < .5)
lab = box(LW, LH, 1.2, 1).rotate([90, 0, 0]).translate([0, -FRONT + 2.42, 34.5 + LH / 2])
for dr in ("drawer-wide", "drawer-half"):
    ok(f"{dr}: a label drops into its slot and stays", hit(p[dr], lab) < .5 and hit(p[dr], lab.translate([0, -1, 0])) > 2 and hit(p[dr], lab.translate([0, 0, -1])) > 5)
ok("dividers fit the ribs", all(hit(p[d], p[v].rotate([90, 0, 0]).translate([0, y + .8, 1.25 + 18])) < .5 for d, v in (("drawer-wide", "divider-wide"), ("drawer-half", "divider-half")) for y in RIBS))
order = SIZES
ok("gauge: each screw passes its own hole only", all(PASS[a] > a + .15 and (i == 0 or PASS[order[i - 1]] < a - .15) for i, a in enumerate(order)))
ok("gauge: each nut enters its own hexagon only", all(i == 0 or NUT[order[i - 1]] + .25 < NUT[a] - .2 for i, a in enumerate(order)))
for n, ls in label_sets().items():
    for w, (a, b) in ls:
        bb = b.bounding_box()
        if bb[0] < -16.05 or bb[3] > 16.05 or max(-bb[1], bb[4]) > 4.7: ok(f"label {w} inside the window", False, str(bb))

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
for id in ("orca-can-cover", "raccoon-can-cover"):
    p = B[id][0]
    cols = [m.translate([0, 0, 1.8]) for n, m in p.items() if n.startswith("colour")]
    ok(f"{id}: colour pieces fit", sum(hit(p["face"], m) for m in cols) < .5)
    ok(f"{id}: clip is hidden behind the face", (p["clip-55.2mm"].project() - p["face"].project()).area() < 1 if id[0] == "r" else True)
    tiny = [q.volume() for m in cols for q in m.decompose() if q.volume() < 4]
    ok(f"{id}: no crumbs", not tiny, str([round(t, 1) for t in tiny]))
sh = B["tile-mitre-corner-jig"][1]
ok("tiles sit flat in the jig", hit(sh[0][1], sh[1][1]) + hit(sh[0][1], sh[2][1]) + hit(sh[3][1], sh[1][1] + sh[2][1]) < 1)
sys.exit(bad > 0)
