"""Second set of 0.2 mm nozzle magnets: carved (one colour), block prints and tiny things (two colours)."""
from magnets import *
import magnets as M

SW = SWAP


class Art:
    """A picture built up in order: later calls cover earlier ones."""
    def __init__(s, X, Y): s.X, s.Y, s.H, s.out = X, Y, np.zeros_like(X), np.full(X.shape, 1e3)
    def set(s, d, z): s.H = np.where(d < 0, z, s.H); return s
    def body(s, d): s.out = np.minimum(s.out, d); return s
    def dark(s, d, z=.8, r=1., p=0., body=True):
        s.set(d, SW + z + (puff(d, r, p) if p else 0)); return s.body(d) if body else s
    def light(s, d, z=-.25, body=False): s.set(d, SW + z); return s.body(d) if body else s
    def rim(s, d, w=.2, z=-.25): return s.light(abs(d) - w, z)                # a light line along an edge
    def cut(s, pts, w=.2, z=-.25): return s.light(stroke(s.X, s.Y, pts, w), z)
    def pen(s, pts, w=.25, z=.6): return s.dark(stroke(s.X, s.Y, pts, w), z, body=False)
    def halo(s, m=.85): s.H = np.where((s.H == 0) & (s.out < m), SW - .2, s.H); s.out = s.out - m; return s
    def rect(s, x, y, w, h, r=.3): return rrect(s.X, s.Y, x, y, w, h, r)
    def disc(s, *a): return disc(s.X, s.Y, *a)
    def poly(s, pts, smooth=False): return blob(s.X, s.Y, pts, smooth)
    def done(s): return s.H, s.out


def tiny(id, w, h, colours=("cream", "ink")):
    def deco(fn): return magnet(id, w, h, list(colours))(lambda X, Y: fn(Art(X, Y)).done())
    return deco


def turn(X, Y, deg, x=0, y=0):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return (X - x) * c + (Y - y) * s, -(X - x) * s + (Y - y) * c


# --- one colour, carved ----------------------------------------------------------

@magnet("scallop-shell", 48, 40, ["bone"])
def scallop(X, Y):
    X, Y = X / .82, Y / .82; x, y = X, Y + 15.5; r, th = np.hypot(x, y) + 1e-6, np.arctan2(x, y)
    n = 15; f = th / 1.12 * n / 2; ridge = .5 + .5 * np.cos(f * TAU)
    R = 32.4 - 5.2 * (abs(th) / 1.12) ** 2.4 + .55 * ridge
    fan = np.maximum(r - R, (abs(th) - 1.12) * np.minimum(r, 12))
    H = 1.7 + 3.0 * np.sin(np.pi * np.clip(r / 34, 0, 1) ** .72) ** .8 * np.sqrt(np.clip(1 - (th / 1.35) ** 2, 0, 1)) + (.15 + .028 * r) * (ridge ** .7 - .4)
    for q in (12.4, 17.6, 22.2, 26.0, 29.0): H -= .32 * np.exp(-((r - q * (R / 32.4)) / .28) ** 2)
    ears = blob(X, Y, [(-8.2, -15.4), (-7.0, -10.2), (0, -11.0), (7.0, -10.2), (8.2, -15.4), (4, -16.6), (-4, -16.6)], False)
    H = np.where((ears < 0) & ((fan > -.4) | (r < 5)), 2.9 + puff(ears, .8, .5) - .25 * (np.cos(abs(X) * 5) > .5), H)
    return H, np.minimum(fan, ears) * .82


@magnet("starfish", 46, 46, ["bone"])
def starfish(X, Y):
    out = np.full(X.shape, 1e3); H = np.zeros_like(X); arms = []
    for i in range(5):
        a = math.radians(90 + 72 * i + (3, -4, 5, 0, -5)[i]); l = (21.5, 20, 21, 19.6, 20.6)[i]; b = (.16, -.12, .2, -.2, .1)[i]
        pts = [(q * l * math.cos(a + b * q * q), q * l * math.sin(a + b * q * q)) for q in (0, .3, .6, .85, 1)]
        s = stroke(X, Y, pts, [6.8, 5.0, 3.5, 2.3, 1.5]); arms.append((s, pts)); out = np.where(out < 90, smin(out, s, 1.6), s)
    H = 1.7 + puff(out, 5.2, 3.0)
    bumps = np.zeros_like(X)
    for s, pts in arms:
        p = spline(pts, n=40); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        T = np.gradient(p, axis=0); T /= np.hypot(*T.T)[:, None]; N = np.column_stack([-T[:, 1], T[:, 0]])
        for t in np.arange(1.0, L[-1] - .3, 1.12):
            c = np.array([np.interp(t, L, p[:, 0]), np.interp(t, L, p[:, 1])]); nn = np.array([np.interp(t, L, N[:, 0]), np.interp(t, L, N[:, 1])]); w = np.interp(t / L[-1], [0, .3, .6, .85, 1], [6.8, 5, 3.5, 2.3, 1.5])
            for k, q in ((0, .5), (.42, .34), (-.42, .34), (.74, .3), (-.74, .3)):
                if t < 4.5 and abs(k) > .5: continue
                e = c + nn * k * w; bumps = np.maximum(bumps, np.sqrt(np.clip(1 - ((X - e[0]) ** 2 + (Y - e[1]) ** 2) / q ** 2, 0, 1)) * q * 1.0)
    return H + bumps, out


@magnet("stag-beetle", 34, 52, ["stone"])
def stag_beetle(X, Y):
    x = abs(X); out = np.full(X.shape, 1e3); H = np.zeros_like(X)
    def add(d, base, r, h):
        nonlocal H, out
        H = np.where(d < 0, np.maximum(H, base + puff(d, r, h)), H); out = np.minimum(out, d)
    for p, r in (([(4, -1), (10.5, 2.5), (12.4, -4), (14.4, -9)], [1.0, .95, .75, .5]), ([(5, 4), (11.5, 8.5), (13.8, 13.5), (12.6, 17.6)], [1.05, 1.0, .75, .5]), ([(4, -6), (10.6, -9.5), (12.0, -16), (13.6, -20.6)], [1.05, 1.0, .75, .5])): add(stroke(x, Y, p, r), 1.7, .9, 1.4)
    shell = blob(X, Y, [(0, 2.8), (6.4, 2.2), (8.3, -4), (7.4, -14), (3.6, -21), (0, -22.6), (-3.6, -21), (-7.4, -14), (-8.3, -4), (-6.4, 2.2)]); add(shell, 2.0, 5.5, 3.4)
    H -= np.where(shell < 0, .75 * np.exp(-(x / .3) ** 2) + .28 * np.exp(-(((x - .25 * abs(Y + 9) * 0) % 1.45 - .72) / .2) ** 2) * (shell < -1.1) * (x > 1), 0)
    H -= np.where(shell < 0, .5 * np.exp(-((shell + 1.0) / .24) ** 2), 0)
    tri = blob(X, Y, [(-1.7, 2.6), (1.7, 2.6), (0, -1.2)], False); H = np.where(tri < 0, 4.9 + puff(tri, .7, .5), H)
    prn = blob(X, Y, [(-7.4, 3.2), (-8.2, 8), (-6, 10.6), (0, 11.2), (6, 10.6), (8.2, 8), (7.4, 3.2), (0, 2.6)]); H = np.where(prn < 0, 2.2 + puff(prn, 4, 2.7), H); out = np.minimum(out, prn)
    H -= np.where(prn < 0, .4 * np.exp(-(x / .22) ** 2) * (prn < -1), 0)
    head = blob(X, Y, [(-5.6, 10.8), (-5.9, 14), (-3.4, 15.8), (3.4, 15.8), (5.9, 14), (5.6, 10.8), (0, 10.4)]); H = np.where((head < 0) & (prn > -.2), 2.2 + puff(head, 2.6, 2.0), H); out = np.minimum(out, head)
    add(disc(x, Y, 5.4, 13.2, .95), 3.0, .9, 1.1)
    add(stroke(x, Y, [(2.8, 15), (5.4, 18.4), (5.6, 21.6), (3.2, 24.2)], [1.35, 1.2, .95, .4]), 2.2, 1.1, 1.8); add(stroke(x, Y, [(5.5, 19.6), (3.6, 19.9)], [.8, .3]), 2.2, .7, 1.2); add(stroke(x, Y, [(5.0, 22.8), (3.4, 21.9)], [.5, .25]), 2.2, .5, .9)
    add(stroke(x, Y, [(5.2, 14.4), (9.0, 15.8), (11.0, 19.6)], [.55, .5, .75]), 1.7, .5, .9)
    return H, out


