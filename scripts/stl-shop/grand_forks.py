"""python grand_forks.py <out> [id ...]: fridge magnets of Grand Forks, British Columbia, for a 6 x 3 mm disc magnet.

Every piece is painted once on a canvas: each shape has a filament for the U1 (four colours, anywhere) and says whether it is
"ink" for the P1S, which only has a light base and one dark filament from 4 mm up. The U1 pieces are SCALE times larger, for its 0.4 mm nozzle.
Drawn by hand from looking at photos of the real places (City Hall, the 1911 courthouse, the Black Train Bridge, Observation Mountain).
"""
from magnets import *
import painted as pt
import manifold3d as mf
COAL, RED, CREAM, GREEN = range(4)
PAL = ["#26272B", "#A8402F", "#EFE6D0", "#2F6B45"]
TWO = ["#F4F3EE", "#1F4A34"]
SCALE = 1.25
FLOOR = 3.4                                                 # where the U1's colours start
TITLES = {"gf-city-hall": "City Hall", "gf-black-bridge": "Black Train Bridge", "gf-courthouse": "Old Courthouse", "gf-observation-mountain": "Observation Mountain", "gf-borscht": "Borscht"}
NAMES.update(TITLES)
DRAW = {}


class Canvas:
    def __init__(s, X, Y):
        s.X, s.Y = X, Y; s.L = np.full(X.shape, CREAM); s.Z = np.full(X.shape, 4.4); s.ink = np.zeros(X.shape, bool); s.out = np.full(X.shape, 1e3)

    def body(s, d): s.out = np.minimum(s.out, d); return d

    def put(s, d, col, z=None, ink=None, clip=None, round=0.):
        """Paint where d < 0 (and clip < 0). z is the U1's height there; round domes it."""
        if clip is not None: d = np.maximum(d, clip)
        m = d < 0
        if col is not None: s.L[m] = col
        if z is not None: s.Z[m] = (z + (puff(d, round, .35 * round) if round else 0 * d))[m]
        if ink is not None: s.ink[m] = ink
        return d

    def halo(s, d, w=.35): s.ink[(d < w) & (d >= 0)] = False      # a light line round something that stands in front

    def rect(s, x0, y0, x1, y1, r=0.): return rrect(s.X, s.Y, (x0 + x1) / 2, (y0 + y1) / 2, abs(x1 - x0), abs(y1 - y0), r)
    def line(s, *pts, w=.4, smooth=False): return stroke(s.X, s.Y, list(pts), w / 2, smooth)
    def poly(s, *pts, smooth=False): return blob(s.X, s.Y, list(pts), smooth)
    def words(s, t, cap, x, y, **k): return words(s.X, s.Y, t, cap, x, y, **k)


def piece(id, w, h):
    def deco(fn): DRAW[id] = (fn, w, h); return fn
    return deco


def plaque(c, x0, y0, x1, y1, t, cap, r=1.):
    d = c.body(c.rect(x0, y0, x1, y1, r)); c.put(d, RED, 5.6, True)
    c.put(c.words(t, cap, (x0 + x1) / 2, (y0 + y1) / 2), CREAM, 6.2, False)


def cedar(c, x, y0, h, w, seed=0):
    """One of the columnar cedars, a flame shape with upward tufts."""
    n = 9; r = np.random.default_rng(seed); L_, R_ = [], []
    for i in range(n):
        f = i / (n - 1); q = w / 2 * math.sin(math.pi * min(1, .28 + .72 * f)) ** .7 if f < 1 else 0
        L_.append((x - q * (1 + .12 * r.uniform(-1, 1)), y0 + h * f)); R_.append((x + q * (1 + .12 * r.uniform(-1, 1)), y0 + h * f))
    d = c.poly(*L_, *R_[::-1], smooth=True); c.halo(d, .4); c.put(d, GREEN, 5.6, True, round=1.4)
    for i in range(int(h * w / 9)):
        a, b = x + r.uniform(-.27, .27) * w, y0 + r.uniform(.1, .78) * h
        c.put(c.line((a, b), (a + .12 * (a - x), b + 1.5), w=.36), None, 5.2, False, clip=d + .6)
    return c.body(d)


def spruce(c, x, y0, h, w, seed=0, col=GREEN, z=5.8):
    n = max(4, int(h / 2.1)); L_, R_ = [], []
    for i in range(n):
        f = (i + 1) / n; y = y0 + h * (1 - f * .93); q = w / 2 * f ** .85 * (1 + .1 * math.sin(3 * i + seed))
        R_ += [(x + q, y - .2), (x + q * .55, y + .25)]; L_ += [(x - q * (1.02 - .08 * math.sin(2 * i + seed)), y - .2), (x - q * .55, y + .25)]
    R_[-1], L_[-1] = (x + .45, y0 + h * .06), (x - .45, y0 + h * .06)
    d = c.poly((x, y0 + h), *R_, (x + .45, y0), (x - .45, y0), *L_[::-1]); c.halo(d, .4); c.put(d, col, z, True, round=.9)
    return d


