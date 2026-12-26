"""Small fridge magnets for a 0.2 mm nozzle, drawn as height maps and cut like a carving.

Each design returns (height, outline): height in mm over the grid, and a signed distance that is
negative inside the piece. Two-colour pieces change filament at Z = SWAP + LIFT: anything carved below it
shows the light base. A 6 x 3 mm disc magnet goes in the back
(the size in Tom's tree magnets), so the finished piece stands LIFT mm higher than it is drawn.
"""
from organizers import *
import contourpy
from scipy.ndimage import binary_opening, distance_transform_edt, gaussian_filter

SWAP = 3.0                          # colour change
ROOF = 2.7                          # nothing over the magnet is lower than this
MAG_R, MAG_H = 5.15, 2.2            # 10 x 2 disc magnet of the U1 pieces in quads.py and relief.py
DISC_R, DISC_H, LIFT = 3.15, 3.2, 1.  # 6 x 3 disc magnet of the pieces here, glued in
PITCH_XY = .1
CUT = .4                            # the name on the back is engraved this deep
NAMES = {"ammonite": "Ammonite", "trilobite": "Trilobite", "sand-dollar": "Sand dollar", "fern-fossil": "Fern fossil", "salmon": "Salmon", "moth": "Moth", "mushrooms": "Mushrooms",
         "mountain": "Mountain", "mix-tape": "Mix tape", "sardines": "Sardines", "instant-camera": "Instant camera", "moka-pot": "Moka pot", "scallop-shell": "Scallop shell", "starfish": "Sea star",
         "stag-beetle": "Stag beetle", "pinecone": "Pine cone", "monstera-leaf": "Monstera leaf", "feather": "Feather", "bee": "Honey bee", "sunflower": "Sunflower", "great-wave": "Wave",
         "crescent-moon": "Crescent moon", "snail": "Garden snail", "lighthouse": "Light house", "ramen-bowl": "Ramen", "pickle-jar": "Dill pickles", "popcorn": "Popcorn", "toaster": "Toaster",
         "boombox": "Boombox", "record-player": "Record player", "handheld-game": "Handheld game", "typewriter": "Typewriter", "old-tv": "Television", "arcade-cabinet": "Arcade cabinet",
         "rotary-phone": "Rotary phone", "camper-van": "Camper van", "cat-loaf": "Cat loaf", "cat-stretch": "Cat", "cat-box": "Box cat", "cat-moon-window": "Moonlit cat"}   # charts say what they are on the front
rng = np.random.default_rng(7)
MAGNETS = {}


def grid(w, h):
    xs, ys = np.arange(-w / 2, w / 2 + 1e-6, PITCH_XY), np.arange(-h / 2, h / 2 + 1e-6, PITCH_XY)
    return np.meshgrid(xs, ys)


def spline(pts, closed=False, n=10):
    p = np.array(pts, float); k = len(p); res = []
    at = (lambda i: p[i % k]) if closed else (lambda i: p[min(max(i, 0), k - 1)])
    for i in range(k if closed else k - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        for t in np.arange(n) / n:
            res.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: res.append(p[-1])
    return np.array(res)


def stroke(X, Y, pts, r, smooth=True):
    """Distance to a brush stroke. pts is a list of (x, y); r one radius per point, or one for all."""
    p = np.array(pts, float); r = np.broadcast_to(np.asarray(r, float), len(p))
    if smooth and len(p) > 2:
        q = spline(np.column_stack([p, r])); p, r = q[:, :2], np.maximum(q[:, 2], .02)
    D = np.full(X.shape, 1e3)
    m = r.max() + 6
    near = (X > p[:, 0].min() - m) & (X < p[:, 0].max() + m) & (Y > p[:, 1].min() - m) & (Y < p[:, 1].max() + m)   # X and Y may be turned or mirrored
    x, y = X[near], Y[near]
    d = np.full(x.shape, 1e3)
    for a, b, ra, rb in zip(p[:-1], p[1:], r[:-1], r[1:]):
        e = b - a; t = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e + 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(x - a[0] - t * e[0], y - a[1] - t * e[1]) - ra - (rb - ra) * t)
    D[near] = d
    return D


def blob(X, Y, pts, smooth=True):
    """Signed distance to a closed shape."""
    p = spline(pts, True) if smooth else np.array(pts, float)
    d, inside = np.full(X.shape, 1e3), np.zeros(X.shape, bool)
    for a, b in zip(p, np.roll(p, -1, 0)):
        e = b - a; t = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1]) / (e @ e + 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(X - a[0] - t * e[0], Y - a[1] - t * e[1]))
        if abs(e[1]) > 1e-9: inside ^= ((a[1] > Y) != (b[1] > Y)) & (X < e[0] * (Y - a[1]) / e[1] + a[0])
    return np.where(inside, -d, d)


def disc(X, Y, x, y, a, b=None, rot=0):
    b = b or a; c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    u, v = (X - x) * c + (Y - y) * s, -(X - x) * s + (Y - y) * c
    k = np.hypot(u / a, v / b)
    return (k - 1) * min(a, b) if a != b else np.hypot(u, v) - a


def rrect(X, Y, x, y, w, h, r=0.):
    qx, qy = abs(X - x) - w / 2 + r, abs(Y - y) - h / 2 + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def puff(d, r, h):
    """A rounded top: h high once it is r in from the edge."""
    t = np.clip(-d / r, 0, 1)
    return h * np.sqrt(1 - (1 - t) ** 2)


def groove(d, w, depth):
    """How much a V tool takes away along a line of half width w."""
    return depth * np.clip((w - d) / w, 0, 1) ** .7


def words(X, Y, s, size, x=0, y=0, font="Poppins-Bold", rot=0):
    d = np.full(X.shape, 1e3); inside = np.zeros(X.shape, bool)
    for p in text(s, size, font).rotate(rot).translate([x, y]).to_polygons():
        p = np.asarray(p); near = (X > p[:, 0].min() - 2) & (X < p[:, 0].max() + 2) & (Y > p[:, 1].min() - 2) & (Y < p[:, 1].max() + 2)
        q = blob(X[near], Y[near], p, False); inside[near] ^= q < 0; d[near] = np.minimum(d[near], abs(q))
    return np.where(inside, -d, d)


def ink(X, Y, dark, cuts=None, top=1.0, r=1.6, chatter=True):
    """A block print: dark areas stand over the swap, cuts go down to the light base with tool marks in it."""
    d = dark if cuts is None else np.maximum(dark, -cuts)
    H = SWAP + .45 + puff(d, r, top - .45)
    low = np.full(X.shape, SWAP - .2)
    if chatter: low += .14 * np.sin((X * .5 + Y * .87) * 5 + 1.2 * np.sin(X * .7) + np.sin(Y * .9))
    return np.where(d < 0, H, low)


