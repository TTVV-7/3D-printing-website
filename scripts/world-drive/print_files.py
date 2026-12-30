"""Print files for the Snapmaker U1 with its 0.2 mm nozzle.

python3 print_files.py <World Drive checkout> <captures> <out> <id ...>        one 3MF per piece
python3 print_files.py ... --plate <name> <id ...>                              all of them on one plate (4 filaments at most between them)

The 3MF is an OrcaSlicer / Snapmaker Orca project: printer, 0.10 mm layers, ironed tops and filament colours are already set.
Put --mono first for the 0.4 mm nozzle set: bigger pieces with bolder detail, in black, silver and white only.
Put --3d --four first for the pieces in deep.json with a `fourth` filament: black, silver, white and that one.
Put --3d first for pieces that stand 18 mm off the fridge, in the same colours (captures made with capture.mjs --3d).
Write an id as <id>:plain to leave that piece un-ironed.
"""
import json, math, subprocess, sys, urllib.parse, zipfile
from pathlib import Path
import numpy as np
from manifold3d import CrossSection, Manifold
from scipy import ndimage as nd
from skimage.measure import find_contours

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE)); sys.path.insert(1, str(HERE / "../shop-models"))
import relief, worlds
from relief import COLOURS, EDGE_H, MAG_H, MAG_R, P
from lib import heightfield, text

BED = 270
MONO = DEEP = FOUR = False
INK = .52                                 # how deep the name on the back goes: three layers (mm)
TALL = 18                                 # height of a piece with real depth (mm)
# Widths that keep the detail on a 0.4 mm nozzle (mm along the longer side)
MONO_SIZE = {"orca": 74, "lunar-rover": 76, "base-observatory": 60, "science-world": 70, "astronaut": 70}


def outline(f, eps=.025):
    """Where a map is above zero, as polygons in mm (y up)."""
    f = np.pad(f, 1, constant_values=-1); h = f.shape[0]
    loops = [np.c_[(c[:, 1] - 1) * P, (h - 2 - c[:, 0]) * P] for c in find_contours(f, 0) if len(c) > 5]
    return CrossSection.even_odd(loops).simplify(eps) if loops else CrossSection()


def signed(m):
    return nd.gaussian_filter(nd.distance_transform_edt(m) - nd.distance_transform_edt(~m), 1.2)


def surface(H, inside):
    """A height map of one region, carried on past its edge so the edge itself is cut clean."""
    near = nd.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    H = H[tuple(near)]; ny, nx = H.shape
    ys, xs = np.arange(0, ny - 1, 2.), np.arange(0, nx - 1, 2.)
    Z = nd.map_coordinates(nd.gaussian_filter(H, .6), np.meshgrid(ys, xs, indexing="ij"), order=1)[::-1]
    w, d = xs[-1] * P, ys[-1] * P
    return heightfield(Z, w, d).translate([w / 2, d / 2 + (ny - 1 - ys[-1]) * P, 0])


def fit(room, choices, sizes):
    """The largest of some words that fits near the middle of the free part of a back, reading right from behind. choices: [(lines, turn)]. Takes its place out of `room`."""
    sums = np.pad(room.astype(np.int64), ((1, 0), (1, 0))).cumsum(0).cumsum(1); yy, xx = np.indices(room.shape) * P; cy, cx = yy[room].mean(), xx[room].mean()
    for size in sizes:
        best = None
        for lines, turn in choices:
            t = sum((text(l, size).translate([0, ((len(lines) - 1) / 2 - k) * size * 1.6]) for k, l in enumerate(lines)), CrossSection()).rotate(turn)
            a = t.bounds(); t = t.translate([-(a[0] + a[2]) / 2, -(a[1] + a[3]) / 2]); w, h = (round((d + 2.6) / P) for d in (a[2] - a[0], a[3] - a[1]))
            if h >= room.shape[0] or w >= room.shape[1]: continue
            i, j = np.nonzero(sums[h:, w:] - sums[:-h, w:] - sums[h:, :-w] + sums[:-h, :-w] == w * h)
            if not len(i): continue
            off = np.hypot((i + h / 2) * P - cy, (j + w / 2) * P - cx); k = off.argmin()
            if best is None or off[k] < best[0]: best = off[k], t.mirror([1, 0]).translate([(j[k] + w / 2) * P, (room.shape[0] - 1) * P - (i[k] + h / 2) * P]), (slice(i[k], i[k] + h), slice(j[k], j[k] + w))
        if best: room[best[2]] = False; return best[1]