@piece("gf-city-hall", 61, 52)
def city_hall(X, Y):
    c = Canvas(X, Y); P = lambda px, py: ((px - 236) * .13, (318 - py) * .13)            # measured off a straight-on view
    R = lambda x0, y0, x1, y1, r=0.: c.rect(*P(x0, y0), *P(x1, y1), r)
    # clock tower: copper, square, a dome on top
    tower = c.body(R(309, 180, 368, 238)); c.put(tower, COAL, 5.2, True)
    dome = c.body(c.poly(P(313, 178), P(314, 164), P(320, 154), P(329, 149), P(338, 147), P(347, 149), P(356, 154), P(362, 164), P(363, 178))); c.put(dome, COAL, 5.5, True, round=1.6)
    for q in (-14, 0, 14): c.put(c.line(P(338 + q * 1.15, 172), P(338 + q * .75, 157), P(338 + q * .2, 150), w=.36, smooth=True), None, 5.2, False, clip=dome + .5)
    c.body(c.put(R(303, 175, 374, 185, .3), COAL, 6.0, True)); c.body(c.put(R(334, 136, 342, 152, .5), COAL, 5.6, True)); c.body(c.put(disc(X, Y, *P(338, 136), .85), COAL, 5.9, True, round=.8))
    c.put(R(309, 185.5, 368, 188.5), None, 5.0, False)
    k = P(338.5, 207); c.put(disc(X, Y, *k, 2.55), CREAM, 5.9, False)
    for i in range(12):
        a = i * TAU / 12; c.put(c.line((k[0] + 1.75 * math.sin(a), k[1] + 1.75 * math.cos(a)), (k[0] + 2.1 * math.sin(a), k[1] + 2.1 * math.cos(a)), w=.34), COAL, 5.9, True)
    for a, l, w in ((-55, 1.05, .5), (52, 1.55, .42)): c.put(c.line(k, (k[0] + l * math.sin(math.radians(a)), k[1] + l * math.cos(math.radians(a))), w=w), COAL, 6.2, True)
    # brick block
    wall = c.body(R(66, 226, 408, 432)); c.put(wall, RED, 4.9, True)
    c.put(R(62, 238, 412, 241), None, 5.0, False)
    cor = c.body(R(58, 241, 416, 252, .2)); c.put(cor, CREAM, 6.1, False); c.put(R(66, 252, 408, 271), CREAM, 5.4, False)
    c.put(R(66, 246, 408, 249.2), COAL, 5.4, True); c.put(R(66, 268.4, 408, 272), COAL, 5.2, True)
    for x in (80, 201, 283, 395):                                                       # pilasters
        c.put(R(x - 10, 272, x + 10, 432), RED, 5.4, True)
        for s in (-10.6, 10.6): c.put(R(x + s - 1.5, 278, x + s + 1.5, 432), None, 4.7, False)
        c.put(R(x - 11, 254, x + 11, 266), CREAM, 5.9, False)
    def window(x0, y0, x1, y1):
        c.put(R(x0 - 3, y0 - 3, x1 + 3, y1 + 3), CREAM, 5.3, False); c.put(R(x0 + 1, y0 + 1, x1 - 1, y1 - 1), COAL, 4.4, True)
        c.put(R(x0 - 2, (y0 + y1) / 2 - 1.7, x1 + 2, (y0 + y1) / 2 + 1.7), CREAM, 5.1, False); c.put(R(x0 - 5, y1 + 3, x1 + 5, y1 + 6), CREAM, 5.6, False)
    for a, b in ((112, 143), (218, 249), (315, 346)):
        for x in (a, b): window(x + 1, 286, x + 21, 316)
    for a in (120, 326): window(a, 356, a + 38, 398)
    # porch: a curved pediment on two brick piers, double doors, stone steps
    c.put(R(202, 360, 281, 432), RED, 5.6, True); c.put(R(219, 366, 264, 424), CREAM, 5.4, False); c.put(R(224, 370, 240, 422), COAL, 4.9, True); c.put(R(244, 370, 259, 422), COAL, 4.9, True); c.put(R(219, 379, 264, 382.5), CREAM, 5.4, False)
    arch = c.poly(P(196, 345), P(205, 332), P(222, 324), P(241, 321), P(260, 324), P(277, 332), P(286, 345)); c.put(arch - .35, CREAM, 6.0, False); c.put(arch + .55, COAL, 5.4, True)
    c.put(R(196, 345, 286, 362), CREAM, 6.2, False); c.put(R(202, 351.5, 280, 354.8), COAL, 5.8, True)
    c.put(R(66, 424, 408, 446), CREAM, 5.4, False); c.body(R(62, 424, 412, 446))        # stone base
    for x in (76, 97, 120, 141, 163, 318, 341, 364, 388): c.put(R(x, 428, x + 3, 434.4), COAL, 5.1, True); c.put(R(x + 9, 437, x + 12, 445), COAL, 5.1, True)
    c.put(R(66, 434.4, 408, 437.4), COAL, 5.1, True)
    for i in range(4): c.put(R(213 - 11 * i, 422 + 6 * i, 269 + 11 * i, 429 + 6 * i), CREAM, 6.4 - .22 * i, False); c.put(R(213 - 11 * i, 426.2 + 6 * i, 269 + 11 * i, 429 + 6 * i), COAL, 5.4, True)
    # the big spruce on the left, the row of cedars on the right
    c.body(spruce(c, *P(38, 452), 26.5, 9, 1))
    for x, h, s in ((392, 22.5, 1), (438, 21.5, 3), (415, 25, 2)): cedar(c, *P(x, 452), h, 4.2, s)
    plaque(c, -28, -24.4, 28, -16.4, "GRAND FORKS, BC", 3.4)
    return c


def truss(c, x0, x1, y, h, n, s=1):
    """One through-truss span, seen from the side: sloping end posts, uprights, diagonals down to the middle."""
    p = (x1 - x0) / n; w = 1.0; t = y + h
    seg = [[(x0, y), (x0 + p, t)], [(x0 + p, t), (x1 - p, t)], [(x1 - p, t), (x1, y)]]
    thin = [[(x0 + p * i, y), (x0 + p * i, t)] for i in range(1, n)] + [[(x0 + p * i, t), (x0 + p * (i + (1 if i < n / 2 else -1)), y)] for i in range(1, n) if i != n / 2]
    return np.minimum.reduce([c.line(*q, w=w) for q in seg] + [c.line(*q, w=.6) for q in thin])


