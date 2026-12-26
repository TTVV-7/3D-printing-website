"""The four-colour pieces sculpted: they lie flat, stand up to 9 mm proud, and any colour can sit anywhere.

The drawings are the ones in quads.py and quads2.py. Here every shape they paint is also raised, with
rounded shoulders and a level top on a whole layer, so ironing leaves it smooth.
"""
from quads2 import *

BASE, LAYER = 2.8, .2               # the plate that holds the magnet; nothing is thinner over it
RELIEF = {}


class Relief(Quad):
    def __init__(s, w, h, set_="", auto=True):
        super().__init__(w, h, set_); s.H = np.full(s.X.shape, BASE); s.auto, s.k, s.X0, s.Y0, s.top = auto, 1., s.X, s.Y, 4.0
    def zoom(s, k, x=0, y=0): s.k = k; s.X, s.Y = (s.X0 - x) / k + x, (s.Y0 - y) / k + y; return s
    def lift(s, d, h, r, over=.4):
        """Raise d < 0 by h over what most of it stands on, and by at least `over` above anything it crosses."""
        i = d < 0
        if not i.any(): return s
        lvl = np.percentile(s.H[i], 40); t = np.clip(-d / r, 0, 1); p = np.sqrt(1 - (1 - t) ** 2); h = round(h / LAYER) * LAYER
        s.H = np.where(i, np.maximum(lvl + h * p, s.H + min(over, h) * p), s.H); return s
    def paint(s, d, k, lift=0., inside=True):
        d = d * s.k; dd = np.maximum(d, s.out); super().paint(d, k, lift)
        r = -float(dd.min())
        if s.auto and r > 0:
            i = dd < 0; ground = np.percentile(s.H[i], 40) < BASE + .3
            if r < .62: s.H = np.where(i, s.H - (.4 if k == 0 else -.2), s.H)                  # veins are cut in, dark lines stand up
            elif ground: s.lift(dd, float(np.clip(.8 * r, .8, s.top)), min(.75 * r, 3.2))
            else: s.lift(dd, float(np.clip(.3 * r, .4, 1.0)), min(.6 * r, 1.0))
        return s
    def flat(s, d, k): a, s.auto = s.auto, False; s.paint(d, k); s.auto = a; return s
    def level(s):
        """Smooth the hand-over between shapes, keep big tops level on a whole layer."""
        H = np.maximum(s.H, BASE); g = gaussian_filter(H, 1.7); q = np.round(H / LAYER) * LAYER; same = abs(H - q) < 1e-6
        gx, gy = np.gradient(H); core = distance_transform_edt((np.hypot(gx, gy) < 1e-6) & same) > 2.5; return np.where(core, H, g)


def sculpt(q):
    """[(filament, solid)] from a drawn Relief."""
    X, Y = q.X0, q.Y0; _, near = distance_transform_edt(q.out > -.45, return_indices=True); q.S = [np.maximum(np.where(q.out > -.45, a[tuple(near)], a), q.out - .8) for a in q.S]      # colours run clean over the edge
    cs = max(ring(X, Y, q.out).decompose(), key=lambda c: c.area()); cs = CrossSection([max(cs.to_polygons(), key=lambda p: abs(CrossSection([p]).area()))]); H = q.level()[::2, ::2]
    _, near = distance_transform_edt(q.out[::2, ::2] > -.3, return_indices=True); H = H[tuple(near)]; H = np.where(q.out[::2, ::2] > -1.4, gaussian_filter(H, 2.5), H)          # a clean wall all round
    top = heightfield(H, X[0, -1] - X[0, 0], Y[-1, 0] - Y[0, 0]); whole = biggest(chamfer_ext(cs, 14, .4, top=False, bottom=True) ^ top).simplify(.01)
    if q.mag: whole = whole - cyl(MAG_R, MAG_H + .01, -.01).translate([*q.mag, 0])
    res, used = [], CrossSection()
    for k in (3, 2, 1):
        c = ring(X, Y, q.S[k]); c = CrossSection.batch_boolean([p for p in c.decompose() if p.area() > .14], OpType.Add) if not c.is_empty() else c; c = c - used; used = used + c
        if not c.is_empty(): res.append((k + 1, whole ^ ext(c, 14, BASE - .4)))
    solid = lambda m: union([p for p in m.decompose() if p.volume() > .02])          # drops zero-thickness slivers
    return [(1, solid(whole - union([m for _, m in res])))] + [(k, solid(m)) for k, m in res[::-1]]


def relief(id, set_, w, h, pal, auto=True):
    def deco(fn):
        def draw(): q = Relief(w, h, set_, auto); fn(q); return q
        RELIEF[id] = dict(draw=draw, build=lambda: sculpt(draw()), pal=PAL4[pal], set=set_); return fn
    return deco


