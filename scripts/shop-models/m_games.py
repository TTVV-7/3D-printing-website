"""Games and gifts."""
import numpy as np

from lib import *
from scenery import *


@model("dice-tower-keep", "Castle dice tower", "Games & gifts",
       "Drop your dice in the battlements and they tumble down three hidden ramps into the courtyard. Real stone texture, arrow slits and a wooden door.",
       dict(stone="grey", roof="red", wood="brown", dark="charcoal"), view=dict(az=-58, el=24))
def tower():
    A, H, t = 62, 150, 3.4                    # outside width, height, wall
    out = box(A, A, H)
    inn = box(A - 2 * t, A - 2 * t, H + 2, z=3)
    # Stonework: staggered blocks, each a hair prouder than the joints.
    rng = np.random.default_rng(5)
    blocks = []
    bh = 7.5
    def face(rot):
        L = []
        for r in range(int(H / bh)):
            x = -A / 2 - (0 if r % 2 else 7)
            while x < A / 2:
                w = rng.uniform(11, 17)
                a, b = max(x + .6, -A / 2 - 1.1), min(x + w - .6, A / 2 + 1.1)
                if b - a > 3:
                    d = rng.uniform(.7, 1.4)
                    q = rect(b - a, bh - 1.2, 1).translate([(a + b) / 2, r * bh + bh / 2])
                    L.append(ext(q, d + 1, -1).rotate([90, 0, 0]).translate([0, -A / 2, 0]))
                x += w
        return union(L).rotate([0, 0, rot])
    skin = union([face(r) for r in (0, 90, 180, 270)])
    door = CrossSection.batch_hull([rect(40, 1).translate([0, .5]), circle(20, 64).translate([0, 24])])
    dway = ext(door, 30).rotate([90, 0, 0]).translate([0, -A / 2 + 12, 3])
    walls = (out + skin) - inn
    # Arrow slits.
    slits = []
    for r in (0, 90, 180, 270):
        for z in ((92,) if r == 0 else (60, 100)):
            sl = (rect(2.6, 17, 1.2) + rect(8, 2.6, 1.2)).translate([0, z])
            slits.append(ext(sl, 14).rotate([90, 0, 0]).translate([0, -A / 2 + 8, 0]).rotate([0, 0, r]))
    walls = walls - union(slits) - dway
    # Ramps at 45 degrees from alternating walls: they print without supports.
    I = A / 2 - t + .3
    ramps = []
    def ramp(sign, ztop, reach):
        pts = [(-I, ztop), (-I, ztop - 3.7), (-I + reach, ztop - reach - 3.7), (-I + reach, ztop - reach)]
        return ext(poly(pts), 2 * I).rotate([90, 0, 0]).translate([0, I, 0]).scale([sign, 1, 1]) if sign > 0 else ext(poly(pts), 2 * I).rotate([90, 0, 0]).translate([0, I, 0]).mirror([1, 0, 0])
    # 44 mm apart, so a 22 mm d20 has 25 mm to get past each lip.
    ramps += [ramp(1, 146, 30), ramp(-1, 102, 30)]
    last = ext(poly([(I, 0), (I, 36), (I - 4, 36), (-I, 3 + .0), (-I, 0)]), 2 * I).rotate([90, 0, 0]).translate([0, I, 0]).rotate([0, 0, 90])
    ramps = union(ramps + [last])
    # Crown: corbelled battlements.
    crown = []
    K = A + 12
    cb = hull(box(A, A, .1, z=H - 7), box(K, K, .1, z=H)) + box(K, K, 7, z=H)
    mer = []
    for r in range(4):
        for i in (-1, 0, 1):
            mer.append(box(13, 6, 9, 1, z=H + 6.9).translate([i * (K / 2 - 6.5), -K / 2 + 3, 0]).rotate([0, 0, 90 * r]))
    crown = (cb + union(mer)) - box(A - 2 * t, A - 2 * t, 60, z=H - 20) - hull(box(A - 2 * t, A - 2 * t, .1, z=H), box(K - 8, K - 8, .1, z=H + 7.1)) - box(K - 12, K - 12, 30, 0, z=H + 7)
    # Courtyard tray.
    TW, TD = 104, 92
    ty = -A / 2 - TD / 2 + 4
    tray = box(TW, TD, 20, 6) - box(TW - 7, TD - 7, 40, 4, z=3)
    lowm = []
    for x in np.arange(-TW / 2 + 7, TW / 2 - 3, 13):
        lowm.append(box(7.4, 3.5, 6, .6, z=19.9).translate([x, -TD / 2 + 1.75, 0]))
    for y in np.arange(-TD / 2 + 14, TD / 2 - 12, 13):
        for sx in (-1, 1):
            lowm.append(box(3.5, 7.4, 6, .6, z=19.9).translate([sx * (TW / 2 - 1.75), y, 0]))
    tray = (tray + union(lowm)).translate([0, ty, 0])
    tray = tray - box(A - 2 * t, 40, 60, z=3).translate([0, -A / 2 + 4, 0]) - box(A - 1, A - 1, 80, z=-1)
    # Cobbles in the courtyard floor.
    cob = []
    for i, y in enumerate(np.arange(-TD / 2 + 8, TD / 2 - 8, 8)):
        for x in np.arange(-TW / 2 + 9 + (i % 2) * 4.5, TW / 2 - 6, 9):
            cob.append(ext(rect(8.2, 7.2, 2), .7, 2.9).translate([x, y + ty, 0]))
    cob = union(cob) ^ box(TW - 7.4, TD - 7.4, 20, 4).translate([0, ty, 0]) - box(A + 3, A + 3, 80, z=-1)
    # Banners and door frame.
    frame = ext(grow(door, 3.4) - door - rect(80, 20).translate([0, -10]), 3.4).rotate([90, 0, 0]).translate([0, -A / 2 - .2, 3])
    ban = ext(poly([(-7, 0), (7, 0), (7, 34), (-7, 34)]) - poly([(-5, -1), (5, -1), (0, 7)]), 2.6).rotate([90, 0, 0]).translate([0, -A / 2 - .4, 104]) 
    ban = union([ban.translate([dx, 0, 0]) for dx in (-19, 19)])
    rod = union([box(19, 3.4, 2.6, 1, z=137.6).translate([dx, -A / 2 - 1.8, 0]) for dx in (-19, 19)])
    # Doors swung open against the wall.
    leafd = union([box(3, 18, 30, z=3).translate([sx * 22.6, -A / 2 - 9.5, 0]) for sx in (-1, 1)]) + union([box(4, 18, 2.4, z=z).translate([sx * 22.6, -A / 2 - 9.5, 0]) for sx in (-1, 1) for z in (9, 25)])
    stone = union([walls, ramps, tray]) - dway.trim_by_plane([0, 1, 0], -A / 2 - 6)
    roof = (crown + ban)
    wood = union([leafd, rod]) - ban
    roof = roof - rod
    stone = stone - roof - wood - frame - cob
    dark = union([frame, cob]) - roof - wood
    return [("stone", biggest(stone, 1)), ("roof", crown + ban - wood), ("wood", wood), ("dark", dark)]