@piece("gf-black-bridge", 62, 44)
def bridge(X, Y):
    c = Canvas(X, Y)
    hill = [(-28.4, 7.6), (-26, 9.6), (-21, 12.2), (-16, 15.6), (-11, 18.6), (-7, 19.4), (-2, 17.2), (4, 13.4), (9, 12.6), (14, 15.2), (19, 16.4), (24, 12), (28.4, 7.6)]
    scene = c.body(c.poly(*spline(hill), (28.4, -14), (-28.4, -14))); c.put(scene, GREEN, 4.6, False)
    c.put(np.maximum(abs(scene + .3) - .32, 8.2 - Y), None, 4.9, True)                      # ridge line
    near = c.poly(*spline([(-28.4, 3.6), (-20, 5.4), (-10, 3.4), (0, 5), (9, 3.8), (18, 5.6), (28.4, 3.4)]), (28.4, -14), (-28.4, -14))
    r = np.random.default_rng(3)
    for px, py, l, lean in [(-9 + 1.9 * i, 17.4 - 1.05 * i, 3.6, -.35) for i in range(6)] + [(-9.6 - 2.3 * i, 16.6 - 1.45 * i, 3.4, .3) for i in range(7)] + [(18 + 1.8 * i, 14.7 - 1.3 * i, 2.8, -.35) for i in range(4)] + [(16 - 2 * i, 14.4 - .7 * i, 2.4, .35) for i in range(4)]:
        c.put(stroke(X, Y, [(px, py), (px - lean * l * .5, py - l * .55), (px - lean * l * 1.2, py - l)], [.1, .27, .1]), COAL, 4.8, True, clip=np.maximum(scene + .9, -near + .5))
    c.put(near, CREAM, 4.4, False); c.put(abs(near) - .2, None, 4.6, True, clip=np.maximum(scene + .2, 3 - Y))
    for x, y0, h in ((2.0, .8, 9.6), (-1.6, .8, 11.6)):
        d = spruce(c, x, y0, h, h * .36, x, z=5.0); c.body(np.where(abs(X) > 28.4, 1e3, d))
    water = c.rect(-28.4, -14, 28.4, -5.2); c.put(water, CREAM, 4.3, False)
    for s in (-1, 1): c.put(c.poly((s * 28.4, -1.2), (s * 21, -2.4), (s * 15.5, -4.6), (s * 12, -5.6), (s * 28.4, -6.4)), GREEN, 4.9, True)
    # stone pier, then the two black spans
    pier = c.poly((-2.7, -1), (2.7, -1), (3.4, -7), (-3.4, -7)); c.halo(pier, .5); c.put(pier, CREAM, 5.6, False)
    for y in (-2.6, -4.2, -5.8): c.put(c.line((-3.2, y), (3.2, y), w=.4), COAL, 5.2, True, clip=pier + .1)
    for i, y in enumerate((-1.8, -3.4, -5.0, -6.5)): c.put(c.line((-1.2 + 1.7 * (i % 2), y + .8), (-1.2 + 1.7 * (i % 2), y - .8), w=.4), COAL, 5.2, True, clip=pier + .1)
    c.put(abs(pier) - .24, COAL, 5.4, True, clip=Y + 1.0)
    span = np.minimum(truss(c, -28, -.7, .9, 8.3, 6), truss(c, .7, 28, .9, 8.3, 6)); deck = c.rect(-29, -1.1, 29, .9, .2); span = np.minimum(span, c.body(deck))
    c.halo(span, .5); c.put(span, COAL, 6.2, True, round=.5)
    for x, y, l in ((-20, -7.6, 9), (-9.5, -8.4, 6), (10.5, -7.8, 7), (21.5, -8.6, 8), (-14, -10.2, 10), (1.5, -9.8, 9), (15.5, -10.6, 9), (-24, -11.8, 5), (-5, -11.9, 8), (24.6, -12, 5)):       # ripples
        c.put(stroke(X, Y, [(x - l / 2, y), (x - l / 6, y + .35), (x + l / 6, y - .2), (x + l / 2, y + .1)], [.08, .3, .3, .08]), COAL, 4.6, True, clip=water + .7)
    plaque(c, -29, -20.6, 29, -13.0, "GRAND FORKS, BC", 3.3)
    return c


