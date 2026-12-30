"""More four-colour pieces for the Snapmaker U1: plant markers, fruit slices and butterflies."""
from quads import *

PAL4.update(fruit=["#FFF6E0", "#2E6B3A", "#E2543A", "#F2B632"], wings=["#F6EFE0", "#1D2026", "#E07A2C", "#3E78B2"])


# --- more plant markers ------------------------------------------------------------------

@herb("Dill")
def _(q, c):
    q.pen([(0, 29.5), (.2, 44)], [.7, .5], 2)
    for a in np.linspace(18, 162, 9):
        t = math.radians(a); x, y = 11.4 * math.cos(t), 43 + 10.4 * math.sin(t); q.pen([(.2, 43), (x, y)], [.34, .28], 2)
        for b in np.linspace(a - 80, a + 80, 5): u = math.radians(b); q.pen([(x, y), (x + 2.5 * math.cos(u), y + 2.5 * math.sin(u))], .24, 2); q.dot(x + 2.7 * math.cos(u), y + 2.7 * math.sin(u), .62, 2, .2)
    for s in (1, -1):
        q.pen([(0, 32), (s * 5, 36), (s * 10, 37)], [.5, .3, .25], 2)
        for i in range(4): x = s * (3.6 + 2 * i); y = 34.8 + .7 * i; q.pen([(x, y), (x + s * 1.6, y + 2.4)], .26, 2); q.pen([(x, y), (x + s * 2, y - 1.8)], .26, 2)


@herb("Sage")
def _(q, c):
    q.pen([(0, 29.5), (0, 54)], [.7, .5], 2)
    for y, l, w, a0 in ((32, 16, 5.6, 58), (38.6, 15, 5.4, 52), (46, 11.5, 4.6, 46)):
        for s in (1, -1): q.leaf(0, y, 90 - s * a0, l, w, 2, 0, curl=.05 * s)
    q.leaf(0, 50, 90, 9, 4, 2, 0, curl=0)


@herb("Oregano")
def _(q, c):
    q.pen([(0, 29.5), (0, 56)], [.7, .4], 1)
    for i, (y, r) in enumerate(((33, 4.6), (39.6, 4.3), (45.8, 3.7), (51, 2.9))):
        for s in (1, -1): x = s * (r + 2.4 if i % 2 == 0 else r + 1.2); q.pen([(0, y - .8), (x - s * r * .5, y)], .4, 1); q.dot(x, y + .6, r, 2, .2, r * .78, s * 24); q.pen([(x - s * r * .8, y + .2), (x + s * r * .5, y + 1.2)], .24, 0)
    q.dot(0, 56, 1.7, 2, .2, 2.2)


@herb("Carrots")
def _(q, c):
    for x, y, l, a in ((-8.6, 46, 15, 8), (0, 47.4, 17, 0), (8.6, 46, 15, -8)):
        dx = math.sin(math.radians(a)) * l; q.pen([(x, y), (x + dx * .5, y - l * .5), (x + dx, y - l)], [3.3, 2.2, .35], 3, .3)
        for t, s in ((.12, 1), (.32, -1), (.52, 1)): xx, yy = x + dx * t, y - l * t; r = 3.3 - 3 * t; q.pen([(xx + s * r * .9, yy), (xx + s * r * .1, yy - .2)], .24, 0, .3)
        for b in (-30, 0, 30): u = math.radians(90 + b); q.pen([(x, y + 2.4), (x + 8.4 * math.cos(u), y + 2 + 8.4 * math.sin(u))], [.7, 1.0], 2)


@herb("Lettuce")
def _(q, c):
    X, Y = q.X, q.Y; r, th = np.hypot(X, (Y - 43) * 1.12), np.arctan2(Y - 43, X)
    for R, k, n, ph in ((14.6, 1, 13, 0), (13.4, 2, 13, 0), (9.6, 1, 10, .5), (8.6, 2, 10, .5), (5.0, 1, 7, 1), (4.2, 2, 7, 1)): q.paint((r - R - .7 * np.sin(n * th + ph)) * .8, k, .2)
    for R0, R1, n in ((9.9, 12.6, 13), (5.4, 7.8, 9), (.8, 3.2, 5)):
        for i in range(n): a = TAU * i / n + R0; q.pen([(R0 * math.cos(a), 43 + R0 * math.sin(a) / 1.12), (R1 * math.cos(a), 43 + R1 * math.sin(a) / 1.12)], .26, 0)


