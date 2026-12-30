"""Turn a photographed 3D model (capture.mjs) into a carved, up-to-4-colour magnet for a 0.2 mm nozzle.

plan(id)  -> the piece as maps on a 0.1 mm grid: height, colour index, outline
"""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.fft import dctn, idctn
from skimage.color import rgb2lab

HERE = Path(__file__).parent
P = .1                                   # grid (mm)
EDGE_H, FACE_H = 2.0, 3.0                # height of the border round the piece, lowest height of the model itself
BORDER = 1.0                             # width of that border
SKIN = .8                                # how deep each colour goes
MAG_R, MAG_H = 3.15, 3.2                 # pocket for a 6 x 3 mm disc magnet
ROOF = MAG_H + .6                        # the least there is over the pocket, from the plate up


def load_palette():
    raw = json.loads((HERE / "../shop-models/palette.json").read_text())
    return {k: (v["hex"] if isinstance(v, dict) else v if isinstance(v, str) else v[-1]) for k, v in raw.items()}


COLOURS = load_palette()
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
lab = lambda c: rgb2lab(np.asarray(c, float).reshape(1, -1, 3))[0]
NAMES = [k for k in COLOURS if k not in ("warmwhite",)]
GLOW = "#00ff66"                         # what glows in the dark, in a photographed model: only this becomes that filament
COLOURS["glow"] = "#cfe6b4"               # glow-in-the-dark green by daylight
LAB = {k: lab(rgb(COLOURS[k]))[0] for k in NAMES + ["glow"]}


def flatten_depth(z, mask, strength):
    """Bas-relief: keep every step and curve readable while squeezing the whole depth into a few mm."""
    out = []
    for ax in (0, 1):
        g = np.diff(z, axis=ax)
        a, b = (mask[:-1], mask[1:]) if ax == 0 else (mask[:, :-1], mask[:, 1:])
        m = abs(g) / P
        smooth = P * .34 * np.minimum(m, 6) ** .75
        step = np.minimum(.24 + .11 * abs(g), .85)
        f = np.where(abs(g) > .45, step, smooth) * np.sign(g) * strength
        out.append(np.where(a & b, f, 0))
    div = np.zeros_like(z)
    div[:-1] += out[0]; div[1:] -= out[0]; div[:, :-1] += out[1]; div[:, 1:] -= out[1]
    h, w = z.shape
    e = (2 * np.cos(np.pi * np.arange(h) / h) - 2)[:, None] + (2 * np.cos(np.pi * np.arange(w) / w) - 2)[None]
    e[0, 0] = 1
    # a light pull to zero keeps far corners from drifting apart
    q = dctn(div, norm="ortho") / (e - 2e-5)
    q[0, 0] = 0
    return idctn(q, norm="ortho")


def pick_colours(px, most, allowed, force, ban=()):
    """The filaments that come closest to the model's own colours."""
    L = lab(px); names = [n for n in NAMES if (not allowed or n in allowed) and n not in ban]
    D = np.stack([np.sqrt((((L - LAB[n]) * [.8, 1.25, 1.25]) ** 2).sum(1)) for n in names])
    D = np.minimum(D, 60)
    chosen = [names.index(f) for f in force]
    best = D[chosen].min(0) if chosen else np.full(D.shape[1], 60.)
    while len(chosen) < most:
        gain = [(best - np.minimum(best, d)).mean() for d in D]
        k = int(np.argmax(gain))
        if gain[k] < .9: break
        chosen.append(k); best = np.minimum(best, D[k])
    # swap single picks while that helps
    for _ in range(3):
        for i in range(len(force), len(chosen)):
            rest = D[[c for j, c in enumerate(chosen) if j != i]].min(0) if len(chosen) > 1 else 60
            chosen[i] = int(np.argmin([np.minimum(rest, d).mean() for d in D]))
    return list(dict.fromkeys(names[c] for c in chosen))


