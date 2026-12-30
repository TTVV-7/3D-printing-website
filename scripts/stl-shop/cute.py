"""Little ducks, little owls and highland cows for flat.py: cream, black, orange, yellow. Drawn about 46 mm across, with an ink line all round and a cream edge."""
from quads import *

CUTE = {}
CREAM, INK, ORANGE, YELLOW = 0, 1, 2, 3
LINE, RIM = .75, 1.5


def true(d):
    """A real distance again, for shapes whose formula stretches it (flat ellipses, blends)."""
    p = PITCH_XY; return gaussian_filter((distance_transform_edt(d > 0) - distance_transform_edt(d <= 0)) * p, 1.2)


class Pic(Quad):
    """Shapes go on back to front; each gets its own ink line. finish() adds the cream edge round everything."""
    def __init__(s, w=60, h=60): super().__init__(w, h, "cute"); s.all = np.full(s.X.shape, 1e3); s.jobs = []
    def shape(s, d, k, line=LINE): d = true(d); s.jobs.append((d - line, INK) if line else None); s.jobs.append((d, k)); s.all = np.minimum(s.all, d - line); return d
    def on(s, d, k, clip=None): s.jobs.append((d if clip is None else np.maximum(d, clip), k)); return s
    def line(s, pts, w=.42, k=INK, clip=None): return s.on(stroke(s.X, s.Y, pts, w), k, clip)
    def finish(s):
        s.plate(true(s.all) - RIM); [s.paint(*j) for j in s.jobs if j]
    def e(s, x, y, a, b=None, rot=0): return disc(s.X, s.Y, x, y, a, b, rot)
    def b(s, pts, smooth=True): return blob(s.X, s.Y, pts, smooth)


def cute(id):
    def deco(fn):
        def draw(): q = Pic(); fn(q); q.finish(); return q
        CUTE[id] = dict(draw=draw); return fn
    return deco


# --- ducks: sitting, looking left --------------------------------------------------------

def duck(q, y0=-2., eye=True):
    e = q.e; head = e(-6, 8 + y0, 10.2); body = q.b([(-15.5, -7 + y0), (-12, -14.5 + y0), (0, -17 + y0), (12, -14.6 + y0), (18.6, -6 + y0), (21.4, 4.6 + y0), (17.6, 4.8 + y0), (12.4, -.6 + y0), (4, -1.4 + y0), (-6, 0 + y0), (-13, -1.5 + y0)])
    for x in (-3.5, 5): q.shape(q.b([(x - 1, -16 + y0), (x + 1.4, -16 + y0), (x + 1.4, -18.6 + y0), (x + 1.8, -20.6 + y0), (x - 4.4, -20.6 + y0), (x - 3.4, -18.8 + y0), (x - 1, -18.6 + y0)], False), ORANGE)
    all_ = smin(head, body, 2.2); q.shape(all_, YELLOW)
    wing = q.b([(-1.5, -4.4 + y0), (5, -3.4 + y0), (12.6, -4.6 + y0), (16.4, -3.2 + y0), (13.4, -9.6 + y0), (6, -12 + y0), (0, -10 + y0)]); q.on(abs(wing) - .42, INK); q.line([(6.6, -8.8 + y0), (11.6, -7.4 + y0)])
    bill = q.b([(-13.4, 8.6 + y0), (-17.6, 7.4 + y0), (-21.4, 6.0 + y0), (-20.8, 3.6 + y0), (-16.6, 3.2 + y0), (-12.8, 4.4 + y0)]); q.shape(bill, ORANGE); q.line([(-20.4, 5.0 + y0), (-16.4, 5.4 + y0), (-13.6, 6.2 + y0)], .32)
    if eye: q.on(e(-8.8, 10.4 + y0, 1.9, 2.3), INK); q.on(e(-9.4, 11.3 + y0, .72), CREAM)
    q.on(e(-4.6, 5.8 + y0, 2.3, 1.6), ORANGE); return all_