@herb("Cucumber")
def _(q, c):
    q.pen([(-14, 53.6), (-4, 55), (8, 54.4), (15, 55.6)], [.6, .8, .6, .4], 2); q.pen([(-9, 54.6), (-8.4, 48), (-3, 40), (6, 34.6)], [.6, 3.0, 3.7, 3.0], 2, .4)
    for t in range(5): q.pen([(-9.4 + 2.7 * t, 47.6 - 2.9 * t), (-8.2 + 2.7 * t, 45.4 - 2.6 * t)], [.18, .3], 1, .4)
    q.dot(10.4, 45, 5.4, 1, .2); q.dot(10.4, 45, 4.6, 0, .2); [q.dot(10.4 + 2.2 * math.cos(a), 45 + 2.2 * math.sin(a), .8, 2, .2, .42, math.degrees(a)) for a in np.linspace(0, TAU, 7)[:-1]]
    q.leaf(3, 54.6, -34, 7, 6, 2); q.pen([(12, 55), (15.6, 53.4), (14.4, 51.8), (13.4, 53)], .32, 2)


@herb("Beans")
def _(q, c):
    q.pen([(-1, 29.5), (1.4, 38), (-1.2, 47), (.6, 56)], .6, 1)
    for x, y, s in ((.8, 52, 1), (-.6, 45, -1), (1, 40.6, 1)):
        q.pen([(x, y), (x + s * 4.4, y - .6), (x + s * 8.8, y - 5), (x + s * 10.2, y - 11)], [.6, 1.6, 1.8, .4], 2, .4)
        for i in range(3): q.dot(x + s * (4.4 + 2.1 * i), y - 1.0 - 1.5 * i * i ** .4, .85, 0, .4, .62, -40 * s)
    for x, y, a in ((-.6, 48, 150), (.6, 36, 28), (0, 34, 158)): q.leaf(x, y, a, 9, 6.4, 2, 0)


@herb("Sunflower")
def _(q, c):
    q.pen([(0, 29.5), (0, 38)], .8, 2); q.leaf(0, 31, 20, 10, 4.6, 2, 0); q.leaf(0, 32, 160, 10, 4.6, 2, 0)
    for r0, n, k, l in ((0, 16, 3, 12.6),): [q.leaf(0, 45.4, 360 * i / n + r0, l, 3.6, k, lift=.2, curl=0) for i in range(n)]
    q.dot(0, 45.4, 5.8, 1, .4)
    for i in range(1, 40): a, r = i * 2.39996, .84 * i ** .5; q.dot(r * math.cos(a), 45.4 + r * math.sin(a), .3, 0, .4)


# --- fruit slices -------------------------------------------------------------------------

def slice_(id):
    return quad("fruit-" + id, "fruit", 56, 56, 3.2, .8)


def drop(q, x, y, a, l, w, k, lift=.2):
    """A seed or a juice cell: round at the far end, pointed near the middle."""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); q.pen([(x, y), (x + l * .55 * c, y + l * .55 * s), (x + l * c, y + l * s)], [.15, w * .42, w * .3], k, lift)


def citrus(q, rind, flesh, n=9):
    q.plate(q_ := disc(q.X, q.Y, 0, 0, 22.4)); q.paint(q_, rind, .4); q.paint(q_ + 1.5, 0, .2)
    for i in range(n):
        a = math.radians(360 / n * i + 8); w = math.pi / n; R, r = 18.8, 2.0; rad, th = np.hypot(q.X, q.Y), (np.arctan2(q.Y, q.X) - a + math.pi) % TAU - math.pi
        d = np.maximum(np.maximum(rad - R, r - rad), (abs(th) - w) * rad + .62); q.paint(np.where(d < 1, d + .3 * np.clip(rad / 20, 0, 1) ** 6, d), flesh, .4)
        for t, b in ((9, -.42), (12.4, .35), (13.6, -.12), (7.2, .1)): u = a + b * w; q.pen([(t * math.cos(u), t * math.sin(u)), ((t + 2.4) * math.cos(u), (t + 2.4) * math.sin(u))], [.15, .32], 0, .4)
    q.mag = (0, 0)