@piece("gf-courthouse", 62, 46)
def courthouse(X, Y):
    c = Canvas(X, Y); x = abs(X); M = Canvas(x, Y); P = lambda px, py: (px * .127, (188 - py) * .127)     # symmetric: px from the middle
    R = lambda x0, y0, x1, y1, r=0.: M.rect(*P(x0, y0), *P(x1, y1), r); F = lambda x0, y0, x1, y1, r=0.: c.rect(*P(x0, y0), *P(x1, y1), r)
    c.body(F(-208, 80, 208, 262)); c.put(F(-208, 80, 208, 262), RED, 4.8, True)            # wings
    c.body(F(-106, 60, 106, 262)); c.put(F(-106, 60, 106, 262), RED, 5.2, True); c.body(F(-40, 46, 40, 90)); c.put(F(-40, 46, 40, 256), RED, 5.5, True)
    for a, b, y in ((40, 107, 60), (106, 210, 80)): c.body(c.put(R(a, y - 3, b, y + 3), CREAM, 5.9, False))
    c.body(c.put(F(-42, 43, 42, 49), CREAM, 6.1, False))
    for s in (40.5, 106.5): c.put(R(s - 1.6, 64 if s < 50 else 84, s + 1.6, 250), None, 4.9, False)
    c.put(R(40, 86, 107, 91), CREAM, 5.8, False); c.put(R(106, 111, 208, 116), CREAM, 5.7, False)      # string courses
    c.put(R(120, 189, 200, 194), CREAM, 5.7, False)
    def pane(x0, y0, x1, y1, bar=None):
        c.put(R(x0 - 3, y0 - 3, x1 + 3, y1 + 3), CREAM, 5.6, False); c.put(R(x0 + .5, y0 + .5, x1 - .5, y1 - .5), COAL, 4.5, True)
        if bar: c.put(R(x0 - 2, bar - 1.6, x1 + 2, bar + 1.6), CREAM, 5.5, False)
    def arched(px, w, y0, y1, frame):
        r = w * .127; cx, cy = P(px, y0); d = np.minimum(np.hypot(x - cx, Y - cy) - r, M.rect(cx - r, cy, cx + r, P(0, y1)[1]))
        c.put(d - frame, CREAM, 5.9, False); c.put(d, COAL, 4.5, True); return d
    for q in (48, 74): pane(q, 96, q + 18, 133, 109)                                       # small windows either side of the gable
    for q in (136, 166): pane(q, 198, q + 18, 238)                                         # wings: pairs below, three arches above
    big = np.hypot(x - 160 * .127, Y - P(0, 134)[1]) - 5.7; c.put(np.maximum(abs(big) - .32, P(0, 124)[1] - Y), CREAM, 5.7, False)
    for q in (137, 160, 183): arched(q, 7.6, 132, 166, .36)
    c.put(R(124, 166, 196, 170), CREAM, 5.8, False)
    arched(63, 9.6, 160, 222, .75); c.put(R(46, 226, 80, 231), CREAM, 6.0, False)           # the tall stained glass windows
    for y in (178, 200): c.put(R(54, y - 1.4, 72, y + 1.4), None, 4.8, False)
    c.put(R(61.6, 156, 64.4, 222), None, 4.8, False)
    # upper gable with a half-round window
    g = lambda half, y0, rise: np.maximum(abs(Y - (P(0, y0)[1] + rise * (1 - x / half))) - .55, x - half - .3)
    h = np.maximum(np.hypot(X, Y - P(0, 116)[1]) - 2.5, P(0, 116)[1] - Y); hf = np.maximum(np.hypot(X, Y - P(0, 116)[1]) - 3.7, P(0, 119)[1] - Y); c.put(hf, CREAM, 6.0, False); c.put(h, COAL, 4.6, True)
    for q in (-.9, .9): c.put(c.rect(q - .19, P(0, 116)[1], q + .19, P(0, 98)[1]), None, 5.0, False, clip=h)
    c.put(g(42 * .127, 88, 2.9), CREAM, 6.4, False); c.put(R(0, 119, 38, 124), CREAM, 6.0, False); c.put(F(-13, 130, 13, 141), CREAM, 5.9, False)
    # the entrance: stone piers, gable, arched door
    c.put(R(22, 168, 41, 252), CREAM, 6.1, False); c.put(R(19, 163, 45, 171), CREAM, 6.4, False)
    for y in (180, 191, 202, 213, 224, 235): c.put(R(23.5, y - 1.5, 39.5, y + 1.5), COAL, 5.6, True)
    c.put(c.poly(P(-44, 164), P(0, 141), P(44, 164)), CREAM, 5.9, False); c.put(g(46 * .127, 163, 3.1), CREAM, 6.7, False)
    c.put(c.poly(P(-26, 161), P(0, 147.5), P(26, 161)), RED, 5.6, True)
    a = np.minimum(np.hypot(X, Y - P(0, 190)[1]) - 2.55, c.rect(-2.55, P(0, 252)[1], 2.55, P(0, 190)[1])); c.put(a - .55, CREAM, 6.3, False); c.put(a, COAL, 4.7, True)
    c.put(c.poly(P(-6, 158), P(6, 158), P(3.5, 172), P(-3.5, 172)), CREAM, 6.7, False)
    c.put(F(-20, 193, 20, 196.4), CREAM, 5.4, False); c.put(F(-1.5, 196, 1.5, 252), CREAM, 5.4, False)
    # rough stone base and steps
    c.put(R(41, 247, 208, 264), CREAM, 5.7, False); c.body(F(-212, 247, 212, 278)); c.put(R(41, 254, 208, 256.8), COAL, 5.3, True)
    for i, q in enumerate(range(52, 208, 15)): c.put(R(q, 247 if i % 2 else 256, q + 2.8, 255 if i % 2 else 264), COAL, 5.3, True)
    c.put(F(-212, 262, 212, 280), GREEN, 5.0, True)
    for i in range(4): y = 250 + 7.4 * i; c.put(F(-48 - 7 * i, y, 48 + 7 * i, y + 7.8), CREAM, 6.5 - .25 * i, False); c.put(F(-48 - 7 * i, y + 4.8, 48 + 7 * i, y + 7.8), COAL, 5.5, True)
    c.body(spruce(c, *P(-196, 282), 27, 10, 2)); c.body(spruce(c, *P(203, 282), 14, 6.5, 4))
    plaque(c, -28, -19.6, 28, -11.6, "GRAND FORKS, BC", 3.4)
    return c


def arc_words(c, t, cap, r, mid, inward=False, gap=.62):
    """Letters round a circle, mid in degrees clockwise from the top."""
    w = lambda s: (lambda b: b[2] - b[0])(text(s, cap).bounds()) if s.strip() else cap * .42
    ws = [w(q) + gap for q in t]; at = -sum(ws) / 2; d = np.full(c.X.shape, 1e3)
    for q, l in zip(t, ws):
        a = math.radians(mid) + (-1 if inward else 1) * (at + l / 2) / r; at += l
        if q.strip(): d = np.minimum(d, c.words(q, cap, r * math.sin(a), r * math.cos(a), rot=-math.degrees(a) + (180 if inward else 0)))
    return d


