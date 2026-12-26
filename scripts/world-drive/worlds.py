"""The planets, moons and places World Drive drives on, as magnets and coasters, from the same NASA maps.

python3 worlds.py <World Drive checkout> <pictures folder> [id ...]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.color import rgb2lab
from relief import LAB, P, clean, pair, picture, pocket

# world: (name, radius m, metres a step, columns, view lat, lon, filaments dark to light, share of the ground each covers)
WORLDS = {
    "moon": ("The Moon", 1737400, 1, 1440, 8, 0, ["charcoal", "grey", "white"], [.24, .66]),
    "mars": ("Mars", 3389500, 1, 2880, 0, -75, ["brown", "terracotta", "orange", "cream"], [.16, .62, .93]),
    "mercury": ("Mercury", 2439400, 1, 2880, 20, 160, ["charcoal", "grey", "white"], [.2, .9]),
    "venus": ("Venus", 6051800, 1, 2880, 10, 70, ["brown", "orange", "yellow", "cream"], [.1, .5, .93]),
    "pluto": ("Pluto", 1188300, 1, 2880, 18, 178, ["brown", "tan", "cream"], [.18, .52]),
    "phobos": ("Phobos", 11100, 1, 2880, 5, -40, ["brown", "tan"], [.14]),
}
# Worlds with a picture but no ground: (name, view lat, lon, filaments, how much to push the contrast)
PHOTOS = {
    "earth": ("Earth", 36, -88, ["blue", "green", "tan", "white"], 1),
    "jupiter": ("Jupiter", -8, -60, ["terracotta", "tan", "cream", "brown"], 1.7),
    "uranus": ("Uranus", 0, 0, ["sky"], 1),
    "neptune": ("Neptune", -10, 0, ["blue", "navy", "sky"], 2.6),
    "io": ("Io", 5, 150, ["yellow", "cream", "orange", "brown"], 1.5),
}
# id: (name, world, lat, lon, km across, filaments by height: the share of the ground under each step; None goes by the picture)
PLACES = {
    "olympus-mons": ("Olympus Mons", "mars", 18.6, -133.8, 900, [.3, .62, .93]),
    "valles-marineris": ("Valles Marineris", "mars", -8, -68, 2700, [.1, .42, .8]),
    "tharsis": ("Tharsis volcanoes", "mars", 2, -112, 2700, [.2, .6, .965]),
    "sputnik-planitia": ("Pluto's heart", "pluto", 20, 178, 1500, None),
}
COASTERS = ["earth", "moon", "mars", "jupiter", "pluto", "olympus-mons", "valles-marineris"]
ROOT = None
_maps = {}


def maps(w):
    if w not in _maps:
        _, R, step, cols, *_ = WORLDS[w]
        h = np.fromfile(ROOT / w / "height.bin", "<i2").reshape(cols // 2, cols) * float(step)
        c = np.asarray(Image.open(ROOT / w / "colour.webp").convert("RGB").resize((2880, 1440), Image.LANCZOS)).astype(float)
        _maps[w] = h, c @ [.3, .59, .11]
    return _maps[w]


def at(img, lat, lon, order=1):
    n, m = img.shape
    y, x = (90 - lat) / 180 * n - .5, ((lon + 180) % 360) / 360 * m - .5
    return nd.map_coordinates(np.pad(img, ((0, 0), (8, 8)), mode="wrap"), [np.clip(y, 0, n - 1), x + 8], order=order, mode="nearest")


def seen(lat, lon, u, v):
    """Latitude and longitude of the point at (u right, v up) of a unit globe seen from over lat, lon."""
    a, o = np.radians(lat), np.radians(lon); w = np.sqrt(np.clip(1 - u * u - v * v, 0, 1))
    z = w * np.sin(a) + v * np.cos(a); x = w * np.cos(a) - v * np.sin(a)
    return np.degrees(np.arcsin(np.clip(z, -1, 1))), np.degrees(o + np.arctan2(u, x)), w


def tone(b, w, m, share=None, soft=4):
    """Light and dark (or low and high) as filaments."""
    names, share = WORLDS[w][6], share or WORLDS[w][7]
    s = nd.gaussian_filter(np.where(m, b, b[m].mean()), soft)
    idx = np.digitize(s, np.quantile(s[m], share))
    return clean(idx, m, len(names), 2.5)


def carve(h, m, amount):
    """Heights as relief that keeps both a volcano and its craters in sight."""
    big, small = nd.gaussian_filter(h, 45), nd.gaussian_filter(h, 7)
    n = lambda a: a / max(np.percentile(abs(a[m]), 98), 1e-9)
    r = .5 * n(small - big) + .45 * n(h - small) + .4 * n(big - big[m].mean())
    return np.clip(r, -1.2, 1.2) / 1.2 * amount


def grid(d, rim):
    n = int(np.ceil((d + 2 * rim) / P)) + 6; c = (n - 1) / 2
    y, x = np.mgrid[:n, :n]; x, y = (x - c) * P, (c - y) * P
    return x, y, np.hypot(x, y)


def photo(id, la, lo, m):
    """Filaments by the picture's own colours, and a relief that follows them."""
    names, push = PHOTOS[id][3:]
    f = ROOT / "earth/colour.webp" if id == "earth" else ROOT / f"orrery/{id}.webp"
    I = np.asarray(Image.open(f).convert("RGB")).astype(float) / 255
    c = np.stack([nd.gaussian_filter(at(I[..., k], la, lo), 1.5) for k in range(3)], -1)
    if id == "earth":                       # the sea is what's bluest, the ice what's brightest, the dry land what's red
        sea = c[..., 2] > c[..., 0] * 1.25; ice = c.min(-1) > .55; dry = (c[..., 0] > .36) | (c[..., 0] > c[..., 1] * 1.12)
        idx = np.where(ice, 3, np.where(sea, 0, np.where(dry, 2, 1))); h = nd.gaussian_filter(np.where(idx == 0, 0., 1.) + .8 * c.mean(-1), 1.2)
    else:
        mid = c[m].mean(0); L = rgb2lab(c); M = L[m].mean(0); T = np.array([LAB[n] for n in names])
        L = (L - M) * push + T.mean(0)
        idx = (((L[:, :, None] - T) * [1, .6, .6]) ** 2).sum(-1).argmin(-1); h = c.mean(-1)
    return h, clean(idx, m, len(names), 1.5), names