def clear(out, pockets):
    """The back of a piece, less its magnet."""
    room = out.copy(); yy, xx = np.indices(out.shape) * P
    for x, y in pockets: room &= np.hypot(xx - x, yy - y) > MAG_R + 1
    return room


ORIGIN = [(("MADE IN", "CANADA"), 0), (("MADE IN CANADA",), 0), (("MADE IN", "CANADA"), 90), (("MADE IN CANADA",), 90)]


def made_in(out, pockets, size=3.4):
    """Where a piece was made, for the back (parcels to the US need it on the piece)."""
    t = fit(clear(out, pockets), ORIGIN, np.arange(size, size * .69, -.2)); assert t is not None, "no room for the words on the back"
    return t


def back(out, pockets, name):
    """(name, where it was made) for the back of a piece: the name as large as it goes with room left for the other."""
    w = name.split(); ways = [(w,)] + [(" ".join(w[:k]), " ".join(w[k:])) for k in range(1, len(w))] + ([tuple(w)] if len(w) > 2 else [])
    ways[0] = (name,); ways = [(v, turn) for turn in (0, 90) for v in ways]
    for size in np.arange(8, 3.4, -.25):
        room = clear(out, pockets); big = fit(room, ways, [size]); small = big is not None and fit(room, ORIGIN, np.arange(3.4, 2.3, -.2))
        if small: return big, small
    raise ValueError(f"no room for {name} on the back")


def solids(p):
    """[(filament, solid)]: each colour from 2 mm up, the base and border under and round them. They share faces and never overlap."""
    H, m, out, names = p["H"], p["model"], p["out"], p["names"]
    whole, face = outline(signed(out)), outline(signed(m)); face ^= whole
    pins = sum((CrossSection.circle(MAG_R, 72).translate([x, (m.shape[0] - 1) * P - y]) for x, y in p["pockets"]), CrossSection())
    hole = Manifold.extrude(pins, MAG_H + 1).translate([0, 0, -1]) if p["pockets"] else Manifold()
    if DEEP:                              # the name in white, level with the black round it, and where it was made as a groove
        name, origin = back(out, p["pockets"], p["label"]); hole += Manifold.extrude(origin, 1.5).translate([0, 0, -1])
    top = surface(H, m); tall = Manifold.extrude(face, 40).translate([0, 0, EDGE_H]) ^ top
    votes = np.stack([nd.gaussian_filter((p["idx"] == i).astype(float) * 1, .7) for i in range(len(names))])
    near = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); votes = votes[:, near[0], near[1]]
    parts, left = {}, face
    for i, n in enumerate(names):
        if n == p["base"] or not (p["idx"] == i).any(): continue
        others = np.delete(votes, i, 0).max(0) if len(names) > 1 else np.full(m.shape, -1.)
        mine = outline(votes[i] - others) ^ left if len(names) > 1 else left
        left -= mine
        parts[n] = (Manifold.extrude(mine, 40).translate([0, 0, EDGE_H]) ^ tall) - hole
    edge = out & ~m
    base = Manifold.extrude(whole, EDGE_H) + (Manifold.extrude(whole - face, 40) ^ surface(H, edge)) + (Manifold.extrude(left, 40) ^ top)
    if DEEP: ink = Manifold.extrude(name, INK); base -= Manifold.extrude(name, INK + 1).translate([0, 0, -1]); parts["white"] = parts.get("white", Manifold()) + ink
    res = [(p["base"], base - hole)] + [(n, s) for n, s in parts.items() if s.volume() > .05]
    assert len(res) <= 4, (p["id"], "needs more than four filaments")
    x, y = whole.bounds()[0], whole.bounds()[1]
    return [(n, s.simplify(.012).translate([-x, -y, 0])) for n, s in res]


