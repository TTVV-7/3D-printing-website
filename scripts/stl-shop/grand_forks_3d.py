"""python grand_forks_3d.py <out> [id ...]: the Grand Forks magnets as sculpted scenes for the Snapmaker U1, four colours, 0.4 nozzle.

Each scene is a small 3D model (buildings, trees, land), turned towards the viewer like a diorama and pressed into a deep relief
with a flat back, so it prints lying down with no supports. Names, plaques and the magnet pocket come from grand_forks.py.
World axes: x right, y up, z towards the viewer; lengths are the finished millimetres.
"""
import grand_forks as gf
from grand_forks import *
from manifold3d import Manifold as Mf
gf.SCALE = 1.
PLAIN = False                                               # True: no "Grand Forks" on the front
ABOUT = {"gf-city-hall": "Built as the post office, with a copper clock tower from 1914.",
         "gf-black-bridge": "The 1913 steel railway bridge is now a walking trail.",
         "gf-courthouse": "Known for its stained glass windows. Now home to Gallery 2.",
         "gf-observation-mountain": "It looks over the town where the Kettle and Granby rivers meet.",
         "gf-borscht": "Doukhobor cabbage and tomato soup, a Grand Forks favourite."}
BASE = 5.                                                   # the lowest a scene goes; colours start at FLOOR


class Scene:
    def __init__(s, yaw, pitch, k, at=(0, 0), size=1.): s.t, s.yaw, s.pitch, s.k, s.at, s.size = [], math.radians(yaw), math.radians(pitch), np.array(k), at, size

    def add(s, m, col, up=0.):
        """A solid or (points, triangles) in a filament (or one per triangle); up lifts it in the relief, for small things that should stand out."""
        if isinstance(m, Mf): g = m.to_mesh(); m = np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts)
        s.t.append((np.asarray(m[0], float), np.asarray(m[1]), np.broadcast_to(col, len(m[1])), up))

    def view(s, V):
        c, n = math.cos(s.yaw), math.sin(s.yaw); V = V * s.size; x, z = V[:, 0] * c - V[:, 2] * n, V[:, 0] * n + V[:, 2] * c
        c, n = math.cos(s.pitch), math.sin(s.pitch); return np.column_stack([x + s.at[0], V[:, 1] * c - z * n + s.at[1], V[:, 1] * n + z * c])

    def draw(s, X, Y):
        """What the viewer sees: filament and relief height per pixel, nan where there is nothing."""
        h, w = X.shape; x0, y0 = X[0, 0], Y[0, 0]; q = X[0, 1] - X[0, 0]; near = np.full(X.shape, -1e9); L = np.full(X.shape, -1); H = np.full(X.shape, np.nan)
        for V, F, col, up in s.t:
            P = s.view(V); r = V @ s.k + up; P[:, 0] = (P[:, 0] - x0) / q; P[:, 1] = (P[:, 1] - y0) / q; T = P[F]
            area = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 1, 1] - T[:, 0, 1]) * (T[:, 2, 0] - T[:, 0, 0])
            for (a, b, c), t, A, k in zip(*(q[area > 1e-9] for q in (F, T, area, col))):
                i0, i1 = max(0, math.ceil(t[:, 0].min())), min(w - 1, math.floor(t[:, 0].max())); j0, j1 = max(0, math.ceil(t[:, 1].min())), min(h - 1, math.floor(t[:, 1].max()))
                if i1 < i0 or j1 < j0: continue
                j, i = np.ogrid[j0:j1 + 1, i0:i1 + 1]; e = lambda p, o: (o[0] - p[0]) * (j - p[1]) - (o[1] - p[1]) * (i - p[0])
                u, v, z = e(t[1], t[2]) / A, e(t[2], t[0]) / A, e(t[0], t[1]) / A; at = (slice(j0, j1 + 1), slice(i0, i1 + 1)); d = u * t[0, 2] + v * t[1, 2] + z * t[2, 2]
                m = (u >= -1e-9) & (v >= -1e-9) & (z >= -1e-9) & (d > near[at] + 1e-6); near[at][m] = d[m]; L[at][m] = k; H[at][m] = (u * r[a] + v * r[b] + z * r[c])[m]
        return L, H


