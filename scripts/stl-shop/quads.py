"""Four-colour pieces for the Snapmaker U1 (0.4 mm nozzle): plant markers, birds and bookmarks.

Each set shares one palette, so four spools print the whole set. Colours sit side by side in the
top of the piece; everything under them is the first colour, so there is little to swap.
"""
from magnets import *
import magnets as M

QUADS, SETS = {}, {}
PAL4 = dict(garden=["#F3ECDB", "#24302A", "#4E8B4A", "#C8462F"], birds=["#F4EFE4", "#22252B", "#C4662E", "#5E7F9E"], jays=["#EDEFF0", "#1F2430", "#2F6FB3", "#D9A441"],
            dusk=["#F6E3C5", "#1F2F4A", "#E0743C", "#5B7C99"], sea=["#EEF3F0", "#143642", "#2A8C94", "#E8A33D"])


class Quad:
    def __init__(s, w, h, base): s.X, s.Y = grid(w, h); s.S = [np.full(s.X.shape, 1e3) for _ in range(4)]; s.up = {t: np.full(s.X.shape, 1e3) for t in (.2, .4)}; s.out = np.full(s.X.shape, 1e3); s.size, s.base, s.mag, s.holes = (w, h), base, None, []
    def plate(s, d): s.out = np.minimum(s.out, d); s.S[0] = np.minimum(s.S[0], d); return s
    def paint(s, d, k, lift=0., inside=True):
        if inside: d = np.maximum(d, s.out + .0)
        for j in range(4): s.S[j] = np.minimum(s.S[j], d) if j == k else np.maximum(s.S[j], -d)
        for t in s.up: s.up[t] = np.minimum(s.up[t], d) if lift >= t - .11 else np.maximum(s.up[t], -d)      # raised one or two layers
        return s
    def pen(s, pts, w, k, lift=.2, smooth=True): return s.paint(stroke(s.X, s.Y, pts, w, smooth), k, lift)
    def poly(s, pts, k, lift=0., smooth=False): return s.paint(blob(s.X, s.Y, pts, smooth), k, lift)
    def dot(s, x, y, r, k, lift=0., b=None, rot=0): return s.paint(disc(s.X, s.Y, x, y, r, b, rot), k, lift)
    def text(s, t, size, x, y, k, lift=.2, font="Poppins-Bold"): return s.paint(words(s.X, s.Y, t, size, x, y, font), k, lift)
    def leaf(s, x, y, a, l, w, k, vein=None, lift=.2, curl=.12):
        c, n = math.cos(math.radians(a)), math.sin(math.radians(a)); u, v = (s.X - x) * c + (s.Y - y) * n, -(s.X - x) * n + (s.Y - y) * c; v = v - curl * u * (1 - u / l)
        near = (u > -1) & (u < l + 1) & (abs(v) < w + 1); d = np.where(near, abs(v) - .5 * w * np.clip(np.sin(np.pi * np.clip(u / l, 0, 1) ** .8), 0, 1) ** .8 + .03, 1e3); d = np.maximum(d, np.maximum(-u, u - l))
        s.paint(d, k, lift)
        if vein is not None: s.paint(np.where((u > l * .06) & (u < l * .82), abs(v) - .24, 1e3), vein, lift)
        return s


def ring(X, Y, d):
    """The rings of d = 0 as a CrossSection."""
    r = [l[:-1].astype(np.float32) for l in contourpy.contour_generator(X, Y, -np.clip(d, -5, 5)).lines(0) if len(l) > 12]
    return CrossSection(r).simplify(.02) if r else CrossSection()


def solids(q, thick, depth):
    """[(filament, solid)]: colours go `depth` into the top of a plate `thick` high."""
    cs = max(ring(q.X, q.Y, q.out).decompose(), key=lambda c: c.area())
    for x, y, r in q.holes: cs = cs - circle(r).translate([x, y])
    whole = union([chamfer_ext(cs, thick, .35, top=False, bottom=True)] + [ext(cs ^ ring(q.X, q.Y, d), t + .1, thick - .1) for t, d in q.up.items() if (d < 0).any()])
    if q.mag: whole = whole - cyl(MAG_R, MAG_H + .01, -.01).translate([*q.mag, 0])
    res, used = [], CrossSection()
    for k in (3, 2, 1):
        c = ring(q.X, q.Y, q.S[k]); c = CrossSection.batch_boolean([p for p in c.decompose() if p.area() > .12], OpType.Add) if not c.is_empty() else c
        c = c - used; used = used + c
        if not c.is_empty(): res.append((k + 1, whole ^ ext(c, 12, thick - depth)))
    base = whole - union([m for _, m in res]) if res else whole
    return [(1, base)] + res[::-1]


