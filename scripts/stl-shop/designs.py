"""Practical models sold as files (Cults3D). One function per design.

A design returns (parts, shown):
  parts: {file name: solid}, each sitting on the bed the way it prints -> one STL each
  shown: [(colour, solid)] for the picture, props included
Optional third item: {3mf name: [(colour, solid)]} for multi-colour plates.
"""
import math, os, sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../shop-models"))
from lib import *  # noqa

DESIGNS = {}


def design(id, **meta):
    def wrap(fn):
        DESIGNS[id] = dict(id=id, build=fn, **meta)
        return fn
    return wrap


def upright(profile, width):
    """A side profile (depth, height) extruded across `width`, stood up in use."""
    return Manifold.extrude(profile, width).rotate([90, 0, 90])


# --- coin sorter -----------------------------------------------------------
# Diameters: Royal Canadian Mint. Each tray's holes sit between two coin sizes.
COINS = dict(toonie=28.0, loonie=26.5, quarter=23.88, nickel=21.2, dime=18.03)


@design("canadian-coin-sorter", view=dict(az=-58, el=24))
def coin_sorter():
    W, WALL, FLOOR, STEP = 112, 2.8, 2.0, 1.4

    def tray(hole, h):
        a, k = rect(W - 2 * STEP, W - 2 * STEP, 8), W / (W - 2 * STEP)
        t = ext(a, 2.61) + ext(a, 1.8, 2.6, scale_top=[k, k]) + ext(rect(W, W, 8.2), h - 4.38, 4.38)
        t -= box(W - 2 * WALL - 2 * STEP + 2.4, W - 2 * WALL - 2 * STEP + 2.4, h, 6, FLOOR)
        t -= ext(rect(W - 2 * STEP + .5, W - 2 * STEP + .5, 8.2), 9, h - 3.2)   # the tray above drops in here
        if hole:
            p, lim = hole + 3, W / 2 - WALL - STEP - .5
            def grid(dy, stagger):
                at = [((i + stagger * (j % 2) / 2) * p, j * dy) for j in range(-7, 8) for i in range(-7, 8)]
                return [(x, y) for x, y in at if max(abs(x), abs(y)) + hole / 2 <= lim]
            at = max(grid(p, 0), grid(p * math.sqrt(3) / 2, 1), key=len)
            cut = [cyl(hole / 2, 9, -3).translate([x, y, 0]) for x, y in at]
            t -= union(cut)
        return t
    d = COINS
    mid = lambda a, b: round((d[a] + d[b]) / 2 + .05, 1)
    T = [("1-toonies", tray(mid("toonie", "loonie"), 20)), ("2-loonies", tray(mid("loonie", "quarter"), 20)),
         ("3-quarters", tray(mid("quarter", "nickel"), 20)), ("4-nickels", tray(mid("nickel", "dime"), 20)),
         ("5-dimes", tray(0, 24))]
    lid = box(W, W, 2, 9.4) + (box(W - 2 * STEP - .1, W - 2 * STEP - .1, 2.8, 8, 1.99) - box(W - 9, W - 9, 9, 5, 1.98))
    parts = dict(T) | {"6-lid": lid}
    shown, z, cols = [], 0, ["yellow", "green", "blue", "orange", "red"]
    for (n, t), c in zip(reversed(T), cols):
        shown.append((c, t.translate([0, 0, z])))
        z += (24 if n[0] == "5" else 20) - 2.95 + 30 * (n[0] in "2")
    top = z - 20 + 2.95 + 2
    for i, (x, y) in enumerate([(-30, -30), (2, -30), (32, -28), (-18, 0), (14, 2), (-30, 30), (30, 32)]):
        shown.append(("grey", (cyl(14, 1.8, 0) - cyl(8.4, 1, 1.5)).translate([x, y, top])))
        shown.append(("yellow", cyl(8.4, .25, 1.5).translate([x, y, top])))
    return parts, shown