def box(x0, y0, z0, x1, y1, z1): return Mf.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])
def outline(pts):
    p = np.asarray(pts, float); q = np.roll(p, -1, 0); return CrossSection([p if (p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum() > 0 else p[::-1]])
def slab(pts, z0, z1): return outline(pts).extrude(z1 - z0).translate([0, 0, z0])
def spin(pts, n=40): return Mf.revolve(outline(pts), n).rotate([-90, 0, 0])       # (radius, height)
def ball(x, y, z, a, b=None, c=None): return Mf.sphere(1, 40).scale([a, b or a, c or a]).translate([x, y, z])
def rod(p, q, r, n=8):
    p, q = np.asarray(p, float), np.asarray(q, float); return Mf.batch_hull([Mf.sphere(r, n * 2).translate(p.tolist()), Mf.sphere(r, n * 2).translate(q.tolist())])
def beam(p, q, w): return Mf.batch_hull([Mf.cube([w] * 3, True).translate(list(map(float, p))), Mf.cube([w] * 3, True).translate(list(map(float, q)))])
def arch(x, y0, y1, r): return [(x - r, y0), (x + r, y0)] + [(x + r * math.cos(a), y1 - r + r * math.sin(a)) for a in np.linspace(0, math.pi, 18)]


def land(f, x0, x1, z0, z1, floor, n=140, paint=None):
    """Ground as a height function f(x, z), with sides down to floor. paint(x, y, z) picks the filament."""
    e = lambda a, b: np.concatenate([[a], np.linspace(a, b, n - 2), [b]]); x, z = np.meshgrid(e(x0, x1), e(z1, z0)); y = np.asarray(f(x, z), float).copy(); y[0] = y[-1] = floor; y[:, 0] = y[:, -1] = floor
    V = np.column_stack([x.ravel(), y.ravel(), z.ravel()]); i = np.arange(n * n).reshape(n, n); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    F = np.vstack([np.column_stack([a, b, c]), np.column_stack([a, c, d])]); return (V, F), (GREEN if paint is None else paint(*V[F].mean(1).T))


def fir(s, x, y, z, h, w, seed=0, up=0.):
    """A conifer: ragged tiers of branches round a trunk."""
    n = max(4, round(h / 3.2)); s.add(spin([(0, 0), (.09 * w, 0), (.07 * w, h * .3), (0, h * .3)], 12).translate([x, y, z]), COAL, up)
    for i in range(n):
        f = i / n; r = w / 2 * (1 - f) ** .85 + .25; y0 = h * (.1 + .86 * f); y1 = min(h, y0 + h * 1.75 / n); a = np.arange(28) * TAU / 28; k = np.where(np.arange(28) % 2, .74, 1.) * (1 + .07 * np.sin(5 * a + seed + 2 * i)); a = a + .5 * i + seed
        V = np.vstack([np.column_stack([x + r * k * np.cos(a), y + y0 - .1 * r * k, z + r * k * np.sin(a)]), [[x, y + y1, z], [x, y + y0 + .3, z]]]); j = np.arange(28); e = (j + 1) % 28
        s.add((V, np.vstack([np.column_stack([e, j, j * 0 + 28]), np.column_stack([j, e, j * 0 + 29])])), GREEN, up)


def tall_cedar(s, x, y, z, h, w, seed=0, up=0.):
    a, f = np.meshgrid(np.linspace(0, TAU, 60, endpoint=False), np.linspace(0, 1, 60)); r = w / 2 * np.sin(math.pi * np.clip(.2 + .8 * f, 0, 1)) ** .75 * (1 + .13 * np.sin(5 * a + 9 * f + seed) * np.sin(16 * f + 3 * a))
    V = np.column_stack([(x + r * np.cos(a)).ravel(), (y + h * f).ravel(), (z + r * np.sin(a)).ravel()]); i = np.arange(3600).reshape(60, 60); j = np.roll(i, -1, 1); p, q, t, u = i[:-1].ravel(), j[:-1].ravel(), j[1:].ravel(), i[1:].ravel()
    s.add((V, np.vstack([np.column_stack([p, t, q]), np.column_stack([p, u, t])])), GREEN, up)


class Wall:
    """Windows and trim on the front (z = z0) or the right side (x = x0) of a building; u runs along it, v up."""
    def __init__(s, scene, z=None, x=None): s.s, s.z, s.x = scene, z, x
    def put(s, pts, out, col, up=0.):
        m = slab(pts, -.2, out); s.s.add(m.translate([0, 0, s.z]) if s.x is None else m.rotate([0, 90, 0]).translate([s.x, 0, 0]), col, up)
    def rect(s, u0, v0, u1, v1, out, col, up=0.): s.put([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], out, col, up)
    def window(s, u0, v0, u1, v1, f=.75, bar=True, mull=False):
        s.rect(u0 - f, v0 - f, u1 + f, v1 + f, .25, CREAM, .55); s.rect(u0, v0, u1, v1, .3, COAL, -.35)
        if bar: s.rect(u0, (v0 + v1) / 2 - .35, u1, (v0 + v1) / 2 + .35, .35, CREAM, .3)
        if mull: s.rect((u0 + u1) / 2 - .35, v0, (u0 + u1) / 2 + .35, v1, .35, CREAM, .3)
        s.rect(u0 - f - .5, v0 - f - .8, u1 + f + .5, v0 - f, .7, CREAM, .5)


def scene(c, s, bodies=True):
    """Put the scene on the canvas."""
    L, H = s.draw(c.X, c.Y); on = np.isfinite(H); low = np.nanpercentile(H, .2); c.L[on] = L[on]; c.Z[on] = np.maximum(BASE, BASE + H[on] - low); c.on = on
    c.body(np.where(on, -distance_transform_edt(on), distance_transform_edt(~on)) * PITCH_XY + .05); return on


def sign(c, x0, y0, x1, y1, t, cap, z):
    """The name on a rounded plaque that stands in front: green letters on cream, a red edge."""
    if PLAIN: return
    back = c.rect(x0 + 2, y1 - 2, x1 - 2, y1 + 7, 1); m = (back < 0) & ~c.on; m &= np.cumsum(c.on[::-1], 0)[::-1] > 0; c.L[m] = COAL; c.Z[m] = BASE; c.body(np.where(m, back, 1e3))      # joins it to the scene
    d = c.body(c.rect(x0, y0, x1, y1, 1.6)); e = np.clip(-d / 1.6, 0, 1); m = d < 0; c.L[m] = RED; c.Z[m] = (z - 1.6 * (1 - np.sqrt(1 - (1 - e) ** 2)))[m]
    c.put(d + 1.5, CREAM, z - .3); c.put(c.words(t, cap, (x0 + x1) / 2, (y0 + y1) / 2), GREEN, z + .6)


def back_text(T, name, about):
    """What the back says: the name, then a line or two about it, wrapped to the outline, with the magnet above or among the lines.
    Gives the outline mirrored to read from behind, a note, and the magnet's place in pixels."""
    PX = pt.PX; h, w = T.shape; W = (w - 1) * PX; on = distance_transform_edt(np.pad(T > 0, 1))[1:-1, 1:-1][:, ::-1] * PX; room = pt.pocket(T, all=True)[:, ::-1]; cy, cx = np.array(np.argwhere(T > 0).mean(0)) * PX; cx = W - cx; ink = on > 1.5
    if not room.any(): raise ValueError("no room for the magnet")
    from functools import lru_cache
    size = lru_cache(None)(lambda s, c: (lambda b: b[2] - b[0])(text(s, c).bounds())); best = None; i = round(cx / PX); spots = [(cx, y) for y in np.arange(cy - 1, cy + 22, 1.5) if round(y / PX) < h and room[round(y / PX), i]]
    side = [0 if not q[i] else min(i - max(np.flatnonzero(~q[:i]), default=0), min(np.flatnonzero(~q[i:]), default=w - i)) * PX for q in ink]      # width free either side of the middle, row by row
    def half(y0, y1, m):
        a, b = round(y0 / PX), round(y1 / PX); return 0 if a < 0 or b >= h or max(y0 - m[1], m[1] - y1) < pt.POCKET + 1.7 else min(side[a:b + 1])
    for cap in np.arange(3.6, 2.45, -.1):
        cap = round(float(cap), 1); head = round(cap * 1.35, 1); words_ = [(q, head) for q in name.split()] + [None] + [(q, cap) for q in about.split()]
        for m in spots:
            for top in np.arange(h * PX - 2, cy - 8, -1.):
                y, rows, k, ok = top, [], 0, True
                while k < len(words_):
                    if words_[k] is None: k += 1; y -= .5 * cap; continue
                    c = words_[k][1]; free = half(y - c * 1.38, y + .1, m); s, n = "", k
                    while n < len(words_) and words_[n] is not None and size((s + " " + words_[n][0]).strip(), c) <= 2 * free: s = (s + " " + words_[n][0]).strip(); n += 1
                    if n == k:
                        y -= .5
                        if y < 2: ok = False; break
                        continue
                    rows.append((s, c, y)); y -= c * 1.62; k = n
                if ok and len([q for q in rows if q[1] == cap]) < 6:
                    ends = [size(s, c) for s, c, _ in rows if c == cap]; gaps = sum(max(0, a[2] - b[2] - a[1] * 1.62 - 2.2) for a, b in zip(rows, rows[1:])); score = -gaps - .35 * abs((top + y) / 2 - cy) - .15 * abs(m[1] - cy - 6) - 6 * (min(ends) < .45 * max(ends)) - .5 * abs(m[0] - cx)
                    if best is None or score > best[0]: best = (score, cap, rows, m)
        if best: break
    if best is None: raise ValueError(f"no room on the back for {name}")
    _, cap, rows, m = best; o = CrossSection()
    for s, c, y in rows: q = text(s, c); b = q.bounds(); o += q.translate([cx - (b[0] + b[2]) / 2, y - c])
    return o.mirror([1, 0]).translate([W, 0]), (cap, [s for s, _, _ in rows]), (round((W - m[0]) / PX), round(m[1] / PX))


@piece("gf-city-hall", 76, 76)
def city_hall(X, Y):
    c = Canvas(X, Y); s = Scene(24, 20, (.07, .03, .25), (0, -14.5), .86); W, H, D = 25, 28, 26
    s.add(box(-32, -2.5, -D - 5, 31, 0, 11), GREEN); s.add(box(-4.6, -2.4, 0, 4.6, .25, 11.2), CREAM)
    s.add(box(-W - .5, 0, -D - .5, W + .5, 3, .6), CREAM, .2); s.add(box(-W, 0, -D, W, H, 0), RED)
    f, g = Wall(s, z=0), Wall(s, x=W)
    for u in (-W + 1.5, -7.6, 7.6, W - 1.5): f.rect(u - 1.4, 3, u + 1.4, H - 5, .9, RED, .35)
    for z0, z1 in ((-3, -.1), (-D, -D + 2.9)): g.rect(-z1, 3, -z0, H - 5, .9, RED, .35)
    # frieze, cornice and parapet run right round; the roof sits lower
    s.add(box(-W - .4, H - 5, -D - .4, W + .4, H - 2, .5), CREAM, .2); s.add(box(-W - 1.7, H - 2, -D - 1.7, W + 1.7, H - .4, 1.8), CREAM, .5)
    s.add(box(-W, H - 1, -D, W, H + 2.4, 0) - box(-W + 1.4, H, -D + 1.4, W - 1.4, H + 3, -1.4), RED); s.add(box(-W + 1.4, H, -D + 1.4, W - 1.4, H + .3, -1.4), COAL)
    f.rect(-W - .4, H - 5.8, W + .4, H - 4.9, .75, COAL)
    for u in (-W + 1.5, -7.6, 7.6, W - 1.5): f.rect(u - 1.5, H - 4.4, u + 1.5, H - 2.4, 1.3, CREAM, .3)
    for m in (-16.4, 0, 16.4):
        for q in (-2.5, 2.5): f.window(m + q - 1.35, 16, m + q + 1.35, 20.6)
    for m in (-16.4, 16.4): f.window(m - 2.8, 6, m + 2.8, 11.6)
    for m in (7.6, 13.2, 18.8): g.window(m - 1.2, 16, m + 1.2, 20.6, f=1.2, bar=False); g.window(m - 1.2, 6, m + 1.2, 11.6, f=1.2, bar=False)
    # the porch: two brick piers, a curved hood, doors and steps you could climb
    for x in (-5.2, 3): s.add(box(x, 1.8, 0, x + 2.2, 11.2, 5), RED); s.add(box(x - .3, 1.8, 0, x + 2.5, 3.2, 5.4), CREAM)
    f.rect(-3, 2, 3, 10.6, .3, CREAM, .3)
    for q in (-2.45, .3): f.rect(q, 2.2, q + 2.15, 8, .45, COAL); f.rect(q, 8.7, q + 2.15, 10.2, .45, COAL)
    s.add(box(-6.4, 10.8, 0, 6.4, 12.6, 6.4), CREAM, .5); a = [(6.2 * math.cos(t), 12.5 + 3.9 * math.sin(t)) for t in np.linspace(0, math.pi, 30)]; s.add(slab(a, 0, 6.1), CREAM, .4)
    s.add(slab([(x * .74, 12.9 + (y - 12.5) * .72) for x, y in a], 0, 6.3), COAL, .1)
    for i in range(4): w = 5.6 + .6 * i; h = 2.6 - .65 * i; s.add(box(-w, 0, 0, w, h, 5.6 + 1.35 * i), CREAM, .3); s.add(box(-w + .2, h - .65, 5, w - .2, h - .4, 5.63 + 1.35 * i), COAL, -.1)
    # the copper clock tower, set back on the roof
    tx, tz, t = 13.8, -8, 4.6; s.add(box(tx - t - .5, H, tz - t - .5, tx + t + .5, H + 3, tz + t + .5), CREAM); s.add(box(tx - t, H, tz - t, tx + t, H + 13, tz + t), COAL); s.add(box(tx - t - 1.1, H + 12.4, tz - t - 1.1, tx + t + 1.1, H + 14, tz + t + 1.1), COAL, .5)
    dome = [(0, 0), (4.7, 0), (4.6, 1.8), (4.1, 3.7), (3.1, 5.4), (1.6, 6.6), (.9, 7), (.9, 8.6), (1.3, 9.2), (.9, 10.2), (0, 10.8)]; s.add(spin(dome).translate([tx, H + 14, tz]), COAL)
    for i in range(8): q = i * TAU / 8 + .2; s.add(union([rod((tx + (r + .1) * math.cos(q), H + 14 + y, tz + (r + .1) * math.sin(q)), (tx + (r2 + .1) * math.cos(q), H + 14 + y2, tz + (r2 + .1) * math.sin(q)), .33, 5) for (r, y), (r2, y2) in zip(dome[1:5], dome[2:6])]), COAL, .35)
    for w, m in ((Wall(s, z=tz + t), tx), (Wall(s, x=tx + t), -tz)):
        r = 4.; cy = H + 7.8; w.put([(m + r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(0, TAU, 48)[:-1]], .4, CREAM, .5)
        if w.x is None:
            for i in range(4): a = i * TAU / 4; p = np.array([math.sin(a), math.cos(a)]); n = np.array([p[1], -p[0]]) * .48; o = np.array([m, cy]); w.put([o + 2.5 * p - n, o + 2.5 * p + n, o + 3.4 * p + n, o + 3.4 * p - n][::-1], .5, COAL, .6)
        for a, l, b in ((-55, 1.5, .46), (52, 2.1, .42)): p = np.array([math.sin(math.radians(a)), math.cos(math.radians(a))]); n = np.array([p[1], -p[0]]) * b; o = np.array([m, cy]) - .3 * p; w.put([o - n, o + n, o + l * p + n, o + l * p - n][::-1], .55, COAL, .9)
    fir(s, -26.5, 0, 6, 27, 10.5, 1, .4); 
    for x, z, h, k in ((21, 6.2, 19, 1), (26, 5.4, 22, 2), (28.8, -1.5, 18, 5)): tall_cedar(s, x, 0, z, h, 5.6, k, .4)
    for x, z in ((-19, 4), (-14.6, 4.2), (-10.4, 4), (10.4, 4), (14.8, 4.2)): s.add(ball(x, 1, z, 2.3, 2, 1.9), GREEN, .5)
    scene(c, s); sign(c, -33, -33.5, 33, -23, "GRAND FORKS, BC", 4.6, 12.); return c


@piece("gf-courthouse", 80, 68)
def courthouse(X, Y):
    c = Canvas(X, Y); s = Scene(-22, 20, (-.07, .03, .25), (2, -14.5), .84); W, D = 29, 22
    s.add(box(-35, -2.5, -D - 4, 35, 0, 15), GREEN); s.add(box(-4.6, -2.4, 0, 4.6, .25, 15.2), CREAM)
    def block(x0, x1, z, top, cap=1.3):
        s.add(box(x0, 0, -D, x1, top, z) - box(x0 + 1.4, top - 1, -D + 1.4, x1 - 1.4, top + 1, z - 1.4), RED); s.add(box(x0 + 1.4, top - 1.2, -D + 1.4, x1 - 1.4, top - .8, z - 1.4), COAL)
        s.add(box(x0 - .7, top, -D - .7, x1 + .7, top + cap, z + .7) - box(x0 + 1.4, top - 1, -D + 1.4, x1 - 1.4, top + 9, z - 1.4), CREAM, .4); s.add(box(x0 - .6, 0, -D - .6, x1 + .6, 3, z + .7), CREAM, .2)
    block(-W, W, 0, 24); block(-15, 15, 2.6, 27.5); block(-6.6, 6.6, 4, 30.5)
    f, m, t, g = Wall(s, z=0), Wall(s, z=2.6), Wall(s, z=4), Wall(s, x=-W)
    def left(u0, v0, u1, v1, col, out, up): s.add(box(-W - out, v0, u0, -W + .2, v1, u1), col, up)
    left(-D - .6, 19.6, .6, 20.6, CREAM, .5, .4)
    for z in (-18.2, -12.4, -6.6): 
        for v0, v1 in ((5.4, 10.6), (13.6, 18.4)): left(z - 1.7, v0 - 1, z + 3.1, v1 + 1, CREAM, .3, .4); left(z - .6, v0, z + 2, v1, COAL, .4, -.3)
    for q in (-1, 1):
        f.rect(*sorted((q * 15, q * W))[:1], 19.6, max(q * 15, q * W), 20.5, .6, CREAM, .4)
        for u in (18.7, 24.1): f.window(q * u - 1.35 + 0, 5, q * u + 1.35, 10, mull=False)
        for u in (18, 21.7, 25.4): f.put(arch(q * u, 12.8, 18.6, 1.75), .25, CREAM, .6); f.put(arch(q * u, 13.4, 18, 1.1), .35, COAL, -.35)
        f.rect(q * 21.7 - 6.2, 12, q * 21.7 + 6.2, 12.9, .7, CREAM, .5)
        m.put(arch(q * 10.8, 5.6, 16.4, 2.5), .25, CREAM, .6); m.put(arch(q * 10.8, 6.4, 15.6, 1.7), .35, COAL, -.35); m.rect(q * 10.8 - 1.8, 10.6, q * 10.8 + 1.8, 11.3, .45, CREAM, .2); m.rect(q * 10.8 - 3, 4.9, q * 10.8 + 3, 5.8, .8, CREAM, .5)
        for u in (9, 12.6): m.window(q * u - 1.05, 20, q * u + 1.05, 23.6, f=.6, bar=False)
    m.rect(-15.4, 17.8, 15.4, 18.6, .5, CREAM, .3)
    # upper gable and its half-round window
    a = [(3.3 * math.cos(i), 20.4 + 3.3 * math.sin(i)) for i in np.linspace(0, math.pi, 24)]; t.put([(x * 1.3, 20 + (y - 20.4) * 1.28) for x, y in a], .5, CREAM, .5); t.put(a, .6, COAL, -.3)
    for u in (-1.15, 1.15): t.rect(u - .33, 20.4, u + .33, 23.6, .65, CREAM, .3)
    gable = lambda w, y, h, b: [(-w, y), (0, y + h), (w, y), (w, y + b), (0, y + h + b), (-w, y + b)]
    s.add(outline(gable(7.6, 25.6, 3.4, 1.3)).extrude(2.2).translate([0, 0, 3.6]), CREAM, .6)
    # the entrance stands well forward: stone piers with dark joints, a gable, an arched door and wide steps
    porch = outline([(-6.4, 0), (6.4, 0), (6.4, 14.4), (0, 18.6), (-6.4, 14.4)]) - outline(arch(0, -1, 11.6, 2.8)); s.add(porch.extrude(7).translate([0, 0, 2.6]), CREAM, .2)
    for q in (-1, 1):
        for i in range(5): s.add(box(min(q * 3.7, q * 6.6), 4.2 + 1.9 * i, 4, max(q * 3.7, q * 6.6), 4.75 + 1.9 * i, 9.72), COAL, -.1)
    s.add(box(-7.2, 13.2, 2.6, 7.2, 14.4, 10.4), CREAM, .4); s.add(outline(gable(7.6, 14.2, 4.6, 1.2)).extrude(8.6).translate([0, 0, 2.6]), CREAM, .6); s.add(slab([(-4.6, 14.7), (4.6, 14.7), (0, 17.6)], 9, 9.8), RED, .1)
    t.put(arch(0, 2.4, 11.4, 2.7), 1.4, COAL); t.rect(-2.7, 8.4, 2.7, 9.1, 1.8, CREAM, .3); t.rect(-.35, 2.4, .35, 8.6, 1.8, CREAM, .3)
    s.add(slab([(-1, 13), (1, 13), (.7, 10.8), (-.7, 10.8)], 9, 10.8), CREAM, .6)
    for i in range(4): w = 7 + .8 * i; h = 2.6 - .65 * i; s.add(box(-w, 0, 3, w, h, 10.4 + 1.35 * i), CREAM, .3); s.add(box(-w + .2, h - .65, 9, w - .2, h - .4, 10.43 + 1.35 * i), COAL, -.1)
    fir(s, 27.5, 0, 6.5, 25, 10.5, 2, .4); fir(s, -29, 0, 7, 14, 7.5, 4, .4)
    for q in (-1, 1):
        for u in (11, 15.4, 19.6): s.add(ball(q * u, 1, 6, 2.3, 2, 1.9), GREEN, .5)
    scene(c, s); sign(c, -32, -31.5, 32, -21.3, "GRAND FORKS, BC", 4.6, 13.); return c


def near_line(x, z, pts, w):
    """How far (x, z) is inside a band of widths w along a line."""
    P = spline(pts); w = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(w)), w); d = np.full(np.shape(x), -1e3)
    for (a, b), r in zip(P, w): d = np.maximum(d, r - np.hypot(x - a, z - b))
    return d


