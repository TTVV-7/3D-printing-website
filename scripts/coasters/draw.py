"""The drawings: each coaster is a stack of flat coloured shapes in mm, middle at 0,0. A later shape cuts a black groove round itself in the earlier ones."""
import math
import numpy as np
from shapely.geometry import Point, Polygon, LineString, MultiPolygon, box
from shapely.ops import unary_union
from shapely import affinity as af

R, FIELD, LINE = 50, 46, .9            # outside, picture and groove (mm)

def circ(x, y, r): return Point(x, y).buffer(r, 48)
def ell(x, y, a, b, turn=0): return af.rotate(af.scale(circ(0, 0, 1), a, b, origin=(0, 0)), turn, origin=(0, 0)).__class__(af.translate(af.rotate(af.scale(circ(0, 0, 1), a, b, origin=(0, 0)), turn, origin=(0, 0)), x, y))
def poly(*p, r=0): q = Polygon(p).buffer(0); return q.buffer(-r).buffer(2 * r).buffer(-r) if r else q
def line(w, *p): return LineString(p).buffer(w / 2, 12)
def rbox(x0, y0, x1, y1, r=1): return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 12)
def curve(*p, closed=True, n=14):
    """A smooth line through points."""
    p = np.array(p, float); m = len(p); out = []
    for i in range(m if closed else m - 1):
        a, b, c, d = (p[(i + k) % m] if closed else p[min(max(i + k, 0), m - 1)] for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return out
def blob(*p): return Polygon(curve(*p)).buffer(0)
def wave(y, amp, length, shift=0, x0=-50, x1=50): return [(x, y + amp * math.sin((x + shift) / length * 2 * math.pi)) for x in np.linspace(x0, x1, 160)]
def sea(y, amp, length, shift=0): return Polygon(wave(y, amp, length, shift) + [(50, -60), (-50, -60)])
def ripple(w, y, amp, length, shift, x0, x1): return line(w, *wave(y, amp, length, shift, x0, x1))

class Art:
    def __init__(s, sky): s.parts = [(sky, circ(0, 0, FIELD))]
    def add(s, colour, shape, gap=LINE, clip=None):
        """gap 0: straight against its neighbour, with no groove between them."""
        shape = shape.intersection(circ(0, 0, FIELD))
        if clip is not None: shape = shape.intersection(clip)
        cut = shape.buffer(gap) if gap else shape
        s.parts = [(c, g.difference(cut)) for c, g in s.parts]
        if colour: s.parts.append((colour, shape))
        return s
    def groove(s, shape): return s.add(None, shape, 0)
    def tiles(s):
        out = {}
        for c in dict.fromkeys(c for c, _ in s.parts):
            g = unary_union([g for k, g in s.parts if k == c]).buffer(-.38).buffer(.38)       # nothing thinner than two passes of the nozzle
            g = unary_union([p for p in getattr(g, "geoms", [g]) if p.area > (5 if isinstance(s, Wood) else .8)]).simplify(.01)
            if not g.is_empty: out[c] = g
        return out

# ---------- World Drive ----------
def peaks(a, colour, pts, cap, floor=-60):
    m = poly((-60, floor), *pts, (60, floor)); a.add(colour, m)
    for (x, y), (lx, ly), (rx, ry) in cap:
        a.add("white", poly((x, y), (lx, ly), (lx + (x - lx) * .55, ly + 2.4), (x - (x - lx) * .12, ly - 1.4), (x + (rx - x) * .45, ry + 2.6), (rx, ry)), clip=m)
    return m

def truck():
    a = Art("orange"); a.add("white", circ(4, 24, 12))
    peaks(a, "blue", [(-50, 4), (-28, 27), (-14, 11), (-4, 17), (12, 1), (24, 4), (37, 19), (56, -4)], [((-28, 27), (-35.7, 19), (-21, 19)), ((37, 19), (30.9, 12), (42.8, 12))])
    a.add("black", box(-60, -60, 60, -17)); a.add("white", box(-60, -20.6, 60, -18.6), .7)
    for x in (-36, -16, 4, 24): a.add("white", box(x, -31.4, x + 12, -28.8))
    a.add("orange", poly((-60, -40), (60, -40), (60, -60), (-60, -60)))
    a.add("white", rbox(-37, -10, 7, 12, 1.2)); a.add("blue", box(-37, -6, 7, -2), 0); a.add("orange", box(-37, -1.9, 7, .4), 0)
    a.add("black", box(-37, -14, 30, -10.9), .5)
    cab = poly((9.5, -13), (9.5, 11.5), (13, 13), (21.5, 13), (24, 11), (26, 3), (36.5, 1), (38, -2), (38, -13), r=1); a.add("orange", cab)
    a.add("white", poly((16.4, 3), (16.4, 10), (21.3, 10), (23.4, 3), r=.5)); a.groove(line(.8, (14.4, -12), (14.4, 11))); a.groove(line(.8, (14.4, 0), (25, 0)))
    a.add("white", rbox(34.4, -7, 38, -3.4, .6)); a.add("white", rbox(32.5, -15, 40.5, -11.8, .8)); a.add("white", line(2, (11.7, 9), (11.7, 18)))
    for x in (-31, -21.5, 13.5, 32): a.add("black", circ(x, -14.5, 4.9)); a.add("white", circ(x, -14.5, 2), .7)
    return a

def tug():
    a = Art("white"); a.add("orange", circ(-17, 13, 14))
    a.add("blue", poly((-60, -3), (-40, 4), (-27, 1), (-12, 5), (6, 0), (22, 7), (40, 2), (60, 6), (60, -30), (-60, -30), r=.8))
    a.add("blue", sea(-13, 0, 10))
    hull = poly((-33, -4.5), (-31, -17), (-26, -22), (26, -22), (31.5, -12), (35.5, 3), (24, -2.4), (10, -4.5)); a.add("black", hull.buffer(1).buffer(-1))
    a.add("white", poly((-34, -8), (12, -8), (34, -1.4), (33.4, -3.8), (12, -10.6), (-34, -10.6)), .7, hull.buffer(-.01))
    a.add("orange", rbox(-13, -3.2, 17, 5.2, .9)); a.add("orange", rbox(-3, 6.6, 15, 16, .9)); a.add("white", rbox(-5, 17.2, 17, 20, 1))
    for x in (-9, -2.3, 4.4, 11.1): a.add("white", circ(x + .8, 1, 1.9), .7)
    for x in (-.8, 4.8, 10.4): a.add("white", rbox(x, 9.2, x + 3.6, 13.8, .5), .7)
    a.add("blue", poly((-12, 6.4), (-12.6, 16.5), (-5.4, 16.5), (-4.8, 6.4))); a.add("white", poly((-12.4, 10), (-12.6, 12.8), (-5.2, 12.8), (-5, 10)), .7)
    a.add("black", box(-13.2, 17.4, -4.8, 19.6), .7)
    a.add("black", line(1.5, (6, 21), (6, 33)), .8); a.add("orange", poly((7.4, 32.5), (7.4, 26.5), (15, 29.5)))
    for k, (x, y) in enumerate([(-27.5, -13.5), (-18, -14.6), (-8, -15), (2, -15), (12, -15), (21, -13)]): a.add("orange", circ(x, y, 2.7), .6); a.add("black", circ(x, y, 1.1), 0)
    for r, x, y in ((4.4, -14, 26), (3.2, -20, 31.5), (2.2, -25.5, 35)): a.add("blue", circ(x, y, r))
    a.add("blue", sea(-19.5, 1.7, 17)); a.add("white", sea(-25.4, 1.7, 17, 6)); a.add("blue", sea(-29, 1.7, 17, 6)); a.add("white", sea(-35, 1.7, 17, 1)); a.add("blue", sea(-38.4, 1.7, 17, 1))
    return a

def star(x, y, r, n=4, inner=.36, turn=0): return Polygon([(x + (r if k % 2 == 0 else r * inner) * math.sin(math.pi * k / n + turn), y + (r if k % 2 == 0 else r * inner) * math.cos(math.pi * k / n + turn)) for k in range(2 * n)])

def rover():
    a = Art("black")
    for x, y, r in ((34, 17, 3), (9, 36, 3.4), (22, 29, 2.2), (0, 20, 2.4), (39, 3, 2.2), (-39, 6, 2), (-6, 41, 1.7), (-29, 9, 1.6), (13, 22, 1.7)): a.add("white", star(x, y, r), .5)
    X = -42; mv = lambda g: af.translate(g, X, 0); e = circ(-21, 25, 12.5); a.add("blue", e, 1.2)
    for g in (blob((12, 30), (18, 35), (24, 33), (21, 29), (17, 28), (15, 24)), blob((21, 22), (27, 25), (31, 21), (27, 14), (23, 16)), blob((29, 33), (33, 30), (33, 27), (28, 29))): a.add("orange", mv(g), .6, e.buffer(-.6))
    a.add("white", mv(ripple(1.7, 25.6, 1, 14, 3, 22, 32)), .6, e.buffer(-.6)); a.add("white", mv(ripple(1.7, 18, 1, 12, 0, 9, 19)), .6, e.buffer(-.6))
    a.add("white", Polygon(curve((-60, -4), (-40, -1), (-22, -7), (-4, -11), (14, -9), (32, -3), (60, -6), closed=False) + [(60, -60), (-60, -60)]))
    for x, y, w in ((-30, -13, 6.5), (27, -30, 8), (-14, -36, 9), (37, -14, 4), (4, -29, 4), (-34, -27, 4)):
        a.groove(ell(x, y, w, w * .42).difference(ell(x + .4, y - 1, w - .9, w * .42 - .7)));
    # the car: four mesh wheels, two seats, a dish on a mast
    a.add("orange", rbox(-24, -11, 22, -5.6, 1.4)); a.add("blue", rbox(-24.5, -3.8, -13, 4.5, 1.1)); a.add("white", box(-21, -3.8, -19, 4.5), 0)
    for x in (-8, 2): a.add("orange", poly((x, -4.4), (x - 3, 8), (x + 1, 8.6), (x + 3.4, -.8), (x + 8.4, -.8), (x + 8.4, -4.4), r=.6))
    a.add("white", line(1.6, (14.5, -4.5), (12.2, 3))); a.add("white", line(3, (10.4, 3.4), (14, 4)))
    a.add("white", line(1.7, (19.5, -4.5), (19.5, 6))); a.add("white", Polygon(curve((11.5, 13.4), (15, 7.4), (21, 6), (27, 8.6), closed=False)).buffer(.3)); a.add("orange", line(1.3, (19, 9.6), (17.4, 14.6)), .6)
    for x in (-16.5, 14.5): a.add("black", circ(x, -13.6, 7)); a.add("white", circ(x, -13.6, 4.9), .9); a.groove(unary_union([line(.85, (x - 6 * math.cos(t), -13.6 - 6 * math.sin(t)), (x + 6 * math.cos(t), -13.6 + 6 * math.sin(t))) for t in (0, math.pi / 3, 2 * math.pi / 3)]).intersection(circ(x, -13.6, 5))); a.add("orange", circ(x, -13.6, 1.8), .7)
    return a

def saucer():
    a = Art("blue")
    for x, y, r in ((-33, 22, 3), (30, 31, 3), (-14, 38, 2.4), (37, 13, 2), (-40, 7, 2), (12, 41, 1.8), (-27, 33, 1.6)): a.add("white", star(x, y, r), .5)
    a.add("white", circ(-31, 4, 0.01)) if 0 else None
    hills = Polygon(curve((-60, -16), (-38, -11), (-20, -19), (0, -22), (18, -18), (38, -10), (60, -17), closed=False) + [(60, -60), (-60, -60)])
    a.add("black", hills)
    beam = poly((-9, 9), (9, 9), (25, -35), (-25, -35)); a.add("white", beam.union(ell(0, -35, 25, 5)))
    for y, w in ((-34.5, 19), ): a.groove(ell(0, y, w, 3.4).difference(ell(0, y, w - .9, 2.6)))
    # the pickup it is lifting
    p = lambda g: af.translate(af.rotate(g, 14, origin=(0, 0)), 0, -15)
    a.add("orange", p(poly((-12, -3), (-12, 2), (-3, 2), (-2, 7.4), (4.6, 7.4), (7, 2), (12, 1), (12.6, -3), r=.6)))
    a.add("blue", p(poly((-.6, 2.6), (0, 5.8), (3.8, 5.8), (5.2, 2.6))), .7)
    for x in (-7.2, 7): a.add("black", p(circ(x, -3.4, 3.1)), .8); a.add("white", p(circ(x, -3.4, 1.2)), .5)
    dome = Polygon(curve((-11.5, 18), (-10, 26), (0, 31), (10, 26), (11.5, 18), closed=False)); a.add("orange", dome); a.add("white", line(1.8, *curve((-7, 22), (-5.4, 25.6), (-1.6, 27.6), closed=False)), .7)
    disc = ell(0, 14.5, 32, 6.8); a.add("white", disc); a.add("black", ell(0, 10.4, 17, 3.4)); a.groove(ell(0, 17.2, 21, 2.5).difference(ell(0, 18.1, 20, 2.4)).intersection(disc))
    for x in (-24, -13.5, 0, 13.5, 24): a.add("orange", circ(x, 14 - (0 if abs(x) > 20 else .0) + (.4 if abs(x) > 20 else 0), 1.9), .7)
    for x, y, h in ((-37, -21, 11), (-30.5, -26, 9), (36, -20, 11), (30.5, -27, 8)): a.add("orange", poly((x - h * .32, y), (x, y + h), (x + h * .32, y), r=.3))
    return a

# ---------- West Coast ----------
def tree(x, y, h, w=None):
    w = w or h * .3; pts = [(x, y + h)]; n = 4
    for s in (1, -1):
        side = []
        for k in range(n): t = (k + 1) / n; side += [(x + s * w * t, y + h - h * .92 * t), (x + s * w * t * .55, y + h - h * .92 * t + h * .035)]
        pts += side[:-1] + [(x + s * w * .16, y + h * .08), (x + s * w * .16, y - 1)] if s == 1 else []
        if s == -1: pts += [(x - w * .16, y - 1), (x - w * .16, y + h * .08)] + side[:-1][::-1]
    return Polygon(pts).buffer(0).buffer(.35)

def orca():
    a = Art("orange"); a.add("white", circ(0, 8, 31))
    a.add("blue", poly((-60, -8), (-36, 3), (-24, -2), (-8, 5), (4, -2), (20, 4), (34, 9), (60, -6), (60, -50), (-60, -50), r=.8))
    a.add("blue", sea(-15, 0, 9))
    turn = lambda g: af.translate(af.rotate(g, 0, origin=(0, 0)), 0, 0)
    body = blob((-31, 14), (-29.6, 20), (-24, 24.6), (-15, 27), (-5, 26.4), (5, 22.6), (14, 15), (21, 5), (25.4, -6), (27, -17), (20, -18), (12, -9), (3, -1.6), (-8, 4), (-19, 8), (-27, 9.8))
    fin = Polygon(curve((-2, 24), (4.5, 31.5), (12.6, 36.4), closed=False) + curve((12.6, 36.4), (10.8, 28.5), (12, 16), closed=False)).buffer(.4)
    shape = body.union(fin).buffer(.9).buffer(-.9); a.add("black", shape, 1.1)
    flip = blob((-15, 14), (-8, 11), (-7.2, 1), (-12, -8), (-17, -6.4), (-17.8, 3))
    a.add("white", blob((-31.4, 13), (-25, 13.6), (-17, 13), (-8, 9.6), (0, 6), (7.4, 4.4), (3.6, 9.6), (9.6, 7), (16, -.6), (21.6, -12), (20, -18), (12, -9), (3, -1.6), (-8, 4), (-19, 8), (-27, 9.8)), .8, body.buffer(-.9).difference(flip.buffer(.9)))
    a.add("black", flip.difference(body), 0); a.groove(flip.buffer(.9).difference(flip).difference(body))
    a.add("white", ell(-20.4, 18.8, 4.3, 1.9, 14), .8); a.add("white", blob((-3, 20.4), (3, 19.4), (8, 14), (9.6, 16.4), (4.6, 21.4)), .7)
    a.add("black", flip.intersection(body.buffer(-.9)), 0)
    a.add("white", blob((8, -22), (10, -12), (15, -15), (18, -8), (23, -13), (28, -7), (31, -14), (36, -12), (37, -22))); a.add("blue", sea(-19, 1.8, 18, 3)); a.add("white", sea(-25, 1.8, 18, 9)); a.add("blue", sea(-28.8, 1.8, 18, 9)); a.add("white", sea(-35, 1.8, 18, 3)); a.add("blue", sea(-38.6, 1.8, 18, 3))
    for x, y, r in ((5.6, -9, 1.5), (35, -4, 1.6), (30.6, 1, 1.3)): a.add("white", circ(x, y, r), .7)
    return a

def lighthouse():
    a = Art("blue")
    for s, d in ((1, 0), (-1, 0)): a.add("orange", poly((0, 25.5), (s * 60, 44), (s * 60, 12)))
    a.add("white", sea(-12, 0, 10)); a.add("blue", sea(-15, 1.5, 15, 2)); a.add("white", sea(-21, 1.5, 15, 8)); a.add("blue", sea(-24.4, 1.5, 15, 8))
    a.add("black", poly((-60, -60), (-34, -32), (-27, -23), (-20, -21), (-15, -14), (-3, -12), (11, -12.6), (17, -20), (25, -23), (30, -31), (40, -36), (60, -60), r=.8))
    a.add("black", poly((8.6, -30), (10.8, -15.6), (26, -15.6), (30, -26)), 0)
    for g in (((-24, -30), (-18, -25), (-12, -27)), ((8, -20), (13, -25), (20, -24)), ((-6, -36), (2, -31), (8, -34)), ((-10, -19), (-4, -22), (0, -19))): a.groove(line(1, *g))
    tower = poly((-8.6, -12.4), (-5.6, 18), (5.6, 18), (8.6, -12.4)); a.add("white", tower)
    for y in (-8, 5): a.add("orange", box(-20, y, 20, y + 6.5), LINE, tower)
    a.add("black", rbox(-1.7, 13.2, 1.7, 17, .5), .3); a.add("black", rbox(-2, -12, 2, -9.2, .3), .1)
    a.add("black", rbox(-8, 19, 8, 21.4, .6)); a.add("white", box(-4.6, 22.4, 4.6, 29.4)); a.groove(box(-2, 22, -1.1, 30)); a.groove(box(1.1, 22, 2, 30)); a.add("orange", poly((-6.6, 30.4), (0, 36.6), (6.6, 30.4), r=.4)); a.add("orange", circ(0, 38.6, 1.4), .5)
    a.add("white", rbox(11.6, -14.6, 25.4, -6.8, .3)); a.add("orange", poly((9.8, -6), (14, -.6), (23, -.6), (27.2, -6), r=.4)); a.add("blue", box(14, -12.4, 17, -9), .7); a.add("blue", box(20, -12.4, 23, -9), .7)
    for x, y, t in ((-26, 8, 1), (-33.5, 2, .75), (27, 6.6, .85)): a.add("white", line(1.5, *curve((x - 5 * t, y + .6), (x - 2.6 * t, y + 2.4 * t), (x, y), (x + 2.6 * t, y + 2.4 * t), (x + 5 * t, y + .6), closed=False)), .6)
    return a

def mountains():
    a = Art("white"); a.add("orange", circ(4, 22, 13.5))
    a.add("orange", line(2, (-39, 14), (-25, 14))); a.add("orange", line(2, (-34, 19), (-20, 19))); a.add("orange", line(2, (27, 26), (37, 26)))
    peaks(a, "blue", [(-50, -2), (-37, 9), (-31, 5), (-17, 26), (-5, 9), (1, 13), (12, 0), (24, 17), (33, 6), (50, -4)], [((-17, 26), (-24.6, 14.9), (-9.3, 14.9)), ((24, 17), (17.2, 7.8), (30.8, 8.6))])
    a.add("white", box(-60, -60, 60, -9.4))
    a.add("blue", box(-60, -60, 60, -17))
    for y, x0, x1 in ((-21, -16, 22), (-25.6, -2, 34), (-25.6, -30, -12), (-30.2, -14, 14), (-34.8, 2, 24), (-34.8, -22, -8), (-39.4, -8, 10)): a.add("white", line(1.9, (x0, y), (x1, y)))
    a.add("orange", line(1.9, (-6, -30.2), (8, -30.2)), 0)
    for x, h in ((-39, 24), (-31, 17), (-24.5, 21), (-17.6, 13), (-11, 10), (14, 11), (20.4, 16), (27.6, 23), (34.6, 18), (40.6, 24)): a.add("black", tree(x, -15.6, h), .7)
    a.add("black", poly((-60, -13.4), (-14, -14), (-4, -16.6), (-60, -19)), .0); a.add("black", poly((60, -13.4), (17, -14), (8, -16.6), (60, -19)), .0)
    return a

def salmon():
    a = Art("white"); a.add("blue", circ(0, 0, 60).difference(circ(0, 6, 32)), 1.2)
    # a spine from the nose to the tail, and how wide the fish is along it
    S = np.array(curve((-27, 24), (-14, 23.4), (0, 17), (12, 6), (20, -8), (23, -18), closed=False, n=20)); D = np.gradient(S, axis=0); D /= np.hypot(*D.T)[:, None]; N = np.c_[-D[:, 1], D[:, 0]]; t = np.linspace(0, 1, len(S))
    up, dn = (np.interp(t, (0, .04, .12, .3, .5, .75, .93, 1), w) for w in ((1.2, 3, 5.4, 9, 8.6, 5, 2.7, 3), (1.4, 3, 5.2, 8.6, 8.6, 5, 2.7, 3)))
    at = lambda u, v: tuple(S[int(u * (len(S) - 1))] + N[int(u * (len(S) - 1))] * v)          # u along, v across (up is the back)
    side = -1 if N[10][1] < 0 else 1; up_, dn_ = (up, dn) if side > 0 else (dn, up); at_ = lambda u, v: at(u, v * side)
    body = Polygon(np.r_[S + N * up_[:, None], (S - N * dn_[:, None])[::-1]]).buffer(0).buffer(1).buffer(-1)
    tail = Polygon([at_(.93, 2), at_(.99, 3.4), (33.4, -21), (28, -23), (24.4, -29), (17, -30), (18.6, -19)]).buffer(.5)
    for g in (Polygon([at_(.42, 6), at_(.46, 16), at_(.58, 14.6), at_(.62, 5)]), Polygon([at_(.8, 3), at_(.85, 8.4), at_(.89, 7.6), at_(.88, 2)]), Polygon([at_(.26, -6), at_(.38, -16), at_(.43, -14.4), at_(.4, -6)]), Polygon([at_(.6, -5), at_(.71, -13), at_(.75, -11.4), at_(.72, -4)])): a.add("black", g.buffer(.5))
    fish = body.union(tail).buffer(.6).buffer(-.6); a.add("orange", fish, 1.1)
    head = body.intersection(Polygon([at_(0, 20), at_(.2, 20), at_(.25, 0), at_(.2, -20), at_(0, -20)] + [(-40, 10), (-40, 40)]).buffer(0)); a.add("black", head, .9)
    a.add("white", circ(*at_(.105, 2.2), 1.9), .3); a.add("black", circ(*at_(.105, 2.2), .8), 0); a.add("white", line(1, at_(0, -.8), at_(.06, -1.6), at_(.115, -1.8)), .2)
    for u, v in ((.33, 4.4), (.33, -4.2), (.4, .2), (.47, 4.6), (.47, -4.4), (.54, .2), (.61, 3.4), (.61, -3.2), (.69, .1)): a.groove(line(.85, *curve(at_(u - .02, v + 2), at_(u + .025, v), at_(u - .02, v - 2), closed=False)))
    for q in ((28.6, -20), (22.6, -26)): a.groove(line(.85, (21.6 + (q[0] - 25) * .3, -20), q))
    a.add("white", blob((3, -31), (6, -19), (11, -23), (14, -15.6), (18.6, -23), (24, -17.6), (29, -23), (35, -15), (40, -30)), .9, box(-60, -60, 60, 60))
    a.parts = [(c, g) for c, g in a.parts]
    a.add("blue", sea(-22, 1.8, 18, 3)); a.add("white", sea(-28, 1.8, 18, 9)); a.add("blue", sea(-31.6, 1.8, 18, 9)); a.add("white", sea(-37.6, 1.8, 18, 3)); a.add("blue", sea(-41, 1.8, 18, 3))
    for x, y, r in ((6, -12, 1.6), (1, -17, 1.3), (31, -8, 1.4), (10, -9, 1.1)): a.add("blue" if math.hypot(x, y - 6) < 31 else "white", circ(x, y, r), .6)
    return a

SETS = {"world-drive": ("World Drive", {"Open road": truck, "Tugboat": tug, "Moon rover": rover, "Flying saucer": saucer}),
        "west-coast": ("West Coast", {"Orca": orca, "Lighthouse": lighthouse, "Coast mountains": mountains, "Sockeye salmon": salmon})}

# ---------- Log slices: brown and beige ----------
def bark(r=R, seed=0):
    """The outline of the log: the same for every slice, so a stack of them lines up."""
    t = np.linspace(0, 2 * math.pi, 720, endpoint=False)
    w = r - 1.2 + .7 * np.sin(3 * t + 1) + .5 * np.sin(5 * t + 2.2) + .55 * np.abs(np.sin(17 * t + .8 * np.sin(4 * t))) ** .6
    return Polygon(np.c_[w * np.cos(t), w * np.sin(t)])

def heart(x, y, w): t = np.linspace(0, 2 * math.pi, 120); return Polygon(np.c_[x + w / 32 * 16 * np.sin(t) ** 3, y + w / 32 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))]).buffer(0)