def disc(id, coaster=False, wide=48):
    place = PLACES.get(id); w = place[1] if place else id
    flat = id in PHOTOS; names = None if flat else WORLDS[w][6]
    d, rim = (88, 3) if coaster else (46 if place else wide, 1.0)
    x, y, r = grid(d, rim); R = d / 2; m = r <= R; out = r <= R + rim
    if not flat: h, c = maps(w)
    if place:
        _, _, lat, lon, km, steps = place; k = km * 500 / WORLDS[w][1] / R
        la, lo, _ = seen(lat, lon, x * k, y * k)
    else:
        lat, lon = PHOTOS[id][1:3] if flat else WORLDS[w][4:6]
        la, lo, f = seen(lat, lon, x / R * .999, y / R * .999)
        la, lo = (np.where(m, q, q0) for q, q0 in ((la, lat), (lo, lon)))
    if flat: hh, idx, names = photo(id, la, lo, m)
    else:
        hh = at(h, la, lo)
        idx = tone(hh, w, m, steps, 2) if place and steps else tone(at(c, la, lo), w, m)
    if coaster:                         # everything stays under the rim, so a glass sits level
        H = np.where(m, 3.1 + carve(hh, m, .8), 4.0)
    else:
        H = 3.4 + carve(hh, m, (1.5 if place else 1.1) * (.6 if flat else 1)) + (0 if place else 2.6 * np.sqrt(np.clip(1 - (r / R) ** 2, 0, 1)))
        H = np.where(m, np.maximum(H, 2.8 if not place else 2.4), 3.4 if place else 2.0)
    base = min(names, key=lambda k: LAB[k][0])
    n = m.shape[0]
    return dict(id=id, H=np.where(out, nd.gaussian_filter(H, .8), 0), idx=np.where(m, idx, -1), model=m, out=out, names=names, base="teal" if id == "uranus" else base,
                pockets=[] if coaster else [(n / 2 * P, n / 2 * P)], room=R + rim, size=(n * P, n * P))


