"""Third set of 0.2 mm nozzle magnets: handy charts you read off the fridge or the tool chest, and cats."""
from magnets2 import *

F = "Poppins-Bold"


def wide(t, size): b = text(t, size, F).bounds(); return (b[2] - b[0]) / 2


def rows(c, data, x1, x2, y0, dy, size=2.1, rule=None):
    """Two columns, left one bold on the left edge, right one ending on the right edge."""
    for i, (a, b) in enumerate(data):
        y = y0 - i * dy
        for t, x, side in ((a, x1, 1), (b, x2, -1)):
            half = wide(t, size)
            c.dark(words(c.X, c.Y, t, size, x + side * half, y, F), .5, body=False)
        if rule and i < len(data) - 1: c.dark(c.rect((x1 + x2) / 2, y - dy / 2, x2 - x1, .3, .1), .3, body=False)


def say(c, t, size, x, y, light=False, rot=0, font=F):
    d = words(c.X, c.Y, t, size, x, y, font, rot); return c.light(d) if light else c.dark(d, .5, body=False)


@tiny("cups-chart", 60, 56, ("cream", "red"))                       # a measuring jug
def cups(c):
    b = np.minimum(c.poly([(-22, 21), (17, 21), (15, -22), (-17, -22)]) - 1.6, c.poly([(-20, 22.6), (-27, 21.4), (-20, 13)]) - .4)
    h = np.maximum(c.disc(17, 2, 10.6, 13), -c.disc(16.6, 2, 6.6, 9)); b = np.minimum(b, h)
    c.dark(b, .7, 2, .5); c.light(c.poly([(-20.4, 11.6), (15.0, 11.6), (13.6, -20.6), (-15.6, -20.6)]) - .4); say(c, "CUPS TO ML", 3.0, -2.4, 16.6, True)
    rows(c, [("1/4 cup", "60"), ("1/3 cup", "80"), ("1/2 cup", "120"), ("2/3 cup", "160"), ("3/4 cup", "180"), ("1 cup", "240")], -14.2, 11.4, 8.8, 4.4, 2.15, True)
    c.dark(c.rect(-1.6, -15.9, 26, .5, .1), .5, body=False); say(c, "1 tbsp 15   1 tsp 5", 2.1, -1.2, -18.6); return c


@tiny("egg-timer-chart", 48, 60, ("cream", "ink"))
def eggs(c):
    e = c.poly([(0, 27), (-10, 21.6), (-17.6, 8.6), (-20, -5), (-16.6, -17.4), (-8.6, -24.8), (0, -26.6), (8.6, -24.8), (16.6, -17.4), (20, -5), (17.6, 8.6), (10, 21.6)], True)
    c.light(e, -.25, True); c.rim(e, .01); c.dark(abs(e + .9) - .55, .8, body=False); say(c, "EGGS", 3.6, 0, 17.4); say(c, "minutes", 2.0, 0, 12.6)
    for y, m, t, r in ((5.2, "6", "runny", 3.9), (-5.2, "8", "jammy", 3.9), (-15.4, "11", "hard", 3.9)):
        w = c.disc(-8.4 if y > -10 else -6.6, y, 4.6, 4.3); x0 = -8.4 if y > -10 else -6.6; c.dark(w, .8, 1, .3, False); say(c, m, 3.4, x0, y, True); say(c, t, 2.7, 6.2, y)
    return c


@tiny("coffee-chart", 60, 52, ("cream", "ink"))
def coffee(c):
    b = c.poly([(-22, 14), (14, 14), (13, -14), (8, -20), (-16, -20), (-21, -14)]) - 1.4; h = np.maximum(c.disc(15, -1, 11.4, 10.6), -c.disc(14.6, -1, 7.2, 6.4)); b = np.minimum(b, h)
    c.dark(b, .7, 2, .5); c.light(c.poly([(-20, 6.6), (12.2, 6.6), (11.2, -13.4), (7.4, -18.2), (-15.4, -18.2), (-19.2, -13.4)])); say(c, "COFFEE 1:16", 3.0, -4, 11.0, True)
    say(c, "coffee", 1.7, -12.2, 4.2); say(c, "water", 1.7, 5.6, 4.2)
    rows(c, [("15 g", "240 g"), ("20 g", "320 g"), ("30 g", "480 g"), ("40 g", "640 g")], -16.6, 9.2, .2, 4.8, 2.4, True)
    for x in (-13, -4, 5): c.dark(stroke(c.X, c.Y, [(x, 17.6), (x + 1.8, 19.6), (x - .6, 21.8), (x + 1.2, 24)], [.9, 1.1, 1.0, .7]), .7); c.dark(c.rect(x, 16.4, 1.8, 3, .4), .7)
    return c