class Presets:
    """The printer maker's own settings, from the repository of the Snapmaker Orca app (its G-code needs that app), kept in .profiles/."""
    VENDOR = "Snapmaker"
    BASE = "https://raw.githubusercontent.com/Snapmaker/OrcaSlicer/v2.4.1/resources/profiles/"
    MACHINE, PROCESS, FILAMENT = "Snapmaker U1 (0.2 nozzle)", "0.10mm High Quality @Snapmaker U1 (0.2 nozzle)", "Snapmaker PLA Matte @U1 0.2 nozzle"

    COARSE = "Snapmaker U1 (0.4 nozzle)", "0.12mm Standard @Snapmaker U1 (0.4 nozzle)", "Generic PLA"

    def __init__(s):
        if DEEP: s.COARSE = s.COARSE[0], "0.16mm Standard @Snapmaker U1 (0.4 nozzle)", s.COARSE[2]
        if MONO: s.MACHINE, s.PROCESS, s.FILAMENT = s.COARSE
        idx = s.get(s.VENDOR + ".json")
        s.path = {(k.split("_")[0], e["name"]): e["sub_path"] for k in ("machine_list", "process_list", "filament_list") for e in idx[k]}

    def get(s, sub):
        f = HERE / ".profiles" / sub
        if not f.exists():
            f.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["curl", "-sSf", "-m", "60", "-o", str(f), s.BASE + urllib.parse.quote(sub)], check=True)
        return json.loads(f.read_text())

    def flat(s, kind, name):
        d, out = s.get(s.VENDOR + "/" + s.path[(kind, name)]), {}
        for p in [d.get("inherits")] + d.get("include", []): out |= s.flat(kind, p) if p else {}
        return out | {k: v for k, v in d.items() if k not in ("inherits", "include")}

    def settings(s, colours):
        drop = ("name", "type", "from", "instantiation", "setting_id", "compatible_printers", "compatible_prints", "description", "renamed_from")
        part = {k: {a: b for a, b in s.flat(k, n).items() if a not in drop} for k, n in (("machine", s.MACHINE), ("process", s.PROCESS), ("filament", s.FILAMENT))}
        app = json.loads((HERE / "u1-0.2-nozzle.json").read_text()) if s.VENDOR == "Snapmaker" else {}  # from the installed app (2.4.2), newer than the published 2.4.1
        part["machine"] |= {k: v for k, v in app.items() if k.endswith("gcode")}
        for k, v in part["machine"].items() if app else ():        # the app's files keep line breaks and quotes escaped
            if k.endswith("gcode") and isinstance(v, str): part["machine"][k] = v.replace("\\n", "\n").replace('\\"', '"'); assert "\\" not in part["machine"][k], k
        fid, n = part["filament"].pop("filament_id", ""), len(colours)
        return part["machine"] | part["process"] | {k: v * n if isinstance(v, list) else v for k, v in part["filament"].items()} | {
            "from": "project", "name": "project_settings", "version": "02.00.00.00", "printer_settings_id": s.MACHINE, "print_settings_id": s.PROCESS,
            "filament_settings_id": [s.FILAMENT] * n, "filament_ids": [fid] * n, "filament_colour": [COLOURS[c] for c in colours], "inherits_group": [""] * (n + 2),
            "filament_self_index": [str(i + 1) for i in range(n) for _ in part["filament"].get("filament_extruder_variant", [0])],
            "ironing_type": "top", "wall_generator": "arachne", "different_settings_to_system": ["ironing_type;wall_generator"] + [""] * (n + 1), "curr_bed_type": "Textured PEI Plate"}


def shelves(sizes, wide=BED - 50, gap=4):
    """Rows of pieces, tallest first; the rest of the bed is for the wipe tower."""
    at, x, y, row = {}, 0, 0, 0
    for i in sorted(range(len(sizes)), key=lambda i: -sizes[i][1]):
        w, d = sizes[i]
        if x and x + w > wide: x, y, row = 0, y + row + gap, 0
        at[i] = (x, y); x += w + gap; row = max(row, d)
    W, D = max(at[i][0] + sizes[i][0] for i in at), y + row
    if D > BED - 12: return None
    return [(at[i][0] + max((BED - 30 - W) / 2, 10), at[i][1] + (BED - D) / 2) for i in range(len(sizes))]