@magnet("pinecone", 36, 48, ["wood"])
def pinecone(X, Y):
    out = blob(X, Y, [(0, 20.5), (6.5, 17), (11.6, 8), (12.6, -2), (10.6, -12), (5.6, -18.6), (0, -20.2), (-5.6, -18.6), (-10.6, -12), (-12.6, -2), (-11.6, 8), (-6.5, 17)])
    H = np.full(X.shape, 1.6); edge = out.copy()
    ga = math.radians(137.508); pts = []
    for i in range(210):                                       # scales on a spiral, seen from the side
        t = i / 209; y = 19.4 - 38.6 * t; R = 13.2 * math.sin(math.pi * (.03 + .93 * t) ** .92) ** .72; a = i * ga
        if math.cos(a) > -.1: pts.append((y, R * math.sin(a), math.cos(a), R))
    for y, px, dep, R in sorted(pts):                          # lower ones first, each upper one laps over
        w = (1.5 + .125 * R) * (.55 + .45 * max(dep, 0)) + .35; h = 1.3 + .09 * R
        u, v = X - px, Y - y; d = blob(u, v, [(-w, h * .45), (-w * .78, -h * .55), (0, -h), (w * .78, -h * .55), (w, h * .45), (0, h * 1.1)]) if True else 0
        z = 1.7 + 3.1 * max(dep, 0) ** .6 + puff(d, .9, .55) - .22 * (v + h)
        tip = np.hypot(u / 1.4, (v + h * .42)); z = z + .4 * np.clip(1 - tip / .42, 0, 1) - .3 * np.exp(-((v + h * .42) / .13) ** 2) * (abs(u) < w * .72) * (tip > .42)
        H = np.where(d < 0, z, H); edge = np.minimum(edge, d)
    st = rrect(X, Y, 0, 21.2, 2.4, 4, .6); H = np.where((st < 0) & (edge > -.3), 2 + puff(st, 1.1, 1.2), H)
    return H, np.minimum(edge, st)


@magnet("monstera-leaf", 46, 48, ["leaf"])
def monstera(X, Y):
    lobe = blob(X, Y, [(0, 14.5), (5, 19.5), (12.5, 18.6), (18.2, 11), (18.8, 1), (14.6, -9.4), (7.4, -16.6), (1.2, -21.4), (-6, -17.6), (-13.6, -10.4), (-18.4, -.6), (-18.2, 10.4), (-12.6, 18.2), (-5.2, 19.5)])
    spine = [(0, 14.6), (.5, 6), (.2, -6), (1.0, -20)]
    cut = np.full(X.shape, 1e3); vein = cut.copy(); shade = np.zeros_like(X)
    for i, (y0, a, l) in enumerate(((11.4, 26, 22), (7.6, 6, 21), (3.0, -12, 20.5), (-2.2, -28, 18), (-7.4, -42, 14.5), (-12.2, -54, 9))):
        for s in (1, -1):
            f = lambda q, da=0, dy=0: (s * q * math.cos(math.radians(a + da - .5 * q)) + .3, y0 + dy + q * math.sin(math.radians(a + da - .5 * q)) + .25 * (s < 0))
            vein = np.minimum(vein, stroke(X, Y, [f(0), f(l * .35), f(l * .7), f(l * .94)], [.34, .28, .2, .08]))
            if i < 5:
                w = (1.0, 1.25, 1.35, 1.2, .9)[i]
                cut = np.minimum(cut, stroke(X, Y, [f(l * .46, -9, -.2), f(l * .7, -9, -.2), f(l * 1.25, -9, -.2)], [w * .75, w * .7, w * 1.35]))
                if i in (1, 2, 3): cut = np.minimum(cut, stroke(X, Y, [f(l * .2, -10, -.1), f(l * .31, -10, -.1)], [.45, .75]))
    mid = stroke(X, Y, spine, [.85, .7, .55, .2]); stem = stroke(X, Y, [(0, 14), (-1.4, 18.6), (-1.0, 22.4)], [.95, .95, 1.1])
    notch = blob(X, Y, [(-3.6, 21.2), (0, 14.9), (3.6, 21.2), (0, 26)], False)
    leaf = np.maximum(np.maximum(lobe, -cut), -(notch))
    back = np.maximum(lobe + 1.6, -notch)                      # a thin plate under the slits holds the leaf together
    H = np.where(back < 0, 1.5, 0.); H = np.where(leaf < 0, 2.6 + puff(leaf, 3.2, 1.35), H)
    H = np.where((leaf < 0) & (vein < .5), H - .45 * np.clip(1 - np.maximum(vein, 0) / .5, 0, 1), H)
    H = np.where(np.minimum(mid, stem) < 0, 3.6 + puff(np.minimum(mid, stem), .8, .75), H)
    return H, np.minimum.reduce([leaf, back, stem])


@magnet("feather", 34, 58, ["stone"])
def feather(X, Y):
    q = spline([(-3.6, -26.5), (-2.2, -14), (.2, 0), (1.6, 13), (.4, 25.6)], n=80); L = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; L /= L[-1]
    d2 = np.stack([np.hypot(X - a, Y - b) for a, b in q[::3]]); k = d2.argmin(0); c = q[::3][k]; T = np.gradient(q[::3], axis=0); T /= np.hypot(*T.T)[:, None]; T = T[k]
    along = (X - c[..., 0]) * T[..., 0] + (Y - c[..., 1]) * T[..., 1]; v = -(X - c[..., 0]) * T[..., 1] + (Y - c[..., 1]) * T[..., 0]; s = L[::3][k] * 53 + along; f = np.clip(s / 53, 0, 1)
    vane = np.maximum(abs(v) - np.where(v > 0, 1, .82) * 10.2 * np.clip(np.sin(np.pi * np.clip((f - .2) / .8, 0, 1) ** .82), 0, 1) ** .62 + .02, .2 - f)
    barb = s - abs(v) * 1.35                                   # barbs sweep towards the tip
    H = 2.75 + 1.0 * np.clip(1 - abs(v) / 11, 0, 1) + .24 * np.sin(barb * TAU / 1.1)
    slit = np.full(X.shape, 1e3)
    for b0, side, w in ((15.5, 1, .55), (30, -1, .6), (36, 1, .45), (23, -1, .4), (12, -1, .6)):
        slit = np.minimum(slit, np.where((np.sign(v) == side) & (abs(v) > 5.6), abs(barb - b0) - w * (abs(v) - 5.6) / 2.6, 1e3))
    vane = np.maximum(vane, -slit)
    quill = stroke(X, Y, q[::30], np.interp(np.linspace(0, 1, len(q[::30])), [0, .25, 1], [1.0, 1.0, .25]), False)
    H = np.where(quill < 0, 3.5 + puff(quill, .9, .95), H)
    return H, np.minimum(vane, quill)


# --- two colours, block prints ----------------------------------------------------