@model("tic-tac-toe-peaks", "Peaks and cedars tic-tac-toe", "Games & gifts",
       "Five little mountains against five little cedars. A matching side tray keeps all ten pieces together.",
       dict(board="tan", tree="forest", peak="grey", snow="white"), view=dict(az=-62, el=36))
def ttt():
    c, n = 38, 3
    W = c * n + 12
    board = chamfer_ext(rect(W, W, 8), 10, 1.4)
    wells = union([ext(rect(c - 4, c - 4, 5), 9, 6.4).translate([(i - 1) * c, (j - 1) * c, 0]) for i in range(3) for j in range(3)])
    board = board - wells
    tray = chamfer_ext(rect(W, 44, 8), 10, 1.4) - union([cyl(9.6, 20, z=3, n=48).translate([(i - 2) * 23.5, y, 0]) for i in range(5) for y in (-10.4, 10.4)])
    tray = tray.translate([0, -W / 2 - 24, 0])
    def tree():
        L = [cyl(8.6, 2.6, n=48)]
        L.append(cyl(3, 6, z=2, n=24))
        for i, (r, z, h) in enumerate([(9, 6, 11), (7.4, 12, 10.5), (5.6, 18, 11)]):
            pts = []
            for k in range(24):
                a = k * TAU / 24
                q = r * (1 if k % 2 else .84)
                pts.append((q * math.cos(a), q * math.sin(a)))
            # A 45 degree skirt below each tier keeps it support-free.
            L.append(ext(poly(pts), h, z, scale_top=(.12, .12)))
            L.append(ext(poly(pts).scale([.42, .42]), r * .58, z - r * .58 + .01, scale_top=(1 / .42, 1 / .42)))
        return union(L)
    def peak(seed):
        rng = np.random.default_rng(seed)
        pts = [(9 * math.cos(a), 9 * math.sin(a), 0) for a in np.arange(9) * TAU / 9 + .2]
        tops = [(-1.4, 1, 25), (4.6, -2.6, 16.5), (-5, -3.6, 12)]
        m = union([Manifold.hull_points([(p[0] * k + x * .3, p[1] * k + y * .3, 2.2) for p in pts] + [(x, y, z), (x + 1.2, y + .4, z - 1.4)]) for (x, y, z), k in zip(tops, (.9, .8, .72))])
        m = m + cyl(8.6, 2.6, n=48)
        z = [(12 * math.cos(a), 12 * math.sin(a), 15.4 + (1.7 if i % 2 else -1.7)) for i, a in enumerate(np.arange(12) * TAU / 12)]
        cap = Manifold.hull_points(z[1::2] + [(0, 0, 60)]) 
        spikes = union([Manifold.hull_points([(0, 0, 18), z[(i - 1) % 12], z[(i + 1) % 12], z[i], (0, 0, 40)]) for i in range(0, 12, 2)])
        return m, m ^ (cap + spikes)
    T = tree()
    P, Sn = peak(3)
    P = P - Sn
    cell = lambda i, j: [(i - 1) * c, (j - 1) * c, 6.4]
    game_t = [(1, 1), (0, 2), (2, 2)]
    game_p = [(0, 0), (2, 0), (0, 1)]
    slotpos = lambda i, y: [(i - 2) * 23.5, y - W / 2 - 24, 3]
    trees = union([T.translate(cell(*q)) for q in game_t] + [T.translate(slotpos(i, 10.4)) for i in (0, 1)])
    peaks = lambda M: union([M.translate(cell(*q)) for q in game_p] + [M.translate(slotpos(i, -10.4)) for i in (3, 4)])
    shown = [("board", board + tray), ("tree", trees), ("peak", peaks(P)), ("snow", peaks(Sn))]
    row = lambda M, y: union([M.translate([(i - 2) * 24, y, 0]) for i in range(5)])
    printed = [("board", board + tray), ("tree", row(T, W / 2 + 14)), ("peak", row(P, W / 2 + 37)), ("snow", row(Sn, W / 2 + 37))]
    return printed, shown