def quad(id, set_, w, h, thick=3.6, depth=.8, pal=None):
    def deco(fn):
        def draw(): q = Quad(w, h, set_); fn(q); return q
        QUADS[id] = dict(draw=draw, build=lambda: solids(draw(), thick, depth), pal=PAL4[pal or set_], set=set_); SETS.setdefault(set_, []).append(id); return fn
    return deco


# --- plant markers: cream, dark green, leaf green, red -------------------------------

def marker(q, name):
    X, Y = q.X, q.Y; head = np.minimum(rrect(X, Y, 0, 38, 44, 46, 9), rrect(X, Y, 0, 14, 14, 12, 3)); stake = blob(X, Y, [(-5.5, 20), (5.5, 20), (4.6, -50), (0, -64), (-4.6, -50)], False)
    q.plate(np.minimum(smin(head, stake, 3), stake)); card = rrect(X, Y, 0, 38, 44, 46, 9); q.paint(abs(card + 1.9) - .45, 1, .3); size = 5.4 if len(name) < 6 else 4.7 if len(name) < 8 else 4.0
    q.paint(np.maximum(card + 2.2, Y - 28), 1); q.text(name, size, 0, 23.0 - (.15 * size if any(c in "gjpqy" for c in name) else 0), 0, .3); return 45.5


HERBS = {}


def herb(name, w=48, h=128):
    def deco(fn): HERBS[name] = fn; return quad("marker-" + name.lower().replace(" ", "-"), "garden", w, h, 2.8, .6)(lambda q: fn(q, marker(q, name)))
    return deco


@herb("Basil")
def _(q, c):
    q.pen([(0, 29.5), (.4, 40), (0, 50)], [.7, .6, .5], 2)
    for y, l, w in ((35, 13, 8.4), (43, 11, 7.6)):
        for s in (1, -1): q.leaf(s * .3, y, 90 - s * 58, l, w, 2, 0, curl=-.1 * s)
    for a, l in ((90, 9.5), (48, 7), (132, 7)): q.leaf(0, 48.5, a, l, 5.4, 2, 0)


@herb("Mint")
def _(q, c):
    X, Y = q.X, q.Y; q.pen([(0, 29.5), (0, 52)], [.7, .5], 2)
    for y, l, w in ((33.5, 14, 7.4), (41, 12, 6.8), (48, 9, 5.6)):
        for s in (1, -1):
            a = 90 - s * 64; q.leaf(0, y, a, l, w, 2); c_, n = math.cos(math.radians(a)), math.sin(math.radians(a))
            q.pen([(1.0 * c_, y + 1.0 * n), (l * .8 * c_, y + l * .8 * n)], .24, 0)
            for f in (.3, .5, .68):                             # side veins
                for z in (1, -1): b = math.radians(a + z * 42); q.pen([(f * l * c_, y + f * l * n), (f * l * c_ + 2.0 * math.cos(b), y + f * l * n + 2.0 * math.sin(b))], .22, 0)
    q.leaf(0, 51, 62, 6, 3.6, 2); q.leaf(0, 51, 118, 6, 3.6, 2)


@herb("Rosemary")
def _(q, c):
    for x0, top, b in ((0, 57, .4), (-6, 50, -5.6), (6, 51.5, 5.8)):
        P = spline([(x0 * .15, 29.5), (x0 * .75, 38), (x0 + b * .55, top)], n=16); q.pen(P[::4], .42, 1, .2)
        for i in range(3, len(P) - 1, 2):
            for s in (1, -1): q.leaf(*P[i], 90 - x0 * 2.6 - s * 44, 5.2 - 1.6 * i / len(P), 1.35, 2, curl=0)
        q.leaf(*P[-2], 90 - x0 * 2, 4, 1.4, 2, curl=0)


@herb("Thyme")
def _(q, c):
    for i, (dx, top) in enumerate(((-13, 46), (-6.4, 54), (.6, 57), (7.4, 53), (13.4, 45))):
        P = spline([(dx * .1, 29.5), (dx * .55, 38), (dx, top)], n=12); q.pen(P[::4], .38, 1, .2)
        for j in range(5, len(P), 3):
            for s in (1, -1): t = P[j] - P[j - 1]; a = math.degrees(math.atan2(t[1], t[0])) + s * 62; q.dot(P[j][0] + 1.35 * math.cos(math.radians(a)), P[j][1] + 1.35 * math.sin(math.radians(a)), 1.45, 2, .2, .85, a)
        q.dot(*P[-1], 1.1, 2, .2)