def rings(seed, centre=(4, 2), knot=None, gaps=(3.6, 4.8, 3, 5.4, 3.4, 4.6, 3, 5.4, 3.8, 5, 3.2)):
    """Beige wood with brown grooves for the growth rings; they lean round a knot if there is one."""
    from skimage.measure import find_contours
    rng = np.random.default_rng(seed); n = 520; q = np.linspace(-52, 52, n); X, Y = np.meshgrid(q, q); x, y = X - centre[0], Y - centre[1]; th = np.arctan2(y, x)
    cx, cy = centre; dot = cx * np.cos(th) + cy * np.sin(th); far = -dot + np.sqrt(dot ** 2 + 46 ** 2 - cx ** 2 - cy ** 2); f = 46 * np.hypot(x, y) / far; calm = np.clip((46 - f) / 14, 0, 1)      # rings follow the bark
    f = f * (1 + (.035 * np.sin(2 * th + rng.uniform(0, 6)) + .025 * np.sin(3 * th + rng.uniform(0, 6)) + .014 * np.sin(5 * th + rng.uniform(0, 6))) * calm)
    if knot: kx, ky, kr = knot; d = np.hypot(X - kx, Y - ky); f = np.where(True, f + 9 * np.exp(-(d / (kr * 1.6)) ** 2) * np.sign(np.hypot(kx - centre[0], ky - centre[1])), f)
    face = bark().buffer(-3.9); cuts, r = [], 2.6
    for g in gaps * 2:
        for c in find_contours(f, r):
            c = q[0] + c[:, ::-1] * (q[1] - q[0])
            if len(c) > 30: cuts.append(LineString(c).simplify(.03).buffer(.44))
        r += g
        if r > 41: break
    cuts = [unary_union(cuts)]
    if knot:
        cuts = [cuts[0].difference(ell(kx, ky, kr, kr * .72, 25))]
        for k in (1, .62, .3): cuts.append(ell(kx, ky, kr * k, kr * k * .72, 25).exterior.buffer(.44))
    return face, unary_union(cuts)