@cute("duck-classic")
def _(q):
    d = duck(q, 0); q.line([(-5.4, 17.8), (-4.6, 20.6), (-2.4, 21.6)], .62); q.line([(-5.6, 17.8), (-6.6, 20.2)], .62); q.all = np.minimum(q.all, stroke(q.X, q.Y, [(-5.4, 17.8), (-4.6, 20.6), (-2.4, 21.6)], .62)); q.all = np.minimum(q.all, stroke(q.X, q.Y, [(-5.6, 17.8), (-6.6, 20.2)], .62))


@cute("duck-mushroom")
def _(q):
    duck(q, -3); cap = np.maximum(q.e(-5, 11.6, 14.6, 12.6), 11.4 - q.Y); cap = smin(cap, q.e(-5, 11.8, 14.4, 1.8), 1.); q.shape(cap, ORANGE)
    for x, y, a, b in ((-12.4, 15.2, 2.6, 2.1), (-4.2, 19.0, 3.1, 2.7), (4.2, 14.8, 2.5, 2.0), (-6.4, 13.2, 1.3, 1.0)): q.on(q.e(x, y, a, b), CREAM)


@cute("duck-daisy")
def _(q):
    duck(q, -3); petals = np.full(q.X.shape, 1e3); cx, cy = 1.4, 15.0
    for a in range(0, 360, 45): t = math.radians(a + 10); petals = np.minimum(petals, q.e(cx + 4.7 * math.cos(t), cy + 4.7 * math.sin(t), 3.0, 1.9, a + 10))
    q.shape(petals, CREAM); q.on(q.e(cx, cy, 2.9), INK); q.on(q.e(cx, cy, 2.2), ORANGE)


@cute("duck-cowboy")
def _(q):
    duck(q, -3); q.shape(q.b([(-13.4, 13.6), (-12.6, 21), (-9.2, 23.4), (-5.4, 21.4), (-1.6, 23.4), (1.4, 21), (2.4, 13.2)]), ORANGE); q.shape(q.b([(-21.6, 15.6), (-14, 11.4), (-5, 10.4), (4, 11.2), (11, 15.4), (10, 17.6), (3, 14.0), (-5, 13.2), (-13.4, 14.2), (-20.6, 17.6)]), ORANGE)
    q.on(q.b([(-12.6, 15.0), (-5, 14.0), (1.8, 14.8), (1.6, 17.0), (-5, 16.2), (-12.6, 17.2)], False), INK)
    q.shape(q.b([(-13.4, -4.6), (-5, -6.4), (3.6, -4.0), (1.2, -7.4), (-6.4, -12.6), (-12.2, -8.4)], False), CREAM); [q.on(q.e(x, y, .75), ORANGE) for x, y in ((-9.8, -6.8), (-6.2, -8.6), (-2.6, -7.0), (-6.4, -11.0))]


@cute("duck-cosy")
def _(q):
    duck(q, -3); hat = np.maximum(q.e(-5.2, 11.6, 10.6, 11.0), 10.6 - q.Y); q.shape(hat, ORANGE); q.shape(q.e(-4.8, 23.4, 3.0), CREAM)
    for x in (-10.6, -5.2, .2): q.line([(x, 14.6), (x * .8 - 1.1, 21.4)], .42, INK, hat)
    q.shape(rrect(q.X, q.Y, -5.2, 12.2, 23.4, 4.4, 2.1), CREAM); [q.line([(x, 10.8), (x, 13.6)], .36) for x in np.arange(-13.6, 4.4, 2.8)]
    q.shape(q.b([(1.2, -6), (6, -5.6), (6.6, -14.6), (2.0, -14.8)], False), ORANGE); [q.line([(2.0, y), (6.2, y + .1)], .5, CREAM) for y in (-8.6, -11.4)]
    q.shape(q.b([(-15, -4.2), (-5, -6.6), (6.4, -3.0), (6.2, -6.6), (-5, -10.4), (-14.6, -8.0)]), ORANGE); [q.line([(x, y + 1.6), (x + .5, y - 1.6)], .6, CREAM) for x, y in ((-11.2, -6.6), (-6.4, -8.4), (-1.4, -7.8), (3.2, -5.6))]