@model("heart-box", "Initials heart box", "Games & gifts",
       "A two-tone keepsake box with a snug lift-off lid and two sets of initials inlaid flush on top. For rings, notes or chocolates.",
       dict(box="red", lid="pink", inlay="white"), view=dict(az=-70, el=36),
       personal=dict(label="Initials", max=9, example="A + J"))
def heart():
    t = np.linspace(0, TAU, 400, endpoint=False)
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    h = grow(grow(poly(np.c_[x, y][::-1] * 2.9), -4), 4).translate([0, 6])
    H = 34
    body = chamfer_ext(h, H, 1.6, top=False, bottom=True) - ext(grow(h, -2.8), H, 2.6)
    # Vertical flutes round the outside.
    lip = ext(grow(h, -1.6) - grow(h, -2.8), 4, H - .01)
    pts = h.to_polygons()[0]
    seg = np.r_[pts, pts[:1]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(seg, axis=0), axis=1))]
    N = 56
    fl = [cyl(1.5, H - 8, z=4, n=16).translate([np.interp(s, d, seg[:, 0]), np.interp(s, d, seg[:, 1]), 0]) for s in np.arange(N) * d[-1] / N]
    body = (body - union(fl)) + lip
    lid = chamfer_ext(grow(h, .8), 9, 2.2) - ext(grow(h, -1.35), 4.6, -.01)
    top = 9
    word = text("A + J", 15, "Pacifico-Regular").translate([0, 7])
    ring = grow(h, -6) - grow(h, -7.4)
    ink = ext(word + ring, 1.0, top - 1.0)
    lid = lid - ink
    L = lambda m: m.translate([0, 0, H])
    shown = [("box", body), ("lid", L(lid)), ("inlay", L(ink))]
    fl_ = lambda m: m.translate([112, 0, 0])
    up = lambda m: m.rotate([180, 0, 0]).translate([112, 14, top])
    return [("box", body), ("lid", up(lid)), ("inlay", up(ink))], shown