@piece("gf-observation-mountain", 54, 54)
def mountain_badge(X, Y):
    c = Canvas(X, Y); r = np.hypot(X, Y); rim = c.body(r - 26); c.put(rim, RED, 5.8, True)
    c.put(arc_words(c, "GRAND FORKS", 4.3, 22.35, 0), CREAM, 6.5, False); c.put(arc_words(c, "BRITISH COLUMBIA", 3.0, 22.35, 180, True, .5), CREAM, 6.5, False)
    for a in (-82, 82): p = (22.35 * math.sin(math.radians(a)), 22.35 * math.cos(math.radians(a))); c.put(disc(X, Y, *p, .95), CREAM, 6.5, False)
    c.put(abs(r - 25.0) - .22, CREAM, 6.1, False)
    IN = r - 18.6; c.put(IN - .5, CREAM, 6.1, False); c.put(IN, CREAM, 4.4, False)
    # low hills behind, the sun, then the mountain: steep on the right, a long shoulder on the left
    sun = disc(X, Y, -9.2, 9.0, 3.0); c.put(sun, RED, 5.2, True, clip=IN + .6)
    for i in range(12):
        a = i * TAU / 12; c.put(c.line((-9.2 + 3.9 * math.cos(a), 9 + 3.9 * math.sin(a)), (-9.2 + 5.0 * math.cos(a), 9 + 5.0 * math.sin(a)), w=.5), RED, 5.0, True, clip=IN + .7)
    far = c.poly((-20, .8), (-15, 3.6), (-10, 2.6), (-4, 4.4), (6, 2), (12, 3.2), (16, 4.4), (20, 2), (20, -6), (-20, -6)); c.put(far, GREEN, 4.8, False, clip=IN); c.put(abs(far) - .22, COAL, 4.9, True, clip=IN + .1)
    for q in (-15.4, -13.4, -11.4, -9.4, 14.6): c.put(c.line((q, 1.6), (q + .7, .1), w=.42), COAL, 4.9, True, clip=np.maximum(IN + .8, far + .6))
    peak = c.poly((-14, -1.6), (-10, .4), (-6.5, 2.6), (-3, 6.2), (-.6, 8.4), (1.2, 11.2), (3.0, 12.7), (5.0, 12.9), (6.8, 11.4), (8.6, 9.6), (10.2, 6.4), (12.6, 3.2), (15.6, .2), (18.6, -1.6), (18, -4), (-14, -4))
    c.halo(peak, .5); c.put(peak, GREEN, 5.0, True, clip=IN); c.Z += np.where((peak < 0) & (IN < 0), .9 * np.clip(-peak / 6, 0, 1), 0)
    for p in ([(3.4, 11.8), (1.6, 8.6), (-.2, 6.6), (-1.6, 3.8)], [(4.6, 11.6), (4.2, 8.4), (2.6, 5.4), (2.0, 2.4)], [(6.0, 10.8), (6.8, 7.6), (6.4, 4.6), (7.4, 1.8)], [(8.2, 8.6), (9.4, 5.4), (10.8, 3.2), (11.8, 1.2)], [(-3.6, 4.4), (-5.4, 2.4), (-6.2, .6)], [(.2, 4.6), (-.8, 2.2), (-.6, .8)], [(4.8, 5.2), (4.4, 3), (5, 1)], [(9.0, 3.4), (9.4, 1.6), (9.2, .4)]):
        c.put(stroke(X, Y, p, np.linspace(.12, .42, len(p)) * (np.arange(len(p)) < len(p) - 1) + .08), CREAM, 5.3, False, clip=np.maximum(peak + .6, IN + .6))
    # town flats, and the Granby running into the Kettle
    c.put(np.maximum(Y + 1.9, IN), CREAM, 4.6, False)
    for q, h in ((-15.6, 3.2), (-13.6, 2.6), (-11.4, 3.6), (-9.6, 2.4), (13.0, 3.0), (15.2, 3.8), (11.0, 2.4)): c.put(spruce(c, q, -3.6, h, 1.9, q) + 0, GREEN, 5.3, True, clip=IN + .3)
    for q, w, h in ((-6.8, 1.7, 1.4), (-4.4, 1.5, 1.9), (-2.2, 1.8, 1.3), (.6, 1.6, 1.7), (3.0, 1.9, 1.3), (5.6, 1.5, 1.9), (8.0, 1.7, 1.4)):
        d = np.minimum(c.rect(q - w / 2, -3.7, q + w / 2, -3.7 + h), c.poly((q - w / 2 - .3, -3.7 + h), (q, -2.8 + h), (q + w / 2 + .3, -3.7 + h))); c.halo(d, .4); c.put(d, RED, 5.3, True)
    bank = np.maximum(Y + 3.9, IN); c.put(bank, GREEN, 5.0, True)
    left = [(-21, -8.2), (-14, -7.4), (-8, -9.4), (-2, -12.2), (3, -14.6), (8, -20)]; right = [(14.6, -3.4), (12.4, -5.6), (13.0, -8.0), (9.4, -10.4), (5.0, -12.6), (3, -15)]
    riv = np.minimum(stroke(X, Y, left, [1.5, 1.7, 1.9, 2.2, 3.2, 4.0]), stroke(X, Y, right, [.5, .8, 1.15, 1.6, 2.0, 2.6]))
    c.put(riv, CREAM, 4.4, False, clip=np.maximum(IN, Y + 3.9))
    for p in ([(-17, -7.9), (-13, -7.5), (-10, -8.4)], [(-8, -9.9), (-4, -11.6), (-1, -13.2)], [(12.9, -7.6), (11, -9.5), (8.6, -10.9)], [(-.2, -14.6), (2.2, -15.6), (4.2, -17.6)], [(3.4, -13.4), (5.4, -15), (6.6, -16.6)]):
        c.put(stroke(X, Y, p, [.1, .27, .1]), COAL, 4.6, True, clip=np.maximum(riv + .45, IN + .6))
    return c