slice_("orange")(lambda q: citrus(q, 2, 2, 10))
slice_("lemon")(lambda q: citrus(q, 3, 3, 9))
slice_("lime")(lambda q: citrus(q, 1, 1, 8))


@slice_("watermelon")
def _(q):
    X, Y = q.X, q.Y; d = np.maximum(np.hypot(X, Y - 11) - 25, Y - 11.4); q.plate(d - .6); d = d - .6; q.paint(d, 1, .2); a = np.hypot(X, Y - 11); q.paint(np.maximum(a - 22.6, Y - 13), 0, .2); q.paint(np.maximum(a - 21, Y - 13), 2, .4)
    for x, y in ((-14, 6), (-7, 6.6), (0, 5.4), (7, 6.8), (14, 6), (-10.4, -.6), (-3.4, -1.6), (3.8, -1.4), (10.6, -.4), (-6, -7), (.4, -7.8), (6.6, -6.8)): ang = math.degrees(math.atan2(y - 11, x)); q.dot(x, y, 1.35, 1, .4, .8, ang)
    q.mag = (0, 0)


@slice_("kiwi")
def _(q):
    X, Y = q.X, q.Y; e = disc(X, Y, 0, 0, 21, 19); r = np.hypot(X / 21, Y / 19); q.plate(e); q.paint(e, 1, .2); q.paint(disc(X, Y, 0, 0, 5.2, 4.2), 0, .4)
    for i in range(22): a = TAU * i / 22; q.pen([(5.6 * math.cos(a), 4.6 * math.sin(a)), (15.4 * math.cos(a), 13.8 * math.sin(a))], [.75, .18], 0, .2)
    q.paint(abs(e + 1.4) - .45, 3, .4)
    for i in range(22): a = TAU * (i + .5) / 22; t = 8.6 + 1.5 * (i % 2); q.dot(t * math.cos(a), t * .9 * math.sin(a), 1.15, 3, .4, .55, math.degrees(a))
    q.mag = (0, 0)


@slice_("papaya")
def _(q):
    X, Y = q.X, q.Y; e = blob(X, Y, [(0, 24), (-6.4, 19), (-10.6, 8), (-15.4, -4), (-14, -16), (0, -23), (14, -16), (15.4, -4), (10.6, 8), (6.4, 19)]); q.plate(e); q.paint(e, 3, .2); q.paint(e + 1.4, 2, .4); h = blob(X, Y, [(0, 12), (-4, 4), (-6.8, -5), (-5.6, -12), (0, -15.4), (5.6, -12), (6.8, -5), (4, 4)]); q.paint(h - .9, 3, .4); q.paint(h, 0, .2)
    for y, xs in ((6.4, (0,)), (3, (-1.6, 1.7)), (-.6, (-3.2, 0, 3.2)), (-4.4, (-4.6, -1.6, 1.6, 4.6)), (-8.2, (-4.2, -1.4, 1.5, 4.3)), (-11.8, (-2.6, .2, 2.8))): [q.dot(x, y + .3 * (i % 2), 1.15, 1, .4, 1.35) for i, x in enumerate(xs)]
    q.mag = (0, -3)


# --- butterflies --------------------------------------------------------------------------

