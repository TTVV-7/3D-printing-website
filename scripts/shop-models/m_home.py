"""Around the house."""
import numpy as np
from skimage.measure import find_contours

from lib import *
from scenery import *

C = "Home"


def on_wall(parts):
    """Printed flat on its back, shown upright."""
    return parts, [(k, m.rotate([90, 0, 0])) for k, m in parts]


@model("coasters-contour", "Contour map coasters", C,
       "Four coasters cut from one imaginary mountain, with engraved contour lines and three flush colours. Push the set together and the map lines up. Comes with a tray.",
       dict(low="navy", mid="teal", high="cream", tray="charcoal"), view=dict(az=-76, el=48), plates=2)
def coasters():
    s, g = 92.0, 4.0
    n = 420
    span = 2 * s + g
    ax = np.linspace(-span / 2 - 6, span / 2 + 6, n)
    X, Y = np.meshgrid(ax, ax)
    Z = np.zeros_like(X)
    rng = np.random.default_rng(21)
    for cx, cy, h, w in [(-22, 18, 1.0, 44), (38, -30, .82, 36), (44, 46, .55, 34), (-58, -50, .5, 34), (-70, 60, .34, 26), (4, -74, .3, 24)]:
        Z += h * np.exp(-(((X - cx) + 7 * np.sin(Y / 17)) ** 2 + ((Y - cy) + 6 * np.sin(X / 21 + 1)) ** 2) / (2 * w * w) * 1.6)
    for _ in range(9):
        k = rng.normal(size=2) * .055
        Z += .035 * np.sin(X * k[0] + Y * k[1] + rng.uniform(0, 6))
    levels = [.16, .25, .34, .43, .52, .61, .70, .79, .88, .97]
    P = np.pad(Z, 1, constant_values=-9)
    step = ax[1] - ax[0]
    def above(lv):
        cs = [np.c_[c[:, 1] - 1, c[:, 0] - 1] * step + ax[0] for c in find_contours(P, lv)]
        return CrossSection.even_odd(cs).simplify(.05)
    layers = [above(lv) for lv in levels]
    lines = CrossSection.batch_boolean([L - grow(L, -.7) for L in layers], OpType.Add)
    T = 4.4
    pcs = []
    for sx, sy in [(-1, -1), (1, -1), (-1, 1), (1, 1)]:
        # Flat on top so a glass sits level: the colours are flush and the
        # contour lines are shallow grooves.
        c = (sx * (s + g) / 2, sy * (s + g) / 2)
        here = lambda cs: cs.translate([-c[0], -c[1]])
        body = chamfer_ext(rect(s, s, 9), T, .7, bottom=True)
        body = body - ext(here(lines) ^ rect(s - 5, s - 5, 7), 2, T - .5)
        mid = body ^ ext(here(layers[2]), 5, 2)
        high = mid ^ ext(here(layers[6]), 5, 2)
        pcs.append((c, dict(low=body - mid, mid=mid - high, high=high)))
    tray = chamfer_ext(rect(s + 9, s + 9, 12), 26, 1.2) - ext(rect(s + 1.6, s + 1.6, 10), 40, 2.4)
    tray = tray - box(44, 300, 40, 10, z=9) - box(300, 44, 40, 10, z=9)
    slot = lambda k: union([m[k].translate([c[0], c[1], 0]) for c, m in pcs if not m[k].is_empty()])
    set_ = [(k, slot(k)) for k in ("low", "mid", "high")]
    # The tray prints on a second plate, behind the set.
    printed = [*set_, ("tray", tray.translate([0, span / 2 + s / 2 + 16, 0]))]
    return printed, [*set_, ("tray", tray.rotate([0, 0, 12]).translate([span / 2 + 66, 22, 0]))]


@model("key-rack-ridge", "Ridgeline key rack", C,
       "Five sturdy pegs under a snowy skyline, with two keyhole slots on the back for screws. Keys, leashes, lanyards and hats.",
       dict(far="grey", near="forest", snow="white"), view=dict(az=-52, el=20))