@piece("gf-borscht", 52, 46)
def borscht(X, Y):
    c = Canvas(X, Y); cy = 5.0
    spoon = stroke(X, Y, [(11, 8), (17.4, 14.6), (22.6, 20.2)], [.95, 1.0, 1.5], False); c.body(spoon); c.put(spoon, COAL, 5.4, True, round=.9)
    c.put(stroke(X, Y, [(14.6, 11.7), (20.8, 18.2)], [.2, .26], False), None, 5.2, False)
    bowl = c.poly((-22.6, cy), (-21.6, -1.2), (-18.6, -7.4), (-13.4, -12.6), (-8.2, -15.4), (8.2, -15.4), (13.4, -12.6), (18.6, -7.4), (21.6, -1.2), (22.6, cy)); side = spline([(22.6, cy), (21.9, -.8), (19.2, -6.6), (14.4, -11.8), (8.6, -15.4)]); bowl = c.poly(*side, *(side[::-1] * [-1, 1])); foot = c.rect(-9.4, -18.6, 9.4, -14.6, .7)
    el = lambda a, b: disc(X, Y, 0, cy, a, b)
    c.body(foot); c.put(foot, CREAM, 5.0, False); c.put(c.rect(-9.4, -17.2, 9.4, -16.5), RED, 5.1, True); c.body(bowl); c.put(bowl, CREAM, 5.2, False); c.Z += np.where(bowl < 0, 1.0 * np.sqrt(np.clip(1 - (X / 23) ** 2, 0, 1)), 0)
    c.put(np.maximum(abs(bowl + .25) - .27, Y - cy), COAL, None, True); c.put(np.maximum(abs(foot + .25) - .27, Y + 15.4), COAL, None, True)
    # a red band with the name, cross-stitch above and below
    f = lambda y: Y - y + 7 * np.sqrt(np.clip(1 - (X / 23) ** 2, 0, 1)) - 7                             # curves with the bowl
    v = f(-7.1); c.put(np.maximum(abs(v) - 2.5, bowl + .9), RED, 6.5, True)
    c.put(words(X, v, "GRAND FORKS", 3.1), CREAM, 7.0, False)
    for y0 in (-11.6,):
        w = f(y0); u = (X + 1.5) % 3 - 1.5
        c.put(np.maximum(abs(abs(u) + abs(w) - .95) * .7 - .22, bowl + 2.6), RED, 6.2, True); c.put(np.maximum(abs(abs(u) - 1.5) + abs(w) - .36, bowl + 2.6), RED, 6.2, True)
    # soup, a spoon of sour cream, dill
    c.body(el(23.2, 8.6)); c.put(el(23.2, 8.6), CREAM, 6.2, False); c.put(abs(el(23.2, 8.6) + .3) - .28, COAL, 6.4, True); soup = el(20.6, 6.9); c.put(soup, RED, 5.0, True)
    c.put(abs(soup + 1.1) - .17, None, 5.2, False, clip=np.minimum(np.sin(3.1 * np.arctan2(Y - cy, X / 3)) - .1, 1))
    for x, y, a in ((-9.6, 8.6, -30), (12.4, 3.0, 40), (8.4, .9, -15), (-12, 2.4, -20), (3.6, 9.6, 10)):   # cabbage, carrot, potato
        d = disc(X, Y, x, y, 1.75, .85, a); c.put(d, CREAM, 5.5, False, round=.7)
    cream = c.poly((-6.4, 4.6), (-5.4, 7.6), (-1.6, 8.6), (2.2, 7.9), (5.6, 6.8), (6.2, 4.2), (3.4, 2.4), (-.6, 1.7), (-4.4, 2.5), smooth=True); c.put(cream, CREAM, 6.0, False, round=2.2)
    c.put(stroke(X, Y, [(-3.8, 4.6), (-1.4, 3.6), (1.8, 4.0), (2.6, 5.6), (.4, 6.4), (-1.2, 5.6)], [.1, .22, .27, .25, .2, .08]), None, 6.0, True)
    for x, y, a, l in ((-1.4, 6.9, 18, 5.2), (10.2, 7.4, -25, 4.6), (-15.4, 5.6, 65, 3.8)):
        co, si = math.cos(math.radians(a)), math.sin(math.radians(a)); q = lambda u, v_: (x + u * co - v_ * si, y + u * si + v_ * co)
        on = y == 6.9; d = c.line(q(-l / 2, 0), q(l / 2, 0), w=.5)
        for i in range(4):
            u = -l / 2 + .9 + i * l / 5; k_ = 1.25 - .2 * i
            for s in (-1, 1): d = np.minimum(d, c.line(q(u, 0), q(u + k_ * .8, s * k_), w=.46))
        c.put(d, GREEN, 6.9 if on else 5.7, on, round=.3)
    return c


def flat(id):
    """The P1S drawing: ink stands over the colour change, the rest is just under it."""
    fn, w, h = DRAW[id]
    def draw(X, Y):
        c = fn(X, Y); i = c.ink & (c.out < 0); d = distance_transform_edt(i) * PITCH_XY; return np.where(i, SWAP + .55 + .35 * np.sqrt(1 - (1 - np.clip(d / 1.2, 0, 1)) ** 2), SWAP - .3), c.out
    return draw


def arrays_(m):
    g = m.to_mesh(); return tidy(np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts))


def tidy(V, F, k=None):
    """Points on 0.001 mm with no flat triangles and no doubled points: those crash Snapmaker Orca."""
    from manifold3d import Error, Manifold, Mesh; from scipy.spatial import cKDTree
    M = Manifold(Mesh(np.asarray(V, "f4"), np.asarray(F, "u4"))); assert M.status() == Error.NoError; g = M.to_mesh()
    for n in range(24):
        W, G = np.asarray(g.vert_properties)[:, :3].astype(float).round(3) + 0., np.asarray(g.tri_verts).astype(int)
        flat = np.linalg.norm(np.cross(W[G[:, 1]] - W[G[:, 0]], W[G[:, 2]] - W[G[:, 0]]), axis=1) < 1e-9
        if not flat.any() and (n > 7 or len(np.unique(W, axis=0)) == len(W)): break         # two corners may touch at one point where colours meet
        M = Manifold(Mesh(W.astype("f4"), G.astype("u4"))); assert M.status() == Error.NoError; g = M.simplify(.0012 + .0004 * n).to_mesh()
    else: raise ValueError("still has flat triangles")
    if k is None: return W, G
    def key(V, F): n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); return np.hstack([V[F].mean(1), .4 * n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)])
    return W, G, k[cKDTree(key(V, F)).query(key(W, G))[1]]