def clean(idx, mask, n, least, thin=1):
    """Smooth colour edges and drop patches too small to print."""
    votes = np.stack([nd.gaussian_filter(((idx == i) & mask).astype(np.float32), 1.3) for i in range(n)])
    idx = votes.argmax(0)
    for _ in range(2):
        small = np.zeros_like(mask)
        for i in range(n):
            thick = nd.binary_opening((idx == i) & mask, iterations=thin)    # thinner than 0.3 mm can't be drawn (0.5 mm with a 0.4 nozzle)
            lab_, k = nd.label((idx == i) & mask)
            if not k: continue
            size = np.bincount(lab_.ravel()) * P * P
            keep = np.zeros(k + 1, bool); keep[np.unique(lab_[thick])] = True
            small |= mask & (lab_ > 0) & ((size < least) | ~keep)[lab_]
        if not small.any(): break
        near = nd.distance_transform_edt(small | ~mask, return_distances=False, return_indices=True)
        idx = np.where(small, idx[tuple(near)], idx)
    return idx


def stand(z, m, fine, tall, keep):
    """Real depth: the nearer part of the model (`keep` of it) at its own proportions, squeezed evenly only if it would be over `tall` mm."""
    near = np.percentile(z[m], 99.8); span = keep * (near - z[m].min())
    H = FACE_H + np.clip((z - near) / span + 1, 0, 1.02) * min(span, tall - FACE_H)
    H = H + .3 * np.clip(fine - 1.8, -1.8, 1.8)                                  # panel lines and other small steps, a little stronger than life
    # nothing thin stands more than 4 mm clear of what's round it
    n = 11; disc = np.hypot(*np.mgrid[-n:n + 1, -n:n + 1]) <= n
    low = nd.grey_opening(np.where(m, H, EDGE_H), footprint=disc)
    H = np.minimum(H, low + 4)
    H = nd.gaussian_filter(np.where(m, H, 0), .7) / np.maximum(nd.gaussian_filter(m.astype(float), .7), 1e-3)
    return np.maximum(H, FACE_H)


def pocket(H, out):
    """The place for the magnet: near the middle, with room round it, where the piece is tall enough to hide it."""
    deep = nd.distance_transform_edt(np.pad(out, 1))[1:-1, 1:-1] * P
    yy, xx = np.mgrid[:H.shape[0], :H.shape[1]] * P; cy, cx = yy[out].mean(), xx[out].mean()
    n = round((MAG_R + .8) / P); yx = np.hypot(*np.mgrid[-n:n + 1, -n:n + 1]) <= n
    high = nd.minimum_filter(np.where(out, H, 0), footprint=yx)
    score = np.minimum(deep, 6) - .05 * np.hypot(yy - cy, xx - cx) - 6 * np.clip(ROOF - high, 0, None)
    i, j = np.unravel_index(score.argmax(), score.shape)
    H = np.where(out & (np.hypot(yy - i * P, xx - j * P) < MAG_R + .8), np.maximum(H, ROOF), H)
    return [(j * P, i * P)], float(deep[i, j]), H


