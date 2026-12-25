"""python trees.py <pnw-tree-magnets/stl> <out>: Tom's six painted tree magnets as ready-to-slice project files.

The set with its magnet lids comes first (all six on the U1, three a plate on the Bambu), then one plate a tree. The paint is copied as it is from the
half-tree 3MFs (Weave-Trial repo). One file for the Snapmaker U1, one for a Bambu P1S with a 0.4 nozzle and an AMS.
Also writes check-<id>.3mf, the same paint under PrusaSlicer's name.
"""
import json, re, sys, zipfile, trimesh
from phone_plates import PRINTERS, settings
from painted import FINE

TREES = {"sitka-spruce": "Sitka spruce", "douglas-fir": "Douglas fir", "western-hemlock": "Western hemlock", "western-red-cedar": "Western red cedar", "pacific-madrone": "Pacific madrone", "bigleaf-maple": "Bigleaf maple"}
PAL = ["#294329", "#486843", "#5D341E", "#BA7426"]
TARGET = {"snapmaker-u1": PRINTERS["snapmaker-u1"] | {"process": FINE},
          "bambu-p1s-0.4": PRINTERS["bambu-p1s-0.2"] | {"machine": "Bambu Lab P1S 0.4 nozzle", "process": "0.12mm Fine @BBL X1C", "filament": "Bambu PLA Basic @BBL X1C"}}
SUPPORT = {"enable_support": "1", "support_type": "normal(auto)", "support_style": "snug", "support_on_build_plate_only": "1"}      # tree supports can run into the next piece
HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n'


def mesh_xml(V, F):
    return "<mesh><vertices>" + "".join('<vertex x="%.4f" y="%.4f" z="%.4f"/>' % tuple(v) for v in V) + "</vertices><triangles>" + "".join('<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(t) for t in F) + "</triangles></mesh>"


def load(src):
    """id -> (tree mesh xml, its box, [lid mesh xml], lid radius)"""
    out = {}
    for i in TREES:
        x = zipfile.ZipFile(f"{src}/{i}-half.3mf").read("3D/3dmodel.model").decode(); m = re.search(r"<mesh>.*?</mesh>", x, re.S)[0]
        b = trimesh.load(f"{src}/{i}-half.stl").bounds; lids = []
        for l in trimesh.load(f"{src}/{i}-lids.stl").split():
            l.apply_translation([*-l.bounds.mean(0)[:2], -l.bounds[0, 2]]); lids.append(mesh_xml(l.vertices, l.faces))
        out[i] = (m, b, lids)
    return out


def layout(parts, bed):
    """Plates of (name, mesh xml, x, y)."""
    def at(i, x, y): b = parts[i][1].mean(0); return (TREES[i], parts[i][0], x - b[0], y - b[1])
    mid, ids = bed / 2, list(TREES); lids = [(f"{TREES[i]} lid", l) for i in ids for l in parts[i][2]]
    row = lambda ls, y: [(n, l, mid + (k - (len(ls) - 1) / 2) * 12, y) for k, (n, l) in enumerate(ls)]
    if bed > 260:                                            # the U1 takes all six, with the lids at the back right and the wipe tower at the back left, well clear of the edge
        sets = [("All six", [at(i, mid + (k % 3 - 1) * 78, 52 + k // 3 * 82) for k, i in enumerate(ids)] + [(n, l, 138 + k % 8 * 12, 186 + k // 8 * 13) for k, (n, l) in enumerate(lids)])]
    else:                                                    # Bambu: three a plate with wide gaps, or MakerWorld's own slicing finds collisions
        sets = []
        for name, three in (("Sitka spruce, cedar and Douglas fir", ("sitka-spruce", "western-red-cedar", "douglas-fir")), ("Madrone, hemlock and maple", ("pacific-madrone", "western-hemlock", "bigleaf-maple"))):
            w = [parts[i][1][1, 0] - parts[i][1][0, 0] for i in three]; x = mid - (sum(w) + 36) / 2; t = []
            for i, q in zip(three, w): t.append(at(i, x + q / 2, 90)); x += q + 18
            sets.append((name, t + row([(f"{TREES[i]} lid", l) for i in three for l in parts[i][2]], 32)))
    return sets + [(TREES[i], [at(i, mid, 90)] + row([(f"{TREES[i]} lid", l) for l in parts[i][2]], 32)) for i in ids]


def write(path, P, plates, prusa=False):
    bed, cols = P["bed"], 3; res, items, objs, px, n, known = [], [], [], [], 0, {}
    for pi, (pname, things) in enumerate(plates):
        ox, oy, inst = pi % cols * bed * 1.2 + P["origin"][0], -(pi // cols) * bed * 1.2 + P["origin"][1], ""
        for name, xml, x, y in things:
            n += 1; res.append(f'<object id="{n}" type="model">{xml.replace("paint_color", "slic3rpe:mmu_segmentation") if prusa else xml}</object>'); w = n
            if not prusa:
                n += 1; w = n; res.append(f'<object id="{n}" type="model"><components><component objectid="{n - 1}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>')
                objs.append(f'<object id="{n}"><metadata key="name" value="{name}"/><metadata key="extruder" value="1"/><part id="{n - 1}" subtype="normal_part"><metadata key="name" value="{name}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="1"/></part></object>')
                inst += f'<model_instance><metadata key="object_id" value="{n}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="{1000 + n}"/></model_instance>'
            items.append(f'<item objectid="{w}" transform="1 0 0 0 1 0 0 0 1 {x + ox:.4f} {y + oy:.4f} 0" printable="1"/>')
        px.append(f'<plate><metadata key="plater_id" value="{pi + 1}"/><metadata key="plater_name" value="{pname}"/><metadata key="locked" value="false"/>{inst}</plate>')
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", HEAD + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
                   + ('xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06"><metadata name="slic3rpe:Version3mf">1</metadata><metadata name="slic3rpe:MmPaintingVersion">1</metadata>' if prusa else
                      'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021"><metadata name="Application">BambuStudio-02.00.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">Pacific Northwest tree magnets</metadata>')
                   + f'<resources>{"".join(res)}</resources><build>{"".join(items)}</build></model>')
        if not prusa:
            s = {k: v for k, v in settings(P, len(plates), PAL).items() if k != "ironing_type"} | SUPPORT; s["different_settings_to_system"] = [";".join(SUPPORT)] + [""] * (len(PAL) + 1)
            if bed > 260: s["wipe_tower_x"] = ["42"] + ["120"] * (len(plates) - 1); s["wipe_tower_y"] = ["200"] + ["185"] * (len(plates) - 1)      # Snapmaker Space rejects a tower near the edge
            else: s["wipe_tower_x"] = ["98"] * len(plates); s["wipe_tower_y"] = ["170"] * len(plates)
            z.writestr("Metadata/model_settings.config", HEAD + "<config>" + "".join(objs) + "".join(px) + "</config>"); z.writestr("Metadata/project_settings.config", json.dumps(s, indent=1))


if __name__ == "__main__":
    parts = load(sys.argv[1])
    for k, P in TARGET.items(): write(f"{sys.argv[2]}/pnw-tree-magnets-{k}.3mf", P, layout(parts, P["bed"])); print(k, flush=True)
    P = TARGET["snapmaker-u1"]
    for name, things in layout(parts, P["bed"]): write(f"{sys.argv[2]}/check-{name.lower().replace(' ', '-')}.3mf", P, [(name, things)], True)