@model("snowflake-ornaments", "Snowflake ornament trio", "Games & gifts",
       "Three different six-sided snowflakes with an inlaid second colour, each with a hanging loop. Pretty in a window all winter.",
       dict(flake="white", inlay="sky"), view=dict(az=-90, el=62))
def flakes():
    def bar(a, b, w0, w1=None):
        w1 = w0 if w1 is None else w1
        return CrossSection.batch_hull([circle(w0 / 2, 20).translate(list(a)), circle(w1 / 2, 20).translate(list(b))])
    def flake(arms, R, core, w):
        L = [bar((0, 0), (0, R), w)]
        for y, ln, ang in arms:
            a = math.radians(ang)
            for s in (-1, 1):
                L.append(bar((0, y), (s * ln * math.sin(a), y + ln * math.cos(a)), w * .82, w * .7))
        arm = CrossSection.batch_boolean(L, OpType.Add)
        cs = CrossSection.batch_boolean([arm.rotate(60 * i) for i in range(6)] + core, OpType.Add)
        inner = CrossSection.batch_boolean([bar((0, 7), (0, R - 1), 1.1).rotate(60 * i) for i in range(6)], OpType.Add)
        loop = circle(4.2, 48).translate([0, R + 3]) 
        hole = circle(2.0, 32).translate([0, R + 3.6])
        cs = (cs + loop) - hole
        ink = [inner] + [(k - grow(k, -1.1)).scale([.8, .8]) for k in core[:1]]
        for y, ln, ang in arms:
            a = math.radians(ang)
            for s in (-1, 1):
                ink.append(CrossSection.batch_boolean([bar((0, y), (s * (ln - .6) * math.sin(a), y + (ln - .6) * math.cos(a)), .9).rotate(60 * i) for i in range(6)], OpType.Add))
        ink = (CrossSection.batch_boolean(ink, OpType.Add) ^ grow(cs, -.55))
        body = chamfer_ext(cs, 3.6, .6)
        k = ext(ink, 2, 2.8) ^ body
        return body - k, k
    F = [flake([(12, 10, 55), (20, 12, 55), (29, 8, 55)], 38, [ngon(11, 6, 0) - ngon(7.4, 6, 0)], 3.4),
         flake([(16, 15, 38), (27, 7.5, 60)], 38, [ngon(15, 6, 30) - ngon(11.4, 6, 30), ngon(6, 6, 30)], 3.2),
         flake([(10, 8, 60), (18, 8, 60), (26, 13, 32), (34, 5, 60)], 38, [circle(8.5, 6)], 3.0)]
    pos = [(-48, 22), (48, 22), (0, -44)]
    return [("flake", union([f[0].translate([*p, 0]) for f, p in zip(F, pos)])), ("inlay", union([f[1].translate([*p, 0]) for f, p in zip(F, pos)]))]