def hump(x, z, a, b, w, d, h, p=1.5): return h * np.exp(-(np.abs((x - a) / w) ** 2 + np.abs((z - b) / d) ** 2) ** (p / 2))


@piece("gf-black-bridge", 80, 68)
def bridge(X, Y):
    c = Canvas(X, Y); s = Scene(18, 24, (.05, .06, .22), (-1.5, -9.5), .84); W = 36
    river = lambda x, z: np.hypot(np.maximum(0, abs(x + .25 * z) - 13), 0)
    def ground(x, z):
        y = -1.2 + 8.2 * np.clip((abs(x - .15 * z) - 15 - 1.2 * np.sin(z * .35)) / 11, 0, 1) ** .8 + .25 * np.sin(x * .8 + z * .5); back = np.clip((-z - 11) / 7, 0, 1)
        hill = hump(x, z, -13, -29, 17, 13, 31) + hump(x, z, 20, -31, 14, 12, 24) + hump(x, z, 4, -36, 12, 9, 14); r = np.sin(x * .62 + 1.5 * np.sin(z * .3)) * np.cos(z * .33 + x * .1); return y + back * (hill * (1 + .07 * r) + 2.4)
    snow = lambda x, y, z: np.where((z < -18) & (y > 23.5 + 2.6 * np.sin(x * 1.05 + .4 * z)), CREAM, GREEN)
    s.add(*land(ground, -W, W, -34, 13, -4, 260, snow)); s.add(box(-W, -4, -34, W, 0, 13), CREAM)
    r = np.random.default_rng(5)
    for x, z, l in ((-9, 9, 8), (2, 10.6, 9), (10, 7.4, 6), (-2.5, 7.4, 7), (7, -7.5, 7), (-7, -7, 7), (12.5, 11, 5), (-11, 5.6, 5)): s.add(union([rod((x - l / 2, 0, z), (x, .1, z + .5), .34), rod((x, .1, z + .5), (x + l / 2, 0, z - .1), .34)]), COAL, .3)
    # stone pier with a pointed nose, then the two black spans
    s.add(Mf.batch_hull([box(-2.6, -1, -5, 2.6, 7.4, 5), box(-3.4, -1, -6, 3.4, 0, 7), rod((0, -.5, 8.4), (0, 6.4, 6.4), .5)]), CREAM, .3)
    for y in (1.6, 3.5, 5.4): s.add(box(-3.4 + .1 * y, y, -6, 3.4 - .1 * y, y + .5, 5.5 + .1 * (5 - y)) , COAL, .3)
    y, h, w = 8.6, 12.5, 1.35
    s.add(box(-W - .5, 7, -4.6, W + .5, y, 4.6), COAL, .3); 
    for i in range(24): s.add(box(-W + .6 + 3 * i, y - .3, -3, -W + 2 + 3 * i, y + .15, 3), CREAM)
    for x0, x1 in ((-W, -.7), (.7, W)):
        n = 6; p = (x1 - x0) / n; t = y + h; q = lambda i, v, z: (x0 + p * i, v, z)
        for z in (-3.9, 3.9):
            up = .5 if z > 0 else 0; frame = [(q(0, y, z), q(1, t, z)), (q(1, t, z), q(n - 1, t, z)), (q(n - 1, t, z), q(n, y, z)), (q(0, y, z), q(n, y, z))]; web = [(q(i, y, z), q(i, t, z)) for i in range(1, n)]
            if z > 0: web += [(q(i, t, z), q(i + (1 if i < n / 2 else -1), y, z)) for i in range(1, n) if i != n / 2]
            for a, b in frame: s.add(beam(a, b, w * 1.15), COAL, up)
            for a, b in web: s.add(beam(a, b, w * .85), COAL, up)
        for i in range(1, n): s.add(beam(q(i, t, -3.9), q(i, t, 3.9), 1.1), COAL)
    for x, z, h_, k in ((-30, 9, 15, 1), (-24.5, 9.6, 10, 2), (31, 9, 13, 3), (25.6, 9.8, 8.6, 4), (-32, -12, 17, 5), (-3, -15, 13, 6), (3, -15.5, 16, 7), (33, -12, 15, 8), (27.5, -13, 11, 9)): fir(s, x, float(ground(np.array(x * 1.), np.array(z * 1.))) - .6, z, h_, h_ * .44, k, .3)
    scene(c, s); sign(c, -32, -31, 32, -20.8, "GRAND FORKS, BC", 4.6, 12.); return c


