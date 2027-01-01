"""Planters and vases."""
import numpy as np

from lib import *
from scenery import *

C = "Planters & vases"


@model("vase-candy-twist", "Candy twist vase", C,
       "Twelve fluted ribs spiral from foot to rim in alternating colours. For dried stems, or drop a glass tube inside for fresh ones.",
       dict(body="white", twist="teal", rim="navy"), view=dict(az=-60, el=16))
def twist():
    H, n, turn = 190, 12, 0.34
    prof = lambda z: 27 + 16 * np.sin(np.clip(z / H, 0, 1) * 2.55 + .35) - 8.5 * np.clip((z / H - .72) / .28, 0, 1) ** 1.4 + 6 * np.clip((z / H - .88) / .12, 0, 1) ** 2
    def shell(inset):
        def f(th, z):
            zz = np.clip(z, 0, H)
            a = th - turn * TAU * zz / H
            flute = 3.0 * (np.abs(np.cos(a * n / 2)) ** .8 - .45) * np.clip(zz / 14, .25, 1) * np.clip((H - zz) / 8, .15, 1)
            r = prof(zz) + flute - inset
            return r * np.cos(th), r * np.sin(th)
        return f
    zs = np.linspace(0, H, 120)
    outer = surface(shell(0), 384, zs)
    inner = surface(shell(2.2), 384, np.linspace(3, H + 1, 110))
    body = outer - inner
    zq = np.linspace(-1, H + 1, 90)
    sect = []
    for i in range(0, n, 2):
        c = (i + .5) * TAU / n
        def wedge(th, z, c=c):
            a = turn * TAU * z / H + c
            # A thin wedge from the middle out past the wall, following the twist.
            t = np.interp(th, [0, TAU * .25, TAU * .5, TAU * .75, TAU], [0, 0, 0, 0, 0])
            u = th / TAU
            hw = TAU / n / 2
            ang = np.where(u < .5, -hw + 2 * hw * (u / .5), hw - 2 * hw * ((u - .5) / .5))
            rr = np.where(u < .5, 70.0, 4.0)
            return rr * np.cos(a + ang), rr * np.sin(a + ang)
        sect.append(surface(wedge, 40, zq))
    tw = union(sect)
    ring = box(200, 200, 4.5, z=H - 4.5) + box(200, 200, 4, z=0)
    rest, parts = paint(body, [("rim", ring), ("twist", tw)])
    return [("body", rest), *parts]


def wall(R, H, t=2.4, floor=3, drain=True, taper=0.0):
    out = cyl(R - taper, H, r2=R, n=192)
    m = out - cyl(R - taper - t, H + 1, z=floor, r2=R - t, n=192)
    if drain:
        m = m - union([cyl(3, 20, z=-5, n=32).translate([(R - taper) * .5 * math.cos(a), (R - taper) * .5 * math.sin(a), 0]) for a in np.arange(5) * TAU / 5])
    return m


def saucer(R, h=9, t=2.2):
    prof = [[0, 0], [R + 3, 0], [R + 7, h], [R + 7 - t, h], [R + 3 - t * .7, t], [0, t]]
    ribs = union([box(R * 1.7, 2.4, 1.6, z=t - .1).rotate([0, 0, a]) for a in (0, 60, 120)])
    return revolve(prof, 192) + ribs


@model("planter-north-shore", "North Shore planter", C,
       "Four ridgelines step back round the pot, from dark forest to snowy peaks. Drain holes and a matching saucer. Fits a 4 inch nursery pot.",
       dict(body="sky", far="grey", mid="sage", near="forest"), view=dict(az=-60, el=18))