@herb("Cilantro")
def _(q, c):
    X, Y = q.X, q.Y
    def frond(x, y, a, R):
        d = np.full(X.shape, 1e3)
        for s, e in ((0, 1), (52, .86), (-52, .86)):
            b = math.radians(a + s); x1, y1 = x + R * .55 * e * math.cos(b), y + R * .55 * e * math.sin(b); d = np.minimum(d, disc(X, Y, x1, y1, R * .32 * e))
            for z in (-46, 0, 46): g = b + math.radians(z); d = np.minimum(d, disc(X, Y, x1 + R * .33 * e * math.cos(g), y1 + R * .33 * e * math.sin(g), R * .17))
        q.paint(d, 2, .2); q.pen([(x, y), (x + .8 * R * math.cos(math.radians(a)), y + .8 * R * math.sin(math.radians(a)))], .24, 0)
        for s in (52, -52): b = math.radians(a + s); q.pen([(x, y), (x + .62 * R * math.cos(b), y + .62 * R * math.sin(b))], .22, 0)
    for p in ([(0, 29.5), (0, 40), (.4, 47)], [(0, 31), (-5, 35), (-8.4, 38.4)], [(0, 31), (5, 35.6), (8.6, 40)]): q.pen(p, .5, 1)
    frond(.4, 46.6, 90, 10.4); frond(-8, 38, 132, 9.4); frond(8.2, 39.4, 50, 9.4)


@herb("Chives")
def _(q, c):
    for i, (dx, top) in enumerate(((-12, 45), (-8.4, 52), (-3.6, 49), (.4, 56), (4.2, 48), (8.8, 52.6), (12.4, 44))): q.pen([(dx * .22, 29.4), (dx * .6, 40), (dx, top)], [.95, .85, .4], 2 if i % 2 else 1)
    q.pen([(-5.4, 36.4), (0, 35.6), (5.6, 36.4)], .75, 3, .4); q.pen([(1, 35.8), (4.6, 32.6)], [.6, .4], 3, .4); q.pen([(1, 35.8), (-1.4, 32.0)], [.6, .4], 3, .4)    # tied with string


@herb("Parsley")
def _(q, c):
    X, Y = q.X, q.Y
    for x0, y0, a, R in ((0, 45.5, 90, 9.2), (-9, 38.6, 136, 8.0), (9, 39.4, 44, 8.0)):
        q.pen([(0, 29.5), (x0 * .5, (29.5 + y0) / 2 - .6), (x0, y0)], .55, 1); d = np.full(X.shape, 1e3)
        for s in (-74, -37, 0, 37, 74): b = math.radians(a + s); e = R * (1 - .0022 * abs(s)); d = np.minimum(d, stroke(X, Y, [(x0, y0), (x0 + .6 * e * math.cos(b), y0 + .6 * e * math.sin(b)), (x0 + e * math.cos(b), y0 + e * math.sin(b))], [.7, 1.75, .8])); d = np.minimum(d, np.minimum(disc(X, Y, x0 + .78 * e * math.cos(b + .22), y0 + .78 * e * math.sin(b + .22), 1.0), disc(X, Y, x0 + .78 * e * math.cos(b - .22), y0 + .78 * e * math.sin(b - .22), 1.0)))
        q.paint(d, 2, .2)
        for s in (-74, -37, 0, 37, 74): b = math.radians(a + s); q.pen([(x0, y0), (x0 + .72 * R * math.cos(b), y0 + .72 * R * math.sin(b))], .23, 0)


@herb("Tomato")
def _(q, c):
    q.pen([(-14, 55), (-3, 55.4), (9, 53)], [.7, .8, .5], 2)
    for x, y, r in ((-8, 44, 6.6), (6.4, 42.0, 7.8)):
        q.pen([(x * .9, 54.8), (x, y + r)], .55, 2); q.dot(x, y, r, 3, .3, r * .92)
        for j in range(5): a = math.radians(90 + 72 * j); q.leaf(x, y + r * .68, math.degrees(a), 4.2, 1.7, 2, lift=.5)
        q.pen([(x - r * .66, y - r * .05), (x - r * .6, y - r * .38), (x - r * .36, y - r * .62)], [.2, .42, .2], 0, .3)
    q.leaf(9, 53, -8, 8.4, 4.4, 2, 0); q.leaf(-13, 54.6, 196, 5.4, 3.4, 2, 0)


@herb("Peppers")
def _(q, c):
    for x, s, y in ((-5.6, -1, 49), (6.2, 1, 47.4)):
        q.pen([(x, y), (x + s * 1.6, y - 7), (x + s * 5.6, y - 14), (x + s * 10.4, y - 17)], [3.1, 2.9, 1.7, .3], 3, .3); q.dot(x, y + 1.4, 3.3, 2, .4, 1.6); q.pen([(x, y + 1.6), (x - s * .4, y + 4.6), (x - s * 2.4, y + 6.6)], [.8, .7, .8], 2, .4)
        q.pen([(x - s * 1.4, y - 1.6), (x - s * .2, y - 7), (x + s * 2.4, y - 11)], [.18, .4, .18], 0, .3)
    q.leaf(3.2, 53, 20, 11, 5.4, 2, 0); q.leaf(-8.4, 55, 184, 8, 4.4, 2, 0)