@piece("gf-observation-mountain", 68, 68)
def mountain_badge(X, Y):
    c = gf.mountain_badge(X / 1.25, Y / 1.25); R = 23.6; r = np.hypot(X, Y); c.X, c.Y = X, Y; c.out = r - 32.6; ring = np.clip((r - 28.3) / 4.4, -1, 1); letters = c.L == CREAM; c.Z = c.Z + 1.6 + 1.7 * np.sqrt(np.clip(1 - ring ** 2, 0, 1))
    letters &= (r > 25) & (r < 30.9); c.Z = np.where(letters, c.Z, 7.4 + 1.7 * np.sqrt(np.clip(1 - ring ** 2, 0, 1))); c.L = np.where(letters, GREEN, np.where((r > 24.8) & (r < 31.2), CREAM, RED))
    if PLAIN: ring = np.clip((r - 26) / 2.4, -1, 1); c.L[:] = RED; c.Z = 6.4 + 2.4 * np.sqrt(np.clip(1 - ring ** 2, 0, 1)); c.out = r - 28.4
    s = Scene(0, 27, (0, .1, .22), (0, -6.8)); G = [(-30, -2), (-20, 3), (-11, 4), (-4, 9), (3, 13), (8, 19), (11, 28), (13, 46)]; K = [(27, -3.5), (17, 0), (18, 5), (12, 9), (6, 13)]
    water = lambda x, z: np.maximum(near_line(x, z, G, [2.4, 2.6, 2.8, 3.0, 4.2, 5, 5.6, 6.4]), near_line(x, z, K, [1.3, 1.6, 2, 2.4, 2.6]))
    def ground(x, z):
        q = np.arctan2(z + 17, x - 5); d = np.hypot((x - 5) / np.where(x < 5, 20, 13.5), (z + 17) / 13); peak = 20 * np.clip(1 - d, 0, 1) ** .95 * (1 + .16 * np.sin(9 * q + 2.2 * np.sin(5 * d)) * np.clip(3 * d, 0, 1)) + 5.5 * np.exp(-((x + 11) / 6) ** 2 - ((z + 13) / 7) ** 2)
        far = hump(x, z, -23, -24, 9, 6, 11) + hump(x, z, 25, -24, 8, 6, 12); return np.where(water(x, z) > 0, -1.4, .6 + .2 * np.sin(x * .9) * np.sin(z * .8)) + peak + far
    def rock(x, y, z):
        q = np.arctan2(z + 17, x - 5); d = np.hypot((x - 5) / np.where(x < 5, 20, 13.5), (z + 17) / 13); return np.where((y > 4.5) & (d < .84) & (np.sin(9 * q + 2.2 * np.sin(5 * d) + 2.5) > .62), CREAM, GREEN)
    s.add(*land(ground, -31, 31, -30, 44, -3, 300, rock)); s.add(box(-31, -3, -30, 31, 0, 44), CREAM)
    for p in ([(-19, 2.6), (-14, 3.4), (-10, 4.6)], [(-6, 8), (-2, 10), (1.5, 12)], [(4, 15), (6.6, 18), (7.6, 22)], [(17.6, 3.6), (15.4, 6.6), (12.4, 8.6)], [(9, 14), (10, 17), (11, 20)]): s.add(union([rod((a, 0, b), (d, 0, e), .36) for (a, b), (d, e) in zip(p, p[1:])]), COAL, .25)
    for x, z, w, h in ((-13, -.8, 3.4, 2.6), (-8.4, .4, 3, 3.2), (-3.6, 1.6, 3.6, 2.6), (1.6, 3.4, 3.2, 3.2), (6.4, 3.2, 3.6, 2.6), (11, 1.6, 3.2, 3)):
        s.add(box(x - w / 2, 0, z - 1.6, x + w / 2, h, z + 1.6), CREAM, .3); s.add(outline([(x - w / 2 - .6, h), (x + w / 2 + .6, h), (x, h + 2)]).extrude(4).translate([0, 0, z - 2]), RED, .5); s.add(box(x - .55, 0, z, x + .55, 1.7, z + 1.75), COAL, .2)
    for x, z, h, k in ((-19, -3, 9, 1), (-15.6, -5, 7, 2), (20.6, -6, 9, 3), (-18, 11, 8, 4), (-13, 13, 6.4, 5), (17.6, 13, 7.4, 6), (-9, 17, 6.4, 7), (15.4, 17.6, 6, 8)): fir(s, x, .4, z, h, h * .5, k, .3)
    sx, sy = -10.4, 9.4; s.add(ball(sx, sy, -30, 3.3, 3.3, 3), RED, 1.4)
    for i in range(12): a = i * TAU / 12; s.add(rod((sx + 4.5 * math.cos(a), sy + 4.5 * math.sin(a), -30), (sx + 6 * math.cos(a), sy + 6 * math.sin(a), -30), .45), RED, .8)
    L, H = s.draw(X, Y); on = np.isfinite(H) & (r < R); H = np.where(np.isfinite(H), H, np.nanmin(H)); low = np.percentile(H[on], .5); m = r < R; c.L[m] = np.where(L[m] < 0, CREAM, L[m]); c.Z[m] = np.maximum(BASE, BASE + H[m] - low); return c