def northshore():
    R, H = 58, 108
    pot = wall(R, H)
    W = TAU * R
    out = [("body", pot)]
    th = np.arange(720) * TAU / 720
    cut = pot + cyl(R - 1, H + 2, z=-1, n=192)
    prev = None
    for slot, base, h, d, seed in [("near", 14, 26, 3.6, 5), ("mid", 30, 32, 2.4, 11), ("far", 44, 46, 1.2, 23)]:
        f = ridge(W, base, h, seed, peaks=7)
        z = f(th * R)
        # A sleeve whose top edge is the skyline.
        ri, ro = R - .6, R + d
        ring = lambda r, zz: np.c_[r * np.cos(th), r * np.sin(th), zz]
        V = np.r_[ring(ro, 0 * th), ring(ro, z - (.0)), ring(ri, z + (ro - ri) * .0), ring(ri, 0 * th)]
        i = np.arange(720); j = (i + 1) % 720
        F = np.concatenate([np.r_[np.c_[a * 720 + i, a * 720 + j, b * 720 + j], np.c_[a * 720 + i, b * 720 + j, b * 720 + i]] for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))])
        s = to_manifold(V, F)
        out.append((slot, s))
    # Nearer ranges own the space where they overlap farther ones.
    body = pot
    near, mid, far = (m for _, m in out[1:])
    mid = mid - near
    far = far - near - mid
    snow = None
    body = pot - near - mid - far
    dish = saucer(R + 3.6)
    shown = [("body", body.translate([0, 0, 2.6 + 1.4])), ("far", far.translate([0, 0, 4])), ("mid", mid.translate([0, 0, 4])), ("near", union([near.translate([0, 0, 4]), dish]))]
    printed = [("body", body), ("far", far), ("mid", mid), ("near", near + dish.translate([R * 2 + 20, 0, 0]))]
    return printed, shown


@model("planter-gem", "Faceted gem planter", C,
       "Sharp triangular facets that catch the light, with a contrast base that doubles as the saucer. Drain holes inside.",
       dict(body="terracotta", base="cream"), view=dict(az=-68, el=20, flat=True))
def gem():
    n = 8
    rows = [(0, 38, 0), (22, 55, .5), (52, 57, 1), (80, 63, 1.5), (104, 50, 2)]
    def shell(inset, zlo=None, zhi=None):
        V, F = [], []
        for z, r, off in rows:
            r = r - inset
            for k in range(n):
                a = (k + off) * TAU / n
                V.append((r * math.cos(a), r * math.sin(a), z if zlo is None or z else zlo))
        for i in range(len(rows) - 1):
            for k in range(n):
                a, b = i * n + k, i * n + (k + 1) % n
                c, d = (i + 1) * n + k, (i + 1) * n + (k + 1) % n
                F += [(a, b, c), (b, d, c)]
        lo, hi = len(V), len(V) + 1
        V += [(0, 0, V[0][2]), (0, 0, V[(len(rows) - 1) * n][2])]
        t = (len(rows) - 1) * n
        for k in range(n):
            F += [(lo, (k + 1) % n, k), (hi, t + k, t + (k + 1) % n)]
        return to_manifold(V, F)
    pot = shell(0)
    cav = (shell(3.4).trim_by_plane([0, 0, 1], 3)) + (ext(ngon(46.6, n, 0), 6, 103.9))
    pot = pot - cav - union([cyl(3, 20, z=-5, n=24).translate([18 * math.cos(a), 18 * math.sin(a), 0]) for a in np.arange(5) * TAU / 5])
    foot = ext(ngon(50, n, 0), 16, scale_top=(1.16, 1.16)) - ext(ngon(47.4, n, 0), 16, 2.4, scale_top=(1.17, 1.17))
    foot = foot + union([box(80, 2.4, 1.6, z=2.3).rotate([0, 0, a]) for a in (0, 60, 120)])
    shown = [("body", pot.translate([0, 0, 4])), ("base", foot)]
    return [("body", pot), ("base", foot.translate([124, 0, 0]))], shown


@model("planter-fair-isle", "Fair Isle knit planter", C,
       "Every stitch is modelled: a chunky knit pot with cedars and snowflakes worked into the pattern, like a cabin sweater for your plant.",
       dict(body="cream", yarn="red", accent="forest"), view=dict(az=-64, el=16))