# --- soda can covers ----------------------------------------------------------
def can_cover(outline, regions, base):
    """A face plate with press-in colour pieces, and a clip that fits the can rim."""
    TH, IN = 3.2, 1.4
    plate, rest, pieces = ext(outline, TH), outline, []
    for name, col, cs in regions:                       # first wins
        cs = (cs ^ rest)
        rest = rest - cs
        pieces.append((name, col, cs))
    cut = union([ext(cs, IN + 1, TH - IN) for _, _, cs in pieces])
    parts = {"face": plate - cut}
    solid = [(base, plate - cut)]
    for name, col, cs in pieces:
        solid.append((col, ext(cs, IN, TH - IN)))
        parts[f"colour-{name}-{col}"] = ext(grow(cs, -.12), IN)
    for d in (54.0, 54.6, 55.2):
        clip = cyl(d / 2 + 2, 1.6) + (cyl(d / 2 + 2, 6.2) - cyl(d / 2, 9, 1.6))
        bumps = [hull(ball(.9, (d / 2 + .25, 0, 5.0), 16), ball(.9, (d / 2 + .25, 2.5, 5.0), 16)).rotate([0, 0, 60 * i]) for i in range(6)]
        parts[f"clip-{d:.1f}mm"] = clip + (union(bumps) ^ cyl(d / 2 + 1.5, 9))
    can = revolve([(0, 0), (24, 0), (33, 8), (33, 108), (0, 108)])
    neck = revolve([(0, 107.9), (32.9, 107.9), (27, 119), (27, 122), (0, 122)])
    tilt = lambda m: m.translate([0, 0, 124.4])
    shown = [("teal" if base == "black" else "red", can), ("grey", neck), (base, tilt(cyl(29.3, 1.6, -1.6)) + tilt(cyl(29.3, 5, -6) - cyl(27.4, 9, -7)))]
    shown += [(c, tilt(m)) for c, m in solid]
    return parts, shown, {"face-multicolour": solid}


def oval(x, y, a, b, rot=0):
    return circle(1, 96).scale([a, b]).rotate(rot).translate([x, y])


def both(cs):
    return cs + cs.mirror([1, 0])


@design("orca-can-cover", view=dict(az=-78, el=40))
def orca():
    body = circle(35)
    fin = grow(grow(poly([(-11, 28), (12, 28), (9, 40), (13, 52), (1, 45)]), -2), 2) + poly([(-11, 25), (12, 25), (10.5, 34), (-7, 34)])
    flip = both(oval(35, -11, 13, 6.5, -38))
    out = body + fin + flip
    belly = (oval(0, -27, 27, 20) ^ grow(body, -2.4))
    mouth = grow(circle(14, 128).translate([0, -8]) - circle(14.9, 128).translate([0, -6.6]), .35)
    return can_cover(out, [
        ("mouth", "black", mouth), ("belly", "white", belly - mouth),
        ("eyes", "white", both(oval(14.6, 3.2, 2.0, 2.0))),
        ("eye-patch", "white", both(oval(21, 13, 9, 5, -32))),
    ], "black")


@design("raccoon-can-cover", view=dict(az=-78, el=40))
def raccoon():
    head = oval(0, -2, 37, 32)
    ear = grow(poly([(12, 20), (33, 12), (31, 38)]), 4)
    out = head + both(ear)
    return can_cover(out, [
        ("nose", "black", oval(0, -13, 5.2, 3.8)),
        ("eyes", "white", both(oval(14.5, 3.6, 2.1, 2.1))),
        ("pupils", "black", both(oval(13, 1.5, 5.4, 6.2))),
        ("muzzle", "white", oval(0, -17, 14, 11)),
        ("mask", "charcoal", both(oval(17, -1.5, 15.5, 9.5, -24))),
        ("brow", "white", both(oval(15.5, 9.5, 14, 6, -20))),
        ("ears", "charcoal", both(grow(ear, -4.6))),
    ], "grey")


# --- texture rollers ----------------------------------------------------------
def roller(height, R=16.0, L=70.0, depth=1.1):
    """`height(u, v)` is 0 at the joints and 1 on a stone; stones press up in clay."""
    nu, zs = 480, np.linspace(0, L, 330)
    def ring(th, z):
        r = R - depth * height(th * R, np.full_like(th, z))
        return r * np.cos(th), r * np.sin(th)
    body = surface(ring, nu, zs)
    return body - cyl(4.2, L * 3, -L) - cyl(5.2, 1, -.001, r2=4.2) - cyl(4.2, 1.001, L - 1, r2=5.2)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