@magnet("bee", 48, 40, ["honey", "ink"])
def bee(X, Y):
    x = abs(X); top = blob(x, Y, [(1.6, 6.6), (8, 13.4), (17.4, 16.4), (21.6, 12.4), (18, 6.4), (9, 3.4)]); low = blob(x, Y, [(1.8, 3.4), (9, 2.6), (15.6, -.8), (14.8, -5.8), (8.6, -5.2), (2.8, -.6)])
    ab = blob(X, Y, [(0, 1.6), (5, .4), (6.4, -5), (4.8, -11.4), (0, -17.4), (-4.8, -11.4), (-6.4, -5), (-5, .4)]); th = disc(X, Y, 0, 5.2, 4.7, 4.3); hd = disc(X, Y, 0, 11.4, 3.5, 2.8)
    dark = np.maximum(abs(np.minimum(top, 1e3) + .3) - .3, -99); cells = np.minimum(top, low)
    dark = np.minimum(abs(top + .32) - .32, abs(np.maximum(low, -(top - .3)) + .32) - .32)
    for d, vs in ((top, ([(3, 6.4), (10, 9.4), (20.4, 11.6)], [(5.2, 9.6), (12, 13.2), (19, 14.8)], [(10, 9.4), (12, 13.2)], [(14.6, 10.5), (16, 14.2)], [(12, 5.2), (14.6, 10.5)])), (low, ([(3.4, 2.4), (9, -.4), (15, -3.6)], [(9, -.4), (9.6, -4.8)], [(9, 2.4), (11.4, -1.6)]))):
        for p in vs: dark = np.minimum(dark, np.maximum(stroke(x, Y, p, .2), d))
    body = np.minimum.reduce([ab, th, hd]); dark = np.where(body < .45, 1e3, dark); dark = np.minimum(dark, body)
    cut = np.full(X.shape, 1e3)
    for y0, w in ((-2.5, 1.0), (-6.6, 1.05), (-10.6, .95), (-13.8, .6)): cut = np.minimum(cut, np.maximum(abs(Y - y0 - .035 * X ** 2) - w, ab + .45))
    fur = np.sin(np.arctan2(X, Y - 5.2) * 26) * .5; cut = np.minimum(cut, np.maximum(abs(np.hypot(X / 4.7, (Y - 5.2) / 4.3) * 4.5 - 3.0 - fur) - .42, abs(X) * 0 - 1))
    cut = np.minimum(cut, np.maximum(abs(th - .02) - .2, np.minimum(ab, hd))); cut = np.minimum(cut, disc(x, Y, 2.0, 11.9, .85, .55, 60))
    legs = np.minimum.reduce([stroke(x, Y, p, [.5, .45, .35]) for p in ([(4, 7), (8.4, 9.2), (8.6, 13)], [(5, 1), (9.4, -7.6), (13, -9.8)], [(4.6, -2), (8.6, -10), (9.6, -14.6)])]); ant = stroke(x, Y, [(1.2, 13.4), (3.2, 16.4), (6, 17.4)], [.4, .32, .5])
    dark = np.minimum(dark, np.minimum(ant, np.where(cells < .3, 1e3, legs)))
    H = ink(X, Y, dark, cut, top=1.4, r=3); return H, np.minimum.reduce([top, low, body, legs, ant]) - .8


@magnet("sunflower", 46, 46, ["yellow", "brown"])
def sunflower(X, Y):
    r, th = np.hypot(X, Y), np.arctan2(Y, X); dark = np.full(X.shape, 1e3); hull_ = r - 12
    for ring, n, R, w, ph in ((0, 17, 20.6, 3.0, .5), (1, 17, 19.0, 3.0, 0)):
        for i in range(n):
            a = (i + ph) * TAU / n + .05 * math.sin(i * 2.7); l = R + .7 * math.sin(i * 4.1 + ring); u, v = X * math.cos(a) + Y * math.sin(a), -X * math.sin(a) + Y * math.cos(a)
            near = u > 4
            p = np.where(near, blob(u, v, [(6, -w * .45), (12.5, -w * .62), (l - 2.6, -w * .42), (l, 0), (l - 2.6, w * .42), (12.5, w * .62), (6, w * .45)]), 1e3)
            dark = np.maximum(dark, -(p + .12)); dark = np.minimum(dark, np.where(near, abs(p + .2) - .2, 1e3)); hull_ = np.minimum(hull_, p)
            for k in (-.3, .22): dark = np.minimum(dark, np.where(near, stroke(u, v, [(9.4, k * w * .8), (13.4 + 1.6 * (k > 0), k * w * .5)], [.3, .07]), 1e3))
    disk = r - 9.8; dark = np.minimum(dark, disk); cut = np.full(X.shape, 1e3)
    for i in range(3, 150):                                    # seeds on the golden angle
        q = .78 * math.sqrt(i); a = i * math.radians(137.508)
        if q < 9.2: cut = np.minimum(cut, disc(X, Y, q * math.cos(a), q * math.sin(a), .2 + .013 * q, .17 + .008 * q, math.degrees(a)))
    H = ink(X, Y, dark, cut, top=1.6, r=5, chatter=False); return H, hull_ - .3


@magnet("great-wave", 52, 40, ["cream", "navy"])
def wave(X, Y):
    body = blob(X, Y, [(-24, -14.5), (-23.4, -4), (-19, 6.6), (-11.6, 14.4), (-2.4, 16.6), (5.4, 13.4), (8.6, 7.4), (5.8, 6.4), (2.6, 8.6), (-2.6, 7.2), (-4.6, 1.6), (-1.6, -4.4), (5.6, -7.0), (13, -4.2), (18.6, .6), (23.6, 1.4), (24.4, -5.6), (22.6, -14.4), (8, -17.4), (-10, -17.2)])
    dark = body; cut = np.full(X.shape, 1e3); out = body.copy()
    # long lines following the curl
    base = [(-21.4, -13.4), (-20.0, -3.2), (-15.4, 5.6), (-8.2, 11.4), (-1.0, 12.8), (4.4, 10.4)]
    for i in range(7):
        k = i * 2.15; pts = [(x + k * f, y - k * g) for (x, y), f, g in zip(base, (1, 1.0, .95, .62, .34, .1), (0, .14, .42, .68, .66, .42))][: 6 - (i > 1) - (i > 3) - (i > 5)]
        cut = np.minimum(cut, stroke(X, Y, pts, np.interp(np.linspace(0, 1, len(pts)), [0, .5, 1], [.12, .42, .1])))
    for i in range(6): cut = np.minimum(cut, stroke(X, Y, [(-6.5 + 1.0 * i, -8.0 - 1.25 * i), (3 + .8 * i, -9.4 - 1.1 * i), (12.6 + .3 * i, -6.6 - 1.45 * i), (21.6, -2.4 - 1.95 * i)], [.08, .34, .36, .1]))
    cut = np.maximum(cut, body + .4)
    # foam: claws along the crest
    foam = np.full(X.shape, 1e3); crest = spline([(-15.4, 11.4), (-8.4, 16.2), (-1.2, 17.2), (5.0, 14.8), (8.8, 9.0), (7.4, 6.2)], n=20); rngs = [(2.4 if i % 2 else 1.75) * (.8 + .3 * math.sin(i * 1.7)) for i in range(13)]
    for i, q in enumerate(np.linspace(0, len(crest) - 1, 13).astype(int)): foam = np.minimum(foam, disc(X, Y, *crest[q], rngs[i]))
    for i, (x0, y0, a, l) in enumerate(((8.4, 7.4, -100, 4.4), (6.2, 7.4, -118, 4.0), (9.8, 9.6, -72, 4.0), (3.4, 9.0, -112, 3.6), (10.2, 12.0, -40, 3.6), (.6, 9.2, -104, 3.0))):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); foam = np.minimum(foam, stroke(X, Y, [(x0, y0), (x0 + l * .5 * c + .4, y0 + l * .5 * s), (x0 + l * c - .5, y0 + l * s)], [1.1, .85, .45]))
    dark = np.maximum(dark, -foam); cut = np.maximum(cut, -(foam - .1)); dark = np.minimum(dark, abs(foam + .02) - .27)
    for i, q in enumerate(np.linspace(3, len(crest) - 6, 10).astype(int)): dark = np.minimum(dark, np.maximum(abs(disc(X, Y, crest[q][0] + .3, crest[q][1] - .4, rngs[i] * .42)) - .17, -(Y - 3)))
    out = np.minimum(out, foam)
    fuji = blob(X, Y, [(3.2, -6.4), (8.4, .4), (9.4, .8), (10.4, .4), (15.6, -4.6), (10, -6)], False); fuji = np.maximum(fuji, -(body - .35)); dark = np.minimum(dark, fuji); out = np.minimum(out, fuji)
    cut = np.minimum(cut, np.maximum(blob(X, Y, [(6.6, -2.2), (8.4, .5), (9.4, .9), (10.4, .5), (12.6, -1.8), (11, -1.5), (10.2, -2.4), (9.2, -1.4), (8.2, -2.4)], False), fuji + .3))
    return ink(X, Y, dark, cut, top=1.3, r=3), out - .85