class Wood(Art):
    def __init__(s, seed, **k): face, cut = rings(seed, **k); s.parts = [("beige", face.difference(cut))]; s.face = face

def split():
    a = Wood(1); a.groove(poly((4, 2), (24, 26), (33, 41), (37, 38), (25, 23))); a.groove(poly((4, 2), (-13, -10), (-25, -15), (-14, -8.4))); a.groove(poly((4, 2), (12, -14), (13, -22), (14.4, -13))); return a
def carved():
    a = Wood(5, centre=(-3, 4)); h = heart(0, 1, 50); a.add("beige", h, 1.7); a.groove(heart(0, 1.8, 34).difference(heart(0, 1.8, 34).buffer(-1.7))); return a
def knotty(): return Wood(9, centre=(-7, -5), knot=(19, 17, 9))
def paw():
    a = Wood(13, centre=(3, -4)); pads = [blob((-14, -14), (-9, -3), (0, 0), (9, -3), (14, -14), (7, -17), (0, -15), (-7, -17))] + [ell(x, y, 3.9, 5.2, t) for x, y, t in ((-17.5, 3, 28), (-9.4, 11, 14), (0, 14, 0), (9.4, 11, -14), (17.5, 3, -28))]
    pads += [line(1.9, (x, y + .8), (x * 1.09, y + 4)) for x, y in ((-21, 10), (-11.4, 18.6), (0, 21.6), (11.4, 18.6), (21, 10))]
    for g in pads: a.add("brown", g, 1.3) if 0 else a.groove(g)
    return a
SETS["log"] = ("Log slices", {"Split log": split, "Carved heart": carved, "Knot": knotty, "Bear paw": paw})
