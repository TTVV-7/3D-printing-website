"""python phone_plates.py <out> [design ...]: one project file per design, for the printer that suits it.

Uploaded as PRIVATE models (MakerWorld for the Bambu), they can be started from the phone app.
Slicer settings are the makers' own presets, downloaded from the public Bambu Studio and
OrcaSlicer repositories into .profiles/.
"""
import json, os, re, subprocess, sys, urllib.parse, zipfile
from magnets3 import *
from quads2 import QUADS, PAL4
from relief import RELIEF
from u1_code import code

HERE = os.path.dirname(os.path.abspath(__file__))
COL = ["#F5F5F2", "#1E1E1E"]                                # filament 1 light, 2 dark


class Presets:
    def __init__(s, repo, vendor):
        s.base, s.vendor = f"https://raw.githubusercontent.com/{repo}/resources/profiles/", vendor
        idx = s.get(vendor + ".json")
        s.path = {(k.split("_")[0], e["name"]): e["sub_path"] for k in ("machine_list", "process_list", "filament_list") for e in idx[k]}

    def get(s, sub):
        f = f"{HERE}/.profiles/{sub}"
        if not os.path.exists(f):
            os.makedirs(os.path.dirname(f), exist_ok=True)
            subprocess.run(["curl", "-sSf", "-m", "60", "-o", f, s.base + urllib.parse.quote(sub)], check=True)
        return json.load(open(f))

    def flat(s, kind, name):
        d, out = s.get(s.vendor + "/" + s.path[(kind, name)]), {}
        for p in [d.get("inherits")] + d.get("include", []):
            out |= s.flat(kind, p) if p else {}
        return out | {k: v for k, v in d.items() if k not in ("inherits", "include")}


PRINTERS = {
    # Tom's P1S has a 0.2 mm nozzle and prints one colour, or one colour change by layer.
    "bambu-p1s-0.2": dict(repo=("bambulab/BambuStudio/master", "BBL"), bed=256, origin=(0, 0), machine="Bambu Lab P1S 0.2 nozzle",
                          process="0.10mm Standard @BBL X1C 0.2 nozzle", filament="Bambu PLA Basic @BBL X1C 0.2 nozzle"),
    "snapmaker-u1": dict(repo=("OrcaSlicer/OrcaSlicer/main", "Snapmaker"), bed=270, origin=(.5, 1), machine="Snapmaker U1 (0.4 nozzle)",
                         process="0.20 Standard @Snapmaker U1 (0.4 nozzle)", filament="Snapmaker PLA @U1"),
}


def settings(P, plates, COL):
    L, drop = Presets(*P["repo"]), ("name", "type", "from", "instantiation", "setting_id", "compatible_printers", "compatible_prints", "description", "renamed_from")
    part = {k: {a: b for a, b in L.flat(k, P[k]).items() if a not in drop} for k in ("machine", "process", "filament")}
    fid, n = part["filament"].pop("filament_id", ""), len(COL)
    fil = {k: v * n if isinstance(v, list) else v for k, v in part["filament"].items()}
    iron = {"ironing_type": "top"} if n > 2 else {}          # smooth top surfaces on the four-colour pieces
    return part["machine"] | part["process"] | fil | iron | {
        "from": "project", "name": "project_settings", "version": "02.00.00.00",
        "printer_settings_id": P["machine"], "print_settings_id": P["process"], "filament_settings_id": [P["filament"]] * n,
        "filament_ids": [fid] * n, "filament_colour": COL, "inherits_group": [""] * (n + 2),
        "filament_self_index": [str(i + 1) for i in range(n) for _ in part["filament"].get("filament_extruder_variant", [0])],   # Bambu Studio drops every setting without it
        **({"enable_prime_tower": "0", "different_settings_to_system": ["enable_prime_tower"] + [""] * (n + 1)} if n < 3 else         # one swap by layer needs no tower
           {"enable_prime_tower": "1", "wipe_tower_x": ["100"] * plates, "wipe_tower_y": ["222"] * plates, "different_settings_to_system": ["ironing_type"] + [""] * (n + 1)}),
        "flush_volumes_matrix": ["0" if i == j else "280" for i in range(n) for j in range(n)], "flush_volumes_vector": ["140"] * (2 * n),
        "curr_bed_type": "Textured PEI Plate"} | (code() if P["machine"] == "Snapmaker U1 (0.4 nozzle)" else {})


