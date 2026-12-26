"""python painted.py <src> <out> [id ...]: hi3D models as painted four-colour fridge magnets for the Snapmaker U1.

<src> holds <id>.glb (a full hi3D model) or <id>.exr + <id>.png (hi3D's cheaper relief and the
picture it came from). Either one is seen from the front as a height map with a colour for every
0.1 mm; the magnet is that front on a flat back, so it prints lying down with no supports. Each
triangle carries its filament, the way the slicer's own paint tool stores it.
"""
import os, sys, zipfile, numpy as np
from scipy import ndimage as nd
from phone_plates import PRINTERS, settings
from lib import text
import manifold3d as mf

PX = .1                                                     # mm per height map pixel
POCKET, DEPTH, ROOF, WALL = 5.15, 2.4, 1.0, 1.2              # 10 x 2 mm disc magnet, glued in from the back
FINE = "0.12 Fine @Snapmaker U1 (0.4 nozzle)"
CUT = .44                                                   # the name on the back is engraved this deep, its floor in the palest filament
CODE = ["4", "8", "0C", "1C"]                               # paint codes of filaments 1 to 4

#   size: longest side; tall: thickness at the highest point; edge: least thickness; turn: degrees about (up, view, sideways)
#   pal: the four filaments; see: the model's own colours they stand for, where those differ; line: colours whose lines are kept at least .5 mm wide
PIECES = {
    "robin": dict(size=72, tall=13, edge=2.6, turn=(-42, 0, 0), pal=["#2B2E35", "#B5512E", "#64788A", "#E9DFC8"], line=[3]),
    "monarch": dict(size=74, tall=7.4, edge=2.8, turn=(0, 28, 0), pal=["#26272B", "#E8842A", "#EFE3C8"], line=[2]),
    "cactus": dict(size=74, tall=14, edge=2.6, turn=(0, 0, 0), pal=["#1F2B2A", "#3E6B47", "#A9452F", "#E9DCC0"], see=["#1A2222", "#34543F", "#9A4433", "#D8C3A0"], line=[3]),
    "robin-relief": dict(size=72, tall=9, edge=2.6, pal=["#2B2E35", "#B5512E", "#64788A", "#E9DFC8"], line=[3], src="robin"),
}
WOODS = dict(size=72, tall=9.5, edge=2.6, pal=["#2B2E35", "#B5512E", "#64788A", "#E9DFC8"], 
             see=[["#2A2C31", "#14181E", "#1D2731", "#45474B", "#5A4F45"], ["#B4603A", "#7E3E20", "#CC8650", "#D9A066", "#E0A878"], ["#566878", "#43566A", "#33475A"], ["#DFCDA8", "#B7A483", "#EEE0C0"]], line=[3])
MEADOW = dict(size=72, tall=9.5, edge=2.6, pal=["#26272B", "#2A5CB0", "#E3AE2B", "#EFE3C8"], 
              see=[["#2A2C30", "#131519", "#1D232B", "#45474B", "#5A4F45"], ["#26508F", "#1B3560", "#1E2F50", "#2D3FB8", "#24459A"], ["#D9A52F", "#A87C1E", "#E8BE50"], ["#E0CDA6", "#B7A483", "#F0E3C4"]], line=[3])
PIECES |= {k: v | dict(src=k) for ids, v in ((("bird-chickadee", "bird-varied-thrush", "bird-junco", "bird-nuthatch"), WOODS), (("bird-stellers-jay", "bird-goldfinch"), MEADOW)) for k in ids}
NAMES = {"robin": "American robin", "robin-relief": "American robin", "monarch": "Monarch butterfly", "cactus": "Saguaro cactus", "bird-chickadee": "Black-capped chickadee",
         "bird-varied-thrush": "Varied thrush", "bird-junco": "Dark-eyed junco", "bird-nuthatch": "Red-breasted nuthatch", "bird-stellers-jay": "Steller's jay", "bird-goldfinch": "American goldfinch"}
