"""Mountains and conifers, used across the planters, lamps, stands and signs."""
import numpy as np

from lib import *


def ridge(width, base, height, seed, peaks=5, rough=1.0, wrap=True, steep=1.0):
    """A mountain skyline: f(u) -> z for u in 0..width, joining up at the ends."""
    rng = np.random.default_rng(seed)
    n = peaks * 2 + 1
    u0 = (np.arange(n) + rng.uniform(-.32, .32, n)) * width / n
    h0 = base + height * np.where(np.arange(n) % 2 == 0, rng.uniform(.62, 1, n), rng.uniform(.3, .62, n))
    s1, s2 = rng.uniform(.8, 1.35, n), rng.uniform(.8, 1.35, n)
    k = height / width * peaks * 1.15 * steep
    ph = rng.uniform(0, TAU, 8)
    def f(u):
        u = np.asarray(u, float)
        z = np.full(u.shape, base, float)
        for i in range(n):
            for o in ((-width, 0, width) if wrap else (0,)):
                d = u - u0[i] - o
                z = np.maximum(z, h0[i] - k * np.where(d < 0, -d * s1[i], d * s2[i]))
        for j, m in enumerate((7, 13, 23, 37)):
            tri = np.abs(((u / width * m + ph[j]) % 1) - .5) * 2 - .5
            z = z + rough * height * .11 / (1 + j * .7) * tri * np.clip((z - base) / height * 3, 0, 1)
        return np.maximum(z, base)
    return f


def range_cs(f, x0, x1, z0=0.0, n=260, shift=0.0):
    """The skyline as a flat outline from x0 to x1, down to z0."""
    x = np.linspace(x0, x1, n)
    return poly(np.r_[np.c_[x, f(x - shift)], [[x1, z0], [x0, z0]]])


def snow_cs(f, x0, x1, line, n=260, seed=0):
    """Snowcaps: the skyline above a zigzag line near each peak."""
    x = np.linspace(x0, x1, n)
    zig = line + 2.6 * (np.abs((x / 5.2 + seed * .3) % 1 - .5) * 4 - 1)
    low = np.minimum(zig, f(x) + 0)
    top = f(x)
    return poly(np.r_[np.c_[x, top + .4], np.c_[x, low - 1e-3][::-1]]) ^ range_cs(f, x0, x1, line - 8, n)


def conifer(h, w, tiers=5, trunk=.12, x=0.0, z=0.0, lean=0.0):
    """A fir outline: drooping boughs, pointed top, trunk down to z."""
    tw = w * .07 + .45
    R, th = [], h * trunk
    for i in range(tiers):
        a, b = i / tiers, (i + 1) / tiers
        zz = th + (h - th) * a
        r = w / 2 * (1 - a) ** .85
        r2 = w / 2 * (1 - b) ** .85 * .52
        R += [(r, zz - h * .018), (r * .72 + r2 * .1, zz + (h - th) / tiers * .22), (max(r2, .5), th + (h - th) * b - h * .02)]
    R[-1] = (.45, h)
    right = [(tw, 0), (tw, th + h * .02)] + R
    pts = right + [(-a, b) for a, b in right[::-1]]
    return poly([(x + px + lean * pz, z + pz) for px, pz in pts])


def wrap(m, r, seg=1.6):
    """Bends a slab (x along the wall, y up, z = depth 0..t) round a cylinder
    of radius r: x becomes the angle, z the distance out."""
    m = m.refine_to_length(seg)
    def f(v):
        a, d = v[:, 0] / r, r + v[:, 2]
        return np.c_[d * np.sin(a), -d * np.cos(a), v[:, 1]]
    return m.warp_batch(f)