MAGNET_FILES = {**{k: (v, COL) for k, v in FAMILIES.items()},           # design file: (magnets, suggested colours)
    "fossil-magnets": (FAMILIES["fossil-magnets"], ["#E9DFC8"]), "nature-magnets": (ORDER2[:6], ["#E9DFC8"]), "block-print-magnets-2": (ORDER2[6:12], ["#F1E9D6", "#22375A"]),
    "kitchen-magnets": (["ramen-bowl", "pickle-jar", "popcorn", "toaster"], ["#F1E9D6", "#B4402F"]),
    "retro-magnets": (["boombox", "record-player", "handheld-game", "typewriter", "old-tv", "arcade-cabinet", "rotary-phone", "camper-van"], ["#F1E9D6", "#1F6F73"]),
    "kitchen-chart-magnets": (CHARTS[:6], ["#F1E9D6", "#22375A"]), "workshop-chart-magnets": (CHARTS[6:], COL), "cat-magnets": (CATS, ["#F1E9D6", "#1E1E1E"])}
SETS4 = {"herb-markers": (["marker-" + i for i in ("basil", "mint", "rosemary", "thyme", "cilantro", "chives", "parsley", "dill", "sage", "oregano")], "garden", 5),
         "vegetable-markers": (["marker-" + i for i in ("tomato", "peppers", "strawberry", "carrots", "lettuce", "cucumber", "beans", "sunflower")], "garden", 4),
         "houseplant-magnets": ([i for i in QUADS if i.startswith("houseplant-")], "garden", 6), "fruit-magnets": ([i for i in QUADS if i.startswith("fruit-")], "fruit", 6),
         "butterfly-magnets": ([i for i in QUADS if i.startswith("butterfly-")], "wings", 5), "bird-magnets": ([i for i in QUADS if i in ("bird-chickadee", "bird-robin", "bird-varied-thrush", "bird-junco", "bird-nuthatch")], "birds", 5),
         "blue-and-gold-bird-magnets": (["bird-stellers-jay", "bird-goldfinch", "bird-bluebird"], "jays", 3), "dusk-bookmarks": (["bookmark-mountain-dusk", "bookmark-planets", "bookmark-desert"], "dusk", 3), "sea-bookmarks": (["bookmark-whale", "bookmark-tide-pool"], "sea", 2)}


def plan(id):
    """(printer, colours, plates) of one design file. A plate is (name, [(object, [(filament, solid), ...])])."""
    title = lambda i: i.replace("marker-", "").replace("bird-", "").replace("bookmark-", "").replace("houseplant-", "").replace("fruit-", "").replace("butterfly-", "").replace("-chart", "").replace("-", " ").capitalize()
    if id in MAGNET_FILES:                                   # all of them on plate 1, then each on its own
        ids, col = MAGNET_FILES[id]; t = [(i, [(k + 1, m) for k, (_, m) in enumerate(MAGNETS[i]["build"]()[0])]) for i in ids]
        return "bambu-p1s-0.2", col, [("All of them", t)] + [(title(i), [o]) for i, o in zip(ids, t)]
    if id in SETS4:
        ids, pal, n = SETS4[id]; t = [(i, (RELIEF.get(i) or QUADS[i])["build"]()) for i in ids]          # sculpted, except the bookmarks
        return "snapmaker-u1", PAL4[pal], [("Set" if len(t) <= n else f"Set {k // n + 1}", t[k:k + n]) for k in range(0, len(t), n)] + [(title(i), [o]) for i, o in zip(ids, t)]
    if id == "screw-gauge-card":
        card = DESIGNS[id]["build"]()[2][id]; return "bambu-p1s-0.2", COL, [("Gauge card", [("gauge-card", [(1, card[0][1]), (2, card[1][1])])])]
    if id == "hardware-drawer-labels":
        names = {"m2-m2.5": "M2 and M2.5", "m3": "M3", "m4": "M4", "m5-m6": "M5 and M6", "words": "Words"}
        return "bambu-p1s-0.2", COL, [(names[n], [(w, [(1, a), (2, b)]) for w, (a, b) in ls]) for n, ls in label_sets().items()]
    d = DESIGNS["stacking-parts-drawers"]["build"]()[0]; get = lambda name, n=1: [(name, [(2, d[name])])] * n
    return "snapmaker-u1", COL, [("Case and one wide drawer", get("case-1-drawer") + get("drawer-wide") + get("divider-wide", 2)),
                                 ("Case and two half drawers", get("case-2-drawers") + get("drawer-half", 2) + get("divider-half", 4))]


FILES = [*MAGNET_FILES, *SETS4, "screw-gauge-card", "hardware-drawer-labels", "stacking-parts-drawers"]