def plan(item, cap):
    cap = Path(cap); id = item["id"]; o = item.get("make", {}); coarse = item.get("nozzle", .2) > .3
    meta = json.loads((cap / f"{id}.json").read_text())
    C = np.asarray(Image.open(cap / f"{id}.colour.png").convert("RGBA")).astype(float) / 255
    D = np.asarray(Image.open(cap / f"{id}.depth.png").convert("RGBA")).astype(float)
    M = (D[..., 3] > 127) & (C[..., 3] > .5)
    lw, lh = meta["w"], meta["h"]
    for (x0, y0, x1, y1), keep, to in o.get("wipe", []):      # lettering on the model: paint over all but one colour in a part of the picture
        h, w = M.shape; part = C[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w), :3]; part[np.abs(part - rgb(keep)).max(-1) > .06] = rgb(to)
    if "crop" in o:                     # leave out the bottom of the model, such as the ground it stands on
        n = round(len(M) * o["crop"]); M, C, D = M[:n], C[:n], D[:n]
        keep = np.flatnonzero(M.any(0)); a, b = max(keep[0] - 4, 0), keep[-1] + 5; M, C, D = M[:, a:b], C[:, a:b], D[:, a:b]
        lw, lh = (b - a - 8) / meta["px"], (n - 4) / meta["px"]
    long = o.get("size") or float(np.clip(50 * (max(lw, lh) / min(lw, lh)) ** .35, 50, 72))
    mm = long / max(lw, lh)
    d = (D[..., 0] + D[..., 1] / 255 + D[..., 2] / 65025) / 255
    z = (1 - d) * meta["deep"] * mm
    # onto the 0.1 mm grid
    f = 1 / (meta["px"] / mm * P)
    pad = int(round((BORDER + 1.2) / P))
    H, W = int(M.shape[0] * f), int(M.shape[1] * f)
    yy, xx = np.meshgrid((np.arange(H) + .5) / f - .5, (np.arange(W) + .5) / f - .5, indexing="ij")
    near = nd.distance_transform_edt(~M, return_distances=False, return_indices=True)
    z, C = z[tuple(near)], C[tuple(near)][..., :3]
    z = nd.map_coordinates(nd.median_filter(z, 3), [yy, xx], order=0)
    s = max(.5 / f, .5)
    m = nd.map_coordinates(nd.gaussian_filter(M.astype(float), s), [yy, xx], order=1) > .5
    C = np.stack([nd.map_coordinates(nd.median_filter(C[..., k], 3), [yy, xx], order=0) for k in range(3)], -1)
    z, m = np.pad(z, pad, mode="edge"), np.pad(m, pad)
    C = np.pad(C, ((pad, pad), (pad, pad), (0, 0)), mode="edge")
    # thin parts get the width a 0.2 nozzle needs
    fat = m | (nd.binary_dilation(m, iterations=1) & ~nd.binary_opening(m, iterations=2) & nd.binary_dilation(m & ~nd.binary_opening(m, iterations=2), iterations=1))
    if coarse:                          # and 0.5 mm for a 0.4 nozzle
        far = nd.distance_transform_edt(m); core = nd.distance_transform_edt(far <= 2.5) <= 2.5
        fat |= nd.distance_transform_edt(~(m & ~core)) <= 1.5
    near = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
    z, C, m = z[tuple(near)], C[tuple(near)], fat
    r = flatten_depth(z, m, o.get("strength", 1))
    # tilt-free, then into the height budget
    lo, hi = np.percentile(r[m], [1, 99.7]); R = o.get("relief", 3.6)
    r = np.clip((r - lo) / max(hi - lo, 1e-6), -.05, 1.06) * min(R, max(hi - lo, 1.6))
    r = nd.gaussian_filter(np.where(m, r, 0), .7) / np.maximum(nd.gaussian_filter(m.astype(float), .7), 1e-3)
    top = np.maximum(FACE_H + r, FACE_H)
    if o.get("tall"): top = stand(z, m, r, o["tall"], o.get("keep", .5))
    # colours
    was = C.copy()
    for a, b in o.get("swap", {}).items(): C[np.abs(was - rgb(a)).max(-1) < o.get("near", .12)] = rgb(COLOURS.get(b, b))      # one of the model's colours for another
    for (x0, y0, x1, y1), a, b, tol in o.get("paint", []):     # the same in one part of the picture, for shades that must match closely
        h, w = m.shape; at = np.s_[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]; C[at][np.abs(was[at] - rgb(a)).max(-1) < tol] = rgb(COLOURS.get(b, b))
    px = C[m]; take = np.random.default_rng(1).choice(len(px), min(len(px), 20000), replace=False)
    if "bright" in o: C = np.clip(C * o["bright"], 0, 1); px = C[m]
    names = o.get("colours") or pick_colours(px[take], 4, o.get("allowed"), o.get("force", []), o.get("ban", ()))
    DD = np.stack([(((lab(px) - LAB[n]) * [.8, 1.25, 1.25]) ** 2).sum(1) for n in names])
    if "glow" in names: lit = np.abs(px - rgb(GLOW)).max(-1) < .02; DD[names.index("glow")] = np.where(lit, -1, np.inf)
    idx = np.zeros(m.shape, int); idx[m] = DD.argmin(0)
    near = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
    idx = clean(idx[tuple(near)], m, len(names), o.get("least", 1.2 if coarse else .35), 2 if coarse else 1)
    if "repaint" in o: idx = np.array([names.index(o["repaint"].get(n, n)) for n in names])[idx]
    # the border: follows the model, closed over small gaps, so nothing thin stands alone
    out = nd.distance_transform_edt(~m) * P <= BORDER
    out = nd.binary_closing(np.pad(out, 20), iterations=o.get("close", 12))[20:-20, 20:-20] | out
    gaps, k = nd.label(~out); size = np.bincount(gaps.ravel()) * P * P
    out |= (size < 14)[gaps] & (gaps > 0)
    sd = nd.distance_transform_edt(out) - nd.distance_transform_edt(~out)
    out = nd.gaussian_filter(sd, 2.5) > 0
    out |= m
    parts, k = nd.label(out)
    if k > 1: out = parts == np.bincount(parts.ravel())[1:].argmax() + 1; m &= out
    base = o.get("base") or min(names, key=lambda n: LAB[n][0])
    H_ = np.where(m, top, EDGE_H); H_ = np.where(out, H_, 0)
    pockets, room, H_ = pocket(H_, out)
    return dict(id=id, H=H_, idx=np.where(m, idx, -1), model=m, out=out, names=names, base=base, pockets=pockets, room=room, size=(m.shape[1] * P, m.shape[0] * P))