def lump(id):
    """A little moon that isn't round, in its real shape."""
    _, R0, _, _, lat, lon, names, _ = WORLDS[id]; h, c = maps(id)
    la, lo = np.meshgrid(np.linspace(-90, 90, 2400), np.linspace(-180, 180, 4800), indexing="ij")
    rad = R0 + at(h, la, lo); a, o = np.radians(la), np.radians(lo - lon); t = np.radians(lat)
    X, Y, Z = rad * np.cos(a) * np.sin(o), rad * np.sin(a), rad * np.cos(a) * np.cos(o)
    Y, Z = Y * np.cos(t) - Z * np.sin(t), Y * np.sin(t) + Z * np.cos(t)
    front = Z > 0; X, Y, Z = X[front], Y[front], Z[front]; b = at(c, la, lo)[front]
    s = 48 / max(np.ptp(X), np.ptp(Y)); pad = 1.6
    X, Y, Z = X * s, Y * s, Z * s
    W, Hh = int(np.ptp(X) / P + 2 * pad / P), int(np.ptp(Y) / P + 2 * pad / P)
    j, i = ((X - X.min() + pad) / P).astype(int), ((Y.max() - Y + pad) / P).astype(int)
    order = np.argsort(Z); z = np.full((Hh, W), np.nan); q = z.copy()
    z[i[order], j[order]] = Z[order]; q[i[order], j[order]] = b[order]
    m = nd.binary_opening(nd.binary_closing(~np.isnan(z), iterations=3), iterations=3)
    near = nd.distance_transform_edt(np.isnan(z), return_distances=False, return_indices=True); z, q = z[tuple(near)], q[tuple(near)]
    zz = nd.gaussian_filter(z, .8); rough = zz - nd.gaussian_filter(zz, 16)
    H = 2.8 + 2.8 * np.clip(zz / zz.max(), 0, 1) + np.clip(rough / np.percentile(abs(rough[m]), 97), -1.3, 1.3) * .6
    out = nd.distance_transform_edt(~m) * P <= 1
    idx = tone(q, id, m)
    cy, cx = nd.center_of_mass(out)
    return dict(id=id, H=np.where(out, np.where(m, np.maximum(H, 2.6), 2.0), 0), idx=np.where(m, idx, -1), model=m, out=out, names=names, base=names[0],
                pockets=[(cx * P, cy * P)], room=float(nd.distance_transform_edt(out)[int(cy), int(cx)] * P), size=(W * P, Hh * P))


