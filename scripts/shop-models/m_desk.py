"""Desk pieces."""
import numpy as np

from lib import *
from scenery import *

C = "Desk"


@model("phone-stand-ranges", "Mountain range phone stand", C,
       "Four ridgelines hold any phone or small tablet at a comfortable angle, portrait or landscape, with a cable slot at the front.",
       dict(near="forest", mid="sage", far="grey", snow="white"), view=dict(az=-62, el=20))
def phone():
    W = 96
    out = {"near": [ext(rect(W, 92, 8), 5)], "mid": [], "far": [], "snow": []}
    # Phone sits in the trough behind the lip and leans on the ridges.
    lip = chamfer_ext(rect(W, 8, 3), 15, 1.6).translate([0, -40, 0])
    out["near"].append(lip)
    for slot, y, t, base, h, seed, line in [("near", -10, 9, 14, 30, 3, 0), ("mid", 6, 9, 30, 34, 9, 0), ("far", 22, 9, 46, 42, 17, 71), ("far", 37, 8, 62, 50, 29, 92)]:
        f = ridge(W, base, h, seed, peaks=2, wrap=False, rough=.55, steep=1.7)
        stand = lambda cs: ext(cs, t).rotate([90, 0, 0]).translate([0, y + t / 2, 0])
        lim = rect(W, 400)
        m = stand(range_cs(f, -W / 2, W / 2, 0, 260, -W / 2) ^ lim)
        if line:
            g = lambda x, f=f: f(x + W / 2)
            sn = stand(snow_cs(g, -W / 2, W / 2, line, seed=seed)) ^ m
            out["snow"].append(sn)
            m = m - sn
        out[slot].append(m)
    slot = box(16, 40, 40, 4, z=5).translate([0, -40, 0])
    near = union(out["near"]) - slot
    mid = union(out["mid"]) - near
    far = union(out["far"]) - near - mid
    corner = ext(rect(W, 92, 8), 200)
    return [("near", near ^ corner), ("mid", mid ^ corner), ("far", far ^ corner), ("snow", union(out["snow"]) ^ corner)]


@model("headphone-cedar", "Cedar trunk headphone stand", C,
       "A gnarled cedar trunk with a curved branch on top that won't crease your headband, rooted in a mossy base wide enough to stay put.",
       dict(bark="brown", moss="green", stone="grey"), view=dict(az=-58, el=12))
