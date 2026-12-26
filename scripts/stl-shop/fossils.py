"""python fossils.py <out>: the four fossils of magnets.py in colour, for a 6 x 3 mm disc magnet.

One shape for both printers. Its heights fall into three bands (up to LOW, up to HIGH, above), so on the P1S the colour
changes only between layers; on the U1 every triangle is painted with one of four filaments. The name is on the back.
Also writes a two-colour set for the P1S: dark up to LOW, pale above it. It is carved so that both colours show.
"""
from magnets import *
import painted as pt
from phone_plates import PRINTERS, settings, write as write_parts
pt.POCKET, pt.DEPTH, pt.ROOF, pt.WALL = 3.15, 3.2, .5, 1.2     # 6 x 3 mm disc magnet, glued in
LOW, HIGH, BACK = 4.1, 5.1, .4                              # where the P1S changes colour; the first BACK mm are the palest, so the name reads dark on pale
DARK, COPPER, BONE, TEAL = range(4)
TWO = ["#F4F3EE", "#1F4A34"]                               # the two-colour set: white, dark green
PAL = ["#2A2624", "#B8682E", "#EDE3CC", "#2F8078"]


def carry(H, out):
    """Edge heights carried outwards, then softened a little, so the rim is clean."""
    near = distance_transform_edt(out > -.15, return_distances=False, return_indices=True); return gaussian_filter(H[tuple(near)], .55)


def ammonite(two):
    X, Y = grid(52, 50); x, y = X - 1.2, Y - 1.2
    r, th = np.hypot(x, y) + 1e-6, np.arctan2(y, x); b, R, end = .112, 23.5, -.75
    a = (th - end) % TAU - TAU; k = np.log(r / R) / b - a; n = np.ceil(k / TAU - 1e-9); u = np.clip(k / TAU - (n - 1), 0, 1); turn = a + TAU * n; size = np.exp(b * turn)
    ribs = np.cos(turn * 17 + 1.5 * np.sin(np.pi * u) + 1.4 * u ** 2); prof = np.clip(np.sin(np.pi * u ** 1.12), 0, 1) ** .5
    H = 3.8 + prof * (1.0 + .35 * size) + .62 * np.clip(ribs, -.6, 1) * prof ** .5 * size ** .25 * (r > 2.2) + .5 * np.exp(-(r / 2.2) ** 2)
    if two: H = 3.72 + .45 * prof + .8 * np.clip(ribs + .12, -.4, 1) * prof ** .4 * (r > 2.2) + 1.1 * np.exp(-(r / 1.6) ** 2)
    out = r - R * np.exp(b * a)
    lip = stroke(X, Y, [(R * q * math.cos(end - w) + 1.2, R * q * math.sin(end - w) + 1.2) for q, w in ((.5, 0), (.64, .05), (.82, .05), (.99, -.02))], [.6, 1.0, 1.05, .7])
    H = np.where(lip < 0, np.maximum(H, 4.6 + puff(lip, 1, 1.3)), H); out = np.minimum(out, lip); H = carry(H, out)
    L = np.where(ribs > .1, COPPER, TEAL); L = np.where((r < 2.4) | (lip < 0), BONE, L); L = np.where((prof < .5) & (lip > 0) & (r > 1.6), DARK, L)
    return H, out, L


def trilobite(two):
    X, Y = grid(34, 46); H, out = MAGNETS["trilobite"]["draw"](X, Y); x = abs(X)
    H = carry(H, out); H = np.interp(H, *(([0, 1.6, 2.6, 3.3, 3.8, 4.4, 6.2], [2.6, 3.4, 3.72, 3.85, LOW, 4.9, 6.5]) if two else ([0, 1.6, 2.35, 3.3, 4.4, 6.2], [2.6, 3.8, 4.1, 4.7, 5.35, 7.0])))
    axis = np.interp(Y, [-20, -14, 0, 8], [1.2, 2.6, 3.7, 4.2]); glab = blob(X, Y, [(-3.6, 8.6), (-4.7, 13), (-3.6, 17), (0, 18.3), (3.6, 17), (4.7, 13), (3.6, 8.6), (0, 8.2)])
    eye = np.minimum(disc(X, Y, 7.6, 12.6, 1.6, 2.7, rot=14), disc(X, Y, -7.6, 12.6, 1.6, 2.7, rot=-14))
    return H, out, np.where(eye < .1, TEAL, np.where(out > -.7, DARK, np.where(H < LOW, DARK, np.where((glab < 0) | ((x < axis) & (Y < 7.8)), BONE, COPPER))))