@herb("Strawberry")
def _(q, c):
    x, y = 0, 42; q.poly([(x - 9.4, y + 6), (x - 8.4, y - 1.4), (x - 4.2, y - 8.6), (x, y - 11.6), (x + 4.2, y - 8.6), (x + 8.4, y - 1.4), (x + 9.4, y + 6), (x + 4.6, y + 9.2), (x - 4.6, y + 9.2)], 3, .3, True)
    for j, (n, yy) in enumerate(((3, 4.0), (4, .8), (3, -2.4), (2, -5.4), (1, -8.4))):
        for i in range(n): xx = (i - (n - 1) / 2) * 4.2; q.dot(x + xx, y + yy, .42, 0, .3, .75)
    for a in (90, 38, 142, 4, 176): q.leaf(x, y + 8.0, a, 8.0, 3.6, 2, lift=.5)
    q.pen([(x, y + 8.6), (x + .4, y + 14.4), (x + 3, y + 17)], [.7, .6, .7], 2, .5)


# --- birds on a branch -----------------------------------------------------------------

def bird(q, crest=0, tail=1., belly=0, back=3, wing=1, head=1, bib=None, cheek=None, breast=None, brow=None, bars=0, beak=1, beak_l=3.6, eye=0, tail_k=None, collar=None):
    """One bird facing left, coloured by parts: 0 light, 1 dark, 2 and 3 the two accents."""
    X, Y = q.X, q.Y; body = blob(X, Y, [(-13.4, 14), (-9, 19.4), (-2.4, 18.8), (2.4, 12.6), (8.6, 5.4), (14.4, -3.6), (13.6, -8.4), (7, -12.8), (-1.4, -13.2), (-8.6, -9.4), (-12.8, -1.6), (-13.6, 5), (-14.2, 9.4)])
    if crest: body = np.minimum(body, blob(X, Y, [(-13, 14), (-9.4, 19), (-3 + crest, 21 + 4.4 * crest), (.6, 15.4), (-3, 12)]))
    T = blob(X, Y, [(9.4, -1.4), (14, -6), (14 + 13 * tail, -12.5 - 9 * tail), (9.6 + 13 * tail, -14.8 - 9 * tail), (6.6, -10)], False) - .5; bk = blob(X, Y, [(-12.6, 14.6), (-14.0 - beak_l, 11.4), (-13.0, 9.4)], False) - .25
    br = stroke(X, Y, [(-23, -17), (-8, -14.8), (6, -16.2), (24, -12.4)], [1.2, 1.6, 1.5, .9]); twig = stroke(X, Y, [(-14, -15.6), (-19, -10.8)], [.8, .5]); lf = [(-19, -11, 118, 8), (15, -14, -52, 8.6), (22.6, -12.6, 30, 7)]
    bird_ = np.minimum.reduce([body, T, bk]); wood_ = np.minimum(br, twig); lv = np.full(X.shape, 1e3)
    for x, y, a, l in lf: lv = np.minimum(lv, stroke(X, Y, [(x, y), (x + l * math.cos(math.radians(a)), y + l * math.sin(math.radians(a)))], 2.2))
    q.plate(np.minimum(np.minimum(bird_, wood_) - 1.5, lv))
    q.paint(wood_, 1, .2); [q.leaf(x, y, a, l, 3.6, 2 if belly != 2 else 3, 0) for x, y, a, l in lf]
    q.paint(bird_ - .75, 0, .1); q.paint(T, tail_k if tail_k is not None else back, .3)
    for i in range(2): q.paint(np.maximum(stroke(X, Y, [(11.4 + 1.6 * i, -6.4 - 2.6 * i), (11.0 + 13 * tail + 1.2 * i, -13.0 - 9 * tail - .8 * i)], .26), T + .3), 0 if (tail_k if tail_k is not None else back) == 1 else 1, .3)
    q.paint(body, back, .3); under = np.maximum(body, -(blob(X, Y, [(-15, 9), (-9.8, 7.4), (-5.6, 1), (0, -7.4), (8, -12.4), (16, -10), (30, 30), (-10, 34), (-30, 20)], True))); q.paint(under, belly, .3)
    if breast is not None: q.paint(np.maximum(under, np.maximum(-(Y + 5.6 + .1 * X), -99)), breast, .3)
    hd = np.maximum(body, -(Y - 8.6 + .22 * (X + 7))); q.paint(hd, head, .3)
    if cheek is not None: q.paint(np.maximum(body, blob(X, Y, [(-13.8, 11.6), (-9.6, 13.0), (-4.2, 12.4), (-1.0, 8.4), (-5.8, 6.4), (-11.2, 7.4)])), cheek, .3)
    if bib is not None: q.paint(np.maximum(body, blob(X, Y, [(-16, 10.6), (-11.2, 9.6), (-7.2, 6.6), (-9.4, 3), (-16, 3)])), bib, .3)
    if collar is not None: q.paint(np.maximum(body, abs(Y - 5.6 + .42 * (X + 7) - .02 * (X + 7) ** 2) - 1.15), collar, .3)
    if brow is not None: q.pen([(-12.4, 14.4), (-8, 16.0), (-2.2, 13.2)], [.3, .85, .4], brow, .3)
    W = blob(X, Y, [(-6.6, 6.8), (-1.6, 8.2), (4.4, 3.4), (12, -4.8), (15.6, -10.2), (8, -8.4), (-.6, -5.4), (-5.6, .6)]); q.paint(W - .55, 0, .3); q.paint(W, wing, .5); alt = 0 if wing else 1
    for i in range(4): q.pen([(1.0 + 1.9 * i, 1.8 - 2.3 * i), (6.2 + 1.8 * i, -4.6 - 1.2 * i)], [.2, .36], alt, .5)
    for i in range(bars): q.pen([(-3.8 + 2.6 * i, 4.6 - 3.6 * i), (-1.8 + 2.6 * i, 2.0 - 4.0 * i), (1.6 + 2.4 * i, 5.4 - 4.6 * i)] if 0 else [(-4.8 + 2.8 * i, .4 - 2.6 * i), (.8 + 3 * i, 5.8 - 3.6 * i)], .62, 0, .5)
    q.paint(bk, beak, .4); ek = 0 if head == 1 else 1; q.dot(-9.0, 13.2, 1.45, 0 if ek else 0, .4); q.dot(-9.1, 13.2, .95, 1, .6); q.dot(-9.4, 13.55, .32, 0, .6)
    for x in (-1.6, 3.2): q.pen([(x, -12.4), (x - .3, -15)], .5, 1, .3); q.pen([(x - 1.7, -15.2), (x + 1.4, -15.6)], .55, 1, .5)
    q.mag = (-1, -1)