def keyrack():
    W, H = 220, 88
    lim = rect(W, 300, 6)
    f1 = ridge(W, 40, 46, 15, peaks=4, wrap=False, rough=.6, steep=1.4)
    f2 = ridge(W, 13, 13, 33, peaks=5, wrap=False, rough=.8)
    g1, g2 = (lambda x: f1(x + W / 2)), (lambda x: f2(x + W / 2))
    bottom = rect(W, 600, 8).translate([0, 300])
    far = ext(range_cs(g1, -W / 2, W / 2, 0) ^ bottom, 6)
    snow = ext(snow_cs(g1, -W / 2, W / 2, 67, seed=1) ^ bottom, 6.8) ^ ext(bottom, 20)
    trees = []
    rng = np.random.default_rng(6)
    for x in np.arange(-W / 2 + 11, W / 2 - 8, 11.5):
        h = rng.uniform(24, 40)
        trees.append(conifer(h, h * .42, 5, .1, x + rng.uniform(-2, 2), 10))
    near = ext((range_cs(g2, -W / 2, W / 2, 0) + CrossSection.batch_boolean(trees, OpType.Add)) ^ bottom, 9.5)
    pegs = []
    for i in range(5):
        x = (i - 2) * 41
        # Pegs lean up 20 degrees, with a round stop at the tip.
        p = hull(cyl(5.6, 1, n=48).rotate([20, 0, 0]).translate([x, 13, 8]), cyl(4.6, .8, n=48).rotate([20, 0, 0]).translate([x, 13 + 11, 8 + 28]))
        knob = hull(cyl(4.6, .6, n=48).rotate([20, 0, 0]).translate([x, 24, 36]), cyl(7, 2.4, n=48).rotate([20, 0, 0]).translate([x, 25.4, 40]))
        pegs.append(p + knob)
    pegs = union(pegs)
    snow = snow + pegs
    far = far - pegs
    near = near - pegs
    keyh = []
    for x in (-72, 72):
        head = cyl(4.6, 3.6, z=-.1, n=40).translate([x, 30, 0])
        run = hull(cyl(2.3, 5, z=-1, n=32).translate([x, 30, 0]), cyl(2.3, 5, z=-1, n=32).translate([x, 40, 0]))
        under = hull(cyl(4.6, 2.2, z=1.6, n=40).translate([x, 30, 0]), cyl(4.6, 2.2, z=1.6, n=40).translate([x, 40, 0]))
        keyh += [head, run, under]
    keyh = union(keyh)
    near = near - keyh
    snow = snow - keyh
    far = far - near - keyh
    near = near - snow
    far = far - snow
    return on_wall([("far", biggest(far, 1)), ("near", biggest(near, 1)), ("snow", biggest(snow, 1))])


@model("house-number", "House number sign", C,
       "Big, readable numbers over a cedar skyline, in weather-tough PETG with screw holes in the corners. Up to four digits, plus your street name.",
       dict(plate="charcoal", number="white", trees="forest"), material="PETG", view=dict(az=-72, el=10),
       personal=dict(label="House number and street", max=28, example="2418 Cedar Lane"))
def housenumber():
    W, H = 220, 130
    plate = chamfer_ext(rect(W, H, 14), 5, 1.2) - union([cyl(2.3, 20, z=-2, n=32).translate([sx * (W / 2 - 11), sy * (H / 2 - 11), 0]) + cyl(2.3, 2.4, z=2.7, r2=4.6, n=32).translate([sx * (W / 2 - 11), sy * (H / 2 - 11), 0]) for sx in (-1, 1) for sy in (-1, 1)])
    border = ext(rect(W - 7, H - 7, 11) - rect(W - 10.5, H - 10.5, 9.4), 1.4, 5) 
    border = border - union([cyl(9, 20, n=48).translate([sx * (W / 2 - 11), sy * (H / 2 - 11), 0]) for sx in (-1, 1) for sy in (-1, 1)])
    num = chamfer_ext(text("2418", 47, "Poppins-Bold", .02), 4, .8, z=5).translate([0, 19, 0])
    street = ext(text("CEDAR LANE", 10.5, "Poppins-Bold", .12), 2.2, 5).translate([0, -22, 0])
    rng = np.random.default_rng(9)
    trees, x = [], -W / 2 + 24
    while x < W / 2 - 22:
        h = rng.uniform(11, 23)
        trees.append(conifer(h, h * .5, 4, .1, x, -H / 2 + 7))
        x += rng.uniform(6.5, 9.5)
    ground = ridge(W, 4.5, 4, 2, peaks=9)
    g = range_cs(lambda x: ground(x + W / 2), -W / 2 + 20, W / 2 - 20, 0).translate([0, -H / 2 + 5.4])
    tr = ext(CrossSection.batch_boolean([*trees, g], OpType.Add), 2.4, 5)
    num2 = union([num, street, border]) - tr
    return on_wall([("plate", plate), ("number", num2), ("trees", tr)])


@model("soap-dish-monstera", "Monstera leaf soap dish", C,
       "A split-leaf tray with raised veins that keep the bar dry, on a drip tray you lift out to empty. PETG, so hot water is no problem.",
       dict(leaf="green", vein="sage", tray="cream"), material="PETG", view=dict(az=-72, el=52))