def sand_dollar(two):
    X, Y = grid(40, 40); r, th = np.hypot(X, Y - .8), np.arctan2(X, Y - .8)
    out = np.hypot(X, Y) - (18.3 + .45 * np.cos(5 * th) + .25 * np.cos(th + .6) + .12 * np.sin(11 * th))
    a5 = (th + np.pi / 5) % (TAU / 5) - np.pi / 5; u, v = r * np.cos(a5), r * np.sin(a5)
    H = 5.3 + .75 * np.sqrt(np.clip(1 - (r / 19) ** 2, 0, 1)) - 1.9 * np.clip(1 + out / 2.2, 0, 1) ** 2
    bumps = np.zeros_like(X)
    for k in range(9, 36):
        q = k * .52; m = int(TAU * q / .74); ph = (th * m / TAU + .5 * (k % 2)) % 1 - .5
        bumps = np.maximum(bumps, .24 * np.clip(1 - np.hypot(ph * TAU * q / m, r - q) / .3, 0, 1) ** .5)
    t = np.clip((u - 1.7) / 11.3, 0, 1); half = 2.75 * np.sin(np.pi * t ** .8) ** .75; petal = abs(v) - half; on = (u > 1.7) & (u < 13); inside = on & (petal < 0)
    H += bumps * ((petal > .5) | ~on)
    comb = np.cos(u * TAU / 1.0) > -.1
    H = np.where(inside, 4.75, H); slit = inside & (abs(petal + .75) < .42) & comb; H = np.where(slit, 3.8, H)
    if two: H = np.where(inside, np.where(slit, 4.7, 3.8), H)
    seam = np.full(X.shape, 9.)
    for i in range(5):
        c = i * TAU / 5; seam = np.minimum(seam, stroke(X, Y, [(q * math.sin(c + w), .8 + q * math.cos(c + w)) for q, w in ((13.4, 0), (14.9, .03), (16.6, -.02), (18.6, .02))], .32))
    H = np.where(seam < 0, np.minimum(H, 3.8 if two else 4.6), H)
    s = np.minimum.reduce([disc(X, Y, 1.25 * math.sin(i * TAU / 5 + .6), .8 + 1.25 * math.cos(i * TAU / 5 + .6), .36) for i in range(5)]); H = np.where(s < 0, 3.8, H)
    H = carry(H, out); return H, out, np.where((slit | (s < 0)), DARK, np.where(inside | (seam < 0), COPPER, np.where(out > -.9, COPPER, BONE)))


def fern(two):
    X, Y = grid(40, 48)
    H, slab = MAGNETS["fern-fossil"]["draw"](X, Y)
    G = 3.15 + .22 * np.sin(X * .55 + Y * .2) + .14 * np.sin(Y * .8 - X * .35 + 1); wob = slab + .5 * np.sin(X * 1.1 + 2 * np.sin(Y * .5)) + .35 * np.sin(Y * 1.7 + X * .4)
    for q, z in ((-2.1, .45), (-1.15, .5), (-.45, .5)): G -= z * (wob > q)
    leaf = (H - G > .12) & (slab < -.5); stem = stroke(X, Y, [(-7.5, -18.5), (-4.6, -9), (-.6, 1), (4.6, 11), (10.4, 17.6)], [.95, .8, .65, .5, .35]); stem = np.maximum(stem, slab + .8)
    rise = np.clip(H - G, 0, 1.3); H = np.where(stem < 0, 5.0 + puff(stem, .7, .8), np.where(leaf, 4.35 + .5 * rise, np.minimum(.62 * (G - 3.15) + 3.9, 4.04)))
    step = (wob > -2.1) & ~leaf & (stem > 0)
    return carry(H, slab), slab, np.where(stem < 0, BONE, np.where(leaf, COPPER, np.where(step & (wob < -1.15), TEAL, DARK)))


DRAW = {"ammonite": ammonite, "trilobite": trilobite, "sand-dollar": sand_dollar, "fern-fossil": fern}


def build(id, two=False):
    """The solid, its triangles and their filaments (U1), and the same solid cut into its layers of colour (P1S)."""
    H, out, L = DRAW[id](two); T = np.where(out < 0, H, 0); L = pt.clean(L, 4, [])
    name, how = pt.label(T, NAMES[id], 2.6); at, off = pt.pocket(T, name); assert at is not None, id
    s, V, F, k = pt.mesh(T, L, at, name, BONE, faces=300_000)
    s = s.translate([-T.shape[1] * PITCH_XY / 2, -T.shape[0] * PITCH_XY / 2, 0]); rest, back = s.split_by_plane([0, 0, 1], BACK); rest, low = rest.split_by_plane([0, 0, 1], LOW); top, mid = rest.split_by_plane([0, 0, 1], HIGH)
    big = lambda m: union([p for p in m.decompose() if p.volume() > .012])
    parts = [(1, back), (2, low), (1, big(mid + top))] if two else [(3, back), (1, low), (2, big(mid)), (3, big(top))]
    b = s.bounding_box(); print(f"{id}: {b[3] - b[0]:.1f} x {b[4] - b[1]:.1f} x {b[5]:.1f} mm, {s.volume() / 1000 * 1.24:.1f} g, name {how}, magnet off centre {off}, over it {T[at[1], at[0]] - 3.2:.1f} mm, bodies {len(s.decompose())}", flush=True)
    return id, V, F, k, parts


def save(done, path):
    np.savez_compressed(path, **{f"{i}|{q}": v for i, V, F, k, _ in done for q, v in (("V", V), ("F", F), ("k", k))}, **{f"{i}|P{j}|{q}": v for i, *_, ps in done for j, (c, m) in enumerate(ps) for q, v in (("V", np.asarray(m.to_mesh().vert_properties)[:, :3]), ("F", np.asarray(m.to_mesh().tri_verts)), ("c", c))})


if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); name = lambda i: NAMES[i] + " magnet"
    plates = lambda done: [("All four", [(name(i), ps) for i, *_, ps in done])] + [(NAMES[i], [(name(i), ps)]) for i, *_, ps in done]
    done = [build(i) for i in DRAW]; save(done, out + "/fossils.npz"); t = [(name(i), V, F, k) for i, V, F, k, _ in done]
    pt.write(f"{out}/fossil-magnets-colour-snapmaker-u1.3mf", "Fossil magnets", t, PAL); pt.write(f"{out}/check-fossils-u1.3mf", "Fossil magnets", t, PAL, prusa=True)
    write_parts(f"{out}/fossil-magnets-three-colours-bambu-p1s-0.2.3mf", PRINTERS["bambu-p1s-0.2"], plates(done), PAL[:3])
    done = [build(i, True) for i in DRAW]; save(done, out + "/fossils-two.npz")
    write_parts(f"{out}/fossil-magnets-two-colours-bambu-p1s-0.2.3mf", PRINTERS["bambu-p1s-0.2"], plates(done), TWO)