PIECES["bird-chickadee"]["tile"] = True                      # the picture came back on a tile: cut the bird out of it


def lab(rgb):
    c = np.asarray(rgb, float) / 255; c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    x = c @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]
    f = np.where(x > .008856, np.cbrt(np.maximum(x, 0)), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


hexrgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def from_glb(path, p):
    """Front view of the model: height (mm, NaN outside) and colour maps, row 0 at the bottom."""
    import trimesh
    g = trimesh.load(path).to_geometry(); tex = np.asarray(g.visual.material.baseColorTexture.convert("RGB")); uv = g.visual.uv
    yaw, roll, pitch = np.radians(p["turn"]); c, s = np.cos, np.sin
    R = (np.array([[c(roll), -s(roll), 0], [s(roll), c(roll), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, c(pitch), -s(pitch)], [0, s(pitch), c(pitch)]])
         @ np.array([[c(yaw), 0, s(yaw)], [0, 1, 0], [-s(yaw), 0, c(yaw)]]))
    V = g.vertices @ R.T; V -= (V.min(0) + V.max(0)) / 2; V *= p["size"] / np.ptp(V[:, :2], axis=0).max()
    w, h = (np.ptp(V[:, :2], axis=0) / PX).astype(int) + 9
    rng, Z, A, B = np.random.default_rng(1), np.full(w * h, -1e9), np.zeros((w * h, 3)), np.zeros(w * h)
    T, U = V[g.faces], uv[g.faces]; keep = []; size = np.abs(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])[:, 2]) / 2 / PX ** 2
    big = np.repeat(np.arange(len(T)), np.minimum(1 + 6 * size, 5000).astype(int)); T, U = T[big], U[big]
    for _ in range(4):                                       # points all over the surface, then keep the nearest ones
        a = rng.random((len(T), 2)); a = np.where(a.sum(1, keepdims=True) > 1, 1 - a, a); b = np.column_stack([1 - a.sum(1), a])
        P = np.einsum("ij,ijk->ik", b, T); t = np.clip(np.einsum("ij,ijk->ik", b, U), 0, 1)
        i = ((P[:, 1] / PX + h / 2).astype(int).clip(0, h - 1) * w + (P[:, 0] / PX + w / 2).astype(int).clip(0, w - 1))
        np.maximum.at(Z, i, P[:, 2]); keep.append((i, P[:, 2], tex[((1 - t[:, 1]) * (tex.shape[0] - 1)).astype(int), (t[:, 0] * (tex.shape[1] - 1)).astype(int)]))
    G = nd.grey_closing(Z.reshape(h, w), 5); Z = np.where(G - Z.reshape(h, w) > 1, G, Z.reshape(h, w)).ravel()        # pixels the points missed show the far side
    for i, z, col in keep:
        k = z > Z[i] - .25; np.add.at(A, i[k], col[k]); np.add.at(B, i[k], 1)
    Z, B, A = Z.reshape(h, w), B.reshape(h, w), A.reshape(h, w, 3)
    Z = np.where(Z > -1e8, Z, np.nan); i = nd.distance_transform_edt(B == 0, return_distances=False, return_indices=True); A, B = A[tuple(i)], B[tuple(i)]
    return Z, A / np.maximum(B, 1)[..., None]