def nest(shapes, clear=13, gap=3, edge=6, tries=400):
    """Pieces fitted into each other's hollows, for a plate that is too full for rows. The tower takes a corner first, then the pieces go in one by one, biggest first, each in the first place it fits; the order is shuffled until all of them do."""
    from scipy.signal import fftconvolve
    from skimage.draw import polygon2mask
    disc = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r
    cut = []
    for c in shapes:
        a = c.bounds(); m = np.zeros((math.ceil(a[2]) + 2, math.ceil(a[3]) + 2), bool)
        for loop in c.to_polygons(): m ^= polygon2mask(m.shape, np.asarray(loop))
        cut.append((nd.binary_dilation(m), nd.binary_dilation(np.pad(m, gap + 1), disc(gap + 1))))
    rng, T = np.random.default_rng(1), 52              # the tower with its ribs and brim
    for k in range(tries):
        full = np.ones((BED, BED), bool); full[edge:-edge, edge:-edge] = False
        tx = (16, BED - 16 - T)[k % 2]; ty = BED - 16 - T if k % 4 < 2 else 16
        full[max(tx - clear, 0):tx + T + clear, max(ty - clear, 0):ty + T + clear] = True
        order = sorted(range(len(cut)), key=lambda i: -cut[i][0].sum() * rng.uniform(.6, 1.4)); at = {}
        for i in order:
            m, fat = cut[i]; free = fftconvolve(full.astype(np.float32), m[::-1, ::-1].astype(np.float32), "valid") < .5
            x, y = np.nonzero(free)
            if not len(x): break
            j = (y + x * rng.uniform(.02, .3) if k % 3 else x + y * .1).argmin(); at[i] = X, Y = int(x[j]), int(y[j])
            u, v = X - gap - 1, Y - gap - 1; a, b = max(-u, 0), max(-v, 0); f = fat[a:BED - u, b:BED - v]; full[u + a:u + a + f.shape[0], v + b:v + b + f.shape[1]] |= f
        if len(at) == len(cut): return [(at[i][0], at[i][1]) for i in range(len(cut))], [tx + 8, ty + 8]


def arrange(size, shapes=()):
    """Where each piece goes, and the prime tower: the first row width that leaves the tower 15 mm clear, or else the one that leaves it the most."""
    tried = []
    for wide in range(BED - 50, BED - 19, 5):
        at = shelves(size, wide)
        if not at: continue
        free, *spot = tower([(x + .5, y + 1, *s) for (x, y), s in zip(at, size)])
        if free >= 15: return at, spot
        tried.append((free, at, spot))
    if not tried or max(t[0] for t in tried) < 10:
        close = shapes and next((n for gap in (6, 5, 4, 3) if (n := nest(shapes, gap=gap, tries=40))), None); assert close, "does not fit on one plate"
        return close
    return max(tried, key=lambda t: t[0])[1:]


def tower(boxes, wide=36):
    """Where the prime tower goes: the spot farthest from the pieces and the edge of the plate. Boxes are (x, y, width, depth)."""
    best = None
    for x in range(10, BED - 10 - wide):
        for y in range(10, BED - 10 - wide):
            free = min([x, y, BED - x - wide, BED - y - wide] + [np.hypot(max(a - x - wide, x - a - w, 0), max(b - y - wide, y - b - d, 0)) for a, b, w, d in boxes])
            if best is None or free > best[0]: best = free, x, y
    return best or (-1, 0, 0)