@piece("gf-borscht", 72, 74)
def borscht(X, Y):
    c = Canvas(X, Y); p = math.radians(27); k = .25; s = Scene(0, 27, (0, k * math.sin(p), k * math.cos(p)), (0, -13)); si, co = math.sin(p), math.cos(p); r = np.random.default_rng(4)
    prof = [(12, 0), (12.6, 2.6), (12, 3.2), (18, 5.6), (23.4, 9.6), (27.4, 15), (29.4, 21), (30, 25)]; P = np.array(spline(prof[2:])); rad = lambda y: np.interp(y, P[:, 1], P[:, 0])
    s.add(spin([(0, 0), (12, 0), (12.6, 2.6), (12, 3.2), *map(tuple, P[1:]), (27.4, 25), (26, 21), (0, 21)], 160), CREAM); band = lambda y0, y1, o: spin([(10, y0)] + [(rad(y) + o, y) for y in np.linspace(y0, y1, 12)] + [(10, y1)], 160)
    
    if PLAIN: s.add(band(12.6, 20.4, .15), RED, .2)
    else: s.add(band(19.9, 21.2, .15), RED, .2); s.add(band(11.6, 12.8, .15), RED, .2)
    s.add(Mf.revolve(CrossSection.circle(.95, 20).translate([28.7, 0]), 160).rotate([-90, 0, 0]).translate([0, 25, 0]), COAL, .3); s.add(spin([(0, .9), (12.7, .9), (12.7, 2), (0, 2)], 120), RED, .2)
    # soup with a slow swirl, vegetables, sour cream, dill and a spoon
    n = 160; ang, d = np.meshgrid(np.linspace(0, TAU, n), np.linspace(0, 27.2, 60)); y = 21.4 + .28 * np.sin(d * .9 - 2 * ang); V = np.column_stack([(d * np.cos(ang)).ravel(), y.ravel(), (d * np.sin(ang)).ravel()]); i = np.arange(n * 60).reshape(60, n); a, b, e, f = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); s.add((V, np.vstack([np.column_stack([a, b, e]), np.column_stack([a, e, f])])), RED)
    for x, z, q, col in ((-17, -8, 20, CREAM), (-8, -17, 50, CREAM), (15, -10, 10, CREAM), (17, 6, 35, CREAM), (-16, 9, 60, CREAM), (4, 17, 25, CREAM), (-21, 1, 15, RED), (7, -19, 40, RED), (-6, 17.5, 10, RED), (21, -2, 60, RED)):
        s.add(Mf.batch_hull([Mf.cube([4.2, 3, 3.4], True).rotate([8, q, 6]), Mf.sphere(2.1, 16)]).translate([x, 22, z]), col, .35)
    s.add(ball(0, 21.6, 0, 9.6, 3.4, 7.6), CREAM, .6); s.add(ball(-1, 23.6, -.4, 6.2, 3.4, 4.6), CREAM, .6); s.add(ball(-.4, 25.8, -.8, 3, 2.8, 2.4), CREAM, .6)
    def dill(x, y, z, q, l, up):
        co_, si_ = math.cos(math.radians(q)), math.sin(math.radians(q)); at = lambda u, v: (x + u * co_ - v * si_, y, z + u * si_ + v * co_); s.add(rod(at(-l / 2, 0), at(l / 2, 0), .42), GREEN, up)
        for i in range(4):
            u = -l / 2 + 1.2 + i * l / 5
            for h in (-1, 1): s.add(rod(at(u, 0), at(u + 1.5 - .2 * i, h * (2.3 - .35 * i)), .4), GREEN, up)
    dill(.6, 27.4, 1.6, -20, 8.4, 1.1); dill(-12, 22.4, -1.4, 60, 7, .8); dill(11.4, 22.4, 12, 15, 7.4, .8); dill(14, 22.4, -17, -20, 6, .8)
    s.add(Mf.batch_hull([rod((14, 22, -14), (28, 34, -28), 1.4, 12), ball(29.6, 35.6, -29.6, 2.3, 1.8, 2.3)]), COAL, .6)
    scene(c, s)
    def round_front(y): R_ = rad(y); return R_ * np.arcsin(np.clip(X / R_, -1, 1)), (Y - (y * co - np.sqrt(np.clip(R_ ** 2 - X ** 2, 0, None)) * si) + 13) / co
    def paint(d, col, up): m = (d < 0) & c.on; c.L[m] = col; c.Z[m] += up
    u, v = round_front(16.5); 
    if PLAIN:
        q = (u + 4) % 8 - 4; paint(np.maximum(abs(q) + abs(v) * 1.1 - 3, abs(u) - 28), CREAM, .5); paint(np.maximum(abs(q) + abs(v) * 1.1 - 1.5, abs(u) - 28), GREEN, .3); paint(np.maximum(abs(abs(q) - 4) + abs(v) - .9, abs(u) - 28), CREAM, .5)
    else: paint(words(u, v, "GRAND FORKS", 5.2), GREEN, .8)
    u, v = round_front(9.2); q = (u + 2.3) % 4.6 - 2.3; edge = abs(u) - 12.4; paint(np.maximum(abs(q) + abs(v) - 1.35, edge), RED, .4); paint(np.maximum(abs(abs(q) - 2.3) + abs(v) - .8, edge), GREEN, .4); return c