def magnet(id, w, h, colours, at=None):
    def deco(fn):
        def build():
            X, Y = grid(w, h)
            H, out = fn(X, Y)
            _, near = distance_transform_edt(out > -.15, return_indices=True)
            H = gaussian_filter(H[tuple(near)], .55)            # carry the edge outwards so the rim is clean
            deep = distance_transform_edt(out < 0) * PITCH_XY
            hx, hy = at or (None, None)
            if at is None:                                     # deepest spot, nudged to the middle
                s = np.minimum(deep, 9) - .06 * np.hypot(X, Y); k = np.unravel_index(s.argmax(), s.shape); hx, hy = X[k], Y[k]
            name = None
            if id in NAMES:                                    # the name on the back, and the magnet where the piece hangs straight and clear of it
                import painted; from painted import label, pocket
                painted.POCKET = DISC_R; painted.DEPTH, painted.ROOF, painted.WALL = 2.4, 1.0, 1.2
                for z in (ROOF - .05, 0):                      # first try to leave the front as drawn
                    T = np.where(out < 0, np.where(H >= z, 3.5, 3.3), 0)
                    try: name, said = label(T, NAMES[id], 2.3); spot, off = pocket(T, name); hx, hy = X[0, spot[0]], Y[spot[1], 0]; break
                    except (ValueError, TypeError): name = None
                print(f"{id}: {said + (off,) if name else 'NO ROOM for the name'}", flush=True)
            H = np.where(np.hypot(X - hx, Y - hy) < DISC_R + .8, np.maximum(H, ROOF), H) + LIFT
            H = np.where(out < .8, H, .4)
            solid = heightfield(H, w, h)
            bb = solid.bounding_box(); solid = solid.translate([-w / 2 - bb[0], -h / 2 - bb[1], -bb[2]])
            rings = [l[:-1] for l in contourpy.contour_generator(X, Y, -out).lines(0) if len(l) > 40]
            cs = CrossSection([r.astype(np.float32) for r in rings])  # counter-clockwise round the inside
            cs = cs.simplify(.02)
            cs = max(cs.decompose(), key=lambda c: c.area())
            m = chamfer_ext(cs, 12, .35, top=False, bottom=True) ^ solid
            room = float(deep[np.unravel_index(np.hypot(X - hx, Y - hy).argmin(), X.shape)])
            m = biggest(m - cyl(DISC_R, DISC_H + .01, -.01).translate([hx, hy, 0])).simplify(.02)
            if name: m = biggest(m - name.translate([-w / 2, -h / 2]).extrude(CUT + 1).translate([0, 0, -1]))
            if len(colours) == 1: res = [(colours[0], m)]
            else:
                hi, lo = m.split_by_plane([0, 0, 1], SWAP + LIFT)
                hi = union([p for p in hi.decompose() if p.volume() > .04])     # no loose specks
                res = [(colours[0], lo), (colours[1], hi)]
            return res, room
        MAGNETS[id] = dict(build=build, draw=fn, size=(w, h), colours=colours)
        return fn
    return deco


# --- one colour: fossils -------------------------------------------------------

@magnet("ammonite", 52, 50, ["bone"])
def ammonite(X, Y):
    x, y = X - 1.2, Y - 1.2
    r, th = np.hypot(x, y) + 1e-6, np.arctan2(y, x)
    b, R, end = .112, 23.5, -.75                                # growth, size, angle of the opening
    a = (th - end) % TAU - TAU                                 # -tau..0 going back from the opening
    k = np.log(r / R) / b - a                                  # 0 at the outer edge, falling inwards
    n = np.ceil(k / TAU - 1e-9); u = k / TAU - (n - 1)          # u: 0 inner seam, 1 outer edge of this whorl
    turn = a + TAU * n
    size = np.exp(b * turn)
    ribs = np.cos(turn * 17 + 1.5 * np.sin(np.pi * u) + 1.4 * u ** 2)
    prof = np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** 1.12), 0, 1) ** .5
    H = 1.75 + 1.25 * np.exp(-(r / 9) ** 2) + 3.6 * prof * size ** .75 + .42 * size ** .6 * np.clip(ribs, -.5, 1) * prof ** .5
    H = np.where(r < 1.0, 3.6, H)
    out = r - R * np.exp(b * a)
    # the opening flares a little
    lip = stroke(X, Y, [(R * q * math.cos(end - w) + 1.2, R * q * math.sin(end - w) + 1.2) for q, w in ((.5, 0), (.64, .05), (.82, .05), (.99, -.02))], [.6, 1.0, 1.05, .7])
    H = np.maximum(H, np.where(lip < 0, 4.2 + puff(lip, 1, 1.5), 0))
    return H, np.minimum(out, lip)


@magnet("trilobite", 34, 46, ["stone"])
def trilobite(X, Y):
    x = abs(X); y = Y
    head = blob(X, Y, [(-13.5, 6), (-12.8, 12.5), (-8, 18.5), (0, 20.6), (8, 18.5), (12.8, 12.5), (13.5, 6), (8, 7.6), (0, 8), (-8, 7.6)])
    spine = np.minimum(*[stroke(X, Y, [(s * 12.2, 9), (s * 13.6, 3), (s * 13.0, -4.5)], [1.5, .95, .3]) for s in (1, -1)])
    wide = np.interp(y, [-14, -8, 0, 8], [7.6, 9.6, 11.6, 12.3]); axis = np.interp(y, [-20, -14, 0, 8], [1.2, 2.6, 3.7, 4.2])
    d_body = np.maximum(x - wide, np.maximum(y - 9, -14 - y))
    tail = blob(X, Y, [(-7.9, -12), (-6.4, -17), (0, -20.8), (6.4, -17), (7.9, -12), (0, -11)])
    # segments sweep back as they go out
    v = y + .035 * x ** 2 - .12 * x
    seg = 2.05; f = (v / seg) % 1
    ridge = np.sin(np.pi * f) ** .6
    side = 1.9 + 1.7 * np.sqrt(np.clip(1 - (x / (wide + .6)) ** 2, 0, 1)) + .75 * ridge
    fold = (v / seg + .5) % 1
    side -= .35 * np.exp(-((f - .5) / .09) ** 2) * (x > axis + .8)
    mid = 3.2 + 1.7 * np.sqrt(np.clip(1 - (x / axis) ** 2, 0, 1)) + .6 * ridge
    H = np.where(x < axis, np.maximum(mid, side), side - .55 * np.exp(-((x - axis) / .35) ** 2))
    # tips of the segments end in small teeth
    d_body = d_body + .9 * (1 - ridge) * (x > axis)
    ht = 1.9 + puff(tail, 5, 2.1) + np.where(x < axis, .9 * np.sqrt(np.clip(1 - (x / axis) ** 2, 0, 1)), 0)
    fan = ((np.hypot(x, y + 9) - x * .25) / 1.55) % 1
    ht -= .5 * np.exp(-((fan - .5) / .16) ** 2) * (tail < -1.1)
    H = np.where((tail < 0) & (y < -12.6), ht, H)
    hh = 1.9 + puff(head, 5.5, 2.3) - .5 * np.exp(-((head + 1.5) / .32) ** 2)
    glab = blob(X, Y, [(-3.6, 8.6), (-4.7, 13), (-3.6, 17), (0, 18.3), (3.6, 17), (4.7, 13), (3.6, 8.6), (0, 8.2)])
    hh = np.where(glab < 0, 3.9 + puff(glab, 3.2, 1.9), hh - .7 * np.exp(-(glab / .4) ** 2))
    for yy in (10.4, 12.7): hh -= groove(stroke(X, Y, [(-3.8, yy + .8), (-1.6, yy)], .02), .4, .5) + groove(stroke(X, Y, [(3.8, yy + .8), (1.6, yy)], .02), .4, .5)
    for s in (1, -1):
        eye = disc(X, Y, s * 7.6, 12.6, 1.6, 2.7, rot=s * 14); lens = np.cos(X * 9) * np.cos(Y * 9)
        hh = np.where(eye < 0, 4.1 + puff(eye, 1.4, 1.3) + .14 * lens, hh)
        hh -= groove(stroke(X, Y, [(s * 6.4, 9.4), (s * 9.5, 8.6), (s * 12, 7.6)], .02), .4, .45)
    H = np.where(head < 0, hh, H)
    H = np.where((spine < 0) & (head > -.4), 2.0 + puff(spine, 1.2, 1.3), H)
    return H, np.minimum(np.minimum(head, spine), np.minimum(d_body, tail))