def headphones():
    H = 236
    def trunk(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        cx, cy = 5 * np.sin(z / 58), 3.5 * np.cos(z / 45) - 3.5
        a = np.arctan2(y - cy, x - cx)
        fl = np.clip(1 - z / 46, 0, 1) ** 2
        tw = a + z * .006
        r = 13.5 - z * .012 + fl * (19 + 9 * np.cos(5 * a + .6)) + .9 * np.sin(11 * tw + 1.2 * np.sin(z * .05)) + .5 * np.sin(23 * tw + 2 * np.sin(z * .09))
        return np.maximum((np.hypot(x - cx, y - cy) - r) * .72, np.maximum(z - (H - 12), -z))
    pts = [(-42, 0, H - 22), (-27, 0, H - 9), (-9, 0, H - 3.5), (9, 0, H - 3.5), (27, 0, H - 9), (42, 0, H - 22)]
    bar = path(pts, [11, 12, 12.5, 12.5, 12, 11], 4)
    bark2 = S(lambda P: bar(P) + .5 * np.sin(P[:, 0] * .5 + 9 * np.arctan2(P[:, 2] - H + 12, P[:, 1])))
    br = path([(4, -2, H - 62), (-14, -1, H - 40), (-30, 0, H - 17)], [8, 6.5, 6], 3).blend(path([(4, -2, H - 62), (18, -1, H - 40), (30, 0, H - 17)], [8, 6.5, 6], 3), 4)
    knot = ell(15, -13, 108, 6, 6, 8)
    stub = path([(8, -6, 142), (24, -14, 156)], [6, 4.6], 0)
    body = S(trunk).blend(bark2, 6).blend(br, 5).blend(stub, 4).blend(knot, 5).carve(ell(17, -18, 108, 3, 4, 4.6), 1.5) & half(2, -0, -1)
    stones = ell(-45, -22, 8, 11, 9, 8, rz=20) | ell(40, 28, 7, 10, 8, 7) | ell(-34, -36, 6, 6, 6, 5)
    def ground(P):
        r = np.hypot(P[:, 0], P[:, 1])
        h = 9 + 1.2 * np.sin(P[:, 0] * .11) * np.cos(P[:, 1] * .13) + 7 * np.exp(-(r / 30) ** 2)
        d = np.maximum(P[:, 2] - h, (r - 64 - 1.6 * np.sin(3 * np.arctan2(P[:, 1], P[:, 0]))))
        return np.maximum(smax(P[:, 2] - h, r - 64, 6), -P[:, 2])
    lo, hi = (-68, -68, 0), (68, 68, H + 12)
    b, g, s = mesh(body, lo, hi, .9), mesh(S(ground), lo, (68, 68, 20), .9), mesh(stones & half(2, 0, -1), lo, (68, 68, 20), .8)
    mossy = mesh(body.grow(.7) & ell(3, 24, 36, 26, 22, 46), lo, (68, 68, 90), .9)
    b = max(b.decompose(), key=lambda m: m.volume())
    s = s - b
    g = (g + mossy) - b - s
    return [(k, flat(biggest(m, 1), .5)) for k, m in (("bark", b), ("moss", g), ("stone", s))]


@model("organiser-honeycomb", "Honeycomb desk organiser", C,
       "Seven hex cups at stepped heights with honey running down the sides and a bee keeping watch. Holds pens, scissors, clips and cards.",
       dict(comb="cream", honey="yellow", bee="black", wing="white"), view=dict(az=-68, el=30))
def honey():
    a = 21.5                                    # flat-to-flat half width
    R = a / math.cos(math.pi / 6)
    cells = [(0, 0, 98), (1, 0, 74), (0, 1, 88), (-1, 1, 104), (-1, 0, 62), (0, -1, 46), (1, -1, 34)]
    comb, honeyp = [], []
    rng = np.random.default_rng(3)
    pos = lambda q, r: (2 * a * (q + r / 2), 2 * a * r * math.cos(math.pi / 6))
    for q, r, h in cells:
        x, y = pos(q, r)
        o = grow(ngon(R - 1.5, 6, 30), 1.5)
        cup = ext(o, h) - ext(grow(ngon(R - 4.2, 6, 30), 1.2), h, 2.4)
        comb.append(cup.translate([x, y, 0]))
    comb = union(comb)
    cav = union([ext(grow(ngon(R - 4.2, 6, 30), 1.2), 200, 2.4).translate([*pos(q, r), 0]) for q, r, _ in cells])
    for q, r, h in cells:
        x, y = pos(q, r)
        # Honey: a rim band with drips of different lengths.
        o = grow(ngon(R - 1.5, 6, 30), 1.5)
        band = ext(grow(o, 1.0), 4.2, h - 4.2) + ext(o, 1.2, h - .01)
        drips = [band]
        for k in range(12):
            t = (k + rng.uniform(-.2, .2)) * TAU / 12
            d = a / math.cos((t + TAU / 12) % (TAU / 6) - TAU / 12)
            ln = rng.uniform(4, 22) * min(1, h / 60)
            px, py = (d + .5) * math.cos(t), (d + .5) * math.sin(t)
            rr = rng.uniform(1.7, 2.5)
            drips.append(hull(ball(rr, (px, py, h - 3), 20), ball(rr * 1.12, (px, py, h - 4 - ln), 20)))
        hon = union(drips).translate([x, y, 0])
        taller = [ext(grow(ngon(R - 1.5, 6, 30), 1.5), hh).translate([*pos(qq, rr), 0]) for qq, rr, hh in cells if hh > h]
        honeyp.append(hon - union(taller) if taller else hon)
    honeyall = union(honeyp) - union([ext(grow(ngon(R - 4.2, 6, 30), 2.2), h - 7).translate([*pos(q, r), 0]) for q, r, h in cells]) - cav
    honeyall = honeyall.trim_by_plane([0, 0, 1], 3)
    # The bee stands on the honey at the front corner cup's rim.
    bx, by = pos(0, -1)
    bz = 47
    at = lambda m: m.translate([bx, by - a + 2.5, bz])
    bb = ell(0, 0, 7, 9.5, 6.4, 6.4)
    hd = ell(-10.5, 0, 8.4, 4.6, 4.8, 4.8)
    feet = rbox(-1, 0, 1, 8, 4.4, 2.2, 1)
    B = mesh(bb.blend(hd, 1) | feet | cone((-12, -2, 12), (-15, -3, 16.5), 1.1, 1.3) | cone((-12, 2, 12), (-15, 3, 16.5), 1.1, 1.3) | cone((8, 0, 6.6), (12, 0, 6.2), 2, .9), (-18, -8, -1), (14, 8, 19), .4)
    stripes = mesh(bb.grow(.05) & S(lambda P: np.minimum(np.abs(P[:, 0] + 2.6), np.abs(P[:, 0] - 3.6)) - 1.55), (-10, -8, 0), (10, 8, 15), .4)
    wing = mesh(ell(3, 4.6, 15.5, 5.4, 1.4, 6.4, ry=35, rx=-18) | ell(3, -4.6, 15.5, 5.4, 1.4, 6.4, ry=35, rx=18), (-6, -12, 6), (14, 12, 25), .4)
    B, stripes, wing = at(B), at(stripes), at(wing)
    solidpost = ext(rect(19, 9, 2), 6, bz - 5.5).translate([bx - 1, by - a + 2.5, 0])
    honeyall = honeyall + (solidpost - B)
    wing = wing - B
    bee = B - stripes
    comb = comb - honeyall - B - wing
    honeyall = honeyall - B - wing
    return [("comb", biggest(comb, 1)), ("honey", biggest(union([honeyall, stripes ^ B]), .5)), ("bee", bee), ("wing", wing)]


@model("card-holder-fluke", "Whale tail card holder", C,
       "A grey whale's fluke slipping under rippling water, with a slot that holds a stack of business cards.",
       dict(water="blue", whale="charcoal", foam="white"), view=dict(az=-72, el=22))
def fluke():
    W, D = 104, 62
    nx, ny = 208, 124
    x = np.linspace(-W / 2, W / 2, nx)
    y = np.linspace(-D / 2, D / 2, ny)
    X, Y = np.meshgrid(x, y)
    r = np.hypot(X, (Y - 12) * 1.25)
    H = 15 + 1.5 * np.cos(r * .52) * np.exp(-r / 34) * 1.5 + .7 * np.sin(X * .13 + Y * .2)
    water = heightfield(H, W, D) ^ ext(rect(W - .5, D - .5, 14), 60)
    half_ = path([(0, 12, 8), (0, 12.6, 32), (3, 13, 45)], [11, 6.4, 5], 5).blend(path([(2, 13, 45), (20, 14, 56), (41, 16, 59)], [6.5, 6.2, 1.8], 5), 5)
    flu = S(lambda P: half_(np.c_[np.abs(P[:, 0]), P[:, 1:]].astype(np.float32)))
    lobe = ell(22, 14.4, 51.5, 20, 3.6, 7.5, ry=-19).mirror()
    flu = flu.blend(lobe, 5).carve(ell(0, 14, 66.5, 5, 9, 9), 2.5)
    tail = mesh(flu, (-46, -4, 0), (46, 30, 68), .6)
    slot = ext(rect(93, 11, 1), 60, 4).rotate([-14, 0, 0]).translate([0, -14, 0])
    rng = np.random.default_rng(1)
    spots = []
    for _ in range(46):
        px, pz = rng.uniform(-36, 36), rng.uniform(26, 60)
        s = rng.uniform(.8, 1.9)
        spots.append(cyl(s, 40, n=10).rotate([90, 0, 0]).translate([px, 40, pz]))
    spots = union(spots)
    ring = mesh(S(lambda P: np.hypot(np.hypot(P[:, 0], P[:, 1] - 12) - 14.5 - .8 * np.sin(9 * np.arctan2(P[:, 1] - 12, P[:, 0])), P[:, 2] - 17) - 2.0), (-20, -8, 12), (20, 32, 22), .5)
    skin = mesh(flu.grow(-.9), (-46, -4, 0), (46, 30, 68), .7)
    specks = (tail - skin) ^ spots ^ box(200, 200, 100, z=22)
    whale = tail.trim_by_plane([0, 0, 1], 9) - specks
    water = water - slot - whale
    foam = (ring - whale - slot - specks)
    water = water - foam
    return [("water", biggest(water, 1)), ("whale", biggest(whale - slot, 1)), ("foam", biggest(foam + specks, .15))]


@model("name-plate-peaks", "Mountain name plate", C,
       "Your name in raised letters in front of a snow-capped ridge. Any name or title up to 16 characters, in your colours.",
       dict(base="navy", peaks="grey", snow="white", name="orange"), view=dict(az=-72, el=16), personal=dict(label="Name on the plate", max=16, example="ALEX MORGAN"))
def nameplate():
    W, D = 180, 34
    base = chamfer_ext(rect(W, D, 5), 9, 1.6)
    f = ridge(W, 22, 34, 41, peaks=4, wrap=False, rough=.6, steep=1.5)
    g = lambda x: f(x + W / 2)
    up = lambda cs, t, y: ext(cs, t).rotate([90, 0, 0]).translate([0, y, 0])
    lim = rect(W - 10, 300)
    back = up(range_cs(g, -W / 2, W / 2, 0) ^ lim, 7, 14)
    snow = up(snow_cs(g, -W / 2, W / 2, 40, seed=2) ^ lim, 7, 14) ^ back
    t = text("ALEX MORGAN", 17, "TitanOne-Regular")
    b = t.bounds()
    t = t.translate([0, 8.2 - b[1]])
    name = up(t, 8.4, 7.2)
    name = name - base
    back = back - base - snow
    return [("base", base), ("peaks", back), ("snow", snow), ("name", name - back - snow)]


@model("pen-pot-octopus", "Octopus pen pot", C,
       "A giant Pacific octopus with a hollow head for pens and eight curling arms that hold rings, clips and keys.",
       dict(body="terracotta", sucker="cream", dark="black"), view=dict(az=-78, el=30))
def octopus():
    H = 92
    def mantle(P):
        z = P[:, 2]
        a = np.arctan2(P[:, 1], P[:, 0])
        r = 24 + 10.5 * np.sin(np.clip((z - 6) / 92, 0, 1) * np.pi * .92) + .6 * np.sin(6 * a + 1) * np.sin(z * .1)
        return np.maximum((np.hypot(P[:, 0], P[:, 1]) - r) * .85, z - H)
    arms, suck = None, None
    rng = np.random.default_rng(7)
    for i in range(8):
        a0 = (i + .5) * TAU / 8 - TAU / 4
        turn = 1 if i % 2 else -1
        pts, rs = [], []
        n = 22
        px, py, ang = 20 * math.cos(a0), 20 * math.sin(a0), a0
        for k in range(n):
            t = k / (n - 1)
            rad_ = 8.6 * (1 - t) ** .8 + 2.5
            z = rad_ * .82 + 9 * max(0, 1 - k / 5) ** 2
            pts.append((px, py, z)); rs.append(rad_)
            ang += turn * (.02 + .42 * max(0, t - .3) ** 1.1 * 1.55)
            st = 4.6 - 1.6 * t
            px += st * math.cos(ang); py += st * math.sin(ang)
            if k > 4 and k % 2 == 0:
                q = ang + turn * TAU / 4
                s = ell(px + rad_ * .8 * math.cos(q), py + rad_ * .8 * math.sin(q), z * 1.05, 2.6 - 1.2 * t, 2.6 - 1.2 * t, 2.6 - 1.2 * t)
                suck = s if suck is None else suck | s
        arm = path(pts, rs)
        arms = arm if arms is None else arms | arm
    eye = ell(15, -25, 40, 7.6, 7, 8).mirror()
    lid = ell(15, -24, 47.5, 9.4, 7.4, 6.4, rx=14).mirror()
    pupil = ell(16.3, -31.4, 39.4, 3.7, 1.7, 1.9).mirror()
    body = S(mantle).blend(arms, 7).blend(lid, 2) | eye | suck | pupil
    lo, hi = (-82, -82, 0), (82, 82, 96)
    T = flat(mesh(body, lo, hi, .85), .0)
    hollow = cyl(20.5, 100, z=4, r2=25, n=128)
    T = max((T - hollow).decompose(), key=lambda m: m.volume())
    rest, parts = paint(T, [("dark", mesh(pupil, lo, hi, .5)), ("sucker", mesh((eye.grow(.05) - lid.grow(.02)) | suck.grow(.05), lo, hi, .7))])
    return [("body", rest), *parts]