def from_relief(src, p):
    import OpenEXR; from PIL import Image
    f = OpenEXR.File(f"{src}/{p['src']}.exr").channels(); H = np.asarray(next(iter(f.values())).pixels, float)[..., 0][::-1]
    C = np.asarray(Image.open(f"{src}/{p['src']}.png").convert("RGB").resize(H.shape[::-1], Image.LANCZOS), float)[::-1]
    on = nd.binary_opening(H > .02, iterations=3); n, k = nd.label(on); on = n == np.argmax(nd.sum(on, n, range(1, k + 1))) + 1
    if p.get("tile"): on = off_tile(H, on, C)
    y, x = np.where(on); f = PX * max(np.ptp(x), np.ptp(y)) / p["size"]                 # source pixels per map pixel
    gy, gx = np.mgrid[y.min() - 4 * f:y.max() + 4 * f:f, x.min() - 4 * f:x.max() + 4 * f:f]; g = [gy, gx]
    m = nd.map_coordinates(on.astype(float), g, order=1) > .5
    H = nd.gaussian_filter(H, f / 2); C = nd.gaussian_filter(C, (f / 2, f / 2, 0))
    return np.where(m, nd.map_coordinates(H, g, order=1), np.nan), np.stack([nd.map_coordinates(C[..., k], g, order=1) for k in range(3)], -1)


def off_tile(H, on, C):
    """Mask of what stands up from a flat tile: grow the high parts and the tile until they meet at the step between them."""
    from skimage.segmentation import watershed
    G = nd.gaussian_gradient_magnitude(H, 2); low = nd.minimum_filter(nd.gaussian_filter(H, 3), 121); up = nd.gaussian_filter(H, 3) - low
    seed = np.where(~on, 2, 0); seed[on & (up < .035) & (G < .004)] = 2; seed[on & (H > .56)] = 1
    pale = nd.gaussian_filter(lab(C)[..., 0], 2) > 70; seed[pale & (H < .38)] = 2; seed[nd.binary_erosion(on & ~pale, iterations=6) & (H > .35)] = 1      # nothing on the tile itself is dark
    m = watershed(G, seed) == 1; m = nd.binary_opening(m, iterations=4); n, k = nd.label(m); return n == np.argmax(nd.sum(m, n, range(1, k + 1))) + 1


def disc(r):
    n = int(np.ceil(r / PX)); y, x = np.mgrid[-n:n + 1, -n:n + 1]; return x * x + y * y <= (r / PX) ** 2


def maps(src, id):
    """Thickness (0 outside) and filament of every pixel, ready to build."""
    p = PIECES[id]; Z, C = from_relief(src, p) if "src" in p else from_glb(f"{src}/{id}.glb", p)
    on = nd.binary_closing(np.pad(np.isfinite(Z), 12), disc(.3))[12:-12, 12:-12]
    on = nd.gaussian_filter(on.astype(float), 2) > .5
    n, k = nd.label(on); on = nd.binary_fill_holes(n == np.argmax(nd.sum(on, n, range(1, k + 1))) + 1) & on    # no loose bits
    i = nd.distance_transform_edt(~np.isfinite(Z), return_distances=False, return_indices=True); Z, C = Z[tuple(i)], C[tuple(i)]
    Z = nd.median_filter(Z, 3)
    # legs and other thin bits get a low web behind them, so nothing snaps off
    web = nd.binary_closing(np.pad(on, 30), disc(1.1))[30:-30, 30:-30] & ~on
    lo, hi = np.percentile(Z[on], .5), Z[on].max(); T = p["edge"] + (np.clip(Z, lo, hi) - lo) / (hi - lo) * (p["tall"] - p["edge"])
    T = nd.gaussian_filter(T, .7)
    if "src" in p and id != "robin-relief": L = by_picture(C, on, p["see"])
    else: pal = lab([hexrgb(h) for h in p.get("see", p["pal"])]); L = ((lab(nd.gaussian_filter(C, (1, 1, 0)))[:, :, None] - pal) ** 2).sum(-1).argmin(-1)
    L = clean(L, len(p["pal"]), p["line"]); 
    j = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); T = np.where(web, p["edge"] - .6, T[tuple(j)]); L = L[tuple(j)]; on |= web
    return np.where(on, T, 0), L, p