def two(id):
    fn, w, h = DRAW[id]; magnet(id, w, h, ["cream", "pine"])(flat(id)); return [(k + 1, m) for k, (_, m) in enumerate(MAGNETS[id]["build"]()[0])]


def four(id):
    pt.POCKET, pt.DEPTH, pt.ROOF, pt.WALL = DISC_R, DISC_H, .7, 1.2
    fn, w, h = DRAW[id]; X, Y = grid(w * SCALE, h * SCALE); c = fn(X / SCALE, Y / SCALE)
    i = distance_transform_edt(c.out > -.12, return_distances=False, return_indices=True); H = gaussian_filter(c.Z[tuple(i)], .8); L = pt.clean(c.L[tuple(i)], 4, [COAL, CREAM])
    T = np.where(c.out < 0, H, 0); name, how = pt.label(T, TITLES[id], 3.); at, off = pt.pocket(T, name); assert at is not None, id
    s, V, F, k = pt.mesh(T, np.zeros_like(L), at, name, COAL, faces=200_000); b = s.bounding_box()
    # the base is one filament; from FLOOR up the piece is cut into its colours, so their edges are exact and only the top needs four filaments
    base, left = s.split_by_plane([0, 0, 1], FLOOR)[::-1]; parts = {}
    for q in (COAL, GREEN, RED):
        m = gaussian_filter(np.pad(L == q, 1).astype(float), .8); cs = CrossSection([l[:-1].astype(np.float32) - PITCH_XY for l in contourpy.contour_generator(np.arange(m.shape[1]) * PITCH_XY, np.arange(m.shape[0]) * PITCH_XY, m).lines(.5) if len(l) > 6]).simplify(.015)
        got = [p for p in (left ^ cs.extrude(20)).decompose() if p.volume() > .05]; parts[q] = union(got); left -= parts[q]
    parts[CREAM] = union([p for p in left.decompose() if p.volume() > .02])
    inlay = base ^ name.extrude(.36).translate([0, 0, CUT + .04]); base -= inlay
    print(f"{id} U1: {b[3] - b[0]:.1f} x {b[4] - b[1]:.1f} x {b[5]:.1f} mm, {s.volume() / 1000 * 1.24:.1f} g, name {how}, magnet off centre {off}, over it {T[at[1], at[0]] - DISC_H:.1f} mm, bodies {len(s.decompose())}, lost {s.volume() - base.volume() - inlay.volume() - sum(m.volume() for m in parts.values()):.2f} mm3", flush=True)
    return [(f + 1, *arrays_(m)) for f, m in ((COAL, base), (CREAM, inlay), *parts.items())]


def shot(a):
    """One picture, from above and a little in front. things: [(V, F, filament)]"""
    things, pal, size, samples, path = a
    import bpy; from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; mats = []
    lin = lambda h: [(q / 12.92 if q <= .04045 else ((q + .055) / 1.055) ** 2.4) for q in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))]
    for h in pal:
        m = bpy.data.materials.new(h); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*lin(h), 1); b.inputs["Roughness"].default_value = .55; mats.append(m)
    for V, F, k in things:
        me = bpy.data.meshes.new("m"); me.from_pydata(V.tolist(), [], F.tolist()); [me.materials.append(m) for m in mats]; me.polygons.foreach_set("material_index", np.asarray(k).astype("i4")); me.update(); sc.collection.objects.link(bpy.data.objects.new("o", me))
    P = np.vstack([V for V, _, _ in things]); lo, hi = P.min(0), P.max(0); mid = (lo + hi) / 2
    def aim(o, f): o.location = f; o.rotation_euler = (Vector(mid) - Vector(f)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); aim(cam, mid + np.array([0, -.3, .95]) * 400); sc.camera = cam; w_, h_ = hi[:2] - lo[:2]; asp = max(.4, h_ / w_)
    cam.data.type = "ORTHO"; cam.data.ortho_scale = max(w_, h_) * 1.06; cam.data.clip_end = 2000
    for v, e, soft in (((-1, .9, .9), 3.2, .15), ((1, -.4, 1.5), .9, .6)): L = bpy.data.lights.new("s", "SUN"); L.energy = e; L.angle = soft; aim(bpy.data.objects.new("s", L), mid + np.array(v) * 300)
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .5
    sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"; sc.render.resolution_x = int(size * min(1, 1 / asp)); sc.render.resolution_y = int(size * min(1, asp)); sc.render.threads_mode = "FIXED"; sc.render.threads = 1
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); return path


def merged(parts):
    """[(filament, solid)] as one coloured mesh."""
    Vs, Fs, ks, n = [], [], [], 0
    for f, m in parts:
        g = m.to_mesh(); V, F = np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts); Vs.append(V); Fs.append(F + n); ks.append(np.full(len(F), f - 1)); n += len(V)
    return np.vstack(Vs), np.vstack(Fs), np.concatenate(ks)


