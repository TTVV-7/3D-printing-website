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


# --- trading cards -----------------------------------------------------------
def slot(y, z, w, depth, tilt):
    """Slot opening at (y, z), leaning back `tilt` degrees."""
    return rect(w, 2 * depth).rotate(-tilt).translate([y, z])


@design("graded-card-riser", view=dict(az=-52, el=20))
def card_riser():
    WIDTH, D, TILT, W = 176, 34, 10, 9.4
    pts = [(0, 0), (3 * D, 0)]
    for i in (2, 1, 0):
        z = 20 + 27 * i
        pts += [((i + 1) * D, z), (i * D, z)]
    prof = grow(grow(poly(pts), -1.5), 1.5)
    for i in range(3):
        prof -= slot(i * D + 15, 20 + 27 * i, W, 13, TILT)
    hollow = grow(prof, -2.4)
    part = ext(prof, WIDTH) - ext(hollow, WIDTH, 2.4)
    use = part.rotate([90, 0, 90])
    shown = [("charcoal", use)]
    for i in range(3):
        for k, x in enumerate((44, 132)):
            slab = box(81, 6.3, 135, 1.5).translate([0, 0, 0])
            face = box(63, .4, 88).translate([0, -3.3, 8])
            lab = box(70, .4, 20).translate([0, -3.3, 108])
            for c, m in (("white", slab), (["red", "blue", "green", "orange", "purple", "teal"][i * 2 + k], face), ("grey", lab)):
                shown.append((c, m.rotate([-TILT, 0, 0]).translate([x, i * D + 13.2, 20 + 27 * i - 12.2])))
    return {"riser-2-wide": part}, shown


@design("graded-card-stand", view=dict(az=-50, el=18))
def card_stand():
    TILT = 12
    parts, shown = {}, []
    for n, (name, w) in enumerate((("toploader-3mm", 3.2), ("psa-7mm", 7.0), ("cgc-8mm", 8.3), ("bgs-sgc-9mm", 9.4))):
        prof = grow(grow(poly([(0, 0), (64, 0), (64, 7), (42, 25), (16, 25), (0, 9)]), -3), 3)
        prof -= slot(27, 25, w, 16, TILT)
        prof -= grow(poly([(43, 6), (54, 6), (43, 15)]), -.5)
        parts[f"stand-{name}"] = ext(prof, 58)
        if n == 1:
            shown.append(("black", upright(prof, 58)))
            for c, m in (("white", box(81, 6.3, 135, 1.5)), ("orange", box(63, .4, 88).translate([0, -3.3, 8])), ("grey", box(70, .4, 20).translate([0, -3.3, 108]))):
                shown.append((c, m.rotate([-TILT, 0, 0]).translate([29, 24, 10])))
    return parts, shown


@design("toploader-dispenser", view=dict(az=-60, el=26))
def dispenser():
    IW, ID, H, T, GAP = 80, 106, 75, 2.4, 3.2
    ow, od = IW + 2 * T, ID + 2 * T
    body = box(ow, od, H, 3) - box(IW, ID, 3 * H, .8, -H)
    front = box(IW, 10, GAP, z=0).translate([0, -od / 2, 0])
    window = Manifold.extrude(rect(34, 100, 17), 20).rotate([90, 0, 0]).translate([0, -od / 2 + 10, 0])
    body = body - front - window
    base = box(ow + 5.4, od + 5.4, T, 4.5)
    lip = box(ow + 5.4, od + 5.4, 6, 4.5) - box(ow + .5, od + .5, 20, 3, -5) - box(400, 60, 40, z=-9).translate([0, -od / 2 - 12, 0])
    base += lip
    thumb = ext(rect(30, 44, 15), 20, -5).translate([0, -od / 2 - 2.7, 0])
    base -= thumb
    parts = {"box-print-upside-down": body.rotate([180, 0, 0]).translate([0, 0, H]), "base": base}
    shown = [("blue", body.translate([0, 0, T])), ("charcoal", base)]
    shown += [("white" if i % 2 else "grey", box(76, 102, 1.8, 2).translate([0, -14 if i == 0 else 0, T + .1 + i * 1.95])) for i in range(24)]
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


