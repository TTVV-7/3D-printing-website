"""python flat.py <out>: four-colour magnets made to be cheap to print, a full plate at a time, on the Snapmaker U1 (0.4 nozzle).

Each one lies face down. The colours are only in the first two layers, so a plate has the same handful of filament changes whether
it holds five magnets or fifty. Everything above is the light colour, with an open pocket for a 6 x 3 mm magnet and the name in the back.
One plate = whole sets that share four filaments. The drawings are the ones in quads.py and quads2.py.
"""
import sys, os, numpy as np
from scipy.signal import fftconvolve
import phone_plates as pp
from quads import *
from quads2 import QUADS
from cute import CUTE

DRAWN = QUADS | CUTE

LAYER, FACE, THICK, POCKET, CUT = .2, .4, 4.0, (3.15, 3.2), .6              # mm: layer, colour depth, total, magnet (radius, depth), name depth
THIN, GAP, EDGE = .36, 2., 4.                                             # thinnest line the nozzle draws, gap between magnets, bed margin
PLATES = {                                                                 # four filaments: the sets that use them
    "ducks-cows-owls": (["#F4EFE4", "#1F2126", "#E0732B", "#F3BE3C"], {     # cream, black, orange, yellow
        "Little ducks": {"duck-classic": "Little duck", "duck-mushroom": "Mushroom duck", "duck-daisy": "Daisy duckling", "duck-cowboy": "Cowboy duck", "duck-cosy": "Cosy duck"},
        "Highland cows": {"cow-classic": "Highland cow", "cow-daisy": "Daisy cow", "cow-cowboy": "Cowboy cow", "cow-cosy": "Cosy cow", "cow-midnight": "Midnight cow"},
        "Little owls": {"owl-barn": "Barn owl", "owl-snowy": "Snowy owl", "owl-horned": "Great horned owl", "owl-night": "Night owl", "owl-sunny": "Sunny owl"}}),
    "birds-and-butterflies": (["#F4EFE4", "#1F2126", "#D9702B", "#3E78B2"], {      # cream, black, orange, blue
        "Backyard birds": {"bird-chickadee": "Black-capped chickadee", "bird-robin": "American robin", "bird-varied-thrush": "Varied thrush", "bird-junco": "Dark-eyed junco", "bird-nuthatch": "Red-breasted nuthatch"},
        "Butterflies": {"butterfly-monarch": "Monarch", "butterfly-blue-morpho": "Blue morpho", "butterfly-swallowtail": "Swallowtail", "butterfly-painted-lady": "Painted lady", "butterfly-red-admiral": "Red admiral"}})}
WIDE = 45.                                                                 # longest side, mm
TOWER = (11., 219., 41., 47.)                                              # x, y, w, d kept free for the prime tower, its 5 mm brim included


def shapes(id):
    """The outline and the three inks as CrossSections, WIDE mm long and centred."""
    q = DRAWN[id]["draw"](); out = max(ring(q.X, q.Y, q.out).decompose(), key=lambda c: c.area()); b = out.bounds()
    k = WIDE / max(b[2] - b[0], b[3] - b[1]); fit = lambda c: c.translate([-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2]).scale([k, k])
    out = fit(out); inks, used = {}, CrossSection()
    for s in (1, 2, 3):                                                    # black first: it holds the drawing together, so its thin lines are kept and thickened
        c = fit(ring(q.X, q.Y, q.S[s]))
        if s == 1: c = c.offset(.05, JoinType.Round)
        c = (c ^ out) - used; c = c.offset(-THIN / 2, JoinType.Round).offset(THIN / 2, JoinType.Round) ^ c if s > 1 else c
        c = CrossSection.batch_boolean([p for p in c.decompose() if p.area() > .15], OpType.Add); used = used + c; inks[s + 1] = c
    return out, inks