def butterfly(id, fore, hind, main, second, cells=5, spots=True, tails=False, bands=()):
    @quad("butterfly-" + id, "wings", 72, 60, 3.2, .8)
    def draw(q):
        X, Y = q.X, q.Y; U = abs(X); F_, H_ = blob(U, Y, fore), blob(U, Y, hind)
        if tails: H_ = np.minimum(H_, stroke(U, Y, [(12, -14), (14.6, -20), (14.0, -25)], [2.4, 1.2, 1.4]))
        bd = stroke(X, Y, [(0, 9), (0, 2), (0, -13)], [1.7, 2.2, 1.1]); ant = stroke(U, Y, [(.6, 10), (3.4, 16), (6.6, 20)], [.55, .5, .9]); al = np.minimum.reduce([F_, H_, bd]); q.plate(np.minimum(al - .9, ant - .7))
        q.paint(np.minimum(al, ant), 1, .2); r, th = np.hypot(U, Y - 2), np.arctan2(Y - 2, U)
        for w, k, a0, a1, n, m in ((F_, main, .08, 1.12, cells, 2.4), (H_, second, -1.3, -.06, cells, 2.2)):
            cell = np.maximum(w + m, 3.0 - U)
            for i in range(n + 1): a = a0 + (a1 - a0) * i / n; cell = np.maximum(cell, .42 - abs((th - a) * r))
            if w is H_: cell = np.maximum(cell, .7 - F_)
            q.paint(cell, k, .4)
            for t, half, kk in bands: q.paint(np.maximum(cell + .02, abs(w + t) - half), kk, .4)
            if spots:
                sp = np.full(X.shape, 1e3)
                for i in range(2 * n):
                    a = a0 + (a1 - a0) * (i + .5) / (2 * n); line = np.linspace(4, 40, 361); P = np.c_[line * math.cos(a), 2 + line * math.sin(a)]; v = blob(P[:, 0], P[:, 1], fore if w is F_ else hind); ok = np.where(v < -1.15)[0]
                    if len(ok): p = P[ok[-1]]; sp = np.minimum(sp, disc(U, Y, *p, .62))
                q.paint(np.maximum(sp, .3 - F_) if w is H_ else sp, 0, .4)
        q.paint(bd - .35, 0, .2); q.paint(bd, 1, .4); [q.pen([(-1.2, y), (1.2, y)], .22, 0, .4) for y in (-3, -5.6, -8.2, -10.6)]; q.mag = (0, -2)


FORE = [(1.4, 6), (9, 15), (20, 22), (29.6, 23), (30.6, 18), (26, 9), (20, 2), (10, -.6), (1.6, 0)]
HIND = [(1.4, 2), (10, 1.4), (19.6, -1), (22.4, -8), (18.6, -16.4), (12, -20), (6.6, -16.4), (2.4, -6)]
butterfly("monarch", FORE, HIND, 2, 2)
butterfly("blue-morpho", [(1.4, 6), (8, 17), (18, 23), (27, 21), (30, 14), (27, 5), (20, -1), (10, -2), (1.6, 0)], [(1.4, 1), (10, 0), (21, -3), (24, -10), (19, -18), (11, -20), (5, -14), (2, -6)], 3, 3, 5)
butterfly("swallowtail", [(1.4, 6), (10, 14), (21, 19), (30, 17), (29, 11), (23, 4), (16, 0), (8, -1.4), (1.6, 0)], [(1.4, 1), (8, 0), (16, -2), (19, -9), (16, -16), (10, -17), (5, -12), (2, -5)], 0, 0, 5, True, True, ((6.6, .55, 3),))
butterfly("painted-lady", FORE, [(1.4, 2), (10, 1.6), (20, 0), (23, -8), (20, -15), (13, -19), (7, -17), (2.4, -7)], 2, 2, 4, True, False, ((5.4, .6, 0), (8, .5, 1)))
butterfly("red-admiral", FORE, HIND, 1, 1, 5, True, False, ((6.6, 1.3, 2),))


# --- house plants in pots --------------------------------------------------------------------

POTS = {}


def potted(id):
    def deco(fn):
        POTS[id] = fn
        @quad("houseplant-" + id, "garden", 60, 70, 3.2, .8)
        def draw(q):
            """Draws the plant twice: once to find its outline, then for real."""
            pot = np.minimum(blob(q.X, q.Y, [(-9.6, -11), (9.6, -11), (7.4, -26), (-7.4, -26)], False) - .8, rrect(q.X, q.Y, 0, -10.6, 24, 5, 1.0))
            g = Quad(60, 70, "garden"); g.plate(np.full(q.X.shape, -9.)); fn(g); green = np.minimum.reduce(g.S[1:]); q.plate(np.minimum(green, pot) - 1.3)
            fn(q); q.paint(pot, 3, .4); q.paint(np.maximum(abs(q.Y + 13.5) - .3, pot + .2), 0, .2); q.mag = (0, -17.5)
        return fn
    return deco