def soap():
    # Leaf outline in polar form, notched like a monstera.
    t = np.linspace(0, TAU, 900, endpoint=False)
    r = 58 * (1 + .16 * np.cos(t) - .10 * np.cos(2 * t))
    x = r * np.cos(t) * 1.16
    y = r * np.sin(t) * .84
    dent = np.exp(-((np.abs(t - np.pi)) / .20) ** 2) * 24
    x = x + dent + 15 * np.exp(-(np.minimum(t, TAU - t) / .22) ** 2)
    leaf = grow(poly(np.c_[x, y]), 0)
    cuts, holes = [], []
    for sg in (-1, 1):
        for i, (px, ang, ln) in enumerate([(-22, 112, 34), (-2, 92, 33), (18, 72, 31), (37, 52, 27)]):
            a = math.radians(ang)
            d = np.array([math.cos(a), sg * math.sin(a)])
            base = np.array([px, 0]) + d * 23
            tip = np.array([px, 0]) + d * (23 + ln + 18)
            nrm = np.array([-d[1], d[0]])
            cuts.append(CrossSection.hull(circle(2.2, 24).translate(base.tolist()) + poly(np.array([tip + nrm * 5.4, tip - nrm * 5.4, tip + d]) if CrossSection.non_zero([np.array([tip + nrm * 5.4, tip - nrm * 5.4, tip + d])]).area() > 1 else np.array([tip - nrm * 5.4, tip + nrm * 5.4, tip + d]))))
            h = np.array([px + 7, 0]) + d * 13
            holes.append(CrossSection.batch_hull([circle(1.9, 24).translate((h - d * 4).tolist()), circle(2.4, 24).translate((h + d * 5).tolist())]))
    leaf = leaf - CrossSection.batch_boolean(cuts, OpType.Add) - CrossSection.batch_boolean(holes, OpType.Add)
    leaf = grow(grow(leaf, -1.4), 1.4)
    body = chamfer_ext(leaf, 4, 1.0)
    veins = [hull(ball(2.5, (-34, 0, 4), 20), ball(1.4, (72, 0, 4), 20))]
    for sg in (-1, 1):
        for px, ang, ln in [(-32, 124, 40), (-13, 103, 46), (7, 83, 45), (26, 63, 42), (45, 42, 27)]:
            a = math.radians(ang)
            veins.append(hull(ball(2.0, (px, 0, 4), 16), ball(1.2, (px + ln * math.cos(a), sg * ln * math.sin(a), 4), 16)))
    v = (union(veins) ^ ext(grow(leaf, -1.6), 40)).trim_by_plane([0, 0, 1], 3)
    body = body - v
    tray_o = grow(CrossSection.hull(leaf), 4)
    tray = chamfer_ext(tray_o, 11, .8) - ext(grow(tray_o, -2.4), 30, 2)
    # The leaf rests on four pegs, clear of the drips.
    tray = tray + union([cyl(5, 9, n=32).translate([px, py, 0]) for px, py in ((-40, 22), (-40, -22), (52, 9), (52, -9))])
    up = lambda m: m.translate([0, 0, 9])
    back = lambda m: m.translate([0, 124, 0])
    return [("leaf", back(body)), ("vein", back(v)), ("tray", tray)], [("leaf", up(body)), ("vein", up(v)), ("tray", tray)]


@model("bookends-forest", "Layered forest bookends", C,
       "A pair of bookends with three layers of firs fading into the mist, and a bear on one side. Wide feet slide under the books to hold them up.",
       dict(near="forest", mid="sage", far="cream", bear="black"), view=dict(az=-62, el=20))