def room(out, name):
    """Where the pocket and the name go on the back: ((x, y), text as a CrossSection)."""
    n = .25; b = out.bounds(); xs, ys = np.arange(b[0], b[2], n), np.arange(b[1], b[3], n); X, Y = np.meshgrid(xs, ys)
    def dist(c):                                                           # distance to the edge, positive inside
        d = np.full(X.shape, 1e3); ins = np.zeros(X.shape, bool)
        for p in c.to_polygons(): q = blob(X, Y, np.asarray(p), False); ins ^= q < 0; d = np.minimum(d, abs(q))
        return np.where(ins, d, -d)
    D = dist(out); ways = [name] + [name.replace(" ", "\n", 1)] * (" " in name); best = None
    for size in (4.2, 3.9, 3.6, 3.3, 3.0, 2.8):
        for way in ways:
            ls = way.split("\n")
            cs = CrossSection()
            for k, l in enumerate(ls): cs = cs + text(l, size, "Poppins-Bold").translate([0, -k * size * 1.45])
            tb = cs.bounds(); cs = cs.translate([-(tb[0] + tb[2]) / 2, -(tb[1] + tb[3]) / 2]); w, h = tb[2] - tb[0], tb[3] - tb[1]
            for a in (0, -20, 20, -40, 40):
                r = cs.rotate(a); c_, s_ = np.cos(np.radians(a)), np.sin(np.radians(a)); u, v = np.meshgrid(np.linspace(-w / 2, w / 2, 14), np.linspace(-h / 2, h / 2, 6)); px, py = (u * c_ - v * s_).ravel(), (u * s_ + v * c_).ravel()
                ok = np.ones(X.shape, bool)
                for x, y in zip(px, py): ix, iy = int(round(x / n)), int(round(y / n)); S = np.full(X.shape, -1.); S[max(0, -iy):X.shape[0] - max(0, iy), max(0, -ix):X.shape[1] - max(0, ix)] = D[max(0, iy):X.shape[0] - max(0, -iy), max(0, ix):X.shape[1] - max(0, -ix)]; ok &= S > .9
                for j in np.argwhere(ok)[::7]:
                    x, y = xs[j[1]], ys[j[0]]; U, V = (X - x) * c_ + (Y - y) * s_, -(X - x) * s_ + (Y - y) * c_; free = np.minimum(D - 1.0, np.hypot(np.maximum(abs(U) - w / 2, 0), np.maximum(abs(V) - h / 2, 0)) - .7) >= POCKET[0]
                    if free.any():
                        m = np.argwhere(free); e = np.hypot(xs[m[:, 1]], ys[m[:, 0]]); z = e.argmin(); score = e[z] + abs(a) / 40
                        if best is None or score < best[0]: best = (score, (xs[m[z, 1]], ys[m[z, 0]]), r.translate([x, y]), size, a)
                if best: break
            if best: return best[1:]
    raise SystemExit(f"no room on {name}")


def magnet(a):
    id, name = a; out, inks = shapes(id); flip = lambda c: c.mirror([1, 0])  # face down, so the picture is mirrored on the plate
    out_, res = flip(out), []; at, label, size, ang = room(out_, name)
    base = ext(out_, THICK, 0)
    for s, c in inks.items():
        m = ext(flip(c), FACE, 0); res.append((s, m)); base = base - m
    base = base - cyl(POCKET[0], POCKET[1] + 1, THICK - POCKET[1]).translate([*at, 0]) - ext(label, 2, THICK - CUT)
    return dict(id=id, solids=[(1, base)] + res, out=out, inks=inks, back=out_, name=label, at=[float(v) for v in at], said=(size, ang))