@design("miniature-base-texture-rollers", view=dict(az=-62, el=24))
def rollers():
    R, L = 16.0, 70.0
    C = TAU * R
    rng = np.random.default_rng(7)
    P = []
    while len(P) < 95:                                   # evenly spread stones, wrapped round
        q = rng.random((40, 2)) * [C, L]
        best = max(q, key=lambda a: min([math.hypot((a[0] - b[0] + C / 2) % C - C / 2, a[1] - b[1]) for b in P] or [9]))
        P.append(best)
    P = np.array(P)
    def cobble(u, v):
        du = (u[:, None] - P[:, 0] + C / 2) % C - C / 2
        d = np.sort(np.hypot(du, v[:, None] - P[:, 1]), 1)
        return smooth((d[:, 1] - d[:, 0] - .7) / 2.6)
    def bricks(nx, ny, joint=.55, ramp=.8):
        w, h = C / nx, L / ny
        def f(u, v):
            j = np.floor(v / h)
            a = (u / w + .5 * (j % 2)) % 1 * w
            b = v % h
            # joints that run round the roller get a gentler ramp so they print cleanly
            return np.minimum(smooth((np.minimum(a, w - a) - joint) / ramp), smooth((np.minimum(b, h - b) - joint) / 1.1))
        return f
    def planks(u, v):
        n = 14
        w = C / n
        k = np.floor(u / w)
        a = u % w
        cut = np.abs((v - (k * 29.7) % L + L / 2) % L - L / 2)
        e = np.minimum(np.minimum(a, w - a), cut * .45 + .1)
        grain = .13 * np.sin(a / w * 19 + 1.6 * np.sin(v * .23 + k * 2.1)) + .87
        return smooth((e - .4) / .7) * grain
    made = {"roller-cobblestone": roller(cobble), "roller-brick": roller(bricks(8, 11), depth=.8), "roller-planks": roller(planks, depth=1.0)}
    shown = [(c, m.translate([x, y, 0])) for (c, x, y), m in zip((("tan", -40, 0), ("terracotta", 0, -14), ("brown", 40, 0)), made.values())]
    return made, shown


# --- tiling -------------------------------------------------------------------
@design("tile-mitre-corner-jig", view=dict(az=-128, el=30))
def tile_jig():
    A, T, L = 55, 7, 90
    ell_ = rect(A, T).translate([A / 2, -T / 2]) + rect(T, A).translate([-T / 2, A / 2]) + rect(T, T).translate([-T / 2, -T / 2])
    ell_ = grow(grow(ell_, -1.2), 1.2)
    cradle = ext(ell_, L)
    cradle -= cyl(4.5, L * 3, -L)                       # glue relief along the corner
    vee = Manifold.extrude(poly([(-3, -4), (1, -4), (1, 4)]), 40).rotate([90, 0, 0]).translate([0, 20, 0])   # sloped top, so no overhang
    for z in (L * .27, L * .73):                        # rubber band notches on both arm ends
        cradle -= vee.translate([A, 0, z]) + vee.rotate([0, 0, 90]).translate([0, A, z])
    inner = grow(poly([(0, 0), (44, 0), (0, 44)]), -1.5)
    inner = grow(inner, 1.5) - circle(5) - rect(12, 12, 3).rotate(45).translate([14.5, 14.5])
    parts = {"outside-cradle": cradle, "inside-square": ext(inner, 60)}
    t = 9
    a = poly([(0, 0), (75, 0), (75, t), (t, t)])
    b = poly([(0, 0), (0, 75), (t, 75), (t, t)])
    shown = [("orange", cradle), ("white", ext(grow(a, -.1), 115)), ("cream", ext(grow(b, -.1), 115)), ("blue", ext(inner, 60).translate([t + .2, t + .2, 30]))]
    return parts, shown