def by_picture(C, on, see):
    """Filament of every pixel of a photographed piece. Light and shade are not colours: each filament is known by
    several shades, pixels that could be either follow the sure ones around them, and the rim follows the inside."""
    from skimage.restoration import denoise_tv_chambolle; from skimage.segmentation import watershed
    A = lab(C) * [.6, 1.15, 1.15]; A = denoise_tv_chambolle(A / 100, .06, channel_axis=-1) * 100
    D = np.stack([np.min([np.linalg.norm(A - lab(hexrgb(h)) * [.6, 1.15, 1.15], axis=-1) for h in hs], 0) for hs in see], -1); o = np.sort(D, -1)
    sure = (o[..., 0] < .55 * o[..., 1]) & nd.binary_erosion(on, disc(.5)); seed = np.where(sure, D.argmin(-1) + 1, 0)
    return watershed(sum(nd.gaussian_gradient_magnitude(A[..., k], 1) for k in range(3)), seed) - 1


def clean(L, n, line):
    """No specks a 0.4 mm nozzle can't lay down: lines widened to .5 mm, small islands given to what surrounds them."""
    for k in line:
        m = L == k; thin = m & ~nd.binary_opening(m, disc(.25)); lab_, c = nd.label(thin, np.ones((3, 3)))
        big = np.isin(lab_, 1 + np.flatnonzero(nd.sum(thin, lab_, range(1, c + 1)) * PX ** 2 > .08)); L = np.where(nd.binary_dilation(big, disc(.15)), k, L)
    for _ in range(2):
        bad = np.zeros(L.shape, bool)
        for k in range(n):
            m = L == k; thick = nd.binary_opening(m, disc(.2)); lab_, c = nd.label(nd.binary_dilation(thick, disc(.15)) & m)
            bad |= m & ~np.isin(lab_, 1 + np.flatnonzero(nd.sum(m, lab_, range(1, c + 1)) * PX ** 2 > .35))
        L = L[tuple(nd.distance_transform_edt(bad, return_distances=False, return_indices=True))]
    return np.stack([nd.gaussian_filter((L == k).astype(float), 1.2) for k in range(n)]).argmax(0)


def lines(words, cap):
    """Lines of text one above the other, centred: the outline and each line's box."""
    out, boxes, y = mf.CrossSection(), [], 0
    for w in words:
        t = text(w, cap); a, b, c, d = t.bounds(); t = t.translate([-(a + c) / 2, y - d]); boxes.append((-(c - a) / 2, y - d + b, (c - a) / 2, y)); y -= d - b + .4 * cap; out += t
    m = (y + .4 * cap) / 2; return out.translate([0, -m]), [(a, b - m, c, d - m) for a, b, c, d in boxes]


def label(T, name, least=3.2):
    """The name as large and as level as the back allows, leaving a place for the magnet. Outline in the piece's own mm, mirrored to read from behind."""
    from scipy.signal import fftconvolve
    q = 3; G = PX * q; on = nd.binary_erosion(T > 0, disc(1.1))[::q, ::-1][:, ::q].astype(float); W = (T.shape[1] - 1) * PX
    room = pocket(T, all=True)[::q, ::-1][:, ::q].astype(float)
    mid = W - nd.center_of_mass(T)[1] * PX; best = (0,); w = name.split(); splits = [[name]] + [[" ".join(w[:i]), " ".join(w[i:])] for i in range(1, len(w))]
    for cap in np.arange(6.4, least - .3, -.3):
        for ang in (0, 10, -10, 20, -20, 30, -30, 40, -40, 50, -50):
            score = cap * (1 - abs(ang) / 130)
            if score <= best[0]: continue
            for ws in splits:
                _, boxes = lines(ws, cap); n = int(max(np.hypot(b[2], max(abs(b[1]), abs(b[3]))) for b in boxes) / G) + int((POCKET + 2) / G) + 3
                v, u = np.mgrid[-n:n + 1, -n:n + 1] * G; co, si = np.cos(np.radians(ang)), np.sin(np.radians(ang)); a, b = u * co + v * si, -u * si + v * co
                k = np.any([(a > x0) & (a < x1) & (b > y0) & (b < y1) for x0, y0, x1, y1 in boxes], 0); far = nd.distance_transform_edt(~k) * G < POCKET + .85 + 1
                hit = lambda M, K: fftconvolve(np.pad(M, n), K[::-1, ::-1].astype(float), "same")[n:-n, n:-n]
                ok = (hit(1 - on, k) < .5) & (hit(np.ones_like(on), k) > k.sum() - .5) & (room.sum() - hit(room, far) > 4)
                if ok.any():
                    j, i = np.where(ok); d = nd.distance_transform_edt(ok)[j, i]; f = np.minimum(d * G, 1) - .2 * abs(i * G - mid); e = np.argmax(f)      # in line with the magnet if it can be
                    if score > best[0] or f[e] > best[6]: best = (score, cap, ang, ws, i[e] * G, j[e] * G, f[e])
    if len(best) == 1: raise ValueError(f"no room for the name {name}")
    _, cap, ang, ws, x, y, _ = best; return lines(ws, cap)[0].rotate(ang).translate([x, y]).mirror([1, 0]).translate([W, 0]), (round(float(cap), 1), ang, " / ".join(ws))