@magnet("sand-dollar", 40, 40, ["bone"])
def sand_dollar(X, Y):
    r, th = np.hypot(X, Y - .8), np.arctan2(X, Y - .8)
    edge = 18.3 + .45 * np.cos(5 * th) + .25 * np.cos(th + .6) + .12 * np.sin(11 * th)
    out = np.hypot(X, Y) - edge
    H = 1.9 + 2.9 * np.sqrt(np.clip(1 - (r / 20.4) ** 2, 0, 1)) + .5 * np.exp(-(r / 3) ** 2)
    a5 = (th + np.pi / 5) % (TAU / 5) - np.pi / 5
    u, v = r * np.cos(a5), r * np.sin(a5)
    t = np.clip((u - 1.6) / 10.2, 0, 1)
    half = 2.05 * np.sin(np.pi * t ** .8) ** .75 * (1 + .05 * np.cos(5 * th))
    band = abs(abs(v) - half)
    on = (u > 1.7) & (u < 11.7)
    comb = .5 + .5 * np.cos(u * TAU / .62)
    H -= np.where(on, .55 * np.exp(-(band / .42) ** 4) * (.35 + .65 * comb), 0)
    # rows of tiny bumps between the petals and out to the edge
    bumps = np.zeros_like(X)
    for k in range(9, 36):
        q = k * .52; m = int(TAU * q / .74)
        ph = (th * m / TAU + .5 * (k % 2)) % 1 - .5
        bumps = np.maximum(bumps, .22 * np.clip(1 - np.hypot(ph * TAU * q / m, r - q) / .3, 0, 1) ** .5)
    H += bumps * ((abs(v) > half + .55) | (u > 12.4))
    for i in range(5):
        c = i * TAU / 5
        H -= groove(stroke(X, Y, [(q * math.sin(c + w), .8 + q * math.cos(c + w)) for q, w in ((12.6, 0), (14.6, .03), (16.6, -.02), (18.6, .02))], .03), .45, .5)
    s = np.minimum.reduce([disc(X, Y, 1.15 * math.sin(i * TAU / 5 + .6), .8 + 1.15 * math.cos(i * TAU / 5 + .6), .3) for i in range(5)])
    H -= .5 * (s < 0)
    return H, out


@magnet("fern-fossil", 40, 48, ["stone"])
def fern_fossil(X, Y):
    slab = blob(X, Y, [(-16, -19), (-18, -6), (-15.5, 5), (-17, 14), (-9, 21), (3, 22.4), (10, 18.5), (17.5, 17), (18.2, 3), (15.2, -7), (17, -15), (7, -22), (-6, -20.6)], False)
    H = 3.15 + .22 * np.sin(X * .55 + Y * .2) + .14 * np.sin(Y * .8 - X * .35 + 1)
    # broken edges: thin beds of stone stepping down
    wob = slab + .5 * np.sin(X * 1.1 + 2 * np.sin(Y * .5)) + .35 * np.sin(Y * 1.7 + X * .4)
    for q, z in ((-2.1, .45), (-1.15, .5), (-.45, .5)): H -= z * (wob > q)
    stem = [(-7.5, -18.5), (-4.6, -9), (-.6, 1), (4.6, 11), (10.4, 17.6)]
    S = spline(stem, n=24); L = np.r_[0, np.cumsum(np.hypot(*np.diff(S, axis=0).T))]; L /= L[-1]
    leaf = np.full(X.shape, 1e3); vein = leaf.copy()
    for i in range(13):
        t = .13 + .83 * (i / 12) ** .92
        c = np.array([np.interp(t, L, S[:, 0]), np.interp(t, L, S[:, 1])]); e = np.array([np.interp(t + .02, L, S[:, 0]), np.interp(t + .02, L, S[:, 1])]) - c
        ang = math.atan2(e[1], e[0]); n = 13.4 * (1 - t) ** .72 * min(1, .62 + 1.9 * (t - .13)) + 1.4
        for s in (1, -1):
            a = ang + s * (1.2 - .25 * t); q = c + e / np.hypot(*e) * (.8 if s > 0 else 0); l = n * (1 if s > 0 else .93)
            tip = lambda f, bend=.3: q + f * l * np.array([math.cos(a - s * bend * f), math.sin(a - s * bend * f)])
            pts = [tip(0), tip(.35), tip(.7), tip(1)]
            leaf = np.minimum(leaf, stroke(X, Y, pts, [.3, .36, .3, .15]))
            for f in np.arange(.1, .96, 1.0 / l):              # rounded lobes, shorter towards the tip
                for z in (1, -1):
                    w = min(1.25, .13 * n + .3) * (1 - f) ** .45 + .1; aa = a - s * .3 * f + z * 1.05; p0 = tip(f)
                    leaf = np.minimum(leaf, stroke(X, Y, [p0, p0 + w * np.array([math.cos(aa), math.sin(aa)])], [.3, .37]))
            vein = np.minimum(vein, stroke(X, Y, pts[:3], .03))
    leaf = np.maximum(leaf, slab + 1.2)
    H = np.where(leaf < 0, np.maximum(H, 3.1) + .28 + puff(leaf, .8, .55), H) - np.where(leaf < 0, groove(vein, .26, .35), 0)
    st = np.maximum(stroke(X, Y, stem, [.95, .8, .65, .5, .25]), slab + .8)
    H = np.where(st < 0, 3.55 + puff(st, .8, .75), H)
    return H, slab


# --- two colours: block prints ---------------------------------------------------