def bookends():
    W, D, H = 108, 74, 128
    def one(seed, bear, mirror):
        rng = np.random.default_rng(seed)
        up = lambda cs, t, y: ext(cs, t).rotate([90, 0, 0]).translate([0, y, 0])
        lim = rect(W, 400)
        out = {}
        base = ext(rect(W, D, 6), 3)
        spec = [("far", 34, 6, 62, 126, 21, 60), ("mid", 27, 6, 44, 92, 17, 34), ("near", 20, 7, 26, 58, 13, 16)]
        for slot, y, t, h0, h1, gap, gr in spec:
            f = ridge(W, gr, 12, seed + int(y), peaks=3, wrap=False)
            L = [range_cs(lambda x, f=f: f(x + W / 2), -W / 2, W / 2, 0)]
            x = -W / 2 + rng.uniform(4, 10)
            while x < W / 2 - 3:
                h = rng.uniform(h0, h1)
                h = min(h, H - 4)
                L.append(conifer(h, h * .36 + 6, 7, .1, x, 0))
                x += gap * rng.uniform(.8, 1.25)
            out[slot] = up(CrossSection.batch_boolean(L, OpType.Add) ^ lim, t, y + 3)
        out["far"] = out["far"] + base
        if bear:
            # A walking bear outline standing on the front hill.
            b = path([(-15, 0, 15), (-4, 0, 16.5), (9, 0, 15.6)], [8.2, 8.6, 7.6], 5).blend(ell(20, 0, 15.6, 6, 4.4, 5), 5).blend(cone((22, 0, 14), (27.5, 0, 12.6), 3, 2.1), 2)
            for lx, ty in ((-17, -3), (-9.5, 3), (6, -3), (12, 3)):
                b = b.blend(cone((lx, ty, 12), (lx + (2 if lx < 0 else 1), ty, 1.8), 4.2, 3), 2)
            b = b.blend(ell(17.5, 3, 20.6, 1.9, 1.4, 1.9) | ell(17.5, -3, 20.6, 1.9, 1.4, 1.9), 1)
            b = S(lambda P, b=b: b(P * np.array([1, 1.15, 1], np.float32)))
            bm = flat(mesh(b, (-26, -10, 0), (32, 10, 28), .5), .6)
            out["bear"] = bm.translate([-4, -16, 3])
        corner = ext(rect(W, D, 6), 300)
        used = None
        res = {}
        for k in ("bear", "near", "mid", "far"):
            if k in out:
                m = out[k] ^ corner
                res[k] = m if used is None else m - used
                used = m if used is None else used + m
        return res
    a, b = one(3, True, 0), one(14, False, 1)
    slots = ("near", "mid", "far", "bear")
    return [(k, union([m[k].translate([dx, 0, 0]) for m, dx in ((a, -W / 2 - 6), (b, W / 2 + 6)) if k in m])) for k in slots]


@model("herb-markers", "Herb garden markers", C,
       "Six pointed stakes with raised names and a sprig on each: basil, mint, thyme, sage, dill and chives. Want tomatoes and peppers instead? Just say so.",
       dict(stake="cream", leaf="green"), material="PETG", view=dict(az=-84, el=58),
       personal=dict(label="Six plant names", max=70, example="Basil, Mint, Thyme, Sage, Dill, Chives"))
def markers():
    names = ["BASIL", "MINT", "THYME", "SAGE", "DILL", "CHIVES"]
    stake, leaf = [], []
    for i, n in enumerate(names):
        w, L = 26, 128
        o = CrossSection.batch_hull([rect(w, 46, 8).translate([0, 24])]) + poly([(-7.5, 4), (0, -80), (7.5, 4)])
        o = grow(grow(o, -1), 1)
        s = chamfer_ext(o, 3, .7)
        rib = hull(box(3, 1, 1.2, z=2.9).translate([0, 2, 0]), box(1, 1, .3, z=2.9).translate([0, -66, 0]))
        t = text(n, 7.4, "Poppins-Bold")
        tw = t.bounds()[2] - t.bounds()[0]
        t = t.scale([min(1, 40 / tw)] * 2).rotate(90).translate([7.2, 24])
        k = min(1, 40 / tw)
        sprig = [CrossSection.batch_hull([circle(.75, 16).translate([-6, 6]), circle(.55, 16).translate([-6, 42])])]
        for j in range(6):
            y = 8 + j * 5.7
            for sg in (-1, 1):
                q = {"BASIL": (4.2, 1.9), "MINT": (3.4, 1.5), "THYME": (1.9, 1.1), "SAGE": (4.6, 1.15), "DILL": (4.4, .7), "CHIVES": (0, 0)}[n]
                if q[0]:
                    lf = circle(1, 32).scale([q[0] / 2 + .6, q[1]]).translate([q[0] / 2, 0]).rotate(38).translate([.3, 0])
                    lf = lf if sg > 0 else lf.mirror([1, 0])
                    sprig.append(lf.translate([-6, y + (1.4 if sg > 0 else 0)]))
        if n == "CHIVES":
            sprig = [CrossSection.batch_hull([circle(.8, 16).translate([-6, 5]), circle(.6, 16).translate([-6 + dx, yy])]) for dx, yy in ((-3.6, 30), (-1.4, 39), (1.4, 35), (3.2, 27))] + [circle(2.2, 24).translate([-7.4, 40]), circle(2, 24).translate([-4.6, 36])]
        pic = ext(CrossSection.batch_boolean([t, *sprig], OpType.Add) ^ rect(w - 2.2, 44, 7).translate([0, 24]), 1.2, 3)
        dx = (i - 2.5) * 31
        stake.append((s + rib).translate([dx, 0, 0])); leaf.append(pic.translate([dx, 0, 0]))
    return [("stake", union(stake)), ("leaf", union(leaf) - union(stake))]
