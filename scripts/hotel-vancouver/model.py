"""Hotel Vancouver, 1:800, four colours. Metres in, millimetres out.
x: along Georgia Street (+x = Burrard), y: away from Georgia Street, z: up. The street front is y = 0."""
import math, sys
import numpy as np
from manifold3d import Manifold as M, CrossSection as C, OpType
S = 1 / .8                       # mm per metre
def U(l): return M.batch_boolean([m for m in l if not m.is_empty()], OpType.Add)
def box(x0, x1, y0, y1, z0, z1): return M.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])
def poly(p, z0, z1): return M.extrude(C([p]), z1 - z0).translate([0, 0, z0])
def hull(p): return M.hull_points(np.array(p, float))
def cham(x0, x1, y0, y1, c): return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
def lift(p, z): return [(x, y, z) for x, y in p]
def cone(x, y, z0, z1, r0, r1, n=8): return M.cylinder(z1 - z0, r0, r1, n).rotate([0, 0, 180 / n]).translate([x, y, z0])

stone, copper, gold, dark, cuts = [], [], [], [], []      # cuts: the window openings, dark/gold: what fills them
F = 3.5; Z0 = 18; REC, DEEP = .32, 1.35                   # storey, court roof, how far glass sits back, how deep it goes
def opening(face, at, c, z, w, h, fill=dark, arch=False):
    """One window in the wall at `at`. face: S front (-y), N back (+y), E (+x), W (-x); c: middle along the wall."""
    p = [(-w / 2, 0), (w / 2, 0)] + ([(w / 2 * math.cos(a), h - w / 2 + w / 2 * math.sin(a)) for a in np.linspace(0, math.pi, 13)] if arch else [(w / 2, h), (-w / 2, h)])
    m = M.extrude(C([p]), DEEP + .5).rotate([90, 0, 0])           # goes from y=0 to y=-(DEEP+.5)
    m = m.translate([0, DEEP, 0]); g = m ^ box(-50, 50, REC, 50, -50, 50)
    r = {"S": 0, "E": 90, "N": 180, "W": -90}[face]; t = {"S": (c, at, z), "N": (c, at, z), "E": (at, c, z), "W": (at, c, z)}[face]
    cuts.append(m.rotate([0, 0, r]).translate(t)); fill.append(g.rotate([0, 0, r]).translate(t))
def grid(face, at, cols, rows, w=1.55, h=2.1):
    for k in rows:
        for c in cols: opening(face, at, c, Z0 + F * k + .9, w, h)