def finish(path, shots, note, **conf):
    """Add plate pictures, a print profile name and settings to a project file."""
    from PIL import Image; import io, json, re, zipfile
    with zipfile.ZipFile(path) as z, zipfile.ZipFile(path + ".tmp", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as o:
        for i in z.infolist():
            d = z.read(i)
            if i.filename == "[Content_Types].xml": d = d.replace(b'<Default Extension="model"', b'<Default Extension="png" ContentType="image/png"/><Default Extension="model"')
            if i.filename == "_rels/.rels": d = d.replace(b"</Relationships>", b'<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/></Relationships>')
            if i.filename == "Metadata/model_settings.config":
                n = iter(range(1, 99)); d = re.sub(r'(<metadata key="locked" value="false"/>)', lambda m: m[1] + (lambda q: "".join(f'<metadata key="{k}" value="Metadata/{f}_{q}.png"/>' for k, f in (("thumbnail_file", "plate"), ("thumbnail_no_light_file", "plate_no_light"), ("top_file", "top"), ("pick_file", "pick"))))(next(n)), d.decode()).encode()
            if i.filename == "3D/3dmodel.model": d = re.sub(rb'(<metadata name="Title">)[^<]*', lambda m: m[1] + note.encode(), d, count=1)
            if i.filename == "Metadata/project_settings.config": d = json.dumps(json.loads(d) | conf, indent=1).encode()
            o.writestr(i.filename, d, zipfile.ZIP_DEFLATED)
        for i, f in enumerate(shots, 1):
            im = Image.open(f).convert("RGBA"); q = max(im.size); sq = Image.new("RGBA", (q, q)); sq.paste(im, ((q - im.width) // 2, (q - im.height) // 2))
            for n, s in ((f"plate_{i}", 512), (f"plate_{i}_small", 128), (f"plate_no_light_{i}", 256), (f"top_{i}", 256), (f"pick_{i}", 256)):
                b = io.BytesIO(); sq.resize((s, s), Image.LANCZOS).save(b, "PNG", optimize=True); o.writestr(f"Metadata/{n}.png", b.getvalue())
    os.replace(path + ".tmp", path)


U1_LABEL = "Grand Forks BC magnets - U1, 0.4 nozzle - 1 charcoal, 2 brick red, 3 cream, 4 green"
P1S_FILES = {"grand-forks-landmark-magnets-P1S-0.2-nozzle-white-then-dark-green": (["gf-city-hall", "gf-black-bridge", "gf-courthouse", "gf-observation-mountain"], "All four landmarks", TWO, "white, dark green from 4 mm"),
             "grand-forks-borscht-magnet-P1S-0.2-nozzle-white-then-red": (["gf-borscht"], None, ["#F4F3EE", "#A32A2A"], "white, red from 4 mm")}


def pack(got, ids, out):
    """Project files with clear names, their plate pictures, listing pictures, STLs, and files for a check in PrusaSlicer."""
    from multiprocessing import get_context
    from phone_plates import PRINTERS, place, write as write_parts
    from manifold3d import Manifold, Mesh
    solid = lambda V, F: Manifold(Mesh(np.asarray(V, np.float32), np.asarray(F, np.uint32)))
    os.makedirs(out + "/pictures", exist_ok=True); os.makedirs(out + "/check", exist_ok=True); jobs, files = [], []
    if len(ids) == len(DRAW):
        import phone_plates; t = [(TITLES[i] + " magnet", [(f, solid(V, F)) for f, V, F in got["u1", i]]) for i in ids]; f = f"{out}/grand-forks-magnets-U1-0.4-nozzle-4-colours.3mf"
        spot = lambda o, bed: {i: (x, y - 34) for i, (x, y) in place(o, bed).items()}      # room for the wipe tower at the back
        phone_plates.place = spot; write_parts(f, PRINTERS["snapmaker-u1"] | {"process": pt.FINE}, [(U1_LABEL, t)], PAL); phone_plates.place = place
        at = spot(t, 270); jobs.append(([(V + [*at[j], 0], F, k) for j, (_, ps) in enumerate(t) for V, F, k in [merged(ps)]], PAL, 1600, 32, out + "/pictures/u1-all-five.png"))
        files.append((f, [jobs[-1][-1]], U1_LABEL, dict(wipe_tower_x=["120"], wipe_tower_y=["200"])))
        low = max(at[j][1] + m.bounding_box()[4] for j, (_, ps) in enumerate(t) for _, m in ps); print("highest magnet edge on the U1 plate", round(low, 1), "wipe tower from 200")
    for name, (these, every, col, say) in P1S_FILES.items():
        if not set(these) <= set(ids): continue
        one_ = [(TITLES[i] + " magnet", [(f, solid(V, F)) for f, V, F in got["p1s", i]]) for i in these]
        plates = ([(f"{every} - 0.2 nozzle - {say}", one_)] if every else []) + [(f"{n} - 0.2 nozzle - {say}", [(n, ps)]) for n, ps in one_]
        f = f"{out}/{name}.3mf"; write_parts(f, PRINTERS["bambu-p1s-0.2"], plates, col); shots = []
        for q, (_, things) in enumerate(plates):
            at = place(things, 256); m = [merged(ps) for _, ps in things]; g = [(V + [*at[j], 0], F, k) for j, (V, F, k) in enumerate(m)]; shots.append(f"{out}/pictures/p1s-{'all-four' if every and not q else these[q - bool(every)][3:]}.png")
            jobs.append((g, col, 1600 if len(g) > 1 else 1000, 32, shots[-1]))
            if q == 0:
                V, F, _ = map(np.asarray, (np.vstack([x[0] for x in g]), np.vstack([x[1] + sum(len(y[0]) for y in g[:n]) for n, x in enumerate(g)]), 0)); tri = np.zeros(len(F), np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])); tri["v"] = V[F]
                open(f"{out}/check/p1s-{len(these)}.stl", "wb").write(b"\0" * 80 + np.uint32(len(F)).tobytes() + tri.tobytes())
        files.append((f, shots, f"Grand Forks BC magnets - P1S, 0.2 nozzle - {say}", {}))
    with get_context("spawn").Pool(4, maxtasksperchild=1) as pool: pool.map(shot, jobs, 1)
    for f in files: finish(*f[:3], **f[3])


def build(a):
    kind, id = a; return (kind, id, four(id) if kind == "u1" else [(f, *arrays_(m)) for f, m in two(id)])


if __name__ == "__main__":
    from multiprocessing import get_context
    out = sys.argv[1]; ids = sys.argv[2:] or list(DRAW); os.makedirs(out, exist_ok=True)
    with get_context("spawn").Pool(4, maxtasksperchild=1) as pool:
        got = {(k, i): r for k, i, r in pool.imap_unordered(build, [(k, i) for i in ids for k in ("u1", "p1s")], 1)}
    pack(got, ids, out)