BIRDS = (("bird-chickadee", "birds", dict(belly=0, breast=0, back=3, wing=3, head=1, cheek=0, bib=1, bars=1, beak_l=2.2)),
                     ("bird-robin", "birds", dict(belly=0, breast=2, back=3, wing=3, head=1, beak=2, bib=2)),
                     ("bird-varied-thrush", "birds", dict(belly=0, breast=2, back=3, wing=1, head=1, brow=2, collar=1, bib=2, bars=2, beak_l=3.4)),
                     ("bird-junco", "birds", dict(belly=0, breast=0, back=2, wing=2, head=1, bib=1, beak=2, beak_l=2.4, tail_k=1)),
                     ("bird-stellers-jay", "jays", dict(crest=1.1, belly=2, breast=2, back=2, wing=2, head=1, bib=1, beak_l=4.4, tail=1.25)),
                     ("bird-goldfinch", "jays", dict(belly=0, breast=3, back=3, wing=1, head=3, bib=3, bars=2, beak=1, beak_l=2.4, tail=.7, tail_k=1, brow=1)),
                     ("bird-nuthatch", "birds", dict(belly=2, breast=2, back=3, wing=3, head=1, cheek=0, brow=0, bib=0, beak_l=4.4, tail=.7)),
                     ("bird-bluebird", "jays", dict(belly=0, breast=3, back=2, wing=2, head=2, bib=2, beak_l=3.0)))
for id, set_, kw in BIRDS:
    quad(id, set_, 66, 66, 3.2, .8)(lambda q, kw=kw: bird(q, **kw))


# --- bookmarks -----------------------------------------------------------------------------

def bookmark(id, pal):
    def deco(fn):
        def draw(q):
            q.plate(rrect(q.X, q.Y, 0, 0, 38, 138, 4)); fn(q); q.paint(abs(rrect(q.X, q.Y, 0, 0, 36.4, 136.4, 3.2)) - .4, 1); q.holes = [(0, 63.6, 1.9)]; q.dot(0, 63.6, 3.2, 1)
        return quad("bookmark-" + id, "bookmarks-" + pal, 42, 142, 1.0, .4, pal)(draw)
    return deco


def hills(X, y0, a, f, p): return y0 + a * np.sin(X * f + p) + .45 * a * np.sin(X * f * 2.3 + 2 * p) + .2 * a * np.sin(X * f * 5.1 + p)


def fir(q, x, y, h, k):
    n = int(h / 2.4); w = h * .24
    for j in range(n): t = (j + 1) / n; yy = y + h * (1 - t * .9); q.poly([(x, yy + h / n * 1.25), (x + w * t, yy), (x - w * t, yy)], k)
    q.paint(rrect(q.X, q.Y, x, y + .3, 1.0, h * .2, .1), k)


