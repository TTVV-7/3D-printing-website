"""Shared tools for the shop's ready-to-print models (see README.md).

A model is a list of parts, each a Manifold solid in one filament colour. All
sizes are mm, Z up, sitting on the bed at z = 0 the way it is printed.
"""
import math

import numpy as np
from manifold3d import CrossSection, Error, JoinType, Manifold, Mesh, OpType
from skimage.measure import marching_cubes

TAU = 2 * math.pi
REGISTRY = {}


def model(id, name, collection, about, colours, material="PLA", **meta):
    """Registers a builder. `colours` maps slot -> filament key (palette.json)."""
    def wrap(fn):
        REGISTRY[id] = dict(id=id, name=name, collection=collection, about=about,
                            colours=colours, material=material, build=fn, **meta)
        return fn
    return wrap


# --- 2D -------------------------------------------------------------------
def poly(pts):
    return CrossSection.non_zero([np.asarray(pts, float)])


def circle(r, n=96):
    return CrossSection.circle(r, n)


def rect(w, h, r=0.0, n=48):
    if r <= 0:
        return CrossSection.square([w, h], True)
    r = min(r, w / 2 - 1e-3, h / 2 - 1e-3)
    return CrossSection.batch_hull([circle(r, n).translate([sx * (w / 2 - r), sy * (h / 2 - r)])
                                    for sx in (-1, 1) for sy in (-1, 1)])


def ngon(r, n, rot=0.0):
    a = np.arange(n) * TAU / n + math.radians(rot)
    return poly(np.c_[r * np.cos(a), r * np.sin(a)])


def grow(cs, d):
    return cs.offset(d, JoinType.Round, 2.0, 64)


_FONTS = {}


def text(s, size, font="Poppins-Bold", spacing=0.0):
    """Text as a CrossSection, `size` mm cap height, centred on the origin."""
    import os
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.ttLib import TTFont
    here = os.path.dirname(os.path.abspath(__file__))
    if font not in _FONTS:
        _FONTS[font] = TTFont(os.path.join(here, "../../public/fonts/faces", font + ".ttf"))
    f = _FONTS[font]
    gs, cmap = f.getGlyphSet(), f.getBestCmap()
    out, x = [], 0.0
    for ch in s:
        g = cmap.get(ord(ch), ".notdef")
        pen = DecomposingRecordingPen(gs)
        gs[g].draw(pen)
        loops, cur = [], []
        for op, a in pen.value:
            if op == "moveTo":
                cur = [a[0]]
            elif op == "lineTo":
                cur.append(a[0])
            elif op == "qCurveTo":
                if a[-1] is None:         # a loop with no on-curve points at all
                    s0 = ((a[-2][0] + a[0][0]) / 2, (a[-2][1] + a[0][1]) / 2)
                    cur, a = [s0], (*a[:-1], s0)
                pts = [cur[-1], *a]
                # implied on-curve points between consecutive off-curve ones
                offs, end = pts[1:-1], pts[-1]
                p0 = pts[0]
                for i, c in enumerate(offs):
                    p2 = end if i == len(offs) - 1 else ((c[0] + offs[i + 1][0]) / 2, (c[1] + offs[i + 1][1]) / 2)
                    for t in np.linspace(0, 1, 9)[1:]:
                        cur.append(tuple((1 - t) ** 2 * np.array(p0) + 2 * t * (1 - t) * np.array(c) + t * t * np.array(p2)))
                    p0 = p2
            elif op == "curveTo":
                p0, c1, c2, p3 = map(np.array, (cur[-1], *a))
                for t in np.linspace(0, 1, 13)[1:]:
                    cur.append(tuple((1 - t) ** 3 * p0 + 3 * t * (1 - t) ** 2 * c1 + 3 * t * t * (1 - t) * c2 + t ** 3 * p3))
            elif op in ("closePath", "endPath"):
                if len(cur) > 2:
                    loops.append(np.array(cur, float) + [x, 0])
                cur = []
        out += loops
        x += f["hmtx"][g][0] + spacing * f["head"].unitsPerEm
    cap = getattr(f["OS/2"], "sCapHeight", 0) or 0.7 * f["head"].unitsPerEm
    cs = CrossSection.non_zero(out).scale([size / cap, size / cap])
    a = cs.bounds()
    return cs.translate([-(a[0] + a[2]) / 2, -(a[1] + a[3]) / 2])


# --- 3D -------------------------------------------------------------------
def ext(cs, h, z=0.0, **k):
    return Manifold.extrude(cs, h, **k).translate([0, 0, z])


def box(w, d, h, r=0.0, z=0.0):
    return ext(rect(w, d, r), h, z)