def pack(outs, bed, groups, n=1.):
    """Fit as many whole sets as possible, turn about: [(index, angle, x, y)]. Greedy, lowest place first, any quarter turn plus a few tilts."""
    from PIL import Image, ImageDraw
    N = int(bed / n); wall = np.ones((N, N), bool); e = int(EDGE / n); wall[e:-e, e:-e] = False; x, y, w, d = [int(v / n) for v in TOWER]; wall[y - 3:y + d + 3, x - 3:x + w + 3] = True
    def mask(c):
        b = c.bounds(); w, h = int(np.ceil((b[2] - b[0]) / n)) + 1, int(np.ceil((b[3] - b[1]) / n)) + 1; im = Image.new("1", (w * 4, h * 4)); dr = ImageDraw.Draw(im)
        for p in c.to_polygons(): dr.polygon([((q[0] - b[0]) / n * 4, (q[1] - b[1]) / n * 4) for q in p], fill=1)
        return np.array(im).reshape(h, 4, w, 4).any((1, 3)), b
    tilt = [(i, a, *mask(c.offset(GAP / 2, JoinType.Round).rotate(a))) for i, c in enumerate(outs) for a in range(0, 360, 15)]
    placed, full, turn, left = [], wall.copy(), 0, set(range(len(groups)))
    while left:
        g = turn % len(groups); turn += 1; round_, trial = [], full.copy()
        if g not in left: continue
        for i in sorted(groups[g], key=lambda i: -outs[i].area()):
            best = None
            for j, a, m, b in tilt:
                if j != i: continue
                hit = fftconvolve(trial.astype(float), m[::-1, ::-1].astype(float), "valid"); f = np.argwhere(hit < .5)
                if len(f):
                    k = (f[:, 0] + m.shape[0] * .5 + .02 * f[:, 1]).argmin(); s = f[k, 0] + m.shape[0] * .5 + .02 * f[k, 1]
                    if best is None or s < best[0]: best = (s, a, m, b, f[k])
            if best is None: left.discard(g); break
            _, a, m, b, (r, c) = best; trial[r:r + m.shape[0], c:c + m.shape[1]] |= m; round_.append((i, a, c * n - b[0], r * n - b[1]))
        else: placed += round_; full = trial
    return placed


def picture(path, made, pal, k=20):
    """Fronts over backs, five across."""
    from PIL import Image, ImageDraw
    w, h, rows = 52 * k, 50 * k, -(-len(made) // 5); im = Image.new("RGB", (5 * w, 2 * rows * h), "#d3d3d0")
    def draw(c, n, row, col):
        a = np.zeros((h, w), bool)
        for p in c.to_polygons(): t = Image.new("1", (w, h)); ImageDraw.Draw(t).polygon([(q[0] * k + w / 2, h / 2 - q[1] * k) for q in p], fill=1); a ^= np.array(t)
        im.paste(Image.new("RGB", (w, h), col), (n % 5 * w, (n // 5 + row) * h), Image.fromarray(a))
    for n, m in enumerate(made):
        draw(m["out"], n, 0, pal[0]); [draw(c, n, 0, pal[s - 1]) for s, c in m["inks"].items()]
        draw(m["back"], n, rows, pal[0]); draw(m["name"], n, rows, "#a39d8f"); draw(circle(POCKET[0]).translate([*m["at"]]), n, rows, "#5a5d62")
    im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(path)


if __name__ == "__main__":
    out, which = sys.argv[1], sys.argv[2:] or [*PLATES]; os.makedirs(out, exist_ok=True); P = pp.PRINTERS["snapmaker-u1"]; pp.place = lambda objs, bed: {i: (0, 0) for i in range(len(objs))}      # already in place
    for plate in which:
        pal, sets = PLATES[plate]; ids = {i: n for s in sets.values() for i, n in s.items()}; made = [magnet(a) for a in ids.items()]
        picture(f"{out}/{plate}.png", made, pal)
        for m in made: print(m["id"], m["said"], [round(s.volume()) for _, s in m["solids"]], [round(v, 1) for v in m["out"].bounds()], flush=True)
        at = pack([m["back"] for m in made], P["bed"], [[list(ids).index(i) for i in v] for v in sets.values()]); print(plate, len(at), "magnets on the plate", flush=True)
        things = [(ids[made[i]["id"]], [(s, m.rotate([0, 0, a]).translate([x, y, 0])) for s, m in made[i]["solids"]]) for i, a, x, y in at]
        label = f"{plate.replace('-', ' ').capitalize()}, {len(at) // 5} sets of 5, cream black orange {'yellow' if 'ducks' in plate else 'blue'}, 0.4 nozzle"
        base = pp.settings
        def settings(P, plates, col):                                      # the face is on the bed, so there's nothing to iron; the tower goes in the corner kept free
            s = {k: v for k, v in base(P, plates, col).items() if k != "ironing_type"}
            return s | {"wipe_tower_x": [str(TOWER[0] + 5)] * plates, "wipe_tower_y": [str(TOWER[1] + 5)] * plates, "initial_layer_print_height": str(LAYER), "layer_height": str(LAYER),
                        "print_settings_id": f"{label}", "different_settings_to_system": ["initial_layer_print_height"] + [""] * (len(col) + 1)}
        pp.settings = settings
        pp.write(f"{out}/{plate}-full-plate.3mf", P, [(label, things)], pal); pp.settings = base