@magnet("salmon", 58, 34, ["cream", "red"])
def salmon(X, Y):
    c = np.array([(-25, 1.0), (-20, 3.6), (-12, 5.6), (-2, 5.4), (8, 2.4), (16, -2.6), (20.5, -6.6)]); w = [.5, 3.7, 6.2, 6.7, 5.0, 2.6, 1.9]
    P = spline(np.column_stack([c, w]), n=24); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
    d2 = np.stack([np.hypot(X - p[0], Y - p[1]) for p in P[::2]]); k = d2.argmin(0); Q = P[::2]; s = L[::2][k]
    T = np.gradient(Q[:, :2], axis=0); T /= np.hypot(*T.T)[:, None]
    s = s + (X - Q[k, 0]) * T[k, 0] + (Y - Q[k, 1]) * T[k, 1]
    v = (Y - Q[k, 1]) * T[k, 0] - (X - Q[k, 0]) * T[k, 1]; half = Q[k, 2]; f = v / half
    body = stroke(X, Y, c, w)
    tail = blob(X, Y, [(18.6, -4.2), (22.5, -5.4), (27.4, -4.2), (25.2, -8.4), (25.4, -14.6), (21.8, -11.6), (18.8, -8.4)])
    dorsal = blob(X, Y, [(-6.5, 11), (-3.5, 15.4), (.5, 14.2), (3.4, 8.8), (-1, 9)])
    adip = blob(X, Y, [(10.5, 4.2), (13, 5.6), (15, 3.9), (13.4, 1.2)])
    pec = blob(X, Y, [(-14.5, .6), (-12, -4.4), (-7.2, -6.2), (-8.6, -2.2), (-11, .4)])
    pelv = blob(X, Y, [(-1.5, -.6), (.6, -5.4), (5, -6.4), (4.4, -2.2), (2.4, -.8)]); anal = blob(X, Y, [(9.6, -2.4), (10.4, -7), (14.6, -9), (15.2, -5.2)])
    fins = np.minimum.reduce([tail, dorsal, adip, pec, pelv, anal])
    cut = np.full(X.shape, 1e3)
    # scales: rows of crescents, thinning towards the belly
    cs, cv = 1.75, 1.5; row = np.round(v / cv); u = (s / cs + .5 * (row % 2)) % 1 - .5
    cres = abs(np.hypot((u + .28) * cs, (v - row * cv)) - .72) - np.interp(f, [-.9, -.2, .8], [.24, .15, .1])
    cres = np.where((u > -.35) & (s > 12.4) & (s < 44) & (abs(f) < .84), cres, 1e3)
    cut = np.minimum(cut, cres)
    lat = np.where((s > 12) & (s < 48), abs(v - .3) - .17, 1e3); cut = np.minimum(cut, lat)
    gill = stroke(X, Y, [(-15.4, 10.0), (-13.4, 7.4), (-13.3, 3.6), (-15.6, .4)], [.1, .34, .34, .1])
    cut = np.minimum(cut, gill)
    cut = np.minimum(cut, stroke(X, Y, [(-16.6, 8.0), (-15.3, 6.4), (-15.4, 3.6), (-17, 1.6)], [.08, .22, .22, .08]))
    cut = np.minimum(cut, stroke(X, Y, [(-26, .5), (-22.4, 1.3), (-19.2, .9)], [.3, .25, .1]))
    eye = disc(X, Y, -20.4, 4.0, 1.15); cut = np.minimum(cut, np.maximum(eye, -disc(X, Y, -20.4, 4.0, .58)))
    for k_ in range(6): cut = np.minimum(cut, stroke(X, Y, [(20.6 + .1 * k_, -5.9 - .75 * k_), (24.9 - .22 * k_, -5.3 - 1.45 * k_)], [.08, .2]))
    for k_ in range(5): cut = np.minimum(cut, stroke(X, Y, [(-4.7 + 1.45 * k_, 11.8 - .35 * k_), (-3.5 + 1.25 * k_, 13.9 - .75 * k_)], [.1, .17]))
    for fx, fy, n, g in ((-12.6, -.6, 4, -48), (.6, -1.9, 3, -50), (11.2, -4.8, 3, -48)):
        for q in range(n):
            a = math.radians(g + 13 * q - 12); cut = np.minimum(cut, stroke(X, Y, [(fx + .7 * q, fy), (fx + .7 * q + 4.1 * math.cos(a), fy + 4.1 * math.sin(a))], [.07, .18]))
    dark = np.minimum(body, fins)
    seam = np.where(body < .32, np.where(fins < -.3, body - .32, 1e3), 1e3); seam = np.maximum(seam, -body - .02)
    H = ink(X, Y, dark, np.minimum(cut, seam), top=1.5, r=4)
    return H, dark - .8


@magnet("moth", 54, 40, ["cream", "navy"])
def moth(X, Y):
    x = abs(X)
    fore = blob(x, Y, [(1.0, 6.4), (8, 12.4), (17, 17.2), (24.8, 17.4), (23.2, 11), (19.4, 4.4), (12, 1.4), (3, 1.2)])
    hind = blob(x, Y, [(1.2, 1.6), (9, 1.5), (16.6, 1.8), (18.4, -4.6), (14.6, -11.4), (9, -14.6), (5, -10.4), (2.2, -5)])
    gap = np.maximum(hind, -(fore - .5))
    wings = np.minimum(fore, gap)
    body = np.minimum(disc(x, Y, 0, 5.4, 2.7, 3.9), stroke(x, Y, [(0, 3), (0, -4), (0, -11.5)], [2.5, 2.1, .5]))
    ant = stroke(x, Y, [(.7, 8.6), (3.2, 12.6), (6.6, 16.8)], [.45, .4, .25])
    for i in range(7):
        t = .28 + .1 * i; p = np.array([.7 + 5.9 * t, 8.6 + 8.2 * t]); l = 2.1 * (1 - abs(t - .5))
        for a in (.35, 1.75): ant = np.minimum(ant, stroke(x, Y, [p, p + l * np.array([math.cos(a), math.sin(a)])], [.25, .2]))
    cut = np.full(X.shape, 1e3); add = lambda d: np.minimum(cut, d)
    # wing bands follow the outer edge
    cut = add(np.where(x > 4, stroke(x, Y, [(19.4, 16.6), (18.6, 11), (15.4, 5.6), (10.6, 2.3)], [.2, .42, .42, .2]), 1e3))
    cut = add(stroke(x, Y, [(16.4, .2), (15.4, -5), (11.8, -10), (8.0, -12.0)], [.2, .4, .4, .2]))
    # flecks between the band and the edge, like cuts of a small gouge
    for t in np.linspace(0, 1, 9): cut = add(stroke(x, Y, [(22.9 - 7.6 * t, 14.4 - 10.0 * t ** .9), (20.9 - 6.5 * t, 13.6 - 9.2 * t ** .9)], [.28, .07]))
    for t in np.linspace(0, 1, 9): cut = add(stroke(x, Y, [(17.3 - 7.3 * t ** 1.4, -2.0 - 11.3 * t ** .8), (15.9 - 6.6 * t ** 1.4, -2.0 - 9.3 * t ** .8)], [.26, .07]))
    # veins
    for q in ((9.4, 11.6, 16.8, 15.0), (9.6, 9.2, 17.2, 11.6), (9.2, 6.6, 15.8, 8.2), (8.4, 4.2, 13.4, 5.0)): cut = add(stroke(x, Y, [(2.9, 5.2), (.45 * (q[0] + 3.4), .5 * (q[1] + 5)), q[:2]], [.08, .15, .14])) if False else add(stroke(x, Y, [q[:2], q[2:]], [.2, .07]))
    for q in ((6.4, .2, 13.4, -.6), (6.2, -2.2, 12.9, -5.6), (5.4, -4.4, 10.6, -8.6), (4.4, -5.8, 7.8, -10.4)): cut = add(stroke(x, Y, [q[:2], q[2:]], [.19, .07]))
    # eye spots
    for ex, ey, er in ((12.7, 10.6, 2.25), (9.9, -3.9, 2.0)):
        e = disc(x, Y, ex, ey, er); cut = np.maximum(cut, -(e - .55)); cut = add(np.maximum(e, -(disc(x, Y, ex, ey, er * .62)))); cut = add(stroke(x, Y, [(ex - .3, ey + .5), (ex + .35, ey + .5)], .24))
    seg = np.where(x < 2.2, abs((Y + 40 + .18 * x ** 2) % 1.55 - .77) - .17, 1e3); cut = add(np.where((Y < 1.2) & (Y > -10.4), seg, 1e3))
    for a in (-34, -12, 12, 34): cut = add(stroke(X, Y, [(1.5 * math.sin(math.radians(a)), 4.2), (2.6 * math.sin(math.radians(a)), 7.6)], [.07, .17]))
    dark = np.minimum(np.maximum(wings, -(body - .42)), np.minimum(body, ant))
    H = ink(X, Y, dark, cut, top=1.2, r=2.6)
    return H, np.minimum(np.minimum(fore, hind), np.minimum(body, ant)) - .85