@magnet("crescent-moon", 46, 46, ["cream", "navy"])
def moon(X, Y):
    big, bite = disc(X, Y, -1.5, 0, 19), disc(X, Y, 7.6, 3.4, 15.4); cres = np.maximum(big, -bite)
    face = np.minimum(cres, np.maximum(blob(X, Y, [(-9.4, 9.8), (-6.4, 5.4), (-5.6, 2.8), (-2.8, .6), (-4.6, -.6), (-4.2, -2.0), (-3.2, -3.0), (-4.3, -3.8), (-3.5, -5.2), (-4.4, -6.4), (-3.6, -9), (-9, -12), (-12, 0)]), big + 1))
    dark = face; cut = np.full(X.shape, 1e3); add = lambda p, w: np.minimum(cut, stroke(X, Y, p, w))
    cut = add([(-10.6, 4.2), (-8.6, 3.0), (-6.6, 3.6)], [.12, .36, .12]); cut = add([(-9.8, 3.1), (-10.2, 2.2)], .16); cut = add([(-8.6, 2.8), (-8.7, 1.8)], .16); cut = add([(-7.5, 3.1), (-7.2, 2.2)], .16)
    cut = add([(-11.2, 7.0), (-8.8, 7.9), (-6.8, 6.4)], [.1, .34, .1]); cut = add([(-6.8, -4.0), (-5.4, -3.9), (-3.4, -3.9)], [.1, .22, .16]); cut = add([(-6.6, -.5), (-5.4, -1.4)], [.1, .24])
    cut = np.minimum(cut, np.where(np.hypot(X + 10.4, Y + 2.8) < 2.2, abs((X + Y) % .85 - .42) - .13, 1e3))
    for i in range(23):                                        # rays of short cuts round the back
        a = math.radians(98 + 8 * i); q = (-1.5 + 17.6 * math.cos(a), 17.6 * math.sin(a)); l = 2.2 + 1.6 * (i % 2)
        if i < 23: cut = add([q, (q[0] - l * math.cos(a), q[1] - l * math.sin(a))], [.3, .07])
    cut = np.maximum(cut, face + .4)
    out = face.copy()
    def star(x, y, R, n=4, k=.36, rot=0):
        return blob(X, Y, [(x + (R if j % 2 == 0 else R * k) * math.cos(math.radians(90 + rot) + j * math.pi / n), y + (R if j % 2 == 0 else R * k) * math.sin(math.radians(90 + rot) + j * math.pi / n)) for j in range(2 * n)], False)
    for s_ in (star(8.2, 4.6, 5.2), star(3.0, -4.8, 2.6), star(12.6, -3.8, 2.2), star(3.2, 9.8, 2.0)): dark = np.minimum(dark, s_); out = np.minimum(out, s_ - .5)
    sky = blob(X, Y, [(2, 13), (8, 11.8), (13.6, 5.6), (14.6, -3.6), (10.6, -9), (2, -10.4), (-3, -6), (-2, 4)]); out = np.minimum(out, sky)
    for x0, y0 in ((6.6, -2.2), (9.6, -6.6), (12.4, 1.2), (5.6, 8.4), (.4, 3.6), (4.6, -7.6)): dark = np.minimum(dark, disc(X, Y, x0, y0, .38))
    return ink(X, Y, dark, cut, top=1.3, r=3), out - .85


@magnet("snail", 50, 42, ["cream", "teal"])
def snail(X, Y):
    x, y = X - 3, Y - .6; r, th = np.hypot(x, y) + 1e-6, np.arctan2(y, x); b, R, end = .15, 16.6, -2.45
    a = (th - end) % TAU - TAU; k = np.log(r / R) / b - a; n = np.ceil(k / TAU - 1e-9); u = k / TAU - (n - 1); turn_ = a + TAU * n
    shell = r - R * np.exp(b * a); width = r * (1 - math.exp(-b * TAU))
    foot = blob(X, Y, [(-21.6, -4.4), (-20.4, 1.2), (-16.6, 1.6), (-14.4, -3.4), (-11, -8), (0, -10.6), (12, -10.8), (19.4, -11.4), (23, -14), (18, -15.6), (0, -15.8), (-13, -15.6), (-18.6, -11.4)])
    st = np.minimum(stroke(X, Y, [(-19.6, .4), (-20.6, 5), (-22, 8.2)], [.7, .5, .45]), stroke(X, Y, [(-17.6, .8), (-17.2, 5.4), (-17.6, 9.2)], [.7, .5, .45])); st = np.minimum(st, np.minimum(disc(X, Y, -22, 8.4, 1.05), disc(X, Y, -17.6, 9.6, 1.05)))
    foot = np.minimum(foot, st); dark = np.minimum(shell, np.maximum(foot, -(shell - .5)))
    cut = np.where(shell < -.5, np.minimum(u, 1 - u) * width - .26, 1e3)
    f = (turn_ * 5.2) % 1; wide = np.interp(turn_, [-14, -6, 0], [.05, .16, .22]); band_ = np.where((u > .18) & (u < .82) & (shell < -.5) & (r > 2.4), (abs(f - .5 + .25 * (u - .5)) - wide * np.sin(np.pi * (u - .18) / .64) * .75) * r / 5.2, 1e3); cut = np.minimum(cut, band_)
    add = lambda p, w: np.minimum(cut, np.maximum(stroke(X, Y, p, w), np.maximum(foot + .3, -(shell - .5))))
    for i in range(16): cut = add([(-13.4 + 2.15 * i, -14.9 + .05 * i), (-12.6 + 2.1 * i, -13.4 + .1 * (i % 3))], [.24, .08])
    for q in ((-19.4, -4.6), (-17.6, -7.2), (-16.6, -3.6), (-15.4, -9.8), (-13.2, -7.8), (-13.6, -11.6)): cut = add([(q[0] - .5, q[1] + .1), (q[0] + .5, q[1] - .1)], [.12, .26])
    cut = add([(-21, -3.2), (-19.6, -3.6)], [.1, .2])
    return ink(X, Y, dark, cut, top=1.6, r=4), np.minimum(shell, foot) - .85


@magnet("lighthouse", 38, 52, ["cream", "red"])
def lighthouse(X, Y):
    w = np.interp(Y, [-14, 12], [5.4, 3.3]); tower = np.maximum(abs(X) - w, np.maximum(Y - 12, -14.6 - Y)); dark = np.full(X.shape, 1e3); out = tower.copy()
    spiral = np.maximum(abs(((Y + X * .55) % 8.2) - 4.1) - 2.05, tower + 0); dark = np.minimum(np.maximum(spiral, tower + .0), abs(tower + .2) - .22)
    gal = rrect(X, Y, 0, 12.6, 9.4, 1.3, .3); lamp = rrect(X, Y, 0, 15.6, 5.0, 4.6, .2); roof = blob(X, Y, [(-3.6, 17.8), (0, 21.6), (3.6, 17.8)], False); tip = np.minimum(rrect(X, Y, 0, 22.2, .8, 2.6, .2), disc(X, Y, 0, 23.4, .7))
    rail = np.minimum.reduce([rrect(X, Y, q, 14.0, .5, 1.9, .1) for q in (-4.3, -3.2, 3.2, 4.3)] + [rrect(X, Y, s * 3.7, 15.0, 1.9, .5, .1) for s in (1, -1)])
    dark = np.minimum.reduce([dark, gal, roof, tip, rail, abs(lamp + .2) - .24, np.maximum(abs(X) - .24, lamp)])
    door = np.minimum(rrect(X, Y, 0, -12.6, 2.6, 3.6, .1), disc(X, Y, 0, -10.8, 1.3)); dark = np.maximum(dark, -(door - .4)); dark = np.minimum(dark, door)
    for wx, wy in ((.6, -4.4), (-.4, 4.6)): q = rrect(X, Y, wx, wy, 1.5, 2.2, .7); dark = np.maximum(dark, -(q - .4)); dark = np.minimum(dark, q)
    rock = blob(X, Y, [(-15.4, -19), (-14, -15.4), (-9, -14.4), (-6.4, -13.2), (0, -14.4), (6.4, -13), (9.6, -14.8), (13.8, -16), (15.6, -19.4), (8, -21.6), (-7, -21.8)], False); dark = np.minimum(np.maximum(dark, -(rock - .35)), rock)
    beams = np.full(X.shape, 1e3)
    for s in (1, -1):
        for a in (16, 0, -16): beams = np.minimum(beams, stroke(X, Y, [(s * 6.2, 15.6 + 6 * math.sin(math.radians(a)) * .5), (s * 15.4, 15.6 + 14 * math.sin(math.radians(a)))], [.2, .5]))
    fan = np.minimum.reduce([blob(X, Y, [(s * 3, 14.4), (s * 16.6, 10.4), (s * 16.6, 20.8), (s * 3, 17)], False) for s in (1, -1)]); dark = np.minimum(dark, beams); cut = np.full(X.shape, 1e3)
    for p in ([(-12.6, -17.6), (-8, -16.6), (-3.6, -18.2)], [(-9, -20.2), (-3, -19.6), (2, -20.6)], [(1.4, -16.6), (5, -16), (9.4, -17.6)], [(5.4, -19.4), (9.6, -19), (13.2, -19.4)], [(-5.6, -15.2), (-3.6, -15.8)]): cut = np.minimum(cut, stroke(X, Y, p, [.08, .3, .08][: len(p)]))
    return ink(X, Y, dark, cut, top=1.2, r=2.4), np.minimum.reduce([out, gal, lamp, roof, tip, rail, rock, fan]) - .85