def saturn():
    """A banded ball inside tilted rings."""
    w, h = 74, 40; H_, W = int(h / P), int(w / P)
    y, x = np.mgrid[:H_, :W]; x, y = (x - W / 2) * P, (H_ / 2 - y) * P
    t = np.radians(-14); x, y = x * np.cos(t) + y * np.sin(t), -x * np.sin(t) + y * np.cos(t)
    R, open_ = 13.5, .30; r = np.hypot(x, y); ball = r <= R
    q = np.hypot(x, y / open_); ring = (q > 17.5) & (q < 33.5); gap = (q > 27.6) & (q < 28.9)
    front = ring & (~ball | (y < 0)); ball &= ~front
    lat = (y + .24 * np.sqrt(np.clip(R * R - x * x - y * y, 0, None))) / R
    names = ["tan", "cream", "brown"]
    band = np.digitize(lat, [-.72, -.45, -.3, -.02, .16, .42, .6, .82]); idx = np.array([0, 1, 0, 1, 2, 1, 0, 1, 0])[band]
    idx = np.where(front, np.where(gap, 2, np.where((q < 21.5) | (q > 31.8), 0, 1)), idx)
    H = np.where(front, 3.2 + .25 * np.sin(q * 2.1) - .7 * gap, 0)
    H = np.where(ball, 3.4 + 3.4 * np.sqrt(np.clip(1 - (r / R) ** 2, 0, 1)) + .12 * np.isin(idx, [1]), H)
    m = ball | front; out = nd.binary_closing(np.pad(nd.distance_transform_edt(~m) * P <= 1, 20), iterations=12)[20:-20, 20:-20]
    H = np.where(m, H, 2.2)
    return dict(id="saturn", H=np.where(out, nd.gaussian_filter(H, .7), 0), idx=np.where(m, idx, -1), model=m, out=out, names=names, base="brown",
                pockets=[(W / 2 * P, H_ / 2 * P)], room=R, size=(w, h))


def ball(id, tall, wide=56):
    """A world standing off the fridge as the near side of a real ball, `tall` mm at the middle."""
    names, (lat, lon) = WORLDS[id][6], WORLDS[id][4:6]
    h, c = maps(id); x, y, r = grid(wide, 0); a = wide / 2; m = r <= a
    R = (a * a + (tall - 2) ** 2) / (2 * (tall - 2))
    la, lo, w = seen(lat, lon, *(np.where(m, q, 0) / R for q in (x, y)))
    hh = at(h, la, lo); H = 2 + w * R - (R - tall + 2)
    H = np.where(m, np.maximum(H + carve(hh, m, .9) * np.clip((a - r) / 3, 0, 1), 2), 0)
    n = m.shape[0]
    return dict(id=id, H=H, idx=np.where(m, tone(at(c, la, lo), id, m), -1), model=m, out=m, names=names, base=min(names, key=lambda k: LAB[k][0]),
                pockets=[], room=a, size=(n * P, n * P))


def mono(id, names, tall=0):
    """A world in three greys, bigger and with bolder patches, for a 0.4 mm nozzle."""
    w = WORLDS[id]; WORLDS[id] = w[:6] + (names,) + w[7:]
    try:
        if not tall: return magnet(disc(id, wide=60))
        p = ball(id, tall); p["pockets"], p["room"], p["H"] = pair(p["H"], p["out"]); return p
    finally: WORLDS[id] = w


def plan(id):
    """`mars` is a magnet, `mars-coaster` a coaster."""
    if id.endswith("-coaster"): return disc(id[:-8], True) | {"id": id}
    return magnet(saturn() if id == "saturn" else lump(id) if id == "phobos" else disc(id))


def magnet(p):
    p["pockets"], p["room"], p["H"] = pocket(p["H"], p["out"]); return p


IDS = ["earth", "moon", "mars", "saturn", "jupiter", "mercury", "venus", "uranus", "neptune", "pluto", "io", "phobos"] + list(PLACES) + [c + "-coaster" for c in COASTERS]


def name(id):
    k = id.removesuffix("-coaster"); return {**WORLDS, **PLACES, **PHOTOS, "saturn": ("Saturn",)}[k][0] + (" coaster" if k != id else "")


def start(repo):
    global ROOT
    ROOT = Path(repo) / "drive/public"


if __name__ == "__main__":
    start(sys.argv[1]); dst = Path(sys.argv[2]); dst.mkdir(parents=True, exist_ok=True)
    import multiprocessing as mp; mp.set_start_method("fork")
    def one(id): p = plan(id); picture(p).save(dst / f"{id}.png"); return id
    with mp.Pool(4) as pool: print(*pool.imap_unordered(one, [i for i in IDS if not sys.argv[3:] or i in sys.argv[3:]]))