@tiny("oven-chart", 50, 62, ("cream", "navy"))                      # an oven
def oven(c):
    b = c.rect(0, 0, 42, 52, 3); c.dark(b, .7, 2, .5); c.dark(np.minimum(c.rect(-14, -26.6, 6, 3.4, .8), c.rect(14, -26.6, 6, 3.4, .8)), .7); c.light(c.rect(0, -6.4, 35, 34, 1.6)); c.dark(c.rect(0, 13.8, 30, 1.7, .8), 1.4, .8, .4, False)
    for x in (-15, -8.6, 8.6, 15): c.light(c.disc(x, 20.2, 2.5)); c.dark(c.disc(x, 20.2, 2.05), 1.2, 1, .4, False); c.light(c.rect(x, 21.1, .45, 1.9, .1))
    c.light(c.rect(0, 20.2, 8.6, 4.4, .5)); say(c, "F  C", 2.4, 0, 20.2)
    rows(c, [("300", "150"), ("325", "160"), ("350", "180"), ("375", "190"), ("400", "200"), ("425", "220"), ("450", "230")], -13, 13, 7.0, 4.5, 2.5, True); return c


@tiny("safe-temperatures-chart", 56, 58, ("cream", "red"))          # a probe thermometer's dial
def temps(c):
    d = c.disc(0, 2, 25.4); c.dark(d, .7, 2, .5); c.dark(c.poly([(-5, -21), (5, -21), (3.4, -26.4), (-3.4, -26.4)]) - .4, .7); c.light(d + 3.1)
    for i in range(48): a = i * TAU / 48; r = 23.9; c.light(stroke(c.X, c.Y, [(r * math.cos(a) * .965, 2 + r * math.sin(a) * .965), (r * math.cos(a) * 1.012, 2 + r * math.sin(a) * 1.012)], .24))
    say(c, "COOKED AT", 2.5, 0, 17.4); say(c, "inside, in F and C", 1.45, 0, 13.6)
    for i, (n, f, k) in enumerate((("Chicken", "165", "74"), ("Ground meat", "160", "71"), ("Steak, pork", "145", "63"), ("Fish", "145", "63"), ("Leftovers", "165", "74"))):
        y = 8.8 - i * 4.9; inset = (0, 0, 0, .8, 3.2)[i]
        say(c, n, 1.95, -19.6 + inset + wide(n, 1.95), y); say(c, f, 2.3, 8.2, y); say(c, k, 2.3, 16.0 - (i == 4), y)
        if i < 4: c.dark(c.rect(0, y - 2.5, 39 - 2 * inset, .3, .1), .3, body=False)
    return c


@tiny("dishwasher-sign", 62, 46, ("cream", "navy"))                 # turn it round after emptying
def dishes(c):
    X, Y = c.X, c.Y; b = c.rect(0, 0, 56, 40, 9); up = np.maximum(b, -Y + .0); c.light(b, -.25, True); c.dark(np.maximum(b, -(Y - 1.2 * np.sin(X * .35))), .7, 2, .3, False)
    say(c, "CLEAN", 8.0, 0, 9.0, True); d = words(X, Y, "DIRTY", 8.0, 0, -9.0, F, 180); c.dark(d, .8, body=False); c.dark(np.maximum(abs(b + .8) - .45, Y), .7, body=False)
    for x, y, r in ((-21.5, 15, 1.7), (-24, 10.6, 1.0), (22, 15.4, 1.3), (24.4, 11, .8), (0, 16.6, 1.1), (4, 17, .6)): c.light(abs(c.disc(x, y, r)) - .24)
    for x, y, r in ((-22, -12, .9), (-20, -15.4, .5), (22.4, -8.4, .8), (20.6, -15, 1.0), (1, -16.8, .6), (-3, -16.4, .9)): c.dark(c.disc(x, y, r), .6, body=False)
    return c


@tiny("inches-chart", 40, 62, ("cream", "ink"))                     # a carpenter's pencil
def inches(c):
    b = np.minimum(c.rect(0, -6, 30, 42, 1.2), c.poly([(-15, 14.6), (15, 14.6), (2.4, 28.4), (-2.4, 28.4)])); c.dark(b, .7, 2, .4); c.light(np.maximum(c.poly([(-13.2, 15.2), (13.2, 15.2), (4.6, 24.6), (-4.6, 24.6)]), -99)); c.light(c.rect(0, -7.4, 26, 36.4, .8))
    say(c, "INCH", 1.8, -7.0, 12.5, True); say(c, "MM", 1.8, 8.4, 12.5, True)
    for x, t in ((-7, .7), (0, -.4), (6.4, .5)): c.dark(stroke(c.X, c.Y, [(x, 15.8), (x + t, 19.6), (x * .5, 22.6 - abs(x) * .3)], [.2, .35, .15]), .5, body=False)
    rows(c, [("1/16", "1.6"), ("1/8", "3.2"), ("1/4", "6.4"), ("3/8", "9.5"), ("1/2", "12.7"), ("5/8", "15.9"), ("3/4", "19.1"), ("1", "25.4")], -11, 11, 8.0, 4.4, 2.25, True); return c