# --- two colours, tiny things -------------------------------------------------------

@tiny("boombox", 50, 34)
def boombox(c):
    X, Y = c.X, c.Y; b = c.rect(0, -3, 47, 23, 2); c.dark(np.maximum(np.minimum(abs(c.rect(0, 10, 32, 8, 2) + .9) - .9, 1e3), -b + .1), .5, .9, .5); c.dark(b, .8, .8, .3); c.rim(b + 1.0, .17)
    for s in (1, -1):
        x0 = s * 14.8; r = np.hypot(X - x0, Y + 5); c.light(r - 7.0); c.dark(r - 6.5, .9, body=False); c.light(abs(r - 5.4) - .2); th = np.arctan2(Y + 5, X - x0)
        c.dark(r - 5.0, .3, body=False); c.light(np.where((r < 4.8) & (r > 1.9), np.hypot((r % .9) - .45, ((th * np.round(TAU * (np.floor(r / .9) * .9 + .45) / .95) / TAU) % 1 - .5) * .95) - .24, 1e3)); c.dark(r - 1.7, .6, 1.5, .8, False)
        for a in range(4): c.light(c.disc(x0 + 6.0 * math.cos(a * TAU / 4 + .785), -5 + 6.0 * math.sin(a * TAU / 4 + .785), .28))
    d = c.rect(0, -6.6, 13.4, 9.4, .8); c.light(d); c.dark(d + .45, .7, body=False); w = c.rect(0, -6.2, 9.6, 4.6, .6); c.light(w)
    for s in (1, -1): r = np.hypot(X - s * 2.6, Y + 6.2); c.dark(r - 1.5, .5, body=False); c.light(np.where(r < 1.0, np.cos(3 * np.arctan2(Y + 6.2, X - s * 2.6)) * .4 - .1 + r * 0, 1e3))
    for i in range(6): c.light(c.rect(-5 + 2 * i, -10.1, 1.4, .8, .1), .1)
    t = c.rect(0, 5.0, 28, 3.4, .4); c.light(t)
    for i in range(27): c.dark(c.rect(-12.6 + .97 * i, 5.4 + .25 * (i % 5 == 0), .24, 1.0 + .5 * (i % 5 == 0), .02), .4, body=False)
    c.dark(c.rect(5.2, 5.0, .5, 3.0, .1), .9, body=False); c.dark(c.rect(0, 3.95, 26.4, .26, .02), .4, body=False)
    for x0 in (-19.4, -16.6, 16.6, 19.4): c.light(c.disc(x0, 5, 1.15)); c.dark(c.disc(x0, 5, .85), 1.2, body=False); c.cut([(x0, 5.1), (x0 + .3, 5.7)], .13)
    for i in range(5): c.dark(c.rect(-6 + 3 * i, 8.9, 2.0, 1.2, .2), .7)
    return c.dark(np.maximum(stroke(X, Y, [(20.4, 8), (13, 15.4)], .42), -b), .6)


@tiny("record-player", 46, 38)
def record_player(c):
    X, Y = c.X, c.Y; b = c.rect(0, 0, 43, 34, 2); c.light(b, -.25, True); c.dark(abs(b + .7) - .7, .7); c.pen([(-20, -13), (20, -13)], .16, .4)
    r = np.hypot(X + 6, Y - .8); c.dark(r - 14.2, .5, body=False); c.light(abs(r - 13.6) - .16)
    c.H = np.where(r < 13.3, SW + .75 + .1 * np.sin(r * TAU / .62), c.H)
    for q in (11.4, 8.9, 6.9): c.H = np.where(abs(r - q) < .2, SW + .45, c.H)
    a = np.degrees(np.arctan2(Y - .8, X + 6)); shine = np.where((r > 5.8) & (r < 13) & ((abs(a - 58) < 3.6 * (r / 13)) | (abs(a + 122) < 3.6 * (r / 13))), np.abs((r % .62) - .31) - .12, 1e3); c.light(shine)
    c.light(r - 4.7); c.dark(abs(r - 4.0) - .16, .4, body=False); c.dark(c.disc(-6, .8, .55), 1.4, body=False); c.pen([(-8.2, 2.8), (-3.8, 2.8)], .16, .4); c.pen([(-8, -1.2), (-4, -1.2)], .16, .4); c.pen([(-7.2, -2.1), (-4.8, -2.1)], .14, .4)
    c.dark(c.disc(15, 11.2, 3.4), .5, body=False); c.rim(c.disc(15, 11.2, 2.7), .16); c.dark(c.disc(15, 11.2, 1.6), 1.4, 1.2, .5, False)
    arm = stroke(X, Y, [(15, 14.4), (15, 6), (13.6, -4), (7.4, -9.4)], [.75, .55, .5, .5]); c.light(arm - .4, -.25); c.dark(arm, 1.35, body=False); c.light(stroke(X, Y, [(8.8, -7.9), (5.4, -10.9)], 1.25)); c.dark(stroke(X, Y, [(8.4, -8.4), (5.8, -10.6)], .95, False), 1.5, body=False)
    for x0, q in ((17.4, 1.5), (13, 1.1)): c.dark(c.disc(x0, -9.4, q), .9, body=False); c.cut([(x0, -9.4), (x0 + .2, -9.4 + q - .2)], .15)
    for i in range(6): c.pen([(-17.6 + 1.1 * i, -14.6), (-17.6 + 1.1 * i, -14.0)], .2, .4)
    return c


@tiny("handheld-game", 54, 32, ("cream", "purple"))
def handheld(c):
    X, Y = c.X, c.Y; b = np.minimum(c.rect(0, 0, 50, 21, 8), c.rect(0, 0, 27, 25, 2)); c.dark(b, .8, 1.4, .6); c.rim(b + 1.0, .17)
    c.dark(c.rect(0, .4, 24.6, 19.6, 1.2), 1.1, body=False); c.rim(c.rect(0, .4, 24.0, 19.0, 1.0), .16); s = c.rect(0, .9, 19.6, 14.4, .4); c.light(s)
    g = lambda i, j: c.rect(-9.0 + 1.2 * i, -5.6 + 1.2 * j, 1.24, 1.24, .02)                       # a little rocket landing on a moon
    for i, h in enumerate((1, 1, 2, 2, 1, 1, 1, 1, 1, 2, 3, 3, 2, 1, 1, 1)):
        for j in range(h): c.dark(g(i, j), .4, body=False)
    for i, j in ((6, 4), (5, 4), (7, 4), (5, 5), (6, 6), (7, 5), (7, 6), (5, 6), (6, 7), (6, 8), (4, 3), (8, 3), (6, 2)): c.dark(g(i, j), .5, body=False)
    for i, j in ((1, 9), (12, 10), (10, 7), (2, 6), (14, 8), (9, 10)): c.dark(c.rect(-9.0 + 1.2 * i, -5.6 + 1.2 * j, .55, .55, .02), .4, body=False)
    for a in range(4): x0, y0 = -18.7 + 2.9 * math.cos(a * TAU / 4), 2.2 + 2.9 * math.sin(a * TAU / 4); c.light(c.disc(x0, y0, 1.6)); c.dark(c.disc(x0, y0, 1.25), 1.2, body=False)
    for a in range(3): x0, y0 = 18.7 + 2.9 * math.cos(a * TAU / 3 + .5), 1.6 + 2.9 * math.sin(a * TAU / 3 + .5); c.light(c.disc(x0, y0, 1.75)); c.dark(c.disc(x0, y0, 1.4), 1.2, 1.2, .5, False)
    for q in (-1, 1):
        for i in range(4): c.light(c.rect(q * (15.8 + 1.5 * i), -6.2, .6, 2.2, .3))
    return c