def band(x0, x1, y0, y1, z, out=.55, h=.8):               # moulding round a block, sloped underneath so it prints clean
    stone.append(hull(lift([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z - out) + [(x, y, q) for q in (z, z + h) for x in (x0 - out, x1 + out) for y in (y0 - out, y1 + out)]))
def terrace(x0, x1, y0, y1, z0, z, t=1.0, h=1.5):         # block with a parapet round its top
    band(x0, x1, y0, y1, z - h - .8); stone[-1] = stone[-1] + box(x0, x1, y0, y1, z0, z) - box(x0 + t, x1 - t, y0 + t, y1 - t, z - h, z + 5)
def awning(face, at, c, z, w):
    q = [(-w / 2, 0), (w / 2, 0)]; m = hull([(a, .3, z) for a, _ in q] + [(a, -1.5, z + 1.5) for a, _ in q] + [(a, -1.5, z + 1.9) for a, _ in q] + [(a, .3, z + 2.9) for a, _ in q])
    r = {"S": 0, "E": 90, "N": 180, "W": -90}[face]; copper.append(m.rotate([0, 0, r]).translate({"S": (c, at, 0), "E": (at, c, 0), "W": (at, c, 0), "N": (c, at, 0)}[face]))
def spire(x, y, z, top, to): to.append(cone(x, y, z - 1.5, z + (top - z) * .3, 1.15, .8)); to.append(cone(x, y, z + (top - z) * .3 - .01, top, .8, .5)); to.append(M.sphere(1.15, 12).translate([x, y, z + (top - z) * .3]))

# ---- street level and the wings
RX0, RX1, LX0, LX1, BACK = 20.6, 39.6, -39.6, -19.0, 58.5
stone.append(box(LX0, RX1, 0, BACK, 0, Z0) - box(LX1, RX0, 1, 16, 16.4, 30)); stone.append(box(-38, 34, BACK - 1, 76, 0, 15))
band(LX0, RX1, 0, BACK, 7.2, .45, .6)
for x0, x1, inx0, inx1, yb in ((RX0, RX1, RX0, RX1 - 2.6, 54), (LX0, LX1, LX0 + 2.6, LX1, 74)):
    outer = 1 if x1 > 0 else -1; xo = x1 if outer > 0 else x0; xi = inx1 if outer > 0 else inx0; face = "E" if outer > 0 else "W"; mid = (x0 + x1) / 2
    low, top = 42, 59.5
    terrace(x0, x1, 0, BACK, Z0 - 1, low); terrace(inx0, inx1, 4.6, yb, 10, top)
    band(x0, x1, 0, BACK, Z0 - .6)
    grid("S", 0, [mid - 7, mid - 1.5, mid + 1.5, mid + 7], range(0, 6)); grid("S", 0, [mid - 4.2, mid + 4.2], range(0, 6), 1.1)
    grid("S", 4.6, [(inx0 + inx1) / 2 + d for d in (-5.6, -1.4, 1.4, 5.6)], range(7, 11))
    ys = [3.2 + 4.0 * i for i in range(14)]
    grid(face, xo, [y for y in ys if not 21 < y < 39], range(0, 6)); grid(face, xi, [y for y in ys if y > 6 and y < yb - 3 and not 20 < y < 40], range(7, 11))
    # the bay in the middle of the side street front, two storeys higher, with arched windows
    bx = sorted((xo, xo - outer * 6)); terrace(*bx, 21, 39, Z0 - 1, 50)
    grid(face, xo, [23.2 + 3.4 * i for i in range(5)], range(0, 7))
    for i in range(5): opening(face, xo, 23.2 + 3.4 * i, 43.2, 2.2, 3.6, gold, True)
    # shop fronts and tall first floor windows
    for d in (-6.2, 0, 6.2): opening("S", 0, mid + d, 1.2, 3.6, 3.2, gold); awning("S", 0, mid + d, 3.6, 4.4); opening("S", 0, mid + d, 9.2, 2.2, 5.6)
    for i in range(7):
        y = 6 + 7.8 * i; opening(face, xo, y, 1.2, 4, 3.2, gold); awning(face, xo, y, 3.6, 4.8); opening(face, xo, y, 9.2, 2.2, 5.6)
    # carved crest on the front of each terrace
    stone.append(hull(lift([(mid - 1.7, -.7), (mid + 1.7, -.7), (mid + 1.7, 1), (mid - 1.7, 1)], low - .6) + lift([(mid - 1.7, 0), (mid + 1.7, 0), (mid + 1.7, 1), (mid - 1.7, 1)], low - 2) + lift([(mid - .5, -.7), (mid + .5, -.7), (mid + .5, .9), (mid - .5, .9)], low + 2)))
# the inner sides of the wings, facing the court
for f, at, rows in (("W", RX0, range(1, 6)), ("E", LX1, range(1, 6)), ("W", RX0, range(7, 11)), ("E", LX1, range(7, 11))): grid(f, at, [7.4, 11.6], rows)
# back: low wing on the Burrard side, tall one on the other
terrace(17, 34.5, BACK - 1, 76, 0, 45)
grid("E", 34.5, [62, 66, 70, 74 - .5], range(0, 7)); grid("N", 76, [20.5, 25.7, 31], range(0, 7)); grid("W", 17, [61.5, 66, 70.5], range(0, 7))
wl0, wl1 = LX0 + 2.6, LX1; grid("N", 74, [wl0 + 3.2, (wl0 + wl1) / 2, wl1 - 3.2], range(0, 11)); grid("E", wl1, [51, 55.5, 60, 64.5, 69], range(0, 11)); grid("W", wl0, [62, 66, 70], range(0, 11))
for x in (-31, -24, -17, -10, -3, 4, 11, 18, 25): opening('N', 76, x, 2, 2.6, 3.4, gold); opening('N', 76, x, 9, 2.2, 3.4)
band(-38, 34, BACK, 76, 7, .45, .6)
# the court: seven arches, the ballroom windows above, a garden on top
for i in range(7):
    x = .8 + (i - 3) * 5.0
    opening("S", 0, x, .6 if i == 3 else 1.4, 3.1, 5.2 if i == 3 else 4.6, gold, True); opening("S", 0, x, 9.2, 2.2, 5.4)
copper.append(box(LX1, RX0, 1, 16, 16.4, 17.0))
band(LX1 + .6, RX0 - .6, 0, 1, 15.6); stone.append(box(-2.5, 4.1, -.4, .9, 15.5, 19.4))
stone.append(hull([(x, .2, 3.4) for x in (-2.2, 3.8)] + [(x, -3, z) for x in (-2.2, 3.8) for z in (6.4, 7.2)] + [(x, .2, 7.4) for x in (-2.2, 3.8)]))      # canopy, underside at 45 degrees

# ---- the tower
TX, T0, T1, EAVE = 21.0, 16.0, 46.5, 72.0
stone.append(box(-TX, TX, T0, T1, 10, EAVE)); cols = [-16.6, -12.4, -8.2, -4.0, 0, 4.0, 8.2, 12.4, 16.6]
grid("S", T0, cols, range(0, 11)); 
arcs = [-12.5 + 5 * i for i in range(6)]
def corbels(y, s, z, x0, x1):
    stone.append(box(x0, x1, min(y, y + s * 1.1), max(y, y + s * 1.1), z + 1.1, z + 2.1))
    for x in np.arange(x0 + .6, x1 - .3, 2.03): stone.append(hull([(a, y - s * .3, q) for a in (x - .55, x + .55) for q in (z - .6, z + 1.2)] + [(a, y + s * 1.1, z + 1.2) for a in (x - .55, x + .55)] + [(a, y + s * 1.1, z + 1.0) for a in (x - .55, x + .55)]))
corbels(T0, -1, 58.2, -16.4, 16.4)
for x in arcs: opening("S", T0, x, 61.2, 2.9, 5.6, gold, True)
for x in (-18.4, 18.4): opening("S", T0, x, 62.2, 1.5, 2.4)
for x in (-18.2, -14.2, -10.4, -2.0, 2.0, 10.4, 14.2, 18.2): opening("S", T0, x, 68.2, 1.4, 1.9)
band(-TX, TX, T0, T1, EAVE - .4, .8, .8)
# rear wall with its stepped parapet
BX = 26.0; stone.append(box(-BX, BX, 36.5, T1, 10, 75)); stone += [box(s * 22.4 - 3.6, s * 22.4 + 3.6, 33.5, T1, 50, 78.6) for s in (-1, 1)]
for s in (-1, 1):
    x0, x1 = sorted((s * 18.8, s * 26)); cuts.append(box(x0 + 1.1, x1 - 1.1, 34.6, T1 - 1.1, 77, 90))
    for z in (72.6,): opening("N", T1, s * 23.6, z, 1.3, 3); opening("E" if s > 0 else "W", s * 26, 40, z, 1.3, 3); opening("N", T1, s * 22, 62.4, 1.6, 2.2)
    grid("E" if s > 0 else "W", s * 26, [37, 42.5], range(12, 15), 1.4)
band(-BX, BX, 36.5, T1, 71, .5, .7)
for x in arcs: opening("N", T1, x, 61.2, 2.9, 5.0, gold, True); opening("N", T1, x - .95, 68.2, 1.15, 1.8); opening("N", T1, x + .95, 68.2, 1.15, 1.8)
corbels(T1, 1, 57.4, -17, 17); grid("N", T1, [-16.4, -12.3, -8.2, -4.1, 0, 4.1, 8.2, 12.4], range(0, 11))
# main roof: hipped, with raised seams
E0, E1, EX, RIDGE, RX, ym = 15.2, 44.5, 21.8, 102.0, 7.0, 30.0
def roof(p, tops, z0, z1): return hull(lift(p, z0) + [(x, y, z1) for x, y in tops])
rect = [(-EX, E0), (EX, E0), (EX, E1), (-EX, E1)]; tops = [(-RX, ym - .7), (RX, ym - .7), (RX, ym + .7), (-RX, ym + .7)]
main = roof(rect, tops, EAVE + .4, RIDGE); fat = roof([(x + .42 * np.sign(x), y + .42 * np.sign(y - ym)) for x, y in rect], [(x + .42 * np.sign(x), y + .42 * np.sign(y - ym)) for x, y in tops], EAVE + .4, RIDGE)
seams = U([box(x - .36, x + .36, 0, 60, 70, 110) for x in np.arange(-20, 20.1, 2.5)]); hips = U([box(-30, 30, y - .36, y + .36, 70, 110) for y in np.arange(17.5, 44, 2.5)])
ends = U([hull([(s * 60, y, z) for y in (E0 + (ym - .7 - E0) * 0 - 3, E1 + 3) for z in (60,)] + [(s * EX, E0, EAVE), (s * EX, E1, EAVE), (s * RX, ym - .7, RIDGE), (s * RX, ym + .7, RIDGE), (s * 60, ym, 130), (s * 60, E0, 130), (s * 60, E1, 130)]) for s in (-1, 1)])
copper += [main, (fat ^ seams) - ends, (fat ^ hips) ^ ends, box(-RX - .5, RX + .5, ym - 1.1, ym + 1.1, RIDGE - .7, RIDGE + .5)]
def on_roof(z): return E0 + (ym - .7 - E0) * (z - EAVE - .4) / (RIDGE - EAVE - .4)
def side_roof(z): return EX - (EX - RX) * (z - EAVE - .4) / (RIDGE - EAVE - .4)
def dormer(face, c, z, to, w=1.9, h=2.6, tip=3.0, panes=1):          # little house on the roof with a pointed cap
    at = {"S": on_roof(z), "N": 2 * ym - on_roof(z) + .1, "E": side_roof(z), "W": -side_roof(z)}[face]
    r = {"S": 0, "E": 90, "N": 180, "W": -90}[face]; t = {"S": (c, at, z), "N": (c, at, z), "E": (at, c, z), "W": (at, c, z)}[face]
    b = box(-w / 2, w / 2, -.35, 4, -.4, h); q = U([hull([(a + d, e, h) for d in (-1.1, 1.1) for e in (-.75, 2.6)] + [(a, .5, h + tip), (a, 1.6, h + tip)]) for a in np.linspace(-(w - 1.9) / 2, (w - 1.9) / 2, max(1, round((w - .5) / 2.6)))])
    b = b + hull([(a * w / 2, .4, -1.8) for a in (-1, 1)] + [(a * w / 2, e, .1) for a in (-1, 1) for e in (-.35, 2)])
    to.append((b + q).rotate([0, 0, r]).translate(t))
    for a in np.linspace(-(w - 1.9) / 2, (w - 1.9) / 2, panes):
        o = box(a - .6, a + .6, -.6, .9, .55, h - .3); cuts.append(o.rotate([0, 0, r]).translate(t)); dark.append((o ^ box(-50, 50, -.1, 9, -9, 9)).rotate([0, 0, r]).translate(t))
for x in (-15.5, 13.2 - 1.5, 15.5 + .2): dormer("S", x, 73.6, copper) if x != 11.7 else None
for x in (-4.2, 11.0): dormer("S", x, 82, copper)
for x in (-12, -6.5, 7.5, 12.5): dormer("N", x, 78.6, copper)
for x in (-8, 0, 8) : dormer("N", x, 87.5, copper)
dormer("N", 5.2, 83, copper, 6.6, 2.4, 2.6, 4)
for f, s in (("E", 1), ("W", -1)): dormer(f, 30, 84, copper, 6.6, 2.4, 2.6, 4)
# stone dormers on the front: two tall ones and a small one between
for x, w, z1, tip in ((-8, 4.8, 80.5, 87), (6, 4.8, 80.5, 87), (-1, 3.0, 76.5, 82.5)):
    a, b = x - w / 2, x + w / 2; lo = 66.5 if w > 4 else 71; y1 = on_roof(z1) + 2
    stone.append(box(a, b, T0 - .9, y1, 66.5 if w > 4 else 71, z1)); stone.append(hull([(p, q, z) for p in (a + .5, b - .5) for q, z in ((T0 + .1, lo - 1.9), (T0 + 1, lo - 1.9))] + [(p, q, lo + .1) for p in (a, b) for q in (T0 - .9, T0 + 1)]))
    stone.append(hull([(p, q, z1) for p in (a - .4, b + .4) for q in (T0 - 1.2, y1)] + [(p, q, z1 - .5) for p in (a, b) for q in (T0 - .9, y1)] + [(p, q, z1 + .7) for p in (a - .4, b + .4) for q in (T0 - 1.2, y1)]))
    stone.append(hull([(p, q, z1 + .6) for p in (a + .3, b - .3) for q in (T0 - .8, y1)] + [(p, q, tip) for p in (x - .55, x + .55) for q in (T0 + 1, T0 + 2.2)]))
    if w > 4:
        for e in (a + .3, b - .3): stone.append(cone(e, T0 - .3, z1 + .5, z1 + 4, .85, .45))
        for d in (-1, 1): opening("S", T0 - .9, x + d, 67.6, 1.35, 2.6); opening("S", T0 - .9, x + d, 73.4, 1.35, 3)
        opening("S", T0 - .8, x, 82.2, 1.3, 2.4, dark, True)
    else: opening("S", T0 - .9, x, 73, 1.4, 2.4)
y0 = 45.2; stone.append(box(-6.2, -1.8, 38, y0, 74, 83)); stone.append(hull([(p, q, 83) for p in (-6.6, -1.4) for q in (37, y0 + .4)] + [(p, q, 82.4) for p in (-6.2, -1.8) for q in (37, y0)] + [(-4.6, 42, 91), (-3.4, 42, 91), (-4.6, 41, 91), (-3.4, 41, 91)]))
for d in (-1, 1): opening("N", y0, -4 + d, 76.6, 1.3, 3)
opening("N", y0, -4, 80.6, 1.4, 2)
# chimney with its open lantern, and the spires on the ridge
stone += [cone(0, ym, 86, 100, 3.6, 3.3), cone(0, ym, 99.9, 108.4, 3.1, 3.1), cone(0, ym, 102.4, 103.2, 3.1, 3.8), cone(0, ym, 103.19, 103.9, 3.8, 3.8), cone(0, ym, 107.4, 108.1, 3.1, 3.7), cone(0, ym, 108.09, 108.9, 3.7, 3.4)]
for k in range(8):
    o = box(-.65, .65, -4, -2.0, 104.5, 107.1).rotate([0, 0, 45 * k]).translate([0, ym, 0]); cuts.append(o); dark.append(o ^ M.cylinder(200, 2.75, 2.75, 48).translate([0, ym, 0]))
for s in (-1, 1): spire(s * RX, ym, RIDGE, 111, copper)
# end pavilions with their own steep roofs, and the little copper-topped bays at their feet
for s in (-1, 1):
    f = "E" if s > 0 else "W"; x0, x1 = sorted((s * 19, s * 34)); P = cham(x0, x1, 17, 32.4, 3); cx, cy = s * 26.6, 24.7; ev = 69.4
    stone.append(poly(P, 40, ev)); stone.append(hull(lift(P, ev - 1.4) + [(x, y, z) for z in (ev - .6, ev + .2) for x, y in cham(x0 - .8, x1 + .8, 16.2, 33.2, 3.2)]))
    Q = cham(x0 - .8, x1 + .8, 16.2, 33.2, 3.2); mid = [(cx + (x - cx) * .52, cy + (y - cy) * .52) for x, y in Q]; tip = [(cx + (x - cx) * .07, cy + (y - cy) * .07) for x, y in Q]
    for lo, za, hi, zb in ((Q, ev + .2, mid, 80), (mid, 80, tip, 95)): copper.append(hull(lift(lo, za) + lift(hi, zb)))
    for i in range(8):                                                       # raised ribs up the corners
        for lo, za, hi, zb in ((Q, ev + .2, mid, 80), (mid, 80, tip, 95)):
            copper.append(hull([(p[0] + dx, p[1] + dy, z) for p, z in ((lo[i], za), (hi[i], zb)) for dx in (-.42, .42) for dy in (-.42, .42)]))
    copper.append(hull([(s * 12, y, z) for y, z in ((cy - 5.2, ev), (cy + 5.2, ev), (cy, 84))] + [(s * 26.6, y, z) for y, z in ((cy - 5.2, ev), (cy + 5.2, ev), (cy, 84))]))
    spire(cx, cy, 95, 103, copper)
    for y in (21.6, 27.8): opening(f, s * 34, y, 64, 1.5, 2.6)
    for x in (24, 29): 
        opening("S", 17, s * x, 60.4, 1.5, 2.4); opening("S", 17, s * x, 64.6, 1.5, 2.4)
    # pointed stone dormers, front and side
    for face, at, c in (("S", 17, s * 26.6), (f, s * 34, 24.7)):
        r = {"S": 0, "E": 90, "W": -90}[face]; t = (c, at, 0) if face == "S" else (at, c, 0)
        d = box(-1.7, 1.7, -.9, 4, 66, 74.4) + hull([(a, q, z) for a in (-1.7, 1.7) for q, z in ((.1, 64.6), (-.9, 66.1), (2, 66.1), (2, 64.6))]) + hull([(a, q, 74.3) for a in (-1.9, 1.9) for q in (-1.1, 3)] + [(a, q, 81) for a in (-.5, .5) for q in (.6, 1.6)])
        stone.append(d.rotate([0, 0, r]).translate(t)); opening(face, at - .9 if face == "S" else at + s * .9, c, 70.4, 1.5, 2.8)
    b = M.cylinder(14, 5, 5, 8).rotate([0, 0, 22.5]).translate([s * 33.2, 24.7, 50]); stone.append(b + cone(s * 33.2, 24.7, 48, 50.01, 3.2, 5)); copper.append(cone(s * 33.2, 24.7, 63.9, 67.4, 5.6, .8)); stone.append(cone(s * 33.2, 24.7, 63.2, 64, 5, 5.6))
    for a in (-45, 0, 45):
        o = box(-1.1, 1.1, -5.2, -3.4, 60.4, 62.8).rotate([0, 0, 90 * s + a * 1.0]).translate([s * 33.2, 24.7, 0]); cuts.append(o); dark.append(o ^ M.cylinder(90, 4.5, 4.5, 8).rotate([0, 0, 22.5]).translate([s * 33.2, 24.7, 0]))

def text(s, size, z0, z1, x, y):
    from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
    t = TextPath((0, 0), s, size=size, prop=FontProperties(family="DejaVu Serif", weight="bold")); c = C.even_odd([p[:-1] if np.allclose(p[0], p[-1]) else p for p in t.to_polygons()])
    b = c.bounds(); return M.extrude(c, z1 - z0).translate([x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2, z0])

def build():
    s, k, g, c, d = (U(l) for l in (stone, cuts, gold, copper, dark))
    box_all = s + c; s2 = s - k; c2 = c - k
    g, d = g ^ box_all, d ^ box_all; d -= g
    c2 = c2 - s2 - U([box(x - w / 2 - .1, x + w / 2 + .1, 10, T0 - .1, 66, 82) for x, w in ((-8, 4.8), (6, 4.8), (-1, 3))]); s3 = s2; c3 = c2                                              # stone wins where they meet
    parts = {"stone": s3 - g - d, "copper": c3 - g - d, "gold": g, "black": d}
    parts = {n: m.translate([0, 0, 0]).scale([S, S, S]).translate([0, 0, 4]) for n, m in parts.items()}
    X, Y0, Y1 = 55, -21, 101; plate = hull([(x, y, z) for z, i in ((0, .6), (.6, 0), (3.4, 0), (4, .6)) for x, y in cham(-X + i, X - i, Y0 + i, Y1 - i, 3)])
    word = text("VANCOUVER", 11.5, 3.2, 4, 0, -12.5)
    parts["black"] = parts["black"] + (plate - word); parts["gold"] = parts["gold"] + word
    return {n: tidy(m) for n, m in parts.items()}
def tidy(m):                                                                    # drop crumbs too small to print
    from manifold3d import Mesh
    V, T, n = [], [], 0
    for q in m.decompose():
        if q.volume() < .12: continue
        k = q.to_mesh(); v = np.array(k.vert_properties)[:, :3]; V.append(v); T.append(np.asarray(k.tri_verts) + n); n += len(v)
    return M(Mesh(np.concatenate(V).astype(np.float32), np.concatenate(T).astype(np.uint32)))
if __name__ == "__main__":
    import pickle, time; t = time.time(); P = build(); tot = None
    for n, m in P.items(): b = m.bounding_box(); print(n, m.status(), [round(b[i + 3] - b[i], 1) for i in range(3)], "cm3", round(m.volume() / 1000, 1), "bits", len(m.decompose()), "tris", m.num_tri())
    L = list(P.items()); print("overlap", [(a, b, round((m ^ q).volume(), 2)) for i, (a, m) in enumerate(L) for b, q in L[:i] if (m ^ q).volume() > .01]); w = U([m for _, m in L]); print("whole", len(w.decompose()), [round(q.volume(),2) for q in w.decompose()][:12], round(time.time() - t, 1), "s")
    pickle.dump({n: (np.array(m.to_mesh().vert_properties)[:, :3], np.asarray(m.to_mesh().tri_verts)) for n, m in P.items()}, open("/tmp/hv.pkl", "wb"))