@potted("snake-plant")
def _(q):
    for x, top, l, w in ((-5, 14, -7, 2.3), (5.4, 11, 7, 2.2), (-2, 24, -2.6, 2.6), (2.6, 19, 3.4, 2.4)):
        P = [(x * .6, -12), (x, 0), (x + l * .4, top * .6), (x + l * .7, top)]; q.pen(P, [w * .8 + .5, w + .5, w * .9 + .5, .5], 1, .2); q.pen(P, [w * .8, w, w * .85, .1], 2, .4)
        for i in range(9): y = -7 + (top + 3) * i / 9; xx = np.interp(y, [p[1] for p in P], [p[0] for p in P]); q.pen([(xx - w * .55, y), (xx, y + .9), (xx + w * .55, y - .1)], [.2, .36, .2], 1, .4)


@potted("cactus")
def _(q):
    X, Y = q.X, q.Y; d = np.minimum.reduce([stroke(X, Y, [(0, -12), (0, 17)], 5.6, False), stroke(X, Y, [(3, 0), (11, .6), (12, 9)], 3.0), stroke(X, Y, [(-3, 5), (-10.4, 5.6), (-11.4, 13)], 2.8)]); q.paint(d, 2, .2)
    for x in (-3.2, 0, 3.2): q.pen([(x, -8), (x, 16 + 3 * (x == 0))], .3, 1, .2)
    for x, y in ((-1.6, 14), (1.6, 10), (-1.6, 6), (1.6, 2), (-1.6, -2), (1.6, -6), (12, 5), (-11, 9.6)): q.pen([(x - .8, y - .5), (x + .8, y + .5)], .24, 0, .4); q.pen([(x - .8, y + .5), (x + .8, y - .5)], .24, 0, .4)
    for x, y, r in ((0, 23.4, 1), (12.2, 12.6, .7), (-11.6, 16.2, .7)): [q.dot(x + 1.7 * r * math.cos(a), y + 1.7 * r * math.sin(a), 1.35 * r, 3, .4) for a in np.linspace(0, TAU, 6)[:-1]]; q.dot(x, y, .8 * r, 0, .4)


@potted("monstera")
def _(q):
    X, Y = q.X, q.Y
    for x, y, a, s in ((-13, 9, 38, 1.0), (13, 7, -42, .95), (1, 19, -4, 1.12)):
        q.pen([(0, -12), (x * .4, y * .2), (x, y)], .65, 1, .2); u, v = turn4(X, Y, a, x, y); u, v = u / s, v / s
        h = np.minimum(blob(u, v, [(0, 9.4), (-5.4, 5.4), (-8.2, 0), (-7.4, -5), (-3.2, -6.4), (0, -4), (3.2, -6.4), (7.4, -5), (8.2, 0), (5.4, 5.4)], True), 50)
        for k in (1, -1):
            for t in (-3.4, -.4, 2.6): h = np.maximum(h, -stroke(u, v, [(k * 3.4, t + .5), (k * 10, t + 3.0)], [.3, .85]))
        q.paint(h * s, 2, .4); [q.paint(stroke(u, v, [(0, -4), (0, 7.6)], .25) * s, 0, .4)] + [q.paint(stroke(u, v, [(0, t - 1.8), (k * 4.6, t + .4)], .2) * s, 0, .4) for k in (1, -1) for t in (-1.9, 1.1, 4.0)]