@tiny("typewriter", 48, 42)
def typewriter(c):
    X, Y = c.X, c.Y; c.light(c.rect(0, 13.6, 25, 14, .4), -.25, True); c.dark(abs(c.rect(0, 13.6, 25, 14, .4) + .2) - .22, .4, body=False)
    for i, w in enumerate((17, 19, 14, 18)): c.pen([(-9.6, 18.2 - 2.0 * i), (-9.6 + w, 18.2 - 2.0 * i)], .17, .4)
    c.dark(c.rect(0, 6.4, 39, 5.2, 1.2), .8, 2, .9); c.dark(c.rect(-20.8, 6.4, 3.0, 6.4, .5), .7); c.dark(c.rect(20.8, 6.4, 3.0, 6.4, .5), .7); c.dark(stroke(X, Y, [(-20.6, 9), (-22, 13.4)], [.5, .8]), .6)
    for s in (1, -1):
        for i in range(5): c.cut([(s * 20.8 - 1.2, 4.2 + 1.1 * i), (s * 20.8 + 1.2, 4.2 + 1.1 * i)], .14)
    c.cut([(-18, 4.9), (18, 4.9)], .2); b = c.poly([(-17.4, 4.2), (17.4, 4.2), (20.6, -8), (21.6, -18.4), (-21.6, -18.4), (-20.6, -8)]); c.dark(b - .6, .9, 1, .3)
    f = np.maximum(np.hypot(X, Y - 4.6) - 7.2, Y - 3.6); c.light(f)
    for i in range(13): a = math.radians(192 + 13 * i); c.pen([(1.6 * math.cos(a), 4.2 + 1.6 * math.sin(a)), (6.9 * math.cos(a), 4.2 + 6.9 * math.sin(a))], .2, .4)
    for s in (1, -1): c.rim(c.disc(s * 12.4, .6, 2.6), .2); c.light(c.disc(s * 12.4, .6, .8))
    k = c.poly([(-17.4, -5.2), (17.4, -5.2), (19.2, -16.6), (-19.2, -16.6)]); c.light(k)
    for j, n in enumerate((10, 9, 8)):
        for i in range(n): x0 = (i - (n - 1) / 2) * 3.35 + (.4, .2, -.4)[j]; y0 = -7.1 - 3.15 * j; c.dark(c.disc(x0, y0, 1.32), 1.0, body=False); c.rim(c.disc(x0, y0, .85), .13, .55)
    c.dark(c.rect(0, -15.5, 17, 1.4, .7), 1.0, body=False); return c


@tiny("camper-van", 50, 34, ("cream", "teal"))
def camper(c):
    X, Y = c.X, c.Y; b = c.poly([(-23, -9.4), (-23, -2.4), (-21.6, 1.6), (-19.4, 9.4), (-16.6, 11.6), (18, 11.6), (21.6, 9.6), (22.6, 1), (22.6, -9.4)]) - .5; c.light(b, .0, True)
    c.H = np.where(b < 0, SW - .2, c.H); low = np.maximum(b, Y - .2 - 2.6 * np.clip((-14 - X) / 8, 0, 1) * -1.6); c.dark(low, .9, 1, .3); c.dark(abs(b + .35) - .35, .7); c.dark(np.maximum(b, 9.7 - Y), .9)
    for x0, w in ((-9.6, 7.6), (-.4, 8.6), (9.4, 8.6), (18.2, 5.6)): d = c.rect(x0, 5.2, w, 5.4, 1.0); c.dark(d, .7, body=False); c.light(d + .55)
    d = c.poly([(-20.6, 2.2), (-18.6, 7.9), (-15.2, 7.9), (-15.2, 2.2)]); c.dark(d - .5, .7, body=False); c.light(d + .05)
    for x0 in (-.4, 9.4, 18.2):                                # curtains
        for q in (-1, 1): c.pen([(x0 + q * 2.6, 7.5), (x0 + q * 2.0, 5.4), (x0 + q * 2.8, 3.1)], .18, .4)
    c.cut([(-22.4, -1.2), (22, -1.2)], .22); 
    for x0 in (-5.2, 4.4, 14.0): c.cut([(x0, 1.6), (x0, -8.4)], .15)
    for x0 in (-6.8, 5.8): c.cut([(x0 - .8, -3), (x0 + .8, -3)], .2)
    c.light(c.disc(-21.4, -3.6, 1.1)); c.light(c.rect(21.9, -3.4, .9, 2.6, .2))
    for x0 in (-13.6, 13.6): r = np.hypot(X - x0, Y + 10.2); c.light(r - 5.0); c.dark(r - 4.4, 1.1); c.light(abs(r - 2.7) - .22); c.light(r - .7); c.body(r - 4.4)
    rack = np.minimum.reduce([c.rect(4, 14.2, 24, .7, .1)] + [c.rect(-6.5 + 5.2 * i, 13.1, .7, 2.4, .1) for i in range(5)]); c.dark(rack, .5)
    s = c.poly([(-9.6, 15.5), (-7, 16.7), (12, 16.5), (17.6, 15.4), (12, 14.5), (-7, 14.4)], True); c.dark(s, .8, .8, .3); c.cut([(-8.6, 15.5), (16, 15.5)], .16); return c


@tiny("ramen-bowl", 44, 42, ("cream", "red"))
def ramen(c):
    X, Y = c.X, c.Y; b = np.maximum(np.hypot(X / 19.4, (Y - 1) / 17.4) * 17.4 - 17.4, Y - 1.2); foot = c.rect(0, -16.6, 14, 3.0, .5); c.dark(foot, .6); c.dark(b, .9, 4, .7)
    z = np.maximum(b + .8, abs(Y + 3.4) - 1.75); c.light(abs(abs(Y + 3.4) - 2.35) - .18 + 0 * X + 1e3 * (b > -.5))
    for i in range(-6, 7): x0 = i * 3.0; p = [(x0 - 1.1, -4.6), (x0 - 1.1, -2.2), (x0 + .9, -2.2), (x0 + .9, -3.7), (x0 - .15, -3.7), (x0 - .15, -3.1)]; c.H = np.where((stroke(X, Y, p, .2, False) < 0) & (b < -.9), SW - .25, c.H)
    top = np.maximum(np.hypot(X / 18.6, (Y - 1.2) / 6.4) * 6.4 - 6.4, 1.2 - Y); c.light(top, -.25, True); c.dark(abs(np.hypot(X / 18.6, (Y - 1.2) / 6.4) * 6.4 - 6.4) - .22 + 1e3 * (Y < 1.2), .4, body=False)
    for i in range(7): c.dark(np.maximum(stroke(X, Y, [(-15.4 + i * 1.5, 2.0), (-12 + 1.9 * i, 4.4 + .3 * math.sin(i)), (-6 + 1.6 * i, 3.0), (1 + 1.2 * i, 5.2), (8 + i, 2.4)], .17), top + .6), .4, body=False)
    e = c.disc(-6.6, 5.4, 4.0, 3.0, 8); c.light(e - .4, -.25, True); c.dark(abs(e) - .24, .6, body=False); c.dark(c.disc(-6.4, 5.3, 2.0, 1.5, 8), .6, 1.4, .5, False)
    n = c.poly([(3.0, 2.8), (3.8, 11.6), (10.4, 12.2), (11, 3.0)]); c.dark(n, .7); 
    for i in range(4): c.H = np.where(stroke(X, Y, [(4.4, 4.4 + 2 * i), (7, 5.0 + 2 * i), (9.8, 4.6 + 2 * i)], .13) < 0, SW + .35, c.H)
    nar = c.disc(.6, 4.6, 2.9, 2.4); c.light(nar - .5, -.25, True); c.dark(abs(nar + .1) - .22, .6, body=False); sp = [(.6 + .3 * q * math.cos(q * 1.1), 4.6 + .25 * q * math.sin(q * 1.1)) for q in np.arange(.4, 5.6, .5)]; c.pen(sp, .25)
    for k in (0, 1): ch = stroke(X, Y, [(7.6 + 2.2 * k, 5), (17.4 + 2.2 * k, 18.8)], .62, False); c.light(np.maximum(ch - .3, 3 - Y)); c.dark(np.maximum(ch, 3.4 - Y), 1.0)
    for x0 in (-12.4, -7, -1.8): c.dark(stroke(X, Y, [(x0, 11.2), (x0 - 1.1, 13.4), (x0 + .7, 15.6), (x0 - .4, 18)], [.12, .42, .42, .12]), .4); c.body(stroke(X, Y, [(x0, 8), (x0 - 1.1, 13.4), (x0 + .7, 15.6), (x0 - .4, 18)], 1.2))
    return c.halo(.7)