@magnet("mushrooms", 46, 54, ["cream", "red"])
def mushrooms(X, Y, k=1.17):
    X, Y = X / k, Y / k
    dark = np.full(X.shape, 1e3); cut = dark.copy(); hull_ = dark.copy()
    # back to front: x, top y, cap half width, cap height, foot x, foot y, stem radius, lean
    for x0, y0, w, h, fx, fy, r, tilt in ((8.4, 9.2, 6.6, 6.2, 5.4, -15, 1.15, -9), (-9.6, 1.2, 6.0, 4.6, -5.6, -15.5, 1.05, 12), (-.8, 17.6, 11.4, 9.4, .4, -16, 2.0, 4)):
        a = math.radians(tilt); R = lambda px, py: (x0 + px * math.cos(a) - py * math.sin(a), y0 + px * math.sin(a) + py * math.cos(a))
        U, V = (X - x0) * math.cos(a) + (Y - y0) * math.sin(a), -(X - x0) * math.sin(a) + (Y - y0) * math.cos(a)
        cap = blob(U, V, [(-w, -h * .92), (-w * .82, -h * .38), (-w * .4, -h * .04), (0, h * .06), (w * .45, -h * .06), (w * .85, -h * .42), (w, -h * .95), (w * .5, -h * .82), (0, -h * .76), (-w * .5, -h * .81)])
        gill = blob(U, V, [(-w * .97, -h * .95), (-w * .5, -h * .82), (0, -h * .77), (w * .5, -h * .83), (w * .97, -h * .98), (w * .5, -h * 1.2), (0, -h * 1.27), (-w * .5, -h * 1.18)])
        foot = R(0, -h * 1.0); stem = stroke(X, Y, [foot, ((foot[0] * .6 + fx * .4) + .5 * np.sign(x0 + .1), (foot[1] + fy) / 2), (fx, fy)], [r * .8, r, r * 1.35])
        mine = np.minimum.reduce([cap, gill, stem]); hull_ = np.minimum(hull_, mine)
        clear = mine - .5
        dark = np.maximum(dark, -clear); cut = np.maximum(cut, -clear)
        dark = np.minimum(dark, cap)
        # gills: thin dark rays from the stem
        rays = np.full(X.shape, 1e3); n = int(w * 1.75)
        for i in range(n):
            t = -1 + 2 * (i + .5) / n; rays = np.minimum(rays, stroke(U, V, [(t * w * .16, -h * 1.22), (t * w * .93, -h * (.83 + .1 * t * t))], [.16, .2]))
        dark = np.minimum(dark, np.maximum(rays, gill + .05)); dark = np.minimum(dark, np.maximum(abs(gill + .12) - .2, cap - 6))
        # stem: shaded on the right by lines
        sh = np.maximum(abs(stem + .18) - .2, -(gill + 0))
        dark = np.minimum(dark, sh)
        for i in range(int(4 + r * 3)):
            yy = foot[1] + (fy - foot[1]) * (.14 + .8 * i / (4 + r * 3)); xx = np.interp(yy, sorted([foot[1], fy]), [fx, foot[0]]) + .35 * np.sign(x0 + .1)
            dark = np.minimum(dark, stroke(X, Y, [(xx + r, yy + .2), (xx + r * (.15 if i % 2 else -.2), yy - .5)], [.26, .11]))
        # cap: light spots and a highlight cut along the left
        for px, py, q in ((-.44, -.32, .13), (.05, -.2, .16), (.46, -.42, .13), (-.12, -.56, .1), (.72, -.72, .08), (-.7, -.68, .09), (.26, -.66, .07)):
            cut = np.minimum(cut, disc(U, V, px * w, py * h, q * w * .82 + .12, (q * w * .82 + .12) * .78, rot=px * -30))
        cut = np.minimum(cut, stroke(U, V, [(-w * .86, -h * .62), (-w * .66, -h * .3), (-w * .4, -h * .12)], [.08, .22, .08]))
    ground = blob(X, Y, [(-14.5, -15.8), (-9, -14.6), (0, -15.2), (8, -14.4), (13.8, -16), (10, -19.2), (2, -20.6), (-7, -19.9), (-12.4, -18.6)])
    dark = np.maximum(dark, -(ground - .3)); cut = np.maximum(cut, -(ground - .05)); dark = np.minimum(dark, ground); hull_ = np.minimum(hull_, ground)
    for i, gx in enumerate(np.linspace(-12.4, 12.2, 15)):
        l = 2.6 + 2.2 * ((i * 7) % 5) / 4; b = ((i * 3) % 5 - 2) * .45
        g = stroke(X, Y, [(gx, -16), (gx + b * .4, -15.4 + l * .5), (gx + b, -15 + l)], [.4, .3, .1]); dark = np.minimum(dark, g); cut = np.maximum(cut, -(g - .2)); hull_ = np.minimum(hull_, g)
    for i in range(9): cut = np.minimum(cut, stroke(X, Y, [(-10.6 + 2.5 * i, -17 - .5 * (i % 3)), (-9.0 + 2.4 * i, -17.7 - .5 * (i % 3))], [.2, .07]))
    return ink(X * k, Y * k, dark * k, cut * k, top=1.3, r=3), hull_ * k - .95