def pocket(T, name=None, all=False):
    """Where the magnet goes: the spot nearest the middle with room around, plastic over it and clear of the name."""
    room = nd.binary_erosion(T > 0, disc(POCKET + WALL)) & (nd.minimum_filter(T, footprint=disc(POCKET)) >= DEPTH + ROOF)
    y, x = np.mgrid[:T.shape[0], :T.shape[1]]; c = np.array(nd.center_of_mass(T))          # held above its weight and in line with it, a piece hangs straight
    for side, low in ((2.5, 1), (4.5, 3), (8, 6), (99, 99)):
        near = room & (abs(x - c[1]) * PX < side) & ((y - c[0]) * PX > -low)
        if near.any(): room = near; break
    if all: return room
    if name is not None:
        from skimage.draw import polygon
        m = np.zeros(T.shape, bool)
        for q in name.to_polygons(): m[polygon(q[:, 1] / PX, q[:, 0] / PX, T.shape)] = True
        room &= nd.distance_transform_edt(~m) * PX > POCKET + .85 + .8
    if not room.any(): return None, 0
    y, x = np.where(room); i = np.argmin((y - c[0]) ** 2 + 4 * (x - c[1]) ** 2); off = np.array([x[i] - c[1], y[i] - c[0]]) * PX; return (x[i], y[i]), (off.round(1).tolist())