@bookmark("mountain-dusk", "dusk")
def _(q):
    X, Y = q.X, q.Y; q.dot(5, 32, 10.5, 2)
    for i in range(4): q.paint(np.maximum(disc(X, Y, 5, 32, 11), abs(Y - 30 + 2.8 * i) - .28 - .12 * i), 0)
    rid = lambda pts: np.interp(X, *zip(*pts)); q.paint(Y - rid([(-19, 14), (-13, 22), (-10, 19), (-4, 31), (0, 25), (4, 27), (10, 17), (14, 20), (19, 12)]), 3)
    q.poly([(-4, 31), (-7.4, 24.6), (-5.6, 25.4), (-4.6, 22.6), (-2.6, 25.6), (-1.0, 24.4), (0, 25)], 0); q.paint(Y - rid([(-19, 4), (-12, 9), (-6, 3), (2, 13), (7, 7), (12, 10), (19, 1)]), 2)
    q.paint(Y - hills(X, -8, 3, .16, 1), 3); q.paint(Y - hills(X, -19.5, 1.6, .2, 3), 1)
    for x, y, h in ((-15, -24, 17), (-9, -25, 12), (-3.6, -24, 15), (12, -24, 19), (6.6, -25, 11), (16.6, -26, 11)): fir(q, x, y - 1, h + 1, 1)
    for i, y in enumerate((-34, -39, -45, -52, -59)): q.pen([(-15 + 3 * (i % 3), y), (-2, y - .8), (15 - 4 * (i % 2), y + .2)], [.15, .6, .15], (3, 2, 3, 0, 3)[i], 0)
    for x, y in ((-11, 47), (-5, 53), (12, 50), (-13, 38), (14, 57), (-14, 58)): q.dot(x, y, .75, 1)


@bookmark("whale", "sea")
def _(q):
    X, Y = q.X, q.Y; q.paint(Y - hills(X, 38, 1.4, .33, 0), 2); q.paint(Y - hills(X, 6, 1.8, .22, 1), 1); q.dot(9, 51, 5.4, 3)
    b = blob(X, Y, [(-15, 20), (-13.6, 27), (-6, 30.4), (3, 28.6), (10, 22), (13.4, 14.6), (12.2, 12.4), (6, 14.6), (-4, 14.4), (-12, 15.4)]); q.paint(b - .6, 0); q.paint(b, 1); t = blob(X, Y, [(11.6, 14.8), (14.8, 11.8), (17.4, 12.4), (16.2, 9), (13.2, 8.6), (11, 5.4), (9.4, 7.8), (11.4, 10.8)]); q.paint(np.maximum(t - .6, -b), 0); q.paint(t, 1); q.paint(np.maximum(b + .4, Y - 18.2 + .1 * X), 0)
    for i in range(5): q.pen([(-13 + 3 * i, 15 + .3 * i), (-11.4 + 3.2 * i, 18.6 - .1 * i)], .25, 1, 0)
    q.dot(-9.6, 21, .75, 0); q.pen([(-4, 17), (-1.6, 11.4), (1.8, 9.6)], [1.7, 1.4, .5], 1, 0)
    for i in range(3): q.pen([(-15 + 11 * i, 43.6 + 1.2 * (i % 2)), (-12 + 11 * i, 44.8 + 1.2 * (i % 2)), (-9 + 11 * i, 43.6 + 1.2 * (i % 2))], [.2, .45, .2], 1, 0)
    for x, y, r in ((-13, -4, 1.6), (-10, 1, .9), (13, -12, 1.4), (10, -7, .8), (-6, -16, 1.1), (3, -2, .8)): q.paint(abs(disc(X, Y, x, y, r)) - .3, 2)
    for x, h, k in ((-15, 40, 2), (-10.6, 30, 2), (14.6, 36, 2), (9.8, 24, 2), (-5, 18, 2)):
        P = [(x + 1.3 * math.sin(j * 1.25 + x), -68 + h * j / 7) for j in range(8)]; q.pen(P, .55, k, 0)
        for j in range(1, 8): s = 1 if j % 2 else -1; q.leaf(*P[j], 90 - s * 48, 5.4, 2.2, k, lift=0)
    for x, y, s in ((2, -30, 1), (7, -37, 1), (-1, -43, 1), (4, -50, -1)): q.dot(x, y, 2.4, 3, 0, 1.35); q.poly([(x + s * 2, y), (x + s * 4.2, y + 1.6), (x + s * 4.2, y - 1.6)], 3); q.dot(x - s * 1.2, y + .3, .42, 1)