def cyl(r, h, z=0.0, r2=None, n=96):
    return Manifold.cylinder(h, r, r if r2 is None else r2, n).translate([0, 0, z])


def ball(r, at=(0, 0, 0), n=64):
    return Manifold.sphere(r, n).translate(list(at))


def hull(*m):
    return Manifold.batch_hull(list(m))


def union(ms):
    ms = list(ms)
    return Manifold.batch_boolean(ms, OpType.Add) if ms else Manifold()


def chamfer_ext(cs, h, c=0.8, z=0.0, top=True, bottom=False):
    """Extrusion with stepped-round edges (convex-safe on any outline)."""
    layers, n = [], 5
    z0, z1 = z, z + h
    def edge(zz, sign):
        for i in range(n):
            a0, a1 = i / n, (i + 1) / n
            inset = c * (1 - math.sqrt(max(0, 1 - ((a0 + a1) / 2) ** 2)))
            lo = zz + sign * (c * a0)
            layers.append(ext(grow(cs, -inset), c / n + 1e-3, min(lo, lo + sign * c / n) - (1e-3 if sign > 0 else 0)))
    if top:
        edge(z1 - c, 1); z1 -= c
    if bottom:
        edge(z0 + c, -1); z0 += c
    layers.append(ext(cs, z1 - z0, z0))
    return union(layers)


def surface(fn, nu, zs, cap=True):
    """Closed solid from rings: fn(theta array, z) -> (x, y) arrays per level.
    zs may repeat; rings are stitched in order and capped flat at both ends."""
    th = np.arange(nu) * TAU / nu
    rings = []
    for z in zs:
        x, y = fn(th, z)
        rings.append(np.c_[x, y, np.full(nu, z)])
    V = np.concatenate(rings)
    F = []
    i = np.arange(nu)
    j = (i + 1) % nu
    for k in range(len(zs) - 1):
        a, b = k * nu, (k + 1) * nu
        F.append(np.c_[a + i, a + j, b + j])
        F.append(np.c_[a + i, b + j, b + i])
    c0, c1 = len(V), len(V) + 1
    V = np.r_[V, [rings[0].mean(0)], [rings[-1].mean(0)]]
    top = (len(zs) - 1) * nu
    F.append(np.c_[np.full(nu, c0), j, i])
    F.append(np.c_[np.full(nu, c1), top + i, top + j])
    return to_manifold(V, np.concatenate(F))


def to_manifold(V, F):
    m = Mesh(np.asarray(V, np.float32), np.asarray(F, np.uint32))
    m.merge()
    out = Manifold(m)
    if out.status() != Error.NoError:
        raise ValueError(f"not a solid: {out.status()}")
    if out.volume() < 0:
        raise ValueError("inside out")
    return out


def revolve(profile, n=128):
    """Lathe a closed [r, z] outline."""
    return Manifold.revolve(poly(profile), n)


def heightfield(H, w, d, z0=0.0):
    """Solid under a grid of heights (rows = y, cols = x), centred."""
    ny, nx = H.shape
    xs, ys = np.linspace(-w / 2, w / 2, nx), np.linspace(-d / 2, d / 2, ny)
    X, Y = np.meshgrid(xs, ys)
    top = np.c_[X.ravel(), Y.ravel(), H.ravel()]
    bot = np.c_[X.ravel(), Y.ravel(), np.full(H.size, z0)]
    n = H.size
    idx = np.arange(n).reshape(ny, nx)
    a, b, c, e = idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()
    F = [np.c_[a, b, c], np.c_[a, c, e], np.c_[a, c, b] + n, np.c_[a, e, c] + n]
    loop = np.r_[idx[0, :-1], idx[:-1, -1], idx[-1, :0:-1], idx[:0:-1, 0]]
    nxt = np.roll(loop, -1)
    F += [np.c_[loop + n, nxt + n, nxt], np.c_[loop + n, nxt, loop]]
    return to_manifold(np.r_[top, bot], np.concatenate(F))


# --- signed distance shapes, for the soft organic ones ---------------------
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def rotm(rx=0, ry=0, rz=0):
    a, b, c = map(math.radians, (rx, ry, rz))
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return (Z @ Y @ X).astype(np.float32)