@potted("aloe")
def _(q):
    for i, (a, l, w) in enumerate(((158, 21, 2.6), (22, 21, 2.6), (136, 26, 3.0), (44, 26, 3.0), (112, 30, 3.2), (68, 30, 3.2), (90, 26, 3.4))):
        t = math.radians(a); c = math.copysign(3.6, a - 90) if a != 90 else 0; P = [(0, -11), (l * .5 * math.cos(t) * 1.15, -11 + l * .5 * math.sin(t)), (l * math.cos(t) - c * .6, -9 + l * math.sin(t) + abs(c) * .7)]
        q.pen(P, [w + .4, w * .85 + .4, .5], 1, .2); q.pen(P, [w, w * .85, .15], 2, .4)
        for f in (.3, .48, .64, .78): x, y = (np.array(P[0]) * (1 - f) ** 2 + 2 * f * (1 - f) * np.array(P[1]) * 1.0 + f * f * np.array(P[2])) if 0 else spline(P, n=50)[int(f * 100)]; q.dot(x + (.7 if i % 2 else -.7), y, .5, 0, .4, .32, a)


@potted("pothos")
def _(q):
    X, Y = q.X, q.Y
    def heart(x, y, a, s): u, v = turn4(X, Y, a, x, y); q.paint(blob(u / s, v / s, [(0, 5), (-3.6, 1.6), (-4.2, -1.8), (-2.2, -3.4), (0, -2.2), (2.2, -3.4), (4.2, -1.8), (3.6, 1.6)]) * s - .35, 1, .2); q.paint(blob(u / s, v / s, [(0, 5), (-3.6, 1.6), (-4.2, -1.8), (-2.2, -3.4), (0, -2.2), (2.2, -3.4), (4.2, -1.8), (3.6, 1.6)]) * s, 2, .4); q.paint(stroke(u / s, v / s, [(0, -2), (.2, 3.4)], [.32, .15]) * s, 0, .4); q.dot(x + 1.5 * s * math.cos(math.radians(a)), y + 1.5 * s * math.sin(math.radians(a)), .62, 0, .4, .36, a + 60)
    q.pen([(0, -10), (-10, -5), (-16, -10), (-16.6, -22)], .55, 1); q.pen([(0, -10), (10, -4), (16, -8), (16.8, -17)], .55, 1); [q.pen([(0, -10), (x, y)], .5, 1) for x, y in ((-7, 5), (0, 10), (7, 5))]
    for h in ((-16.8, -23, 176, 1.0), (-14.4, -14.4, 150, 1.05), (17, -18.4, 184, 1.0), (14.8, -9.4, 220, 1.1), (-11.6, -3.6, 70, 1.15), (11.4, -1.4, -66, 1.15), (-7.4, 5.4, 34, 1.25), (7.4, 5.8, -32, 1.25), (-3.0, -1.6, 20, 1.1), (3.4, -1.4, -24, 1.1), (0, 11.6, 3, 1.4)): heart(*h)


@potted("fern")
def _(q):
    for a, l, dr in ((172, 21, 10), (8, 21, 10), (146, 25, 8), (34, 25, 8), (120, 28, 4.6), (60, 28, 4.6), (90, 29, 0)):
        t = math.radians(a); P = spline([(0, -11), (l * .55 * math.cos(t), -10 + l * .62 * math.sin(t) + dr * .5), (l * math.cos(t), -9 + l * math.sin(t) - dr * .1)], n=16); q.pen(P[::4], .42, 1, .2); n = len(P)
        for i in range(4, n - 1, 2):
            d = P[min(i + 1, n - 1)] - P[i - 1]; b = math.degrees(math.atan2(d[1], d[0])); [q.leaf(*P[i], b + s * 62, 5.0 * (1 - .75 * (i / n) ** 1.6), 1.9, 2, lift=.4, curl=0) for s in (1, -1)]
        q.leaf(*P[-2], b, 2.6, 1.3, 2, lift=.4, curl=0)


NEW = [i for i in QUADS if i.startswith(("fruit-", "butterfly-", "houseplant-"))] + ["marker-" + i for i in ("dill", "sage", "oregano", "carrots", "lettuce", "cucumber", "beans", "sunflower")]

if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(4) as p:
        for l in p.imap_unordered(check, sys.argv[1:] or NEW): print(l, flush=True)