@tiny("tap-drill-chart", 62, 56, ("cream", "ink"))                  # a nut
def taps(c):
    X, Y = c.X, c.Y; n = np.maximum.reduce([abs(X * math.cos(a) + Y * math.sin(a)) for a in (math.pi / 2, math.pi / 6, -math.pi / 6)]) - 25; n = np.maximum(n, np.hypot(X, Y) - 27.6); c.dark(n, .7, 2, .5); c.light(n + 2.4)
    say(c, "METRIC DRILLS", 2.3, 0, 18.6); say(c, "tap", 1.9, .4, 13.8); say(c, "clear", 1.9, 12, 13.8)
    for i, (m, a, b) in enumerate((("M3", "2.5", "3.4"), ("M4", "3.3", "4.5"), ("M5", "4.2", "5.5"), ("M6", "5.0", "6.6"), ("M8", "6.8", "9.0"), ("M10", "8.5", "11"))):
        y = 9.2 - 5.1 * i; say(c, m, 2.8, -12 + (1.8 if i == 5 else 0), y); say(c, a, 2.6, .4, y); say(c, b, 2.6, 12, y)
        if i < 5: c.dark(c.rect(0, y - 2.55, 38 - (3 if i > 3 else 0), .3, .1), .3, body=False)
    return c


@tiny("filament-chart", 58, 58, ("cream", "red"))                   # a spool
def spool(c):
    d = c.disc(0, 0, 27); c.dark(d, .7, 2, .4); c.light(d + 2.2); say(c, "nozzle", 1.75, 2.4, 14.6); say(c, "bed", 1.75, 15.0, 14.6)
    say(c, "FILAMENT", 2.6, 0, 19.6)
    for i, (m, a, b) in enumerate((("PLA", "210", "60"), ("PETG", "240", "80"), ("TPU", "225", "45"), ("ABS", "250", "100"), ("ASA", "255", "100"))):
        y = 9.4 - 6.0 * i; inset = (0, 0, 0, .5, 2)[i]; say(c, m, 2.8, -14 + inset, y); say(c, a, 2.7, 2.4, y); say(c, b, 2.7, 15 - inset * .9, y)
        if i < 4: c.dark(c.rect(0, y - 3.0, 41 - 2 * inset, .3, .1), .3, body=False)
    say(c, "C", 2.0, 0, -20.6); return c


# --- cats, block prints --------------------------------------------------------------

def face(c, x, y, s, light=True, asleep=False):
    """Eyes, nose, mouth and whiskers cut into a dark head."""
    P = lambda pts: [(x + a * s, y + b * s) for a, b in pts]
    for k in (1, -1):
        if asleep: c.cut(P([(1.1 * k, .5), (2.0 * k, .1), (2.9 * k, .6)]), .22)
        else: c.light(c.disc(x + 2.0 * k * s, y + .5 * s, .95 * s, .75 * s, 18 * k)); c.dark(c.disc(x + 1.9 * k * s, y + .5 * s, .3 * s, .7 * s), .7, body=False)
        for j in range(3): c.cut(P([(2.4 * k, -1.2 - .45 * j), (4.6 * k, -.9 - .75 * j)]), .17)
        c.cut(P([(0, -1.5), (.6 * k, -2.0), (1.3 * k, -1.8)]), .19)
    c.light(c.poly(P([(-.55, -.7), (.55, -.7), (0, -1.35)])))


@tiny("cat-loaf", 54, 36, ("cream", "ink"))
def loaf(c):
    X, Y = c.X, c.Y; b = c.poly([(-21, -12), (-22.4, -4), (-17, 3), (-6, 6), (8, 6), (18, 1), (22, -6), (20.6, -12.4), (0, -13.6)], True); hd = c.poly([(-19.4, 2), (-20.4, 9), (-19.4, 14.6), (-15.8, 11.4), (-9.6, 11.4), (-6, 14.6), (-5, 9), (-6, 2), (-12.6, -1.2)], True)
    c.dark(b, .7, 3, .7); c.light(np.maximum(abs(hd) - .3, -(hd))); c.dark(hd, .9, 2.4, .8); face(c, -12.7, 5.8, 1.35, asleep=True)
    for x, y, a in ((-1, 5, -1), (3.4, 5.4, -1), (7.8, 5.2, -1), (12, 3.6, -1)): c.cut([(x, y), (x + 1.4, y - 3.4), (x + 1.0, y - 6)], [.55, .4, .15])
    c.cut([(20, -3.6), (14, -8.6), (4, -10.4), (-6, -9.8)], [.15, .3, .3, .15]); c.cut([(-18, -8.4), (-15.4, -10.4), (-11, -10.2)], .22); return c.halo()