# --- owls: facing you, on a perch -----------------------------------------------------------

def owl(q, body, belly, eyes=YELLOW, face=None, ears=0., flecks=None, wing=None, brow=None, perch=True):
    X, Y, e = q.X, q.Y, q.e
    if perch: q.shape(stroke(X, Y, [(-15.4, -18.5), (-6, -17.6), (7, -18.4), (15.4, -17.5)], 1.5), INK, 0)
    B = smin(e(0, -4, 14.6, 15.4), e(0, 8.6, 15.0, 12.2), 3.)
    for s in (1, -1):
        if ears: B = smin(B, q.b([(s * 3.6, 17), (s * 9.6, 19.6), (s * 13.2, 20.2 + ears), (s * 14.0, 12), (s * 11, 8)], False) - .5, .8)
    q.shape(B, body); bel = np.maximum(true(smin(e(0, -7.4, 10.6, 11.8), e(0, -12, 9.4, 6), 2.)), B); q.on(bel, belly)
    if flecks is not None:
        for j, y in enumerate((-3.4, -7.6, -11.8)):
            for x in np.arange(-6, 6.1, 4) if j % 2 == 0 else np.arange(-4, 4.1, 4): q.line([(x - 1.15, y + .7), (x, y - .7), (x + 1.15, y + .7)], .44, flecks, bel + .5)
    for s in (1, -1):
        w = np.maximum(q.b([(s * 15.8, 2), (s * 11.4, 1.4), (s * 8.8, -6), (s * 10.0, -14.6), (s * 14.4, -9.6), (s * 17.0, -3)]), B + 0); q.on(w - .7, INK, B); q.on(w, body if wing is None else wing)
    f = np.minimum(e(-6.6, 7.6, 8.0), e(6.6, 7.6, 8.0)) if face is not None else None
    if face is not None: q.on(f - .6, INK, B); q.on(f, face, B + .7)
    if eyes is None:
        for s in (1, -1): q.on(e(s * 5.6, 7.8, 2.5, 2.9), INK); q.on(e(s * 5.6 - .8, 9.0, .85), CREAM)
    else:
        for s in (1, -1): q.on(e(s * 6.2, 7.8, 5.4), INK); q.on(e(s * 6.2, 7.8, 4.6), eyes); q.on(e(s * 5.7, 7.6, 2.8), INK); q.on(e(s * 5.7 - .9, 8.8, 1.0), CREAM)
    if brow is not None: [q.line([(s * 1.0, 11.4), (s * 6, 15.0), (s * 12.0, 16.2)], .95, brow, B + .8) for s in (1, -1)]
    beak = q.b([(-2.3, 5.4), (0, 6.6), (2.3, 5.4), (0, .8)]); q.on(beak - .6, INK); q.on(beak, ORANGE if body != ORANGE or eyes is None else YELLOW)
    if perch:
        for s in (1, -1): [q.shape(e(s * 5 + d, -17.6, 1.15, 1.9), ORANGE if body != ORANGE else YELLOW, .55) for d in (-2.5, 0, 2.5)]
    return B