def outline(q, fn, grow, extra=None):
    """Draw once on a bare sheet and give back the silhouette, `grow` wider with small gaps closed."""
    g = Relief(q.X0[0, -1] * 2, q.Y0[-1, 0] * 2, "", False); g.zoom(q.k, *getattr(q, "at", (0, 0))); g.plate(np.full(q.X0.shape, -9.)); fn(g); d = np.minimum.reduce(g.S[1:])
    if extra is not None: d = np.minimum(d, extra)
    far = distance_transform_edt(d >= 0) * PITCH_XY; m = far < grow + 1.6; e = distance_transform_edt(m) * PITCH_XY - distance_transform_edt(~m) * PITCH_XY; return gaussian_filter(-(e - 1.6), 2)


def marker3(name):
    fn = HERBS[name]
    @relief("marker-" + name.lower(), "garden", 56, 142, "garden")
    def draw(q):
        k = 1.32; q.at = (0, 29.5); X, Y = q.X0, q.Y0; size = 5.6 if len(name) < 8 else 5.0; tb = text(name, size, "Poppins-Bold").bounds(); wide = max(28, tb[2] - tb[0] + 8); bar = rrect(X, Y, 0, 23.6, wide, 10.4, 4.6)
        stake = blob(X, Y, [(-5.6, 24), (5.6, 24), (4.6, -52), (0, -68), (-4.6, -52)], False); q.zoom(k, 0, 29.5); art = outline(q, lambda g: fn(g, 45.5), 1.5, rrect(X, Y, 0, 30.5, 11, 9, 2))
        q.plate(np.minimum(smin(smin(art, bar - 1.2, 2.5), stake, 3), stake)); fn(q, 45.5); q.zoom(1)
        q.H = np.where(bar < 1.0, BASE, q.H); q.paint(bar, 1); q.auto = False; t = words(X, Y, name, size, 0, 23.6, "Poppins-Bold"); q.paint(t, 0); q.H = np.where(t < 0, q.H + .4, q.H); q.mag = None
        rib = np.maximum(abs(X) - 1.2, np.maximum(Y - 16, -46 - Y)); q.H = np.where(rib < 0, BASE + .6, q.H)              # stiffens the stake
    return draw


for n in HERBS: marker3(n)


def pot3(id):
    fn = POTS[id]
    @relief("houseplant-" + id, "houseplants", 62, 74, "garden")
    def draw(q):
        X, Y = q.X0, q.Y0; body = blob(X, Y, [(-9.6, -11), (9.6, -11), (7.4, -26), (-7.4, -26)], False) - .8; rim = rrect(X, Y, 0, -10.6, 24, 5, 1.0); q.at = (0, 0)
        q.plate(outline(q, fn, 1.3, np.minimum(body, rim))); q.top = 3.2; fn(q); tall = max(8.2, float(q.H[abs(rim) < 1.2].max()) + .4); q.H = np.where(np.minimum(body, rim) < 0, BASE, q.H); q.top = 4.4; q.paint(body, 3); q.H = np.where(rim < 0, np.maximum(q.H, tall - 1.0 + puff(rim, 1.0, 1.0)), q.H); q.flat(rim, 3)
        for i in range(7): x = -7.6 + 2.53 * i; q.pen([(x * .92, -18.4), (x * .92 + 1.2, -20.8), (x * .92 + 2.4, -18.4)] if i < 6 else [(x * .9, -18.4), (x * .9 + .1, -18.5)], .3, 0)
        q.flat(np.maximum(abs(Y + 13.6) - .3, body + .3), 1); q.mag = (0, -17.5)
    return draw


for n in POTS: pot3(n)


def sprig(q, x, y, a, bloom=True):
    """Two leaves and a blossom tucked over the edge of a fruit."""
    for s, l in ((-26, 15), (30, 13)): q.leaf(x, y, a + s, l, 7.2, 1, 0, curl=.1 * (1 if s > 0 else -1))
    if bloom:
        for i in range(5): t = TAU * i / 5 + .3; q.dot(x + 2.7 * math.cos(t), y + 2.7 * math.sin(t), 2.1, 0, 0, 1.6, math.degrees(t))
        q.dot(x, y, 1.25, 3)


def fruit3(id):
    fn = QUADS["fruit-" + id]["draw"].__closure__
    fn = next(c.cell_contents for c in fn if callable(c.cell_contents))
    @relief("fruit-" + id, "fruit", 66, 62, "fruit")
    def draw(q):
        q.top = 3.2; at = dict(orange=(13, 16, 48), lemon=(-14, 15, 128), lime=(14, 15, 40), watermelon=None, kiwi=(-13, 13, 130), papaya=(3, 21, 60))[id]; fn(q)
        if at:
            x, y, a = at; g = Relief(66, 62, "", False); g.plate(np.full(q.X.shape, -9.)); sprig(g, x, y, a); d = distance_transform_edt(np.minimum.reduce(g.S[1:]) >= 0) * PITCH_XY; d = gaussian_filter(d, 1.5); fl = np.minimum.reduce([disc(q.X, q.Y, x + 2.7 * math.cos(TAU * i / 5 + .3), y + 2.7 * math.sin(TAU * i / 5 + .3), 2.4) for i in range(5)]); q.plate(np.minimum(d - 1.0, fl)); sprig(q, x, y, a)
    return draw