@tiny("pickle-jar", 32, 46, ("cream", "pine"))
def pickle_jar(c):
    X, Y = c.X, c.Y; lid = c.rect(0, 18, 21, 5.6, .8); jar = np.minimum(c.rect(0, -3.8, 27, 34.4, 5), c.rect(0, 14.2, 19, 4, .5)); c.light(jar, -.25, True); c.dark(abs(jar + .4) - .4, .6)
    for x0, y0, a, l in ((-8, 3.4, 82, 7.4), (-2.6, 5.2, 96, 7.2), (3.2, 3.8, 86, 7.6), (8.4, 4.4, 95, 7.0), (-8.4, -14, 94, 4.8), (-2.8, -14.6, 84, 4.6), (3.0, -14.2, 97, 4.6), (8.4, -14.4, 86, 4.6)):
        t = math.radians(a); p = [(x0 - l * math.cos(t), y0 - l * math.sin(t)), (x0 + .5, y0), (x0 + l * math.cos(t), y0 + l * math.sin(t))]; k = np.maximum(np.maximum(stroke(X, Y, p, [1.7, 2.35, 1.6]), jar + 1.3), Y - 11.6); c.dark(k, .5, 2, .7, False)
        for i in range(7): f = -.8 + 1.6 * i / 6; s = (-1) ** i * .9; c.light(c.disc(x0 + f * l * math.cos(t) + s, y0 + f * l * math.sin(t), .27))
    lab = c.rect(0, -6.2, 24.8, 9.6, .4); c.light(lab, -.2); c.dark(abs(lab + .55) - .17, .4, body=False); c.dark(abs(lab + 0) - .2, .7, body=False); c.dark(words(X, Y, "DILL", 4.2, 0, -5.4, "Chewy-Regular"), .6, body=False); c.dark(words(X, Y, "extra crunchy", 1.35, 0, -9.0), .5, body=False)
    c.dark(lid, 1.0, .8, .3)
    for i in range(17): c.H = np.where(c.rect(-9.6 + 1.2 * i, 17.4, .32, 3.4, .1) < 0, SW + .6, c.H)
    return c.rim(c.rect(0, 14.9, 23, .3, .02), .12)


@tiny("popcorn", 34, 48, ("cream", "red"))
def popcorn(c):
    X, Y = c.X, c.Y; t = np.clip((Y + 20) / 26, 0, 1); w = 8.8 + 4.6 * t; b = np.maximum(abs(X) - w, np.maximum(-20.6 - Y, Y - 5 - .0 * X)); c.light(b, -.25, True); st = np.maximum(abs(((X / w) * 3.5) % 2 - 1) - .5, b); c.dark(np.where(st < 0, np.maximum(b, -1), 1e3), .8, 1, .2, False); c.dark(abs(b + .25) - .27, .8)
    lab = c.disc(0, -8, 7.4, 4.4); c.light(lab); c.dark(abs(lab + .3) - .25, .7, body=False); c.dark(words(X, Y, "POP", 3.6, 0, -8, "Chewy-Regular"), .7, body=False)
    pts = [(-10.4, 7.4, 3.0), (-5.6, 8.4, 3.2), (-.4, 7.6, 3.1), (5.2, 8.6, 3.2), (10.4, 7.2, 3.0), (-8.2, 12.2, 2.9), (-2.8, 12.8, 3.1), (2.8, 13.2, 3.0), (8.0, 12.0, 2.9), (-4.8, 16.8, 2.7), (.4, 17.6, 2.9), (5.4, 16.6, 2.6)]
    for i, (x0, y0, q) in sorted(enumerate(pts), key=lambda e: -e[1][1]):
        k = np.full(X.shape, 1e3)
        for j in range(4): a = i * 1.9 + j * TAU / 4 + .3 * math.sin(i * j); k = np.minimum(k, disc(X, Y, x0 + q * .48 * math.cos(a), y0 + q * .48 * math.sin(a), q * (.52 + .07 * math.sin(i + 2 * j))))
        c.light(k - .3, -.25, True); c.dark(abs(k) - .26, .5, body=False)
        a = i * 1.9 + .8; c.pen([(x0 + .2 * math.cos(a), y0 + .2 * math.sin(a)), (x0 + q * .45 * math.cos(a), y0 + q * .45 * math.sin(a))], [.3, .1], .4); c.pen([(x0, y0), (x0 + q * .4 * math.cos(a + 2.2), y0 + q * .4 * math.sin(a + 2.2))], [.3, .1], .4)
    lip = np.maximum(abs(Y - 4.4 - .5 * np.cos(X * TAU / 3.84)) - 1.1, abs(X) - 13.6); c.light(lip - .2); c.dark(lip, 1.0); return c


@tiny("toaster", 44, 38, ("cream", "red"))
def toaster(c):
    X, Y = c.X, c.Y
    for x0, y0 in ((-7.4, 9.6), (7.4, 11)):
        s = np.minimum(c.rect(x0, y0 - 3, 11.4, 10, .8), c.rect(x0, y0 + 2.6, 13.0, 5.6, 2.7)); c.light(s, -.25, True); c.dark(abs(s + .45) - .45, .6)
        for i in range(9): c.dark(c.disc(x0 - 4 + 8.1 * ((i * .618) % 1), y0 - 2.6 + 6.4 * ((i * .414 + .3 * math.sin(i * i)) % 1), .26 + .1 * (i % 3 == 0)), .4, body=False)
    x0, y0 = 7.4, 11.4                                         # one slice is pleased with itself
    c.light(c.disc(x0, y0 - .2, 4.0, 2.6))
    for s in (1, -1): c.dark(c.disc(x0 + s * 2.0, y0 + .5, .55), .6, body=False)
    c.pen([(x0 - 1.0, y0 - .7), (x0, y0 - 1.4), (x0 + 1.0, y0 - .7)], .24)
    b = c.poly([(-17.6, 2.4), (-18.8, -12.6), (18.8, -12.6), (17.6, 2.4)]) - 2.2; c.dark(b, .9, 3, .8); c.H = np.where(abs(b + 1.6) < .2, SW + 1.0, c.H)
    c.dark(c.rect(-13, -16, 5, 2.6, .4), .5); c.dark(c.rect(13, -16, 5, 2.6, .4), .5); c.dark(c.rect(21.0, -1.6, 2.6, 2.6, .5), 1.2)
    p = c.disc(-9.8, -6.4, 3.4); c.light(p); c.dark(p + .5, 1.4, 2, .4, False); c.cut([(-9.8, -6.2), (-8.4, -4.2)], .22)
    for i in range(7): a = math.radians(210 - 40 * i); c.cut([(-9.8 + 4.2 * math.cos(a), -6.4 + 4.2 * math.sin(a)), (-9.8 + 4.9 * math.cos(a), -6.4 + 4.9 * math.sin(a))], .16)
    for i in range(3): c.light(c.rect(4.6, -4.2 - 2.4 * i, 15, .7, .35))
    return c