def write(path, title, pieces, presets):
    """pieces: [(name, [(filament, solid)])]."""
    colours = list(dict.fromkeys((["black", "grey", "white"] if MONO and any(c == "grey" for _, ps in pieces for c, _ in ps) else []) + [c for _, ps in pieces for c, _ in ps]))
    assert len(colours) <= 4, (title, colours)
    size = [tuple(max(s.bounding_box()[3 + k] for _, s in ps) for k in (0, 1)) for _, ps in pieces]
    res, items, objs, inst, n = [], [], [], [], 0
    plain = '<metadata key="ironing_type" value="no ironing"/>'
    at, (tx, ty) = arrange(size, [ps[0][1].project().simplify(.05) for _, ps in pieces])
    for (name, ps), (x, y) in zip(pieces, at):
        comps = parts = ""
        for c, s in ps:
            n += 1; k = s.to_mesh(); V, F = np.array(k.vert_properties)[:, :3], np.asarray(k.tri_verts); V[V[:, 2] < .02, 2] = 0       # simplify() can push the underside a few microns below the plate, and Snapmaker Orca crashes on that
            res.append(f'<object id="{n}" type="model"><mesh><vertices>' + "".join('<vertex x="%.3f" y="%.3f" z="%.3f"/>' % tuple(v) for v in V.tolist())
                       + "</vertices><triangles>" + "".join('<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(t) for t in F.tolist()) + "</triangles></mesh></object>")
            comps += f'<component objectid="{n}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>'
            parts += f'<part id="{n}" subtype="normal_part"><metadata key="name" value="{c}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="{colours.index(c) + 1}"/></part>'
        n += 1
        res.append(f'<object id="{n}" type="model"><components>{comps}</components></object>')
        items.append(f'<item objectid="{n}" transform="1 0 0 0 1 0 0 0 1 {x + .5:.3f} {y + 1:.3f} 0" printable="1"/>')
        objs.append(f'<object id="{n}"><metadata key="name" value="{name}"/><metadata key="extruder" value="{colours.index(ps[0][0]) + 1}"/>{plain if name.endswith(" plain") else ""}{parts}</object>')
        inst.append(f'<model_instance><metadata key="object_id" value="{n}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="{1000 + n}"/></model_instance>')
    head = '<?xml version="1.0" encoding="UTF-8"?>\n'
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", head + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">'
                   f'<metadata name="Application">BambuStudio-02.00.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">{title}</metadata>'
                   f'<resources>{"".join(res)}</resources><build>{"".join(items)}</build></model>')
        z.writestr("Metadata/model_settings.config", head + "<config>" + "".join(objs) + f'<plate><metadata key="plater_id" value="1"/><metadata key="plater_name" value="{title}"/><metadata key="locked" value="false"/>{"".join(inst)}</plate></config>')
        z.writestr("Metadata/project_settings.config", json.dumps(presets.settings(colours) | {"wipe_tower_x": [str(tx)], "wipe_tower_y": [str(ty)]}, indent=1))
    return colours


def catalog():
    """items.json, and the pieces that are only made with real depth."""
    deep = json.loads((HERE / "deep.json").read_text())
    items = {i["id"]: i for i in json.loads((HERE / "items.json").read_text())}; items |= {k: {"id": k} | v["item"] for k, v in deep.items() if "item" in v}
    return items | {k: {"id": k, "name": items[v["of"]]["name"], "make": items[v["of"]].get("make", {})} for k, v in deep.items() if v.get("of") in items}


def load(id, cap):
    items = catalog()
    if MONO:
        trio = ["black", "grey", "white"]
        if id == "glow-moon": return worlds.mono("moon", ["black", "grey", "glow"], TALL, [.2, .4]) | {"id": id}
        if id not in items: return worlds.mono(id, trio, TALL if DEEP else 0)
        keep = {k: v for k, v in items[id].get("make", {}).items() if k not in ("colours", "base", "force", "repaint", "ban")}
        make = keep | {"allowed": trio, "base": "black", "size": MONO_SIZE.get(id, 66)}
        if DEEP:
            deep = json.loads((HERE / "deep.json").read_text()); own = deep[id]; was = deep.get(own.get("of"), {})
            make |= {"tall": TALL} | was | own | {"swap": was.get("swap", {}) | own.get("swap", {})}
        if "colours" in make: make["allowed"] = make["colours"]      # a piece with four filaments of its own
        if FOUR: more, swap = make["fourth"]; make |= {"colours": trio + [more], "swap": make["swap"] | swap}
        return relief.plan(items[id] | {"nozzle": .4, "make": make}, cap)
    return relief.plan(items[id], cap) if id in items else worlds.plan(id)


if __name__ == "__main__":
    repo, cap, out, *ids = [a for a in sys.argv[1:] if a not in ("--mono", "--3d", "--four")]; DEEP, FOUR = "--3d" in sys.argv, "--four" in sys.argv; MONO = DEEP or "--mono" in sys.argv; worlds.start(repo); out = Path(out); out.mkdir(parents=True, exist_ok=True); presets = Presets()
    called = {k: i["name"] for k, i in catalog().items()} | {"glow-moon": "The Moon"}
    label = lambda id: called.get(id) or worlds.name(id)
    one = lambda id: (label(id.split(":")[0]).replace("&", "and") + " plain" * id.endswith(":plain"), solids(load(id.split(":")[0], cap) | {"label": label(id.split(":")[0]).replace("&", "and")}))
    if ids[0] == "--plate": print(ids[1], write(out / f"{ids[1]}.3mf", ids[1], [one(i) for i in ids[2:]], presets))
    else:
        for id in ids: print(id, write(out / f"{id.replace(':', '-')}.3mf", id, [one(id)], presets), flush=True)