def knit():
    cols, rows, R = 60, 26, 56
    sw, sh = TAU * R / cols, 4.4
    H = rows * sh
    # 12-stitch repeat, read from the bottom up.
    pat = ["............", "R.R.R.R.R.R.", ".R.R.R.R.R.R", "............", "......G.....", "......G.....", "..GGGGGGGGG.", "...GGGGGGG..", "....GGGGG...", "...GGGGGGG..",
           "....GGGGG...", ".....GGG....", "......G.....", "............", "R.R.R.R.R.R.", "............", "......R.....", "..R...R...R.", "...R..R..R..", "....R.R.R...",
           "..RRRRRRRRR.", "....R.R.R...", "...R..R..R..", "..R...R...R.", "......R.....", "............"]
    nu, nz = cols * 14, rows * 9
    th = np.arange(nu) * TAU / nu
    def rad(z):
        u = th / TAU * cols
        c = u % 1
        x = np.abs(c - .5) * 2                 # 0 at the stitch middle, 1 at its sides
        v = z / sh - x * .85 + .4              # each stitch is a V
        k = v % 1
        leg = np.sqrt(np.clip(1 - ((x - .5) / .52) ** 2, 0, 1))
        lens = np.sin(np.pi * np.clip(k, 0, 1)) ** .5
        return R + 2.0 * leg * (.35 + .65 * lens)
    zs = np.linspace(0, H, nz)
    outer = surface(lambda t, z: (rad(z) * np.cos(t), rad(z) * np.sin(t)), nu, zs)
    pot = outer - cyl(R - 2, H, z=3, n=192) - union([cyl(3, 20, z=-5, n=24).translate([28 * math.cos(a), 28 * math.sin(a), 0]) for a in np.arange(5) * TAU / 5])
    regs = {"R": [], "G": []}
    for r in range(rows):
        for c in range(cols):
            p = pat[r][c % 12]
            if p == ".":
                continue
            # One V-shaped stitch as a chunk of the wall.
            pts, m = [], 7
            for e, sgn in ((0, 1), (1, -1)):
                for q in (range(m) if sgn > 0 else range(m - 1, -1, -1)):
                    cc = q / (m - 1)
                    x = abs(cc - .5) * 2
                    pts.append(((c + cc) * sw, (r + e - .4 + x * .85) * sh))
            regs[p].append(poly(pts))
    col = {}
    for k, L in regs.items():
        cs = CrossSection.batch_boolean(L, OpType.Add)
        slab = ext(cs, 8, -1.2)
        slab = slab.refine_to_length(3)
        col[k] = slab.warp_batch(lambda v: np.c_[(R + v[:, 2]) * np.cos(v[:, 0] / R), (R + v[:, 2]) * np.sin(v[:, 0] / R), v[:, 1]])
    rest, parts = paint(pot, [("yarn", col["R"]), ("accent", col["G"])])
    return [("body", rest), *parts]


@model("planter-herb", "Self-watering herb pot", C,
       "A woven-look pot that sits in its own water tank: fill it at the spout and the soil sips through a wick foot as it needs it. Basil's best friend.",
       dict(body="white", tank="sage"), view=dict(az=-50, el=22), material="PETG")
def herb():
    R, H = 52, 96
    nu, n = 480, 24
    def weave(t, z):
        a = t * n / TAU
        k = np.floor(z / 7)
        s = np.sin(np.pi * (a + (k % 2)))
        r = R + 1.5 * s * np.sin(np.pi * ((z / 7) % 1)) ** .6 * (z < H - 5) 
        return r * np.cos(t), r * np.sin(t)
    pot = surface(weave, nu, np.linspace(0, H, 150)) - cyl(R - 3.6, H, z=3, n=192)
    # Wick foot: a slotted cup that dips into the tank.
    foot = cyl(16, 24, z=-22, r2=18, n=64) - cyl(14, 30, z=-20, r2=15.6, n=64) 
    foot = foot - union([box(60, 2.2, 13, z=-19).rotate([0, 0, a]) for a in range(0, 180, 30)])
    cupflange = cyl(22, 2, z=0, n=64) - cyl(15.4, 4, z=-1, n=64)
    cup = (foot.trim_by_plane([0, 0, -1], 0) + (cyl(18, 3.4, z=-.1, n=64) - cyl(15.6, 5, z=-1, n=64))) + cupflange.translate([0, 0, 3.2])
    pot = pot - cyl(18.35, 10, z=-1, n=64)
    pot = pot - union([cyl(1.6, 10, z=-1, n=16).translate([32 * math.cos(a), 32 * math.sin(a), 0]) for a in np.arange(8) * TAU / 8])
    T, th = R + 9, 40
    tank = revolve([[0, 0], [T - 5, 0], [T, 6], [T, th], [T - 2.4, th], [T - 2.4, 6.6], [T - 6, 2.6], [0, 2.6]], 192)
    # Ledge the pot sits on, with a 45 degree underside.
    ledge = revolve([[T - 2.6, 12.4], [T - 2.6, 26], [R - 5.5, 26], [R - 5.5, 24.6]], 192)
    ledge = ledge - union([cyl(4, 40, z=5, n=24).translate([(R - 1) * math.cos(a), (R - 1) * math.sin(a), 0]) for a in np.arange(4) * TAU / 4 + .8])
    sp = hull(cyl(11, 1, z=th - 1, n=64).translate([T + 5, 0, 0]), cyl(5, 1, z=8, n=64).translate([T - 5, 0, 0]))
    spi = hull(cyl(8.8, 1, z=th + .5, n=64).translate([T + 5, 0, 0]), cyl(3, 1, z=11, n=64).translate([T - 5, 0, 0]))
    inside = cyl(T - 2.4, th, z=27, n=192)
    tank = (tank + (sp - cyl(T - 2.4, th + 2, z=-1, n=192)) + ledge) - spi 
    tank = tank + cyl(T - 5, 2.6, n=192)
    shown = [("tank", tank + cup.translate([0, 0, 26.1])), ("body", pot.translate([0, 0, 26.1]))]
    cupz = cup.bounding_box()
    printed = [("tank", tank + cup.rotate([180, 0, 0]).translate([T + 26, 85, cupz[5]])), ("body", pot.translate([T * 2 + 22, 0, 0]))]
    return printed, shown