class S:
    """An SDF: f(P) with P an (N, 3) array. `|` unions, `&` intersects, `-` cuts."""
    def __init__(self, f):
        self.f = f

    def __call__(self, P):
        return self.f(P)

    def __or__(self, o):
        return S(lambda P: np.minimum(self(P), o(P)))

    def __and__(self, o):
        return S(lambda P: np.maximum(self(P), o(P)))

    def __sub__(self, o):
        return S(lambda P: np.maximum(self(P), -o(P)))

    def blend(self, o, k):
        return S(lambda P: smin(self(P), o(P), k))

    def carve(self, o, k):
        return S(lambda P: smax(self(P), -o(P), k))

    def grow(self, d):
        return S(lambda P: self(P) - d)

    def at(self, x=0, y=0, z=0, rx=0, ry=0, rz=0):
        R, t = rotm(rx, ry, rz), np.array([x, y, z], np.float32)
        return S(lambda P: self((P - t) @ R))

    def mirror(self, k=0.0):
        """This shape and its mirror image across x = 0."""
        def f(P):
            Q = P.copy()
            Q[:, 0] = -Q[:, 0]
            a, b = self(P), self(Q)
            return smin(a, b, k) if k else np.minimum(a, b)
        return S(f)


def ell(x, y, z, a, b, c, rx=0, ry=0, rz=0):
    """Ellipsoid centred at x, y, z with radii a, b, c."""
    r = np.array([a, b, c], np.float32)
    def f(P):
        k0 = np.linalg.norm(P / r, axis=1)
        k1 = np.linalg.norm(P / (r * r), axis=1) + 1e-9
        return k0 * (k0 - 1) / k1
    return S(f).at(x, y, z, rx, ry, rz)


def cone(a, b, ra, rb):
    """Round cone (tapered capsule) from point a to b."""
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    ab = b - a
    L = float(ab @ ab)
    def f(P):
        t = np.clip((P - a) @ ab / L, 0, 1)
        return np.linalg.norm(P - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
    return S(f)


def path(pts, rs, k=0.0):
    out = None
    for i in range(len(pts) - 1):
        c = cone(pts[i], pts[i + 1], rs[i], rs[i + 1])
        out = c if out is None else out.blend(c, k) if k else out | c
    return out


def rbox(x, y, z, hx, hy, hz, r=1.0, rx=0, ry=0, rz=0):
    h = np.array([hx - r, hy - r, hz - r], np.float32)
    def f(P):
        q = np.abs(P) - h
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return S(f).at(x, y, z, rx, ry, rz)


def half(axis, d, sign=1):
    """Half space: axis coordinate * sign <= d."""
    return S(lambda P: sign * P[:, axis] - d)


def mesh(sdf, lo, hi, res=0.7):
    """Marching cubes to a Manifold. Only blocks near the surface are worked
    out in full; the rest keep the value at their centre."""
    B = 8
    ax = []
    for l, h in zip(lo, hi):
        n = int(math.ceil((h - l + 5 * res) / res / B)) * B
        ax.append((l - 2 * res + res * np.arange(n)).astype(np.float32))
    mid = [a.reshape(-1, B).mean(1) for a in ax]
    G = np.stack(np.meshgrid(*mid, indexing="ij"), -1).reshape(-1, 3).astype(np.float32)
    dc = sdf(G)
    shape = [len(m) for m in mid]
    D = np.repeat(np.repeat(np.repeat(dc.reshape(shape), B, 0), B, 1), B, 2).astype(np.float32)
    near = np.argwhere((np.abs(dc) < res * B * 1.7).reshape(shape))
    off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing="ij"), -1).reshape(-1, 3)
    for i in range(0, len(near), 256):
        I = (near[i:i + 256, None] * B + off).reshape(-1, 3)
        P = np.stack([ax[k][I[:, k]] for k in range(3)], 1)
        D[I[:, 0], I[:, 1], I[:, 2]] = sdf(P)
    for side in (D[0], D[-1], D[:, 0], D[:, -1], D[:, :, 0], D[:, :, -1]):
        np.maximum(side, .1, out=side)
    D[np.abs(D) < 1e-4] = 1e-4
    v, f, *_ = marching_cubes(D, 0.0, spacing=(res,) * 3, gradient_direction="descent", allow_degenerate=False)
    v = v + [a[0] for a in ax]
    return to_manifold(v, f)


def biggest(m, keep=0.02):
    """Drops crumbs left by colour splits (under `keep` mm3)."""
    return union([p for p in m.decompose() if p.volume() > keep])


def paint(total, regions):
    """Splits a solid into colours: regions = [(slot, solid)], first wins; the
    rest goes to slot None, returned first."""
    out, rest = [], total
    for slot, r in regions:
        out.append((slot, biggest(rest ^ r)))
        rest = rest - r
    return biggest(rest), out


def flat(m, z=0.0):
    """Cuts flat at z and sits it on the bed."""
    return m.trim_by_plane([0, 0, 1], z).translate([0, 0, -z])


def spin(m, n):
    return union([m.rotate([0, 0, 360 * i / n]) for i in range(n)])
