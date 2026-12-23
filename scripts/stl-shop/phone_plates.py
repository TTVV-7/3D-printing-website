"""python phone_plates.py <out>: one project file per printer with a plate for each test print,
and library-<printer>/ with one project per design for a private library to print from.

Uploaded as a PRIVATE model (MakerWorld for the Bambu, Snapmaker Space for the U1s), every
plate can then be started from the phone app. Slicer settings are the makers' own presets,
downloaded from the public Bambu Studio and OrcaSlicer repositories into .profiles/.
"""
import json, os, re, subprocess, sys, urllib.parse, zipfile
from designs import *

HERE = os.path.dirname(os.path.abspath(__file__))
COL = ["#1E1E1E", "#F5F5F2", "#8D949B", "#4A4F55"]          # filament 1 to 4
SLOT = dict(black=1, white=2, grey=3, charcoal=4)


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
    "bambu-p1s": dict(repo=("bambulab/BambuStudio/master", "BBL"), bed=256, origin=(0, 0), machine="Bambu Lab P1S 0.4 nozzle",
                      process="0.20mm Standard @BBL X1C", filament="Bambu PLA Basic @BBL P1S 0.4 nozzle"),
    "snapmaker-u1": dict(repo=("OrcaSlicer/OrcaSlicer/main", "Snapmaker"), bed=270, origin=(.5, 1), machine="Snapmaker U1 (0.4 nozzle)",
                         process="0.20 Standard @Snapmaker U1 (0.4 nozzle)", filament="Snapmaker PLA @U1"),
}


def settings(P, plates):
    L, drop = Presets(*P["repo"]), ("name", "type", "from", "instantiation", "setting_id", "compatible_printers", "compatible_prints", "description", "renamed_from")
    part = {k: {a: b for a, b in L.flat(k, P[k]).items() if a not in drop} for k in ("machine", "process", "filament")}
    fid = part["filament"].pop("filament_id", "")
    fil = {k: v * 4 if isinstance(v, list) else v for k, v in part["filament"].items()}
    return part["machine"] | part["process"] | fil | {
        "from": "project", "name": "project_settings", "version": "02.00.00.00",
        "printer_settings_id": P["machine"], "print_settings_id": P["process"], "filament_settings_id": [P["filament"]] * 4,
        "filament_ids": [fid] * 4, "filament_colour": COL, "different_settings_to_system": [""] * 6, "inherits_group": [""] * 6,
        "flush_volumes_matrix": ["0" if i == j else "280" for i in range(4) for j in range(4)], "flush_volumes_vector": ["140"] * 8,
        "wipe_tower_x": ["15"] * plates, "wipe_tower_y": ["190"] * plates, "curr_bed_type": "Textured PEI Plate"}


def coin_gauge():
    """The four sorting holes in one quick strip, biggest on the left."""
    g, x = rect(118, 34, 6), -42
    for d in (27.3, 25.2, 22.6, 19.7):
        g -= circle(d / 2, 128).translate([x, 0])
        x += 29 - (27.3 - d) * .3
    return ext(g, 2)


def plates():
    B = {k: DESIGNS[k]["build"]() for k in DESIGNS}
    one = lambda id, *names: [(n, [(1, B[id][0][n])]) for n in names]
    every = lambda id: one(id, *B[id][0])
    tre = B["stackable-vine-trellis"][0]["module"]
    joint = [(f"trellis-joint-{n}", [(1, biggest(tre ^ box(60, 30, 20).translate([-40, y, 0]), 100))]) for n, y in (("a", 146), ("b", 4))]
    face = lambda id: (id, [(SLOT[c], m) for c, m in B[id][2]["face-multicolour"]])
    return [
        ("1 Fit test - print first", one("orca-can-cover", "clip-54.0mm", "clip-54.6mm", "clip-55.2mm") + [("coin-gauge", [(1, coin_gauge())])] + joint + [("psa-slot", [(1, B["graded-card-stand"][0]["stand-psa-7mm"] ^ box(200, 200, 14))])]),
        ("2 Card stands", every("graded-card-stand")),
        ("3 Orca and raccoon faces", [face("orca-can-cover"), face("raccoon-can-cover")]),
        ("4 Coin sorter top trays", every("canadian-coin-sorter")[:3]),
        ("5 Coin sorter lower trays and lid", every("canadian-coin-sorter")[3:]),
        ("6 Card riser and tile jig", every("graded-card-riser") + every("tile-mitre-corner-jig")),
        ("7 Toploader dispenser", every("toploader-dispenser")),
        ("8 Rollers and bobbin tray", every("sewing-bobbin-tray") + every("miniature-base-texture-rollers")),
        ("9 Plant trellis", every("stackable-vine-trellis")),
    ]