@cute("owl-barn")
def _(q):
    B = owl(q, ORANGE, CREAM, None, None); h = smin(q.e(-5.6, 8.6, 7.4), q.e(5.6, 8.6, 7.4), 1.2); h = np.minimum(h, q.b([(-12.2, 5.4), (12.2, 5.4), (0, -3.4)], False)); q.on(h - .7, INK, B); q.on(h, CREAM)
    for s in (1, -1): q.on(q.e(s * 5.4, 8.2, 2.5, 2.9), INK); q.on(q.e(s * 5.4 - .8, 9.4, .85), CREAM)
    b = q.b([(-1.7, 5), (0, 6.4), (1.7, 5), (0, .4)]); q.on(b - .55, INK); q.on(b, YELLOW)
    [q.on(q.e(x, y, .7), INK) for x, y in ((-4.4, -7), (0, -6), (4.4, -7), (-2.4, -10.4), (2.4, -10.4), (0, -14))]


@cute("owl-snowy")
def _(q):
    B = owl(q, CREAM, CREAM, YELLOW, None, 0, INK)
    [q.line([(x - .9, y), (x + .9, y)], .5) for x, y in ((-3, 17.6), (3, 17.6), (0, 15.6), (-7.4, 16), (7.4, 16))]; [q.line([(s * x - .9, y), (s * x + .9, y - .2)], .5) for s in (1, -1) for x, y in ((13.2, -2.2), (12.0, -5.6), (12.4, -9))]


@cute("owl-horned")
def _(q): owl(q, ORANGE, CREAM, YELLOW, CREAM, 3.6, INK, None, INK)


@cute("owl-night")
def _(q):
    owl(q, INK, CREAM, YELLOW, None, 3.0, ORANGE, None, ORANGE)
    [q.on(np.maximum(q.e(s * 12.2, -4.6, 3.0, 7.4, s * -8), .4 - np.abs(((q.Y + 40) % 3.4) - 1.7) + .0), ORANGE) for s in (1, -1)]


@cute("owl-sunny")
def _(q): owl(q, YELLOW, CREAM, CREAM, None, 2.2, ORANGE, ORANGE, None)


# --- highland cows: the head, facing you ------------------------------------------------------

def cow(q, coat=ORANGE, y=-3., horn=CREAM, lock=INK, muzzle=CREAM):
    """A shaggy head: horns, ears, a long fringe over the eyes, a soft muzzle."""
    e, b = q.e, q.b
    for s in (1, -1):
        q.shape(b([(s * 8, 9.4 + y), (s * 14.5, 9.6 + y), (s * 19.4, 13 + y), (s * 21, 20.4 + y), (s * 17.8, 17.4 + y), (s * 13.6, 15.2 + y), (s * 8, 15.4 + y)]), horn)
        q.on(b([(s * 18.3, 15.6 + y), (s * 20.2, 15.4 + y), (s * 21, 20.4 + y), (s * 18.4, 18 + y)]), INK)
        q.shape(b([(s * 9, 6.6 + y), (s * 15, 7.6 + y), (s * 21.4, 5.4 + y), (s * 20.4, 1.4 + y), (s * 17.8, -.8 + y), (s * 16.6, .6 + y), (s * 14, -1.4 + y), (s * 10, 1 + y)]), coat)
    head = smin(e(0, 3 + y, 12.4, 13), e(0, -9 + y, 10.4, 9.4), 3.); q.shape(head, coat)
    m = e(0, -11.4 + y, 10.4, 7.2); q.shape(m, muzzle)
    for s in (1, -1): q.on(e(s * 4.3, -9.6 + y, 1.6, 1.15, s * 25), INK); q.on(e(s * 6.3, -1.2 + y, 2.1, 2.5), INK); q.on(e(s * 6.3 - .7, -.1 + y, .8), CREAM)
    q.line([(-3.4, -14.2 + y), (-1.6, -15.2 + y), (0, -14.4 + y), (1.6, -15.2 + y), (3.4, -14.2 + y)], .42)
    tips = [(-11.8, 1.6), (-9.6, 4.2), (-7.2, 1.5), (-4.6, 3.8), (-2.4, -2.4), (0, 1.0), (2.8, -2.0), (4.8, 3.8), (7.4, 1.5), (9.6, 4.2), (11.8, 1.6)]
    q.shape(b([(-12.6, 8 + y)] + [(x, t + y) for x, t in tips] + [(12.6, 8 + y), (9, 15 + y), (3.4, 17.6 + y), (0, 16.4 + y), (-3.4, 17.6 + y), (-9, 15 + y)], False) - .5, coat)
    for x, t in ((-9.4, 6.0), (-5, 6), (0, 4), (5, 6), (9.4, 6.0)): q.line([(x * .62, 14 + y), (x * .9, 10 + y), (x, t + y)], .42, lock)