def place(objs, bed):
    """Shelf-pack the objects, centred on the plate."""
    size = [union([m for _, m in ps]).bounding_box() for _, ps in objs]
    order = sorted(range(len(objs)), key=lambda i: size[i][1] - size[i][4])
    GAP, wide = 5, bed - 22
    rows, row, x = [], [], 0
    for i in order:
        w = size[i][3] - size[i][0]
        if row and x + w > wide:
            rows.append(row); row, x = [], 0
        row.append((i, x)); x += w + GAP
    rows.append(row)
    dep = [max(size[i][4] - size[i][1] for i, _ in r) for r in rows]
    y, at = (bed - sum(dep) - GAP * (len(dep) - 1)) / 2, {}
    for r, d in zip(rows, dep):
        w = max(x + size[i][3] - size[i][0] for i, x in r)
        for i, x in r:
            at[i] = (x + (bed - w) / 2 - size[i][0], y - size[i][1])
        y += d + GAP
    if any(size[i][0] + x < 20 and size[i][1] + y_ < 30 for i, (x, y_) in at.items()):   # slide right, off the Bambu's no-go corner
        dx = 21 - min(size[i][0] + x for i, (x, _) in at.items())
        at = {i: (x + dx, y_) for i, (x, y_) in at.items()}
    for i, (x, y_) in at.items():
        b = size[i]
        assert min(b[0] + x, b[1] + y_) > 4 and max(b[3] + x, b[4] + y_) < bed - 4, (objs[i][0], "does not fit")
        assert not (b[0] + x < 20 and b[1] + y_ < 30), (objs[i][0], "over the Bambu's no-go corner")
    return at


def arrays(m):
    k = m.to_mesh64() if hasattr(m, "to_mesh64") else m.to_mesh()
    return np.asarray(k.vert_properties)[:, :3], np.asarray(k.tri_verts)


def write(path, P, plan, col, once=False):
    """once: a solid that is on several plates is stored a single time."""
    have = {}
    title = os.path.basename(path)[:-4].replace("-", " ").capitalize()
    bed, cols = P["bed"], math.ceil(math.sqrt(len(plan)))
    res, items, objs, plate_xml, n = [], [], [], [], 0
    for pi, (pname, things) in enumerate(plan):
        at, inst = place(things, bed), []
        ox, oy = pi % cols * bed * 1.2 + P["origin"][0], -(pi // cols) * bed * 1.2 + P["origin"][1]
        for i, (name, ps) in enumerate(things):
            comps, parts = "", ""
            for s, m in ps:
                q = have.get(id(m)) if once else None
                if q is None:
                    n += 1; q = have[id(m)] = n; V, F = arrays(m)
                    res.append(f'<object id="{n}" type="model"><mesh><vertices>' + "".join('<vertex x="%.4f" y="%.4f" z="%.4f"/>' % tuple(v) for v in V)
                               + "</vertices><triangles>" + "".join('<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(t) for t in F) + "</triangles></mesh></object>")
                comps += f'<component objectid="{q}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>'
                parts += f'<part id="{q}" subtype="normal_part"><metadata key="name" value="{name}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="{s}"/></part>'
            n += 1
            res.append(f'<object id="{n}" type="model"><components>{comps}</components></object>')
            items.append(f'<item objectid="{n}" transform="1 0 0 0 1 0 0 0 1 {at[i][0] + ox:.4f} {at[i][1] + oy:.4f} 0" printable="1"/>')
            objs.append(f'<object id="{n}"><metadata key="name" value="{name}"/><metadata key="extruder" value="{ps[0][0]}"/>{parts}</object>')
            inst.append(f'<model_instance><metadata key="object_id" value="{n}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="{1000 + n}"/></model_instance>')
        plate_xml.append(f'<plate><metadata key="plater_id" value="{pi + 1}"/><metadata key="plater_name" value="{pname}"/><metadata key="locked" value="false"/>{"".join(inst)}</plate>')
    head = '<?xml version="1.0" encoding="UTF-8"?>\n'
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", head + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">'
                   f'<metadata name="Application">BambuStudio-02.00.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">{title}</metadata>'
                   f'<resources>{"".join(res)}</resources><build>{"".join(items)}</build></model>')
        z.writestr("Metadata/model_settings.config", head + "<config>" + "".join(objs) + "".join(plate_xml) + "</config>")
        z.writestr("Metadata/project_settings.config", json.dumps(settings(P, len(plan), col), indent=1))


def export(a):
    """Write the project file, and with a third argument each plate as STL too (for a check in PrusaSlicer)."""
    id, out, stl = a; pr, col, plates = plan(id); os.makedirs(f"{out}/{pr}", exist_ok=True); write(f"{out}/{pr}/{id}.3mf", PRINTERS[pr], plates, col)
    for i, (_, t) in enumerate(plates if stl else [], 1):
        at = place(t, PRINTERS[pr]["bed"]); V, F = arrays(union([m.translate([*at[k], 0]) for k, (_, ps) in enumerate(t) for _, m in ps]))
        tri = np.zeros(len(F), np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])); tri["v"] = V[F]
        with open(f"{stl}/{pr[0]}-{id}-{i}.stl", "wb") as f: f.write(b"\0" * 80 + np.uint32(len(F)).tobytes() + tri.tobytes())
    return pr, id, [(n, len(t)) for n, t in plates]


if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(4) as p:
        for r in p.imap_unordered(export, [(i, sys.argv[1], os.environ.get("STL")) for i in sys.argv[2:] or FILES], 1): print(*r, flush=True)