def mesh(T, L, at, name, pale, faces=200_000):
    """Closed solid under the height map, then the pocket and the name. Back to vertices, triangles and a filament for each."""
    import fast_simplification
    on = T > 0; on = on & ~pinch(on); h, w = on.shape
    cell = on[:-1, :-1] & on[1:, :-1] & on[:-1, 1:] & on[1:, 1:]; cell &= ~pinch(cell); use = np.zeros_like(on)
    for a in (slice(0, -1), slice(1, None)):
        for b in (slice(0, -1), slice(1, None)): use[a, b] |= cell
    ix = np.cumsum(use).reshape(h, w) - 1; N = use.sum(); y, x = np.where(use); top = np.column_stack([x * PX, y * PX, T[use]]); bot = top * [1, 1, 0]
    a, b, c, d = ix[:-1, :-1][cell], ix[:-1, 1:][cell], ix[1:, 1:][cell], ix[1:, :-1][cell]
    up = np.vstack([np.column_stack([a, b, c]), np.column_stack([a, c, d])]); E = np.vstack([up[:, [0, 1]], up[:, [1, 2]], up[:, [2, 0]]])
    rim = E[~np.isin(E[:, 0] * N + E[:, 1], E[:, 1] * N + E[:, 0])]
    F = np.vstack([up, up[:, ::-1] + N, np.column_stack([rim[:, 1], rim[:, 0], rim[:, 0] + N]), np.column_stack([rim[:, 1], rim[:, 0] + N, rim[:, 1] + N])])
    # round off the pixel steps along the outline
    for _ in range(6):
        P = top[:, :2]; q = np.zeros((N, 2)); np.add.at(q, rim[:, 0], P[rim[:, 1]]); np.add.at(q, rim[:, 1], P[rim[:, 0]]); e = np.bincount(rim.ravel(), minlength=N) == 2
        top[e, :2] = P[e] / 2 + q[e] / 4
    bot[:, :2] = top[:, :2]
    v, f = fast_simplification.simplify(np.vstack([top, bot]).astype(np.float32), F.astype(np.int32), target_count=faces, agg=5)
    s = mf.Manifold(mf.Mesh(np.asarray(v, np.float32), np.asarray(f, np.uint32))); assert s.status() == mf.Error.NoError, s.status()
    s -= (mf.Manifold.cylinder(DEPTH + .64, POCKET, POCKET, 96).translate([at[0] * PX, at[1] * PX, -1])
          + mf.Manifold.cylinder(.36, POCKET, POCKET - .65, 96).translate([at[0] * PX, at[1] * PX, DEPTH - .36]))      # the roof steps in, so its bridges land on something
    s -= mf.Manifold.cylinder(1.2, POCKET + .8, POCKET, 96).translate([at[0] * PX, at[1] * PX, -.8 - 1e-3])
    s -= name.extrude(CUT + 1).translate([0, 0, -1])
    s = s.trim_by_plane([0, 0, 1], 0); s = max(s.decompose(), key=lambda q: q.volume())
    g = s.to_mesh(); V, F = np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts); c = V[F].mean(1)
    k = L[(c[:, 1] / PX).round().astype(int).clip(0, h - 1), (c[:, 0] / PX).round().astype(int).clip(0, w - 1)].copy()
    k[c[:, 2] < .01] = 0; r = np.hypot(c[:, 0] - at[0] * PX, c[:, 1] - at[1] * PX) < POCKET + .85; k[r & (c[:, 2] <= DEPTH + .01)] = 0      # back and pocket in filament 1
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])[:, 2]; low = V[F][:, :, 2].max(1) < CUT + .01; k[low & ~r & (c[:, 2] > .01)] = 0; k[low & ~r & (c[:, 2] > CUT - .01) & (n < 0)] = pale
    return s, V, F, k


def pinch(m):
    """Pixels that touch the rest only by a corner."""
    a, b, c, d = m[:-1, :-1], m[:-1, 1:], m[1:, :-1], m[1:, 1:]; o = np.zeros_like(m)
    x = a & d & ~b & ~c; o[:-1, :-1] |= x; y = b & c & ~a & ~d; o[:-1, 1:] |= y; return o