def shade(c, path, k=1):
    """A quick look without Blender."""
    from PIL import Image
    Z = gaussian_filter(np.where(c.out < 0, c.Z, 0), .8); gy, gx = np.gradient(Z, PITCH_XY); n = np.dstack([-gx, -gy, np.ones_like(Z)]); n /= np.linalg.norm(n, axis=2)[..., None]; l = np.array([-.5, .6, .75]); l /= np.linalg.norm(l)
    v = .35 + .75 * np.clip(n @ l, 0, 1); col = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in PAL])[c.L]; im = np.where((c.out < 0)[..., None], col * v[..., None], 205).clip(0, 255).astype("u1")[::-1]; Image.fromarray(im).resize((im.shape[1] * k, im.shape[0] * k)).save(path)


gf.DRAW = DRAW3 = {k: DRAW[k] for k in TITLES}
SETS = {False: ("grand-forks-3D-magnets-with-name-U1-0.4-nozzle-4-colours", "with Grand Forks on the front", "3d-name"),
        True: ("grand-forks-3D-magnets-picture-only-U1-0.4-nozzle-4-colours", "picture only, no words on the front", "3d-plain")}


def solid(V, F): return Mf(mf.Mesh(np.asarray(V, np.float32), np.asarray(F, np.uint32)))