@magnet("mountain", 52, 40, ["cream", "pine"])
def mountain(X, Y):
    ridge = [(-24, -6), (-19.5, -1), (-17.6, .2), (-14, 6), (-12.2, 6.8), (-8, 13.6), (-6.4, 14.2), (-4.4, 17.6), (-2.2, 14.6), (-.8, 14.2), (3, 7.4), (4.6, 6.9), (7.4, 3.6), (10.2, 7.6), (12, 8), (13.8, 10.6), (16, 7.2), (17.4, 6.6), (21, .8), (24, -5)]
    mount = blob(X, Y, ridge + [(22, -15), (-21, -15)], False)
    moon = disc(X, Y, 10.2, 13.6, 4.4)
    dark = mount; cut = np.full(X.shape, 1e3); add = lambda d: np.minimum(cut, d)
    # snow faces on the left of each ridge line, cut as a fan of long gouges
    for px, py, spread, n, l, lean in ((-4.4, 17.0, 1.0, 9, 15, -.98), (13.8, 10.0, 1.0, 7, 10, -.95), (-12.6, 6.0, .9, 4, 8, -.95)):
        for i in range(n):
            t = i / (n - 1); a = -math.pi / 2 - .1 - t * .62 * spread; st = .8 + 1.6 * (i % 2) + 1.0 * t; e = l * (.95 - .3 * ((i * 5) % 4) / 3)
            pts = [(px + q * math.cos(a) + .35 * math.sin(q * .9 + i), py + q * math.sin(a)) for q in np.linspace(st, e, 6)]
            cut = add(stroke(X, Y, pts, [.08, .32, .42, .34, .22, .06]))
        for i in range(n - 2):
            t = (i + 1) / n; a = -math.pi / 2 + .2 + t * .5; st = 2.4 + 2.1 * (i % 3) ; pts = [(px + q * math.cos(a), py + q * math.sin(a)) for q in np.linspace(st, st + 3.2, 4)]
            cut = add(stroke(X, Y, pts, [.06, .17, .15, .05]))
    for i, (px, py, l, a) in enumerate(((-1.4, 9.6, 6.2, -62), (.9, 7.6, 5.6, -58), (-1.2, 5.2, 5.4, -66), (2.6, 4.6, 5.2, -52), (.6, 2.4, 4.6, -60), (4.4, 2.6, 4.6, -46), (-9.8, 2.6, 5.0, -112), (-7.2, 1.6, 4.4, -104), (-14.4, .6, 4.6, -122), (-17.4, -1.6, 4.0, -128),
                                         (16.6, 3.6, 4.6, -58), (15.0, 1.2, 4.2, -66), (18.8, 1.4, 4.4, -54), (10.4, 1.4, 4.4, -112), (8.2, .2, 3.8, -118), (-4.0, 1.2, 4.2, -84), (6.8, -1.6, 3.4, -60), (-11.4, -2.6, 3.0, -110), (12.6, -1.4, 3.2, -84))):
        c_, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
        cut = add(stroke(X, Y, [(px, py), (px + .5 * l * c_ + .2, py + .5 * l * s_), (px + l * c_, py + l * s_)], [.07, .24, .06]))
    keep = mount + .55; cut = np.where(keep > 0, np.maximum(cut, keep), cut)
    # firs in front, each with a light halo
    trees = np.full(X.shape, 1e3); hull_ = np.minimum(mount, moon)
    for i, (tx, base, h) in enumerate(((-20.5, -14, 10), (-9.2, -14, 8), (-2.4, -14, 7), (5.4, -14, 9), (18.6, -14, 11.5), (-16, -15.5, 13), (12.6, -15.5, 12.5), (22.2, -15.5, 8.5), (-12, -16.5, 8.5), (.6, -16.5, 9.5), (8.4, -16.5, 7.5), (-5.8, -17, 10.5), (16.6, -17, 7.5), (-22.8, -16, 7))):
        n = int(h / 1.15); w = h * .23; pts, back = [(0, h)], []
        for j in range(n):
            f = (j + 1) / n; y = h * (1 - f * .92); wob_ = 1 + .16 * math.sin(i * 2.3 + j * 1.9)
            pts.append((w * f * wob_ + .2, y - .25)); pts.append((w * f * .5, y + .12)); back.append((-w * f * (2 - wob_) - .2, y - .3)); back.append((-w * f * .5, y + .12))
        tree = blob(X - tx, Y - base, pts + [(.35, 0), (-.35, 0)] + back[::-1], False)
        dark = np.maximum(dark, -(tree - .42)); cut = np.maximum(cut, -(tree - .3)); trees = np.maximum(trees, -(tree - .42)); trees = np.minimum(trees, tree); dark = np.minimum(dark, tree); hull_ = np.minimum(hull_, tree)
    shore = blob(X, Y, [(-23.6, -14.2), (-10, -15.6), (4, -15), (23.4, -14.4), (22, -17), (8, -18.6), (-8, -18.8), (-20, -17.4)])
    dark = np.minimum(dark, shore); hull_ = np.minimum(hull_, shore); cut = np.maximum(cut, -(shore - .02))
    for q in ((-17, -16.2, -9), (-5.6, -17, 1), (4.6, -16.4, 12), (15, -15.9, 19.4), (-12.4, -17.6, -7), (2, -17.8, 7)): cut = add(stroke(X, Y, [(q[0], q[1]), ((q[0] + q[2]) / 2, q[1] - .15), (q[2], q[1] + .05)], [.06, .2, .06]))
    # the moon is the light base with a thin dark ring, half behind the ridge
    ring = np.maximum(abs(moon) - .32, -(mount - .5)); dark = np.minimum(dark, ring)
    for i in range(3): dark = np.minimum(dark, np.maximum(stroke(X, Y, [(6.6 + i * .8, 13.4 + 1.3 * i), (10 + .6 * i, 13.0 + 1.3 * i), (13.8 - .5 * i, 13.5 + 1.3 * i)], [.05, .19, .05]), -(mount - .5)))
    return ink(X, Y, dark, cut, top=1.2, r=2.4), hull_ - .85


# --- two colours: tiny things ------------------------------------------------------