@cute("cow-classic")
def _(q): cow(q)


@cute("cow-daisy")
def _(q):
    cow(q, y=-4)
    for cx, cy, r, c in ((-9.2, 10.2, .8, CREAM), (9.2, 10.2, .8, CREAM), (0, 13.0, 1., YELLOW)):
        p = np.full(q.X.shape, 1e3)
        for a in range(0, 360, 60): t = math.radians(a + 30); p = np.minimum(p, q.e(cx + 3.6 * r * math.cos(t), cy + 3.6 * r * math.sin(t), 2.7 * r, 2.1 * r, a + 30))
        q.shape(p, c); q.on(q.e(cx, cy, 2.0 * r), ORANGE if c == YELLOW else YELLOW)


@cute("cow-cowboy")
def _(q):
    cow(q, y=-6); q.shape(q.b([(-8.6, 8), (-8.2, 15), (-4.6, 18.4), (0, 16.6), (4.6, 18.4), (8.2, 15), (8.6, 8)]), YELLOW); q.on(q.b([(-8.3, 9.4), (0, 8.0), (8.3, 9.4), (8.2, 12.0), (0, 10.6), (-8.2, 12.0)], False), INK)
    q.shape(q.b([(-17, 11.4), (-9.6, 6.8), (0, 5.2), (9.6, 6.8), (17, 11.4), (15.8, 13.2), (9, 9.6), (0, 8.2), (-9, 9.6), (-15.8, 13.2)]), YELLOW)


@cute("cow-cosy")
def _(q):
    cow(q, YELLOW, -5.5); hat = np.maximum(q.e(0, 8.4, 11.2, 10.8), 7.4 - q.Y); q.shape(hat, ORANGE); q.shape(q.e(0, 20.4, 3.1), CREAM)
    for x in (-6, 0, 6): q.line([(x, 11.0), (x * .72, 17.4)], .42)
    q.shape(rrect(q.X, q.Y, 0, 8.8, 24.4, 4.6, 2.2), CREAM); [q.line([(x, 7.3), (x, 10.3)], .36) for x in np.arange(-9.8, 9.9, 2.8)]


@cute("cow-midnight")
def _(q):
    cow(q, INK, lock=ORANGE, muzzle=ORANGE)
    for s in (1, -1): q.on(q.e(s * 6.3, -4.2, 2.8, 3.1), CREAM); q.on(q.e(s * 6.1, -4.3, 1.9, 2.3), INK); q.on(q.e(s * 6.1 - .6, -3.3, .75), CREAM)


if __name__ == "__main__":
    import sys; from PIL import Image
    pal = [[int(h[j:j + 2], 16) for j in (1, 3, 5)] for h in ("#F4EFE4", "#1F2126", "#E0732B", "#F3BE3C")]; W = Image.new("RGB", (5 * 400, 400 * -(-len(CUTE) // 5)), "#cfcfcf")
    for n, i in enumerate(CUTE):
        q = CUTE[i]["draw"](); px = np.full(q.X.shape + (3,), 0xcf, "u1"); px[q.out < 0] = pal[0]
        for c in (1, 2, 3): px[(q.S[c] < 0) & (q.out < 0)] = pal[c]
        W.paste(Image.fromarray(px[::-1]).resize((400, 400), Image.LANCZOS), (n % 5 * 400, n // 5 * 400))
    W.save(sys.argv[1])