def picture(p, px=760, bg=(240, 241, 243)):
    """A lit view straight down on the piece, in filament colours."""
    H, out = p["H"], p["out"]; k = 1
    pad = 22; H = np.pad(H, pad); out = np.pad(out, pad); idx = np.pad(p["idx"], pad, constant_values=-1)
    col = np.zeros(H.shape + (3,)); col[:] = np.array(bg) / 255
    lin = lambda c: rgb(COLOURS[c]) ** 2.2
    base = lin(p["base"]); col = col ** 2.2
    col[out] = base
    for i, n in enumerate(p["names"]): col[idx == i] = lin(n)
    Z = nd.gaussian_filter(H, .6)
    gy, gx = np.gradient(Z, P)
    n = np.stack([-gx, -gy, np.ones_like(Z)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    key = np.array([-.52, -.62, .85]); key /= np.linalg.norm(key)
    fill = np.array([.7, .25, .7]); fill /= np.linalg.norm(fill)
    half = key + [0, 0, 1]; half /= np.linalg.norm(half)
    # cast shadow and ambient shade
    sh = np.zeros_like(Z)
    for i in range(1, 46):
        s = i * 1.0; q = nd.shift(Z, (s * .62 / .81, s * .52 / .81), order=0) - Z - s * P * .85 / .81
        sh = np.maximum(sh, np.clip(q / .35, 0, 1))
    sh = nd.gaussian_filter(sh, 1.6)
    ao = np.ones_like(Z)
    for s, a in ((3, .22), (9, .16), (24, .10)): ao -= a * np.clip(nd.gaussian_filter(Z, s) - Z, 0, 2.2)
    ao = np.clip(ao, .25, 1)
    L = (.42 * ao + .78 * np.clip(n @ key, 0, 1) * (1 - .72 * sh) + .18 * np.clip(n @ fill, 0, 1) * ao)
    L = np.where(out, L, (1.12 - .42 * sh) * ao ** .8 * .94)
    # faint layer lines, as printed
    img = col * L[..., None] + np.where(out, .10 * np.clip(n @ half, 0, 1) ** 28 * (1 - sh), 0)[..., None]
    img = np.clip(img, 0, 1) ** (1 / 2.2)
    im = Image.fromarray((img * 255).astype(np.uint8))
    return im


if __name__ == "__main__":
    items = json.loads((HERE / "items.json").read_text()); cap, dst, ids = sys.argv[1], Path(sys.argv[2]), sys.argv[3:]
    dst.mkdir(parents=True, exist_ok=True)
    from multiprocessing import Pool
    def one(it):
        try: p = plan(it, cap); picture(p).save(dst / f"{it['id']}.png"); return it["id"], p["names"], p["base"], [round(v) for v in p["size"]], round(p["room"], 1)
        except FileNotFoundError: return it["id"], "not captured"
        except Exception as e: return it["id"], "ERROR " + repr(e)
    import multiprocessing as mp; mp.set_start_method("fork", force=True)
    with mp.Pool(4) as pool: [print(*r) for r in pool.imap_unordered(one, [i for i in items if not ids or i["id"] in ids])]