for n in ("orange", "lemon", "lime", "watermelon", "kiwi", "papaya"): fruit3(n)


def butterfly3(id):
    fn = next(c.cell_contents for c in QUADS[id]["draw"].__closure__ if callable(c.cell_contents))
    @relief(id, "wings", 72, 60, "wings")
    def draw(q): q.top = 1.6; fn(q); bd = stroke(q.X, q.Y, [(0, 9), (0, 2), (0, -13)], [1.7, 2.2, 1.1]); q.H = np.where(bd < 0, np.maximum(q.H, BASE + 1.6 + puff(bd, 1.6, 3.0)), q.H)
    return draw


for n in [i for i in QUADS if i.startswith("butterfly-")]: butterfly3(n)


def bird3(id, set_, kw):
    @relief(id, set_, 66, 66, set_, False)
    def draw(q):
        X, Y = q.X, q.Y; bird(q, **kw); body = blob(X, Y, [(-13.4, 14), (-9, 19.4), (-2.4, 18.8), (2.4, 12.6), (8.6, 5.4), (14.4, -3.6), (13.6, -8.4), (7, -12.8), (-1.4, -13.2), (-8.6, -9.4), (-12.8, -1.6), (-13.6, 5), (-14.2, 9.4)])
        W = blob(X, Y, [(-6.6, 6.8), (-1.6, 8.2), (4.4, 3.4), (12, -4.8), (15.6, -10.2), (8, -8.4), (-.6, -5.4), (-5.6, .6)]); t = kw.get("tail", 1.); T = blob(X, Y, [(9.4, -1.4), (14, -6), (14 + 13 * t, -12.5 - 9 * t), (9.6 + 13 * t, -14.8 - 9 * t), (6.6, -10)], False) - .5; bk = blob(X, Y, [(-12.6, 14.6), (-14.0 - kw.get("beak_l", 3.6), 11.4), (-13.0, 9.4)], False) - .25
        wood = np.minimum(stroke(X, Y, [(-23, -17), (-8, -14.8), (6, -16.2), (24, -12.4)], [1.2, 1.6, 1.5, .9]), stroke(X, Y, [(-14, -15.6), (-19, -10.8)], [.8, .5]))
        q.lift(wood, 1.8, 1.4); [q.lift(stroke(X, Y, [(x, y), (x + l * math.cos(math.radians(a)), y + l * math.sin(math.radians(a)))], [.9, 1.5]), 1.0, 1.0) for x, y, a, l in ((-19, -11, 118, 7), (15, -14, -52, 7.6), (22.6, -12.6, 30, 6))]
        q.lift(T, 2.0, 1.4); q.lift(bk, 2.2, 1.2)
        if kw.get("crest"): body = np.minimum(body, blob(X, Y, [(-13, 14), (-9.4, 19), (-3 + kw["crest"], 21 + 4.4 * kw["crest"]), (.6, 15.4), (-3, 12)]))
        q.lift(body, 4.4, 4.2); q.lift(W, 1.4, 1.2, 1.4); q.lift(disc(X, Y, -8.0, 12.4, 6.6), .6, 2.4, .6); q.lift(disc(X, Y, -9.1, 13.2, 1.2), .6, .6, .6)
        for i in range(4): s = stroke(X, Y, [(1.0 + 1.9 * i, 1.8 - 2.3 * i), (6.2 + 1.8 * i, -4.6 - 1.2 * i)], [.2, .4]); q.H = np.where(s < 0, q.H - .4, q.H)
    return draw


for i, s, kw in BIRDS: bird3(i, s, kw)


def check3(id):
    q = RELIEF[id]["draw"](); res = RELIEF[id]["build"](); w = union([m for _, m in res]); b = w.bounding_box(); deep = distance_transform_edt(q.out < 0) * PITCH_XY
    room = float(deep[np.unravel_index(np.hypot(q.X0 - q.mag[0], q.Y0 - q.mag[1]).argmin(), q.X0.shape)]) - MAG_R if q.mag else 9; gap = abs(w.volume() - sum(m.volume() for _, m in res)) / w.volume()
    return f"{id:24s} {b[3]-b[0]:.0f} x {b[4]-b[1]:.0f} x {b[5]-b[2]:.1f}  {w.volume()/1000*1.24:.1f} g  colours {[k for k, _ in res]}  {'ok' if room > .8 and len([p for p in w.decompose() if p.volume() > .01]) == 1 and gap < 1e-3 else f'CHECK room {room:.1f} pieces {len(w.decompose())} gap {gap:.4f}'}"


if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(4) as p:
        for l in p.imap_unordered(check3, sys.argv[1:] or list(RELIEF), 1): print(l, flush=True)