# --- plant trellis --------------------------------------------------------------
@design("stackable-vine-trellis", view=dict(az=-68, el=14))
def trellis():
    X, H, T = 40, 150, 4.4
    def tongue(g=0.0):
        return grow(poly([(-2.6, 1), (2.6, 1), (4.2, -7), (-4.2, -7)]), g) if g else poly([(-2.6, 1), (2.6, 1), (4.2, -7), (-4.2, -7)])
    def rail(x, y0, y1):
        return rect(5.5, y1 - y0).translate([x, (y0 + y1) / 2])
    def pad(x, y):
        return rect(15, 14, 4).translate([x, y - 7])
    def leaf(x, y, rot, s=1.0):
        a = circle(9 * s).translate([5.4 * s, 0]) ^ circle(9 * s).translate([-5.4 * s, 0])
        return a.translate([0, 8.2 * s]).rotate(rot).translate([x, y])
    def vine(y0, y1, phase, amp=17):
        ys = np.linspace(y0, y1, 90)
        xs = amp * np.sin((ys - y0) / (y1 - y0) * TAU + phase)
        return CrossSection.batch_boolean([CrossSection.batch_hull([circle(1.7, 16).translate([xs[i], ys[i]]), circle(1.7, 16).translate([xs[i + 1], ys[i + 1]])]) for i in range(89)], OpType.Add)
    sides = lambda f: f(-X) + f(X)
    sock = sides(lambda x: tongue(.2).translate([x, H]))
    mod = sides(lambda x: rail(x, 0, H) + pad(x, H) + tongue().translate([x, 0]))
    for y in (4, 52, 100, H - 5):
        mod += rect(2 * X, 4).translate([0, y])
    mod += vine(4, H - 5, 0) + vine(4, H - 5, math.pi)
    for x, y, r in ((17, 40, -60), (-17, 40, 60), (17, 112, -120), (-17, 112, 120), (0, 75, -50), (0, 75, 50)):
        mod += leaf(x, y, r)
    mod -= sock
    stake = lambda x: rail(x, -60, 0) + pad(x, 0) + poly([(x - 2.75, -59), (x + 2.75, -59), (x, -78)])
    foot = sides(stake) + rect(2 * X, 5).translate([0, -7]) - sides(lambda x: tongue(.2).translate([x, 0]))
    arch = (circle(X + 2.75, 160) - circle(X - 2.75, 160)) ^ rect(200, 100).translate([0, 50])
    arch += sides(lambda x: tongue().translate([x, 0]) + rect(5.5, 2).translate([x, 0])) + rect(3.6, X).translate([0, X / 2 + 1]) + rect(2 * X, 4).translate([0, 2])
    for x, y, r in ((0, 14, 55), (0, 14, -55), (0, 24, 35), (0, 24, -35)):
        arch += leaf(x, y, r, .95)
    low = lambda cs: ext(cs, T)
    parts = {"module": low(mod), "stakes": low(foot), "arch-top": low(arch)}
    up = lambda m, z: m.rotate([90, 0, 0]).translate([0, T / 2, z])
    pot = revolve([(0, 0), (38, 0), (56, 88), (60, 88), (60, 100), (54, 100), (52, 90), (0, 90)])
    shown = [("terracotta", pot), ("brown", cyl(52, 2, 89)), ("forest", up(low(foot), 101)), ("green", up(low(mod), 101)), ("forest", up(low(mod), 101 + H)), ("green", up(low(arch), 101 + 2 * H))]
    return parts, shown


# --- sewing -------------------------------------------------------------------
@design("sewing-bobbin-tray", view=dict(az=-62, el=38))
def bobbins():
    NX, NY, P, H = 6, 4, 24, 9
    w, d = NX * P + 4, NY * P + 4
    tray = chamfer_ext(rect(w, d, 7), H, 1.0)
    at = [((i - (NX - 1) / 2) * P, (j - (NY - 1) / 2) * P) for j in range(NY) for i in range(NX)]
    tray -= union([(cyl(10.9, H, 2) + cyl(10.9, 1, H - .8, r2=11.8)).translate([x, y, 0]) for x, y in at])
    cols = ["red", "blue", "green", "purple", "orange", "teal", "pink", "yellow"]
    shown = [("cream", tray)]
    for k, (x, y) in enumerate(at):
        if k in (5, 16):
            continue
        ring = cyl(10.15, 1) + cyl(10.15, 1, 10.7) + cyl(4.5, 11.7) - cyl(3, 30, -5)
        shown += [("white", ring.translate([x, y, 2.05])), (cols[(k * 3 + k // 6) % 8], (cyl(9.2, 9.6, 1.05) - cyl(4.6, 30, -5)).translate([x, y, 2.05]))]
    return {"tray-24-bobbins": tray}, shown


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