def place(objs, bed, tower):
    """Shelf-pack the objects, centred on the plate, or beside the wipe tower."""
    size = [union([m for _, m in ps]).bounding_box() for _, ps in objs]
    order = sorted(range(len(objs)), key=lambda i: size[i][1] - size[i][4])
    GAP, wide = 6, bed - (90 if tower else 22)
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
            at[i] = (x + (bed - w) / 2 + (28 if tower else 0) - size[i][0], y - size[i][1])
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


def write(path, P, plan):
    bed, cols = P["bed"], math.ceil(math.sqrt(len(plan)))
    res, items, objs, plate_xml, n = [], [], [], [], 0
    for pi, (pname, things) in enumerate(plan):
        used = {s for _, ps in things for s, _ in ps}
        at, inst = place(things, bed, len(used) > 1), []
        ox, oy = pi % cols * bed * 1.2 + P["origin"][0], -(pi // cols) * bed * 1.2 + P["origin"][1]
        for i, (name, ps) in enumerate(things):
            comps, parts = "", ""
            for s, m in ps:
                n += 1
                V, F = arrays(m)
                res.append(f'<object id="{n}" type="model"><mesh><vertices>' + "".join('<vertex x="%.4f" y="%.4f" z="%.4f"/>' % tuple(v) for v in V)
                           + "</vertices><triangles>" + "".join('<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(t) for t in F) + "</triangles></mesh></object>")
                comps += f'<component objectid="{n}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>'
                parts += f'<part id="{n}" subtype="normal_part"><metadata key="name" value="{name}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="{s}"/></part>'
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
                   '<metadata name="Application">BambuStudio-02.00.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">Print Yours test plates</metadata>'
                   f'<resources>{"".join(res)}</resources><build>{"".join(items)}</build></model>')
        z.writestr("Metadata/model_settings.config", head + "<config>" + "".join(objs) + "".join(plate_xml) + "</config>")
        z.writestr("Metadata/project_settings.config", json.dumps(settings(P, len(plan)), indent=1))


def library():
    """One project per design, so each is its own private model: {file name: plates}."""
    P, lib = {n[2:]: t for n, t in plates()}, {}
    B = {k: DESIGNS[k]["build"]()[0] for k in ("orca-can-cover", "raccoon-can-cover")}
    lib["fit-test"] = [("Fit test", P["Fit test - print first"])]
    faces = P["Orca and raccoon faces"]
    for id, f in zip(B, faces):
        lib[id] = [("Face, 4 colours", [f]), ("Clips, use the size that fits", [(n, [(1, m)]) for n, m in B[id].items() if n.startswith("clip")])]
    lib["graded-card-stand"] = [("Card stands", P["Card stands"])]
    lib["canadian-coin-sorter"] = [("Top trays", P["Coin sorter top trays"]), ("Lower trays and lid", P["Coin sorter lower trays and lid"])]
    lib["toploader-dispenser"] = [("Dispenser", P["Toploader dispenser"])]
    lib["stackable-vine-trellis"] = [("Trellis", P["Plant trellis"])]
    for id in ("graded-card-riser", "tile-mitre-corner-jig", "sewing-bobbin-tray", "miniature-base-texture-rollers"):
        lib[id] = [(id.replace("-", " ").capitalize(), [(n, [(1, m)]) for n, m in DESIGNS[id]["build"]()[0].items()])]
    return lib


if __name__ == "__main__":
    out = sys.argv[1]
    plan, lib = plates(), library()
    for name, P in PRINTERS.items():
        os.makedirs(f"{out}/library-{name}", exist_ok=True)
        write(f"{out}/test-plates-{name}.3mf", P, plan)
        for id, pl in lib.items():
            write(f"{out}/library-{name}/{id}.3mf", P, pl)
            print(name, id, [(n, [x for x, _ in t]) for n, t in pl] if name[0] == "b" else "")