@bookmark("planets", "dusk")
def _(q):
    X, Y = q.X, q.Y; q.paint(q.out, 1); rg = np.random.default_rng(4)
    for x, y in rg.uniform((-16, -65), (16, 57), (70, 2)): q.dot(x, y, rg.choice([.35, .5, .75]), 0)
    s = disc(X, Y, 0, -70, 21); q.paint(s - 1.6, 1); q.paint(s, 2); [q.pen([(24 * math.cos(math.radians(a)) * .96, -70 + 23 * math.sin(math.radians(a))), (27 * math.cos(math.radians(a)), -70 + 27 * math.sin(math.radians(a)))], [.8, .3], 2, 0) for a in range(44, 140, 10)]
    q.dot(-9, -40, 2.4, 3); q.dot(7, -33, 3.4, 0); q.pen([(4.4, -32.6), (9.6, -33.2)], .4, 2, 0)
    e = disc(X, Y, -7, -21, 4.4); q.paint(e, 3); q.paint(np.maximum(e, np.minimum(disc(X, Y, -8.6, -19.4, 2.4, 1.6, 30), disc(X, Y, -4.8, -23, 1.8, 1.3))), 0); q.dot(-.6, -18, 1.0, 0); q.dot(9.4, -12, 3.0, 2); q.dot(8.6, -11.4, .7, 0)
    j = disc(X, Y, -1, 8, 12.4); q.paint(j, 0)
    for y0, h, k in ((16, 1.0, 2), (12.6, 1.4, 3), (8.4, 1.2, 2), (3.6, 1.6, 2), (-.6, .9, 3)): q.paint(np.maximum(j, abs(Y - y0 - .35 * np.sin(X * .7 + y0)) - h), k)
    q.dot(4.4, 5.2, 2.9, 0, 0, 1.9); q.dot(4.4, 5.2, 2.1, 2, 0, 1.2)
    u, v = turn4(X, Y, 20, 1, 36); sat = np.hypot(u, v) - 6.8; rn = np.hypot(u, v / .3); rr = np.where((rn > 9) & (rn < 14.4) & (abs(rn - 11.9) > .45), -1., 1.) * np.minimum(np.minimum(abs(rn - 9), abs(rn - 14.4)), np.maximum(abs(abs(rn - 11.9) - .45), 0)) * .45
    q.paint(np.where(v > 0, rr, 1e3), 2); q.paint(sat - .5, 1); q.paint(sat, 0); [q.paint(np.maximum(sat, abs(v - y0) - .6), k) for y0, k in ((3, 3), (.4, 2), (-3.4, 3))]; q.paint(np.where(v < 0, rr - .35, 1e3), 1); q.paint(np.where(v < 0, rr, 1e3), 2)
    q.dot(-9.6, 50, 3.6, 3); q.pen([(-12.4, 50.6), (-7, 50)], .35, 0, 0); q.dot(8, 54, 2.8, 3); q.dot(7.2, 54.6, .8, 0)


def turn4(X, Y, deg, x, y): c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return (X - x) * c + (Y - y) * s, -(X - x) * s + (Y - y) * c


@bookmark("desert", "dusk")
def _(q):
    X, Y = q.X, q.Y; q.dot(-5, 36, 8.6, 2); q.paint(np.maximum(abs(disc(X, Y, -5, 36, 11.4)) - .5, -99), 2); q.paint(np.maximum(abs(disc(X, Y, -5, 36, 14)) - .3, -99), 2)
    q.paint(Y - np.interp(X, [-19, -12, -11, -3, -2, 5, 6, 14, 15, 19], [16, 16, 23, 23, 15, 15, 26, 26, 14, 14]), 3); 
    for y0 in (19.4, 22.4): q.paint(np.maximum(abs(Y - y0) - .35, Y - np.interp(X, [-19, -12, -11, -3, -2, 5, 6, 14, 15, 19], [16, 16, 23, 23, 15, 15, 26, 26, 14, 14])), 1)
    q.paint(Y - hills(X, 10, 2.2, .14, 2), 2)
    for i in range(5): q.pen([(-18, 5 - 3 * i), (-6, 7 - 3.2 * i), (6, 4.4 - 3 * i), (18, 6 - 3 * i)], .32, 0, 0)
    q.paint(Y - hills(X, -14, 2.6, .17, 0), 0); q.paint(Y - hills(X, -48, 2.4, .2, 1), 1)
    def cactus(x, y, h, w):
        d = stroke(X, Y, [(x, y), (x, y + h)], w, False)
        for s, a, b in ((1, .4, .8), (-1, .3, .62)): d = np.minimum(d, stroke(X, Y, [(x, y + a * h), (x + s * w * 2.3, y + a * h + .6), (x + s * w * 2.6, y + b * h)], w * .72))
        q.paint(d, 3); [q.paint(np.maximum(abs(X - x - k * w * .55) - .25, d + .5), 1) for k in (-1, 0, 1)]
    cactus(7.6, -47, 34, 2.7); cactus(-10, -48, 20, 1.9)
    for x, y in ((-3, -44), (-15, -52), (13, -53), (2, -56)):
        for a in range(20, 170, 24): q.pen([(x, y), (x + 4.4 * math.cos(math.radians(a)), y + 4.4 * math.sin(math.radians(a)))], [.5, .2], 2 if y < -50 else 1, 0)
    for x, y in ((9, 53), (-12, 56), (14, 44), (-15, 50), (4, 48)): q.dot(x, y, .7, 1)