@tiny("cat-stretch", 58, 40, ("cream", "ink"))
def stretch(c):
    b = c.poly([(-24, -13.6), (-24.6, -11.2), (-15, -8.4), (-9, -2), (0, 3.8), (8, 9.6), (15, 9.6), (18.6, 4), (18.4, -4), (17.4, -11), (19.6, -13.6), (13, -13.8), (12.4, -7), (9, -2.8), (3, -5.4), (-4, -9.4), (-10, -13.4)], True)
    t = stroke(c.X, c.Y, [(14, 8), (19, 13.4), (18, 17), (14, 16.6)], [2.2, 1.7, 1.4, 1.2]); hd = c.poly([(-15.4, -6), (-17.6, .4), (-17.2, 6.0), (-13.8, 3.4), (-9.0, 3.8), (-5.8, 6.8), (-4.8, 1), (-5.8, -5), (-10.6, -8)], True)
    c.dark(np.minimum(b, t), .7, 2.4, .7); c.light(np.maximum(abs(hd) - .3, -hd)); c.dark(hd, .9, 2.2, .8); face(c, -11, -1.0, 1.15)
    for i in range(5): x0 = -1 + 3.9 * i; c.cut([(x0, 2.4 + 1.6 * i - .2 * i * i), (x0 + 1.8, -1.4 + 1.3 * i), (x0 + 1.8, -4 + 1.3 * i)], [.5, .38, .12])
    c.cut([(-21.8, -12.4), (-20.8, -11.4)], .2); c.cut([(14.8, -12.6), (15.6, -11.6)], .2); return c.halo()


@tiny("cat-box", 46, 46, ("wood", "ink"))
def box(c):
    hd = c.poly([(-9, 2), (-10.4, 10), (-9.8, 18), (-5.4, 14.2), (3.4, 14.2), (7.8, 18), (8.4, 10), (7, 2)], True); c.dark(hd, .9, 2.4, .8); face(c, -1, 7.6, 1.55)
    c.light(c.rect(0, -9.4, 34, 21, .6), -.25, True); f = [c.poly([(-17, 1), (-21, 5.6), (-8, 5.0), (-7, 1)]), c.poly([(17, 1), (21, 5.2), (9, 4.8), (8, 1)])]
    [c.light(q, -.25, True) for q in f]; [c.dark(abs(q) - .35, .5, body=False) for q in f]; c.dark(abs(c.rect(0, -9.4, 34, 21, .6)) - .45, .5, body=False)
    for x in (-6.6, 4.4): c.dark(np.minimum(c.disc(x, .4, 2.5, 1.9), c.rect(x, 1.2, 5, 1.6, .6)), .9, 1, .4, False); [c.light(c.rect(x + k, -.5, .32, 1.2, .1)) for k in (-.8, .8)]
    say(c, "MINE", 5.0, 0, -9.0); c.dark(c.rect(0, -14.8, 14, .5, .1), .4, body=False); return c.halo()


@tiny("cat-moon-window", 40, 50, ("cream", "navy"))
def sill(c):
    X, Y = c.X, c.Y; w = np.minimum(c.rect(0, -3, 32, 38, .5), c.disc(0, 7, 16)); c.light(w, -.25, True); c.dark(np.maximum(w + 1.6, -(w + 99)), .6, 1.5, .3, False); c.dark(abs(w + .3) - .5, .8); c.light(c.disc(5, 11, 5.4)); [c.light(c.disc(x, y, .5)) for x, y in ((-9, 12), (-5, 17), (-11, 4), (11, 2), (-2, 8), (8.6, 17.4))]
    c.light(c.rect(0, -8, .1, .1)); ct = np.minimum(c.poly([(-9.4, -19), (-10, -11), (-7, -4), (-6.8, 1), (-7.2, 5.4), (-4.4, 3.4), (-1.6, 3.4), (1.0, 5.4), (.8, 1), (.4, -3.6), (4.4, -9), (5.0, -19)], True), stroke(X, Y, [(3, -17.4), (9, -17.6), (11.6, -13.6), (9.6, -10.6)], [1.6, 1.5, 1.2, .9]))
    c.light(ct - .55); c.dark(ct, .9, 2, .6, False); c.cut([(-3, -1), (-3.4, -8), (-2.8, -14)], [.15, .3, .12]); c.dark(c.rect(0, -21, 37, 3.4, .5), 1.0, 1, .4); return c


CHARTS = ["cups-chart", "egg-timer-chart", "coffee-chart", "oven-chart", "safe-temperatures-chart", "dishwasher-sign", "inches-chart", "tap-drill-chart", "filament-chart"]
CATS = ["cat-loaf", "cat-stretch", "cat-box", "cat-moon-window"]