@magnet("mix-tape", 44, 29, ["cream", "ink"])
def mix_tape(X, Y):
    out = rrect(X, Y, 0, 0, 42, 27, 1.8)
    H = SWAP + .9 - .3 * (abs(out + 1.0) < .2)
    H = np.where(out > -.35, SWAP + .55, H)
    trap = blob(X, Y, [(-14.2, -13.6), (-12.6, -8.6), (12.6, -8.6), (14.2, -13.6)], False); H = np.where(trap < 0, SWAP + 1.35, H); H = np.where(abs(trap) < .16, SWAP + .5, H)
    lab = rrect(X, Y, 0, 2.3, 36.4, 18.0, 1.2); H = np.where(lab < 0, SWAP - .3, H)
    for y in (9.0, 7.2): H = np.where(np.maximum(rrect(X, Y, 1.6, y - .9, 30.4, .24), lab) < 0, SWAP + .4, H)
    title = words(X, Y, "road trip", 3.0, 1.2, 8.75, "Pacifico-Regular"); H = np.where(title < .02, SWAP + .5, H)
    H = np.where(words(X, Y, "A", 2.7, -15.7, 8.5) < 0, SWAP + .5, H)
    band_ = np.maximum(lab, abs(Y + .2) - 4.35)
    H = np.where(np.maximum(band_, np.minimum(abs(Y - 4.5), abs(Y + 4.9)) - .28) < 0, SWAP + .5, H)
    win = rrect(X, Y, 0, -.2, 24.5, 7.2, 3.6); H = np.where(win < 0, SWAP + .8, H)
    for sx in (-8.1, 8.1):
        hub = disc(X, Y, sx, -.2, 2.55); th = np.arctan2(Y + .2, X - sx); r = np.hypot(X - sx, Y + .2)
        H = np.where(hub < 0, SWAP - .3, H); tooth = (np.cos(6 * th) > .55) & (r > 1.55) & (r < 2.6); H = np.where(tooth, SWAP + .8, H)
    glass = rrect(X, Y, 0, -.2, 9.2, 4.7, .5); H = np.where(glass < 0, SWAP - .3, H)
    for q, R in ((-8.1, 6.3), (8.1, 4.6)): H = np.where((glass < -.32) & (np.hypot(X - q, Y + .2) < R), SWAP + .5 + .12 * np.sin(np.hypot(X - q, Y + .2) * TAU / .6), H)
    H = np.where(abs(glass) < .2, SWAP + .9, H)
    stripe = [(-18, -5.9), (18, -5.9)]
    for i, y in enumerate((-5.35, -6.05)): H = np.where(rrect(X, Y, 0, y, 34.6, .3) < 0, SWAP + .5, H)
    for x, y in ((-19.4, 11.9), (19.4, 11.9), (-19.4, -11.9), (19.4, -11.9)):
        s = disc(X, Y, x, y, .95); H = np.where(s < 0, SWAP + .3, H); H = np.where((s < -.1) & (np.minimum(abs(X - x + Y - y), abs(X - x - Y + y)) < .3), SWAP - .1, H)
    for x, r in ((-9.6, .95), (9.6, .95), (-5, .7), (5, .7)): H = np.where(disc(X, Y, x, -11.2, r) < 0, SWAP - .3, H)
    return H, out


@magnet("sardines", 46, 32, ["silver", "blue"])
def sardines(X, Y):
    tin = rrect(X, Y, -2.4, 0, 38, 28, 7)
    H = np.where(tin < 0, SWAP + .9 + puff(tin, .7, .5), 0.); H = np.where(tin < -1.3, SWAP - .3, H)
    inner = tin + 1.55
    fish_d = np.full(X.shape, 1e3); cut = fish_d.copy(); top = np.zeros_like(X)
    for i in range(5):
        y0 = 9.4 - 4.7 * i; s = 1 if i % 2 else -1; off = (.7, -.5, .3, -.8, .5)[i] - 4.0
        x = s * (X - off); y = Y - y0 - .3 * np.sin((X + i * 3) * .16)
        b = stroke(x, y, [(-14.3, 0), (-12, .1), (-6, .3), (2, .2), (9, 0), (11.6, 0)], [.35, 1.35, 2.1, 1.95, .95, .6]); t = blob(x, y, [(11, .4), (14.4, 1.75), (13.4, 0), (14.4, -1.75), (11, -.4)], False)
        f = np.maximum(np.minimum(b, t), inner)
        fish_d = np.minimum(fish_d, f); top = np.where(b < 0, puff(b, 2.0, 1.15), np.where(t < 0, .5, top))
        c = np.minimum(np.maximum(disc(x, y, -12.0, .45, .62), -disc(x, y, -12.0, .45, .26)), stroke(x, y, [(-10.2, 1.4), (-9.5, .1), (-10.2, -1.3)], [.08, .22, .08]))
        c = np.minimum(c, stroke(x, y, [(-8.6, -.65), (0, -.7), (9.4, -.25)], [.12, .2, .08]))
        for k in range(6): c = np.minimum(c, disc(x, y, -7.4 + 2.5 * k, .55, .24 - .012 * k))
        for k in (-.5, .5): c = np.minimum(c, stroke(x, y, [(12.2, k * .6), (13.8, k * 2)], [.06, .15]))
        cut = np.minimum(cut, np.where(f < 0, c, 1e3))
    H = np.where(fish_d < 0, SWAP + .4 + top, H); H = np.where(cut < 0, SWAP - .15, H)
    # the lid, rolled back on its key at the right
    roll = rrect(X, Y, 17.0, 0, 6.2, 27.4, 1.0); u = np.clip((X - 17.0) / 3.1, -1, 1)
    H = np.where(roll < 0, 2.6 + 3.1 * np.sqrt(np.clip(1 - u ** 2 * .93, 0, 1)), H)
    H = np.where((roll < 0) & (abs(X - 15.0 - .25 * np.sin(Y * .4)) < .2), H - .5, H)
    H = np.where((roll < 0) & (abs(X - 18.8 - .2 * np.sin(Y * .5 + 1)) < .16), H - .5, H)
    key = np.minimum(rrect(X, Y, 17.0, -14, 1.9, 3.2, .4), 1e3); H = np.where((key < 0) & (roll > 0), SWAP + .8, H)
    return H, np.minimum.reduce([tin, roll, key])


@magnet("instant-camera", 36, 46, ["cream", "ink"])
def instant_camera(X, Y):
    body = blob(X, Y, [(-15.4, -5.6), (-16.2, 2.6), (-14.6, 6.2), (-13.2, 17.6), (-11.4, 19.6), (11.4, 19.6), (13.2, 17.6), (14.6, 6.2), (16.2, 2.6), (15.4, -5.6)], False) - .6
    photo = rrect(X, Y, .6, -12.2, 21.5, 19.5, .5)
    out = np.minimum(body, photo)
    H = np.where(photo < 0, SWAP - .2, 0.)
    pic = rrect(X, Y, .6, -11.2, 17.6, 13.0, .2)
    # the photo: sun over water with a sailboat
    x, y = X - .6, Y + 11.2
    scene = np.minimum(np.where(pic < 0, abs(pic + .1) - .22, 1e3), 1e3)
    for k in range(6): scene = np.minimum(scene, np.maximum(abs(y + 1.7 + .78 * k + .13 * np.sin(x * (2.1 - .15 * k) + k * 1.7)) - (.13 + .035 * k), pic + .1))
    sun = disc(x, y, 3.9, 1.3, 2.35); scene = np.minimum(scene, np.maximum(abs(sun) - .22, -(y + 1.5)));
    sail = np.minimum(blob(x, y, [(-3.6, 3.6), (-3.6, -.6), (-6.8, -.6)], False), blob(x, y, [(-3.0, 3.1), (-3.0, -.6), (-.9, -.6)], False)); hullb = blob(x, y, [(-7.2, -1.05), (-.5, -1.05), (-1.5, -2.35), (-6.2, -2.35)], False)
    scene = np.maximum(scene, -(hullb - .35)); scene = np.minimum(scene, np.minimum(sail, hullb))
    H = np.where((photo < 0) & (scene < 0), SWAP + .45, H)
    slot = np.where(abs(body) < .35, (Y < -4) * 1., 0)
    base = SWAP + .75 + puff(body, 1.4, .55); base = np.where(Y < 4.9, base + .5, base)
    H = np.where(body < 0, base, H)
    H = np.where((body < 0) & (abs(Y - 4.9) < .2), SWAP + .4, H)
    H = np.where((rrect(X, Y, .6, -4.2, 23.5, .75, .3) < 0), SWAP - .5, H)
    # lens
    r = np.hypot(X, Y - 10.4 + 1.6); lens = r - 7.3
    H = np.where(abs(lens) < .3, SWAP - .2, H); H = np.where(lens < -.3, SWAP + 1.9, H)
    H = np.where((r < 6.1) & (r > 5.55), SWAP - .3, H); H = np.where(r < 5.2, SWAP + 1.35 - .25 * (np.floor(r / .62) % 2), H); H = np.where(r < 3.1, SWAP + .4 + .7 * np.sqrt(np.clip(1 - (r / 3.1) ** 2, 0, 1)), H)
    H = np.where(disc(X, Y, -1.15, 10.1, .85, .5, 35) < 0, SWAP - .2, H)
    # flash, viewfinder, shutter, stripe
    fl = rrect(X, Y, -8.9, 16.6, 6.0, 3.4, .5); H = np.where(fl < 0, SWAP - .2, H); H = np.where((fl < -.45) & (abs((X + Y * 0) % .8 - .4) < .17), SWAP + .4, H)
    vf = rrect(X, Y, 9.7, 16.5, 4.2, 3.4, .5); H = np.where(vf < 0, SWAP - .2, H); H = np.where(vf < -.65, SWAP + .5, H)
    sh = disc(X, Y, 11.0, 7.6, 1.5); H = np.where(abs(sh) < .22, SWAP - .2, H)
    for k in range(3): H = np.where(rrect(X, Y, 0, 2.7 - 1.35 * k, 27.4 - 0 * k, .55, .2) < 0, SWAP - .2, H)
    return H, out