def pack3(got, out, plain):
    """One project file: all five on the first plate, then each alone. Named, with plate pictures. Gives the pictures still to take."""
    import phone_plates; from phone_plates import PRINTERS, place, write as write_parts
    name, what, pic = SETS[plain]; os.makedirs(out + "/pictures", exist_ok=True); say = "U1, 0.4 nozzle - 1 charcoal, 2 brick red, 3 cream, 4 green"
    t = [(TITLES[i] + " 3D magnet", [(f, solid(V, F)) for f, V, F in got[i, plain]]) for i in TITLES]
    plates = [(f"All five 3D magnets, {what} - {say}", t)] + [(f"{n}, {what} - {say}", [(n, ps)]) for n, ps in t]; spot = lambda o, bed: {i: (x, y - (34 if len(o) > 1 else 30)) for i, (x, y) in place(o, bed).items()}
    f = f"{out}/{name}.3mf"; phone_plates.place = spot; write_parts(f, PRINTERS["snapmaker-u1"] | {"process": pt.FINE}, plates, PAL, once=True); phone_plates.place = place; jobs = []
    for q, (_, things) in enumerate(plates):
        at = spot(things, 270); jobs.append(([(V + [*at[j], 0], F, k) for j, (_, ps) in enumerate(things) for V, F, k in [merged(ps)]], PAL, 1600 if q == 0 else 900, 24, f"{out}/pictures/{pic}-{'all-five' if q == 0 else list(TITLES)[q - 1][3:]}.png"))
        P = np.vstack([V for V, _, _ in jobs[-1][0]]); assert P[:, :2].min() > 5 and P[:, 0].max() < 265 and P[:, 1].max() < 205, "too close to the edge or the wipe tower"
    return f, jobs, f"Grand Forks BC 3D magnets, {what} - {say}"