@model("planter-d20", "D20 planter", C,
       "A natural 20 for the windowsill. Every number is inlaid in a second colour, with a drain hole and a round tray to stand on.",
       dict(body="purple", number="yellow"), view=dict(az=-90, el=24, flat=True))
def d20():
    p = (1 + 5 ** .5) / 2
    V = np.array([(s1 * a, s2 * b, 0) for a, b in ((1, p),) for s1 in (-1, 1) for s2 in (-1, 1)], float)
    V = np.r_[V, V[:, [2, 0, 1]], V[:, [1, 2, 0]]]
    H = Manifold.hull_points(V.tolist())
    faces = []
    e = 2.0
    for i in range(12):
        for j in range(i + 1, 12):
            for k in range(j + 1, 12):
                if max(abs(np.linalg.norm(V[a] - V[b]) - e) for a, b in ((i, j), (j, k), (i, k))) < 1e-6:
                    faces.append((i, j, k))
    R = 62 / np.linalg.norm(V[0])
    # Stand it on a face: turn that face's normal straight down.
    n0 = V[list(faces[0])].mean(0); n0 /= np.linalg.norm(n0)
    def align(a, b):
        v, c = np.cross(a, b), a @ b
        K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        return np.eye(3) + K + K @ K / (1 + c)
    Q = align(n0, np.array([0, 0, -1.0]))
    V = V @ Q.T * R
    solid = Manifold.hull_points(V.tolist())
    d = max(-(V[list(faces[0])].mean(0)[2]), 0)
    inner = solid.scale([.93] * 3)
    order = sorted(range(20), key=lambda f: (round(V[list(faces[f])].mean(0)[2], 1), math.atan2(*V[list(faces[f])].mean(0)[:2])))
    nums = {}
    front = max(order[10:19], key=lambda f: -V[list(faces[f])].mean(0)[1])
    seq = [x for x in [1, 7, 13, 5, 11, 17, 3, 9, 15, 2, 8, 14, 4, 10, 16, 6, 12, 18, 19, 20] if x != 20]
    it = iter(seq)
    digits = []
    for f in order:
        c = V[list(faces[f])].mean(0)
        nrm = c / np.linalg.norm(c)
        if nrm[2] > .99:
            continue
        num = 20 if f == front else next(it)
        up = max((V[i] - c for i in faces[f]), key=lambda v: v[2] * 1.0 + 1e-3 * v[0])
        up = up - nrm * (up @ nrm); up /= np.linalg.norm(up)
        x = np.cross(up, nrm)
        if nrm[2] < -.99:
            continue
        t = text(str(num), 13 if num < 10 else 11.5, "Poppins-Bold")
        if num in (6, 9):
            t = t + rect(7, 1.6).translate([0, -9.4])
        g = ext(t, 3.2, -1.6)
        M = np.c_[x, up, nrm, c]
        digits.append(g.transform(M))
    pot = solid - inner
    pot = pot.trim_by_plane([0, 0, -1], -(V[:, 2].max() - 4))
    pot = pot - cyl(4, 60, z=-80, n=32)
    ds = union(digits) ^ solid
    numb = ds ^ pot
    pot = pot - ds
    z0 = -V[:, 2].min()
    pot, numb = pot.translate([0, 0, z0]), numb.translate([0, 0, z0])
    tray = revolve([[0, 0], [40, 0], [44, 7], [41.8, 7], [38.4, 2.2], [0, 2.2]], 160) + union([box(64, 2.4, 1.6, z=2.1).rotate([0, 0, a]) for a in (0, 60, 120)])
    shown = [("body", pot.translate([0, 0, 3.7]) + tray), ("number", numb.translate([0, 0, 3.7]))]
    return [("body", pot + tray.translate([118, 0, 0])), ("number", numb)], shown