@tiny("old-tv", 44, 46, ("cream", "wood"))
def old_tv(c):
    X, Y = c.X, c.Y
    for s in (1, -1): c.dark(stroke(X, Y, [(s * 1.2, 13), (s * 9.6 - .8 * (s > 0), 21)], [.6, .5]), .5); c.dark(c.disc(s * 9.6 - .8 * (s > 0), 21, .95), .7)
    c.dark(np.maximum(c.disc(0, 11.8, 4.2), 11 - Y), .6)
    for s in (1, -1): c.dark(stroke(X, Y, [(s * 11.6, -13), (s * 14.2, -20.6)], [1.2, .8]), .6)
    b = c.rect(0, -1.2, 41, 26, 3); c.dark(b, .9, 1.4, .5); grain = np.sin((Y + .8 * np.sin(X * .23) + .3 * np.sin(X * .7)) * 5.4); c.H = np.where((b < -1.6) & (grain > .72), SW + 1.05, c.H)
    s = c.poly([(-17.6, 8.6), (-4.6, 9.4), (8.2, 8.6), (9, -1.2), (8.2, -11), (-4.6, -11.8), (-17.6, -11), (-18.4, -1.2)], True); c.light(s - .5); c.dark(abs(s) - .4, 1.3, body=False)
    u, v = X + 4.6, Y + 1.2                                     # what's on: a cowboy sunset
    c.dark(np.maximum(np.maximum(np.hypot(u - 2, v + 3) - 5.4, -3 - v), s + .7), .5, body=False)
    for i in range(3): c.light(np.maximum(abs(v + 1.9 - 1.35 * i) - .22, np.hypot(u - 2, v + 3) - 6))
    c.pen([(-16.6, -4.3), (-10, -4.0), (-2, -4.4), (7.6, -4.2)], .22, .5)
    ca = np.minimum.reduce([stroke(X, Y, [(-13.2, -8.6), (-13.2, 2.4)], 1.05, False), stroke(X, Y, [(-13.2, -3.6), (-10.2, -3.4), (-10.2, .4)], .7, False), stroke(X, Y, [(-13.2, -2), (-15.9, -1.8), (-15.9, 1.2)], .65, False)]); c.light(np.maximum(ca - .4, s + .6)); c.dark(np.maximum(ca, s + .6), .8, body=False)
    for p in ([(-8, -7), (-5, -7.1)], [(-2, -8.4), (2.4, -8.5)], [(3, -6.4), (6, -6.5)]): c.pen(p, [.24, .1], .4)
    pan = c.rect(14.9, -1.2, 8.4, 20.6, .8); c.light(abs(pan) - .18)
    for y0 in (5.4, -.4): c.light(c.disc(14.9, y0, 2.35)); c.dark(c.disc(14.9, y0, 1.95), 1.4, 1.5, .4, False); c.cut([(14.9, y0 + .1), (15.5, y0 + 1.5)], .18)
    for i in range(5): c.light(c.rect(14.9, -4.8 - 1.25 * i, 5.8, .5, .2))
    return c


@tiny("arcade-cabinet", 30, 54, ("cream", "navy"))
def arcade(c):
    X, Y = c.X, c.Y; b = c.poly([(-12.4, 24), (12.4, 24), (12.4, 15.4), (11, 13.6), (11, 1.6), (13, -2.6), (13, -5.6), (11.6, -7.6), (11.6, -24.6), (-11.6, -24.6), (-11.6, -7.6), (-13, -5.6), (-13, -2.6), (-11, 1.6), (-11, 13.6), (-12.4, 15.4)]) - .4; c.dark(b, .9, .7, .3)
    m = c.rect(0, 19.7, 21.6, 6.0, .4); c.light(m); c.dark(words(X, Y, "INSERT COIN", 1.75, 0, 21.0, "PressStart2P-Regular"), .5, body=False)
    alien = [".....#.....", "....###....", "..#######..", ".#########.", "##..###..##", "###########", ".#.#.#.#.#.", "#..#...#..#"]
    def spr(x0, y0, q, rows=alien):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch == "#": c.dark(c.rect(x0 + (i - 5) * q, y0 - j * q, q * 1.04, q * 1.04, .01), .5, body=False)
    for i in range(7): c.dark(c.rect(-8.4 + 2.8 * i, 18.0, 1.5, .75, .1), .4, body=False)
    s = c.rect(0, 7.8, 18.4, 13.0, .6); c.light(s); spr(-4.4, 13.0, .52); spr(4.4, 13.0, .52); spr(0, 7.9, .52)
    c.dark(np.minimum(c.rect(1.4, 2.9, 3.4, .9, .1), c.rect(1.4, 3.6, .9, .9, .1)), .5, body=False); c.dark(c.rect(1.4, 5.0, .4, .9, .05), .5, body=False)
    for q in (-6.6, 7): c.dark(c.rect(q, 4.2, 2.6, 1.3, .3), .4, body=False)
    p = c.poly([(-10.8, .6), (10.8, .6), (12.4, -4.0), (-12.4, -4.0)]); c.light(p); c.dark(c.disc(-6, -1.8, 1.7), .5, body=False); c.dark(c.disc(-6, -1.6, 1.0), 1.7, 1, .5, False)
    for x0, y0 in ((2, -2.2), (5, -1.4), (8, -1.4)): c.dark(c.disc(x0, y0, 1.1), .9, .8, .4, False)
    d = c.rect(0, -15.4, 16, 12.6, .5); c.rim(d, .2)
    for x0 in (-3.4, 3.4): q = c.rect(x0, -13.6, 4.4, 5.6, .4); c.light(q); c.dark(q + .5, .8, body=False); c.light(c.rect(x0, -12.8, .5, 2.4, .1)); c.light(c.rect(x0, -15.4, 2.0, .7, .1))
    return c


@tiny("rotary-phone", 48, 40, ("cream", "red"))
def phone(c):
    X, Y = c.X, c.Y; b = c.poly([(-8.8, 9.6), (8.8, 9.6), (12.4, 2), (19.4, -12), (20, -17), (-20, -17), (-19.4, -12), (-12.4, 2)]) - .8; c.dark(b, .7, 4, 1.1)
    for s in (1, -1): c.dark(c.rect(s * 6.6, 11.4, 2.6, 5, .5), .8)
    h = stroke(X, Y, [(-18.6, 8.8), (-13.4, 14.6), (0, 16.2), (13.4, 14.6), (18.6, 8.8)], [3.5, 2.4, 2.0, 2.4, 3.5]); c.light(h - .4); c.dark(h, 1.0, 2.2, 1.2)
    for s in (1, -1): c.cut([(s * 15.0, 9.2), (s * 17.2, 11.8), (s * 20.6, 11.6)], [.12, .24, .12])
    r = np.hypot(X, Y + 5.6); c.light(r - 9.4); c.dark(r - 8.9, 1.4, body=False)
    for i in range(10): a = math.radians(60 + 29 * i); x0, y0 = 6.4 * math.cos(a), -5.6 + 6.4 * math.sin(a); c.light(c.disc(x0, y0, 1.42)); c.dark(words(X, Y, "1234567890"[i], 1.25, x0, y0), .4, body=False)
    c.light(r - 3.5); c.dark(abs(r - 3.0) - .17, .5, body=False); hx = c.poly([(0, -3.9), (1.7, -5.0), (1.1, -7.2), (-1.1, -7.2), (-1.7, -5.0)]) if False else words(X, Y, "604", 1.5, 0, -5.6); c.dark(hx, .5, body=False)
    c.dark(stroke(X, Y, [(5.2, -11.4), (7.6, -13.4)], [.5, .75]), 1.9, body=False); c.cut([(-17, -14.9), (0, -15.6), (17, -14.9)], .18); return c


M.HEX.update(wood="#7A5236", leaf="#3E6B45", honey="#E8B23A", yellow="#F0B92D", brown="#4A2F20", teal="#1F6F73", purple="#4B3A78")
ORDER2 = ["scallop-shell", "starfish", "stag-beetle", "pinecone", "monstera-leaf", "feather", "bee", "sunflower", "great-wave", "crescent-moon", "snail", "lighthouse",
          "boombox", "record-player", "handheld-game", "typewriter", "camper-van", "ramen-bowl", "pickle-jar", "popcorn", "toaster", "old-tv", "arcade-cabinet", "rotary-phone"]