@magnet("moka-pot", 38, 46, ["silver", "ink"])
def moka_pot(X, Y):
    # faceted like the real thing: three faces across, light gaps between them
    def facet(yt, yb, wt, wb):
        w = wb + (wt - wb) * (Y - yb) / (yt - yb); d = np.maximum(abs(X) - w, np.maximum(Y - yt, yb - Y)); f = X / w
        face = np.select([abs(f) < .36, abs(f) < .77], [0, 1], 2); z = np.array([1.5, 1.15, .75])[face]
        gap = np.minimum(abs(abs(f) - .36), abs(abs(f) - .77)) * w - .2
        return d, z, gap
    H = np.zeros_like(X); parts = []
    def put(d, z, gap=None):
        nonlocal H
        H = np.where(d < 0, SWAP + z, H); parts.append(d)
        if gap is not None: H = np.where((d < -.5) & (gap < 0), SWAP - .2, H)
    handle = stroke(X, Y, [(7.5, 13.2), (13.6, 13.6), (16.2, 11.4), (15.4, 4.2), (14.6, -.6)], [1.3, 1.5, 1.6, 1.45, 1.15]); H = np.where(handle < 0, SWAP + .5 + puff(handle, 1.5, .8), H); parts.append(handle)
    H = np.where(stroke(X, Y, [(13.8, 12.0), (14.5, 10.5), (14, 3.4)], [.08, .22, .08]) < 0, SWAP - .2, H)
    spout = blob(X, Y, [(-6.6, 14.2), (-13.4, 14.2), (-11.4, 11.0), (-8, 5.8), (-6, 6)], False); put(spout, .7); H = np.where(np.maximum(abs(spout + .75) - .17, 0 * X) < 0, np.where(spout < -.3, SWAP - .2, H), H)
    put(*facet(14.2, -1.0, 9.4, 6.9)); put(*facet(-3.4, -19.8, 7.0, 10.4))
    d = rrect(X, Y, 0, -2.2, 15.2, 2.9, .5); put(d, 1.7); H = np.where((d < 0) & (abs((X * 1.0) % 1.1 - .55) < .2) & (abs(Y + 2.2) < 1.05), SWAP + .9, H); H = np.where((abs(abs(Y + 2.2) - 1.45) < .17) & (abs(X) < 7.4), SWAP - .1, H)
    lid = blob(X, Y, [(-9.6, 14.2), (-8.2, 16.2), (-2, 17.9), (2, 17.9), (8.2, 16.2), (9.6, 14.2)], False); put(lid, 1.1); H = np.where((abs(Y - 14.35) < .2) & (abs(X) < 9.2), SWAP - .2, H)
    knob = np.minimum(rrect(X, Y, 0, 18.6, 1.7, 1.8, .2), disc(X, Y, 0, 20.4, 1.75)); H = np.where(knob < 0, SWAP + .6 + puff(knob, 1.5, .9), H); parts.append(knob)
    valve = disc(X, Y, 0, -9.6, 1.35); H = np.where(abs(valve - .15) < .24, SWAP - .2, H); H = np.where(valve < -.75, SWAP - .2, H)
    H = np.where((abs(Y + 18.6) < .18) & (abs(X) < 9.7), SWAP - .2, H)
    return H, np.minimum.reduce(parts)


def one(a):
    id, out = a
    import importlib.util
    spec = importlib.util.spec_from_file_location("stlbuild", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build.py"))
    B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
    B.shop.PAL.update(HEX)
    res, room = MAGNETS[id]["build"]()
    whole = union([m for _, m in res]); bb = whole.bounding_box(); pcs = len(res[0][1].decompose())
    B.picture(out, id, res, dict(view=dict(az=-90, el=58, flat=False)))
    return f"{id:16s} {bb[3]-bb[0]:.1f} x {bb[4]-bb[1]:.1f} x {bb[5]-bb[2]:.1f} mm  room round the magnet {room - DISC_R:.1f}  {whole.volume()/1000*1.24:.1f} g  {whole.num_tri()} faces  {'ok' if room > DISC_R + .8 and pcs == 1 else 'CHECK'}"


HEX = dict(bone="#E9DFC8", stone="#8A8F94", cream="#F1E9D6", red="#B4402F", navy="#22375A", pine="#1F4A3D", ink="#23252A", silver="#C9CCCF", blue="#2F5F8C")

FAMILIES = {"fossil-magnets": ["ammonite", "trilobite", "sand-dollar", "fern-fossil"], "block-print-magnets": ["salmon", "moth", "mushrooms", "mountain"],
            "tiny-things-magnets": ["mix-tape", "sardines", "instant-camera", "moka-pot"]}


def thin(id, nozzle=.22):
    """Share of the dark area that is too narrow for one line of the nozzle."""
    D = MAGNETS[id]; X, Y = grid(*D["size"]); H, out = D["draw"](X, Y); H = gaussian_filter(H, .55)
    d = np.kron((H > SWAP + .1) & (out < 0), np.ones((2, 2), bool)); y, x = np.mgrid[-3:4, -3:4]
    return 1 - binary_opening(d, np.hypot(x, y) * PITCH_XY / 2 <= nozzle / 2 + .01).sum() / d.sum()


if __name__ == "__main__":
    from multiprocessing import Pool
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    with Pool(4) as p:
        for l in p.imap(one, [(i, out) for i in sys.argv[2:] or MAGNETS]): print(l, flush=True)