def write(path, title, things, pal, prusa=False):
    """Project file, everything on one plate, three to a row. things: [(name, V, F, filament)]. prusa: the same paint under PrusaSlicer's name, for checking."""
    P = PRINTERS["snapmaker-u1"] | {"process": FINE}; bed = P["bed"]; pal = pal + ["#FFFFFF"] * (4 - len(pal))
    attr = "slic3rpe:mmu_segmentation" if prusa else "paint_color"; head = '<?xml version="1.0" encoding="UTF-8"?>\n'; res = items = objs = inst = ""; n = len(things); rows = -(-n // 3)
    for i, (name, V, F, k) in enumerate(things):
        n = 2 * i + 1; mid = (V.min(0) + V.max(0)) / 2; row = min(3, len(things) - i // 3 * 3)
        ox, oy = P["origin"][0] + bed / 2 + (i % 3 - (row - 1) / 2) * 80 - mid[0], P["origin"][1] + (bed / 2 if rows == 1 else 100) + ((rows - 1) / 2 - i // 3) * 80 - mid[1]
        res += (f'<object id="{n}" type="model"><mesh><vertices>' + "".join('<vertex x="%.3f" y="%.3f" z="%.3f"/>' % tuple(v) for v in V) + "</vertices><triangles>"
                + "".join(f'<triangle v1="{a}" v2="{b}" v3="{c}" {attr}="{CODE[q]}"/>' for (a, b, c), q in zip(F.tolist(), k)) + "</triangles></mesh></object>"
                + ("" if prusa else f'<object id="{n + 1}" type="model"><components><component objectid="{n}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>'))
        items += f'<item objectid="{n if prusa else n + 1}" transform="1 0 0 0 1 0 0 0 1 {ox:.3f} {oy:.3f} 0" printable="1"/>'
        objs += (f'<object id="{n + 1}"><metadata key="name" value="{name}"/><metadata key="extruder" value="1"/><part id="{n}" subtype="normal_part"><metadata key="name" value="{name}"/>'
                 '<metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="1"/></part></object>')
        inst += f'<model_instance><metadata key="object_id" value="{n + 1}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="{1000 + n}"/></model_instance>'
    plates = f'<plate><metadata key="plater_id" value="1"/><metadata key="plater_name" value="{title}"/><metadata key="locked" value="false"/>{inst}</plate>'
    import json
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", head + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
                   + ('xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06"><metadata name="slic3rpe:Version3mf">1</metadata><metadata name="slic3rpe:MmPaintingVersion">1</metadata>' if prusa else
                      f'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021"><metadata name="Application">BambuStudio-02.00.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">{title}</metadata>')
                   + f'<resources>{res}</resources><build>{items}</build></model>')
        if not prusa:
            z.writestr("Metadata/model_settings.config", head + f"<config>{objs}{plates}</config>"); z.writestr("Metadata/project_settings.config", json.dumps(settings(P, 1, pal), indent=1))


def make(a):
    src, out, id = a; T, L, p = maps(src, id); name, how = label(T, NAMES[id]); at, room = pocket(T, name); assert at is not None, (id, "no room for the magnet")
    s, V, F, k = mesh(T, L, at, name, len(p["pal"]) - 1); area = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) / 2; up = V[F].mean(1)[:, 2] > .02
    np.savez_compressed(f"{out}/{id}.npz", V=V, F=F, k=k, pal=p["pal"]); title = id.replace("-", " ").capitalize() + " magnet"
    write(f"{out}/{id}-magnet.3mf", title, [(title, V, F, k)], p["pal"]); write(f"{out}/check-{id}.3mf", title, [(title, V, F, k)], p["pal"], prusa=True)
    return id, how, len(F), np.ptp(V, axis=0).round(1).tolist(), f"{s.volume() / 1000:.1f} cm3", "genus", s.genus(), "magnet off centre (right, up)", room, "shares", (np.bincount(k[up], area[up], 4) / area[up].sum()).round(2).tolist()


SETS4 = {"woodland-birds": ["robin", "bird-chickadee", "bird-varied-thrush", "bird-junco", "bird-nuthatch"], "blue-and-gold-birds": ["bird-stellers-jay", "bird-goldfinch"]}


def sets(out):
    """Pieces that share their four filaments, together on one plate: far fewer colour changes for each."""
    for id, ids in SETS4.items():
        if all(os.path.exists(f"{out}/{i}.npz") for i in ids):
            t = [(i.replace("bird-", "").replace("-", " ").capitalize() + " magnet", *(d[k] for k in "VFk")) for i in ids for d in [np.load(f"{out}/{i}.npz")]]
            for f, q in ((f"{id}-magnets", False), (f"check-{id}", True)): write(f"{out}/{f}.3mf", id.replace("-", " ").capitalize(), t, PIECES[ids[0]]["pal"], q)


if __name__ == "__main__":
    from multiprocessing import Pool
    os.makedirs(sys.argv[2], exist_ok=True)
    with Pool(4) as pool:
        for r in pool.imap_unordered(make, [(sys.argv[1], sys.argv[2], i) for i in sys.argv[3:] or PIECES]): print(*r, flush=True)
    sets(sys.argv[2])