@bookmark("tide-pool", "sea")
def _(q):
    X, Y = q.X, q.Y; q.paint(Y - hills(X, 49, 1.2, .4, 0), 2); [q.paint(abs(Y - hills(X, 44 - 5 * i, 1.2, .4, i)) - .42, 0) for i in range(2)]
    def star(x, y, R, k, r0=0):
        d = np.full(X.shape, 1e3)
        for i in range(5): a = math.radians(90 + r0 + 72 * i); d = np.minimum(d, stroke(X, Y, [(x, y), (x + R * math.cos(a), y + R * math.sin(a))], [R * .34, R * .12]))
        q.paint(d - .5, 1); q.paint(d, k); [q.dot(x + R * t * math.cos(math.radians(90 + r0 + 72 * i)), y + R * t * math.sin(math.radians(90 + r0 + 72 * i)), .42, 0) for i in range(5) for t in (.25, .5, .75)]
    def urchin(x, y, r): [q.pen([(x, y), (x + 1.75 * r * math.cos(a), y + 1.75 * r * math.sin(a))], [.6, .28], 1, 0) for a in np.linspace(0, TAU, 22, endpoint=False)]; q.dot(x, y, r, 1); [q.dot(x + r * .6 * math.cos(a), y + r * .6 * math.sin(a), .42, 0) for a in np.linspace(0, TAU, 7, endpoint=False)]
    def anem(x, y, r): [q.pen([(x, y), (x + r * math.cos(a), y + r * math.sin(a))], [.9, .75], 1 if i % 2 else 0, 0) for i, a in enumerate(np.linspace(0, TAU, 18, endpoint=False))]; q.dot(x, y, r * .5, 3); q.dot(x, y, r * .2, 1)
    for x, y, a, b, r in ((-12, -62, 13, 8, 0), (8, -64, 14, 10, 10), (15, -44, 8, 9, 0), (-17, -30, 7, 12, 0)): q.dot(x, y, a, 1, 0, b, r)
    star(4, 26, 11, 3, 12); star(-9, -22, 7, 3, 40); urchin(-9, 10, 4.6); urchin(9, -28, 4.0); anem(8, 4, 6.4); anem(-8, -44, 6.4); star(7, -50, 5.4, 0, 0)
    for x, y in ((-13, 32), (-14, 26), (14, 12), (0, -10), (14, -12), (-2, -32)): q.paint(abs(disc(X, Y, x, y, 1.2)) - .35, 1)
    for x, y, r in ((0, -8, 0), ): pass
    c = blob(X, Y, [(-3.8, -11), (0, -8.6), (3.8, -11), (2.6, -14.4), (-2.6, -14.4)]); [q.pen([(s * 2.4, -12 - i), (s * 6, -11 - 1.6 * i), (s * 6.6, -14 - 1.6 * i)], .42, 1, 0) for s in (1, -1) for i in range(3)]; [(q.pen([(s * 3, -10), (s * 5.6, -7.4), (s * 4.6, -5)], [.6, .7, 1.3], 3, 0)) for s in (1, -1)]; q.paint(c - .4, 1); q.paint(c, 3); [q.dot(s * 1.2, -10.8, .5, 1) for s in (1, -1)]



def check(id):
    res = QUADS[id]["build"](); whole = union([m for _, m in res]); bb = whole.bounding_box(); q = QUADS[id]["draw"]()
    deep = distance_transform_edt(q.out < 0) * PITCH_XY      # room for the magnet, from the real outline
    room = float(deep[np.unravel_index(np.hypot(q.X - q.mag[0], q.Y - q.mag[1]).argmin(), q.X.shape)]) - MAG_R if q.mag else 9
    gap = abs(whole.volume() - sum(m.volume() for _, m in res)) / whole.volume()
    return f"{id:24s} {bb[3]-bb[0]:.0f} x {bb[4]-bb[1]:.0f} x {bb[5]-bb[2]:.1f}  {whole.volume()/1000*1.24:.1f} g  colours {[k for k, _ in res]}  {'ok' if room > .8 and len(res[0][1].decompose()) == 1 and len(whole.decompose()) == 1 and gap < 1e-4 else 'CHECK'}"


if __name__ == "__main__":
    from multiprocessing import Pool
    ids = sys.argv[1:] or list(QUADS)
    with Pool(4) as p:
        for l in p.imap_unordered(check, ids): print(l, flush=True)
