"""python3 build.py <out>: solids and U1 print files (0.4 nozzle, 0.2 mm layers) for every set, into the folder given, and meshes for render.py into /tmp/coast."""
import json, math, pickle, subprocess, sys, urllib.parse, zipfile
from pathlib import Path
import numpy as np
from manifold3d import CrossSection, Manifold, OpType
from shapely.geometry import Polygon, Point, box
from shapely import affinity as af
import backs, draw
HERE = Path(__file__).parent; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent; OUT.mkdir(parents=True, exist_ok=True); TMP = Path("/tmp/coast"); TMP.mkdir(exist_ok=True)
INK = .4                                  # how deep the colours on the back go: two layers
BASE, TILE, RIM = 2.6, 3.4, 4.4          # tops of the base, the picture and the rim (mm); a stack of four is 17.6
COLOURS = {"black": "#1C1C1E", "white": "#F6F4EE", "blue": "#2456B8", "orange": "#F2711C", "yellow": "#F5C518", "brown": "#5A3A24", "beige": "#DDBE92"}

def cs(g):
    loops = [np.array(r.coords)[:-1] for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" for r in (p.exterior, *p.interiors)]
    return CrossSection.even_odd(loops)
def slab(g, z0, z1): return Manifold.extrude(cs(g), z1 - z0).translate([0, 0, z0])

def coaster(art, name, series):
    wood = isinstance(art, draw.Wood); base = "brown" if wood else "black"
    whole = draw.bark() if wood else draw.circ(0, 0, draw.R); inner = whole.buffer(-3) if wood else draw.circ(0, 0, draw.FIELD + draw.LINE)
    tiles = art.tiles()
    from shapely import affinity as af; back = {c: slab(af.scale(g, -1, 1, origin=(0, 0)), 0, INK) for c, g in backs.back(name, series).items()}
    body = slab(whole, 0, BASE) + slab(whole.difference(inner), BASE - .5, RIM)
    if base in tiles: body += slab(tiles.pop(base), BASE - .5, TILE)
    cut = Manifold.batch_boolean(list(back.values()), OpType.Add); body -= cut + cut.translate([0, 0, -.3])
    parts = {c: slab(g, BASE, TILE) for c, g in tiles.items()}
    for c, m in back.items(): parts[c] = parts.get(c, Manifold()) + m
    return [(base, body)] + list(parts.items())

def ring(outer, inner, height, floor=2.4):
    """A tray with a wall whose top follows height(angle)."""
    n = 720; t = np.linspace(0, 2 * math.pi, n, endpoint=False); wall = slab(outer.difference(inner), 0, 60)
    keep, step = [], 2 * math.pi / n                          # wedges; the top of each runs straight from one height to the next
    for a in t:
        b = a + step; w = [(q * math.cos(c), q * math.sin(c)) for q, c in ((40, a - 1e-4), (90, a - 1e-4), (90, b + 1e-4), (40, b + 1e-4))]
        h0, h1 = height(a + 1e-6), height(b - 1e-6); mid = (math.cos((a + b) / 2), math.sin((a + b) / 2))
        keep.append(Manifold.extrude(CrossSection([w]), 1).warp_batch(lambda v, h0=h0, h1=h1, mid=mid: np.c_[v[:, 0], v[:, 1], np.where(v[:, 2] > .5, np.where(mid[0] * v[:, 1] - mid[1] * v[:, 0] < 0, h0, h1), 0)]))
    return slab(outer, 0, floor) + (wall ^ Manifold.batch_boolean(keep, OpType.Add))

LOW = 5.4
def opening(a, half=.34):
    """1 away from the two finger gaps (front and back), 0 inside them."""
    d = min(abs((a - g + math.pi) % (2 * math.pi) - math.pi) for g in (math.pi / 2, 3 * math.pi / 2)); return min(max((d - half) / .06, 0), 1)

FLOOR = 2.4
def holder(kind, logo=True):
    """The holder, with the Print Yours logo level with its underside: white, or beige on the log."""
    parts = tray(kind)
    if not logo: return parts
    ink = "beige" if kind == "log" else "white"; mark = slab(af.scale(backs.logo(), -1, 1, origin=(0, 0)), 0, INK); (base, body), rest = parts[0], dict(parts[1:])
    body = body - mark - mark.translate([0, 0, -.3]); inside = {"west-coast": backs.sea_level, "log": backs.out_of_logs}.get(kind)          # World Drive's stays plain, as photographed
    if inside: top = slab(inside().buffer(-.2).buffer(.2), FLOOR - INK, FLOOR); body = body - top - top.translate([0, 0, .3]); mark = mark + top
    return [(base, body)] + list({**rest, ink: rest.get(ink, Manifold()) + mark}.items())

def tray(kind):
    if kind == "log":
        o, i = draw.bark(55.6), draw.circ(0, 0, 51.6); return [("brown", ring(o, i, lambda a: LOW + opening(a) * (15.6 + 1.6 * math.sin(3 * a) + 1.1 * math.sin(7 * a + 1) - LOW)))]
    o, i = draw.circ(0, 0, 53.8), draw.circ(0, 0, 51.2)
    if kind == "west-coast":
        pts = [(0, 14), (.12, 17), (.2, 25), (.27, 18.6), (.32, 21), (.37, 16.5), (.47, 31), (.55, 19.5), (.6, 22.5), (.67, 15.6), (.76, 26), (.84, 17), (.9, 19), (1, 13)]           # one range each side
        def h(a): u = ((a + math.pi / 2) % math.pi) / math.pi; return LOW + opening(a) * (np.interp(u, *zip(*pts)) - LOW)
        m = ring(o, i, h); return [("blue", m ^ Manifold.cube([200, 200, 22]).translate([-100, -100, 0])), ("white", m ^ Manifold.cube([200, 200, 60]).translate([-100, -100, 22]))]
    steps = [14, 19, 16, 23, 18.6, 12, 21, 25, 17, 20, 13.4, 18]
    def h(a): u = ((a + math.pi / 2) % math.pi) / math.pi * 1.0; return LOW if opening(a) < 1 else steps[int(u * 24) % 12]
    m = ring(o, i, h); win = []
    for k in range(48):                                          # windows: slots through the wall, small enough to print without support
        a = (k + .5) * 2 * math.pi / 48; top = h(a)
        if top < 10 or k % 2 and top < 17: continue
        for z in np.arange(6.6, top - 3.4, 4.2): win.append(Manifold.cube([8, 1.7, 2.4]).translate([49.5, -.85, z]).rotate([0, 0, math.degrees(a)]))
    return [("black", m - Manifold.batch_boolean(win, OpType.Add))]

class Presets:
    """Snapmaker's own settings from the repository of its Orca app, with the G-code of the app installed on the Mac (2.4.2)."""
    BASE = "https://raw.githubusercontent.com/Snapmaker/OrcaSlicer/v2.4.1/resources/profiles/"; V = "Snapmaker"
    MACHINE, PROCESS, FILAMENT = "Snapmaker U1 (0.4 nozzle)", "0.20mm Standard @Snapmaker U1 (0.4 nozzle)", "Generic PLA"
    BED, GCODE, SHIFT, TOWER = 270, "u1-0.4-nozzle.json", (.5, 1), ("217", "118")
    def __init__(s): idx = s.get(s.V + ".json"); s.path = {(k.split("_")[0], e["name"]): e["sub_path"] for k in ("machine_list", "process_list", "filament_list") for e in idx[k]}
    def get(s, sub):
        f = Path("/tmp/profiles") / s.V / sub
        if not f.exists(): f.parent.mkdir(parents=True, exist_ok=True); subprocess.run(["curl", "-sSf", "-m", "60", "-o", str(f), s.BASE + urllib.parse.quote(sub)], check=True)
        return json.loads(f.read_text("utf-8-sig"))
    def flat(s, kind, name):
        d, out = s.get(s.V + "/" + s.path[(kind, name)]), {}
        for p in [d.get("inherits")] + d.get("include", []): out |= s.flat(kind, p) if p else {}
        return out | {k: v for k, v in d.items() if k not in ("inherits", "include")}
    def settings(s, colours, extra):
        drop = ("name", "type", "from", "instantiation", "setting_id", "compatible_printers", "compatible_prints", "description", "renamed_from")
        part = {k: {a: b for a, b in s.flat(k, n).items() if a not in drop} for k, n in (("machine", s.MACHINE), ("process", s.PROCESS), ("filament", s.FILAMENT))}
        if s.GCODE: part["machine"] |= {k: v for k, v in json.loads((HERE / s.GCODE).read_text()).items() if k.endswith("gcode")}
        for k, v in part["machine"].items():
            if k.endswith("gcode") and isinstance(v, str): part["machine"][k] = v.replace("\\n", "\n").replace('\\"', '"')
        fid, n = part["filament"].pop("filament_id", ""), len(colours); own = {"wall_generator": "arachne"} | extra
        return part["machine"] | part["process"] | {k: v * n if isinstance(v, list) else v for k, v in part["filament"].items()} | {
            "from": "project", "name": "project_settings", "version": "02.00.00.00", "printer_settings_id": s.MACHINE, "print_settings_id": s.PROCESS, "filament_settings_id": [s.FILAMENT] * n, "filament_ids": [fid] * n,
            "filament_colour": [COLOURS[c] for c in colours], "inherits_group": [""] * (n + 2), "filament_self_index": [str(i + 1) for i in range(n) for _ in part["filament"].get("filament_extruder_variant", [0])],
            "different_settings_to_system": [";".join(sorted(own))] + [""] * (n + 1), "curr_bed_type": "Textured PEI Plate"} | own

def arrays(m): k = m.to_mesh(); V, F = np.array(k.vert_properties)[:, :3], np.asarray(k.tri_verts); V[V[:, 2] < .02, 2] = 0; return V, F

def write(path, title, pieces, at, colours, presets, extra, plate=None, names=None):
    """pieces: [(name, [(filament, solid)])], at: where the middle of each goes on the bed. plate: which plate each is on (0, 1), names: the plates' names."""
    plate = plate or [0] * len(pieces); names = names or [title]; at = [(x + p * presets.BED * 1.2, y) for (x, y), p in zip(at, plate)]
    res, items, objs, inst, n = [], [], [], [], 0
    for (name, ps), (x, y) in zip(pieces, at):
        comps = parts = ""
        for c, m in ps:
            n += 1; V, F = arrays(m)
            res.append(f'<object id="{n}" type="model"><mesh><vertices>' + "".join('<vertex x="%.3f" y="%.3f" z="%.3f"/>' % tuple(v) for v in V.tolist()) + "</vertices><triangles>" + "".join('<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(t) for t in F.tolist()) + "</triangles></mesh></object>")
            comps += f'<component objectid="{n}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>'
            parts += f'<part id="{n}" subtype="normal_part"><metadata key="name" value="{name}, {c}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="{colours.index(c) + 1}"/></part>'
        n += 1; res.append(f'<object id="{n}" type="model"><components>{comps}</components></object>')
        items.append(f'<item objectid="{n}" transform="1 0 0 0 1 0 0 0 1 {x + presets.SHIFT[0]:.3f} {y + presets.SHIFT[1]:.3f} 0" printable="1"/>')
        objs.append(f'<object id="{n}"><metadata key="name" value="{name}"/>{'<metadata key="ironing_type" value="no ironing"/><metadata key="brim_type" value="no_brim"/><metadata key="top_surface_speed" value="80"/><metadata key="gap_infill_speed" value="60"/>' if "holder" in name else ""}<metadata key="extruder" value="{colours.index(ps[0][0]) + 1}"/>{parts}</object>')
        inst.append(f'<model_instance><metadata key="object_id" value="{n}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="{1000 + n}"/></model_instance>')
    head = '<?xml version="1.0" encoding="UTF-8"?>\n'
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", head + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">'
                   f'<metadata name="Application">BambuStudio-02.00.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">{title}</metadata><resources>{"".join(res)}</resources><build>{"".join(items)}</build></model>')
        z.writestr("Metadata/model_settings.config", head + "<config>" + "".join(objs) + "".join(f'<plate><metadata key="plater_id" value="{k + 1}"/><metadata key="plater_name" value="{t}"/><metadata key="locked" value="false"/>{"".join(m for m, p in zip(inst, plate) if p == k)}</plate>' for k, t in enumerate(names)) + "</config>")
        z.writestr("Metadata/project_settings.config", json.dumps(presets.settings(colours, extra) | {"wipe_tower_x": [presets.TOWER[0]] * len(names), "wipe_tower_y": [presets.TOWER[1]] * len(names)}, indent=1))

if __name__ == "__main__":
    P = Presets(); TILES = [(55, 187), (159, 187), (55, 83), (159, 83)]
    for key, (series, arts) in draw.SETS.items():
        colours = ["brown", "beige"] if key == "log" else ["black", "white", "blue", "orange"]
        pieces = [(n, coaster(f(), n, series)) for n, f in arts.items()]; h = holder(key); hc = [c for c, _ in h]
        for n, ps in pieces + [("holder", h)]:
            for c, m in ps: assert m.status().name == "NoError" and m.volume() > 0, (n, c)
            b = ps[0][1].bounding_box(); clash = max([(p[1] ^ q[1]).volume() for i, p in enumerate(ps) for q in ps[:i]] or [0])
            print(key, n, "size", [round(b[k + 3] - b[k], 1) for k in range(3)], "cm3", round(sum(m.volume() for _, m in ps) / 1000, 1), "overlap", round(clash, 3), "bits", [len(m.decompose()) for _, m in ps])
        write(OUT / f"{key}-coasters-4-with-messages-U1-0.4-nozzle-{'-'.join(colours)}.3mf", f"{series} coasters, set of 4, {' '.join(colours)}, 0.4 nozzle", pieces, TILES, colours, P, {"ironing_type": "top"})
        write(OUT / f"{key}-holder-U1-0.4-nozzle-{'-'.join(hc)}.3mf", f"{series} coaster holder, {' '.join(hc)}, 0.4 nozzle", [(f"{series} holder", h)], [(120, 135)], hc, P, {})
        pickle.dump({n: [(c, *arrays(m)) for c, m in ps] for n, ps in pieces + [("holder", h)]}, open(TMP / f"{key}.pkl", "wb"))