def back_shot(got, out):
    """All five backs, seen from behind."""
    things, x = [], 0
    for i in TITLES:
        V, F, k = merged([(f, solid(V, F)) for f, V, F in got[i, False]]); V = V * [-1, 1, -1]; V = V - V.min(0); things.append((V + [x % 225, -80 * (x // 225), 0], F, k)); x += 75
    return things, PAL, 1600, 24, out + "/pictures/3d-backs.png"


def build3(a):
    global PLAIN
    id, PLAIN = a; keep = pt.label, pt.pocket; spot = []
    def label(T, name, least): o, how, at = back_text(T, name, ABOUT[id]); spot.append(at); return o, how
    pt.label = label; pt.pocket = lambda T, name=None, all=False: keep[1](T, all=True) if all else (spot[-1], (np.array(spot[-1]) - np.argwhere(T > 0).mean(0)[::-1]).round() * pt.PX)
    try: return a, four(id)
    finally: pt.label, pt.pocket = keep


if __name__ == "__main__":
    from multiprocessing import get_context
    import pickle
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); p = out + "/built.pkl"; got = pickle.load(open(p, "rb")) if os.path.exists(p) else {}; todo = [(i, q) for q in (False, True) for i in TITLES if (i, q) not in got or i in sys.argv[2:]]
    with get_context("spawn").Pool(4, maxtasksperchild=1) as pool:
        for a, r in pool.imap_unordered(build3, todo, 1): got[a] = r
        pickle.dump(got, open(p, "wb")); files = [pack3(got, out, q) for q in (False, True)]; pool.map(shot, [j for j in [j for _, jobs, _ in files for j in jobs] + [back_shot(got, out)] if todo or not os.path.exists(j[-1])], 1)
    for f, jobs, note in files: finish(f, [j[-1] for j in jobs], note, wipe_tower_x=["120"] * len(jobs), wipe_tower_y=["215"] * len(jobs))
