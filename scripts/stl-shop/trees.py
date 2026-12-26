"""python trees.py <pnw-tree-magnets/stl> <out>: Tom's six painted tree magnets as ready-to-slice project files.

The set with its magnet lids comes first (all six on the U1, three a plate on the Bambu), then one plate a tree. The paint is copied as it is from the
half-tree 3MFs (Weave-Trial repo). One file for the Snapmaker U1, one for a Bambu P1S with a 0.4 nozzle and an AMS.
Also writes check-<id>.3mf, the same paint under PrusaSlicer's name.

Kept under 10 MB (the most Chrome's file tool takes): half the triangles, each shape stored once, 0.001 mm coordinates. The plates
carry preview pictures, because Snapmaker Space rejects files without them.
"""
import io, json, re, sys, zipfile, numpy as np, trimesh
from multiprocessing import Pool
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


SHAPE = {}                                                  # mesh xml -> its arrays, for the pictures
PAINT = {"": 0, "4": 0, "8": 1, "0C": 2, "1C": 3}            # paint_color -> filament


def lighter(xml, keep=.6):
    """The painted mesh with fewer triangles: (mesh xml, vertices, faces, filament of each face). Each new face takes the paint of the old one nearest to it."""
    from manifold3d import Error, Manifold, Mesh; from scipy.spatial import cKDTree
    V = np.array(re.findall(r'<vertex x="([^"]*)" y="([^"]*)" z="([^"]*)"', xml), float); T = re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"(?: paint_color="(\w+)")?/>', xml)
    F, a = np.array([q[:3] for q in T], int), np.array([q[3] for q in T]); assert len(T) == xml.count("<triangle ")
    M = Manifold(Mesh(V.astype("f4"), F.astype("u4"))); assert M.status() == Error.NoError
    for tol in (.02, .03, .04, .05, .06):                    # mm; stops at the first that is light enough
        g = M.simplify(tol).to_mesh()
        if len(g.tri_verts) <= keep * len(F): break
    for _ in range(6):                                       # rounding can squash a sliver flat: collapse those until every triangle has an area and every point is its own
        W, G = np.asarray(g.vert_properties)[:, :3].astype(float).round(3) + 0., np.asarray(g.tri_verts).astype(int); W[:, 2] = W[:, 2].clip(0)
        flat = np.linalg.norm(np.cross(W[G[:, 1]] - W[G[:, 0]], W[G[:, 2]] - W[G[:, 0]]), axis=1) < 1e-9
        if not flat.any() and len(np.unique(W, axis=0)) == len(W): break
        g = Manifold(Mesh(W.astype("f4"), G.astype("u4"))).simplify(.0008).to_mesh()
    else: raise SystemExit("still has flat triangles")
    m = trimesh.Trimesh(W, G, process=False)
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    k = cKDTree(np.hstack([V[F].mean(1), n * .4])).query(np.hstack([W[G].mean(1), m.face_normals * .4]))[1]; a = a[k]; old = trimesh.Trimesh(V, F, process=False)
    print(tol, len(F), "->", len(G), "faces, volume", round(old.volume), "->", round(m.volume), "mm3", flush=True)
    return "<mesh><vertices>" + "".join('<vertex x="%g" y="%g" z="%g"/>' % tuple(v) for v in W.tolist()) + "</vertices><triangles>" + "".join('<triangle v1="%d" v2="%d" v3="%d"%s/>' % (*f, f' paint_color="{c}"' if c else "") for f, c in zip(G.tolist(), a)) + "</triangles></mesh>", W, G, np.array([PAINT[c] for c in a])


def picture(a):
    """A plate from the front, as PNG bytes. things = [(vertices, faces, filament of each face)]"""
    things, size = a; import bpy, os, tempfile; from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; mats = []
    for h in PAL:
        m = bpy.data.materials.new("c"); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Roughness"].default_value = .6
        b.inputs["Base Color"].default_value = [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)] + [1]; mats.append(m)
    for V, F, k in things:
        me = bpy.data.meshes.new("m"); me.from_pydata(V.tolist(), [], F.tolist()); [me.materials.append(m) for m in mats]; me.polygons.foreach_set("material_index", k.astype("i4")); me.update(); sc.collection.objects.link(bpy.data.objects.new("o", me))
    P = np.vstack([V for V, _, _ in things]); lo, hi = P.min(0), P.max(0); mid = (lo + hi) / 2; d = np.array([0, -.45, .9])
    def aim(o, f): o.location = f; o.rotation_euler = (Vector(mid) - Vector(f)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); aim(cam, mid + d * 400); sc.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = max(hi[:2] - lo[:2]) * 1.08; cam.data.clip_end = 2000
    for v, e in (((-1, .6, 1.3), 2.5), ((1, -.4, 1.5), 1.2)): L = bpy.data.lights.new("s", "SUN"); L.energy = e; aim(bpy.data.objects.new("s", L), mid + np.array(v) * 300)
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = .6
    sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.render.threads_mode = "FIXED"; sc.render.threads = 1; sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"; sc.render.resolution_x = sc.render.resolution_y = size
    f = tempfile.mktemp(".png"); sc.render.filepath = f; bpy.ops.render.render(write_still=True); b = open(f, "rb").read(); os.remove(f); return b


def load(src):
    """id -> (tree mesh xml, its box, [lid mesh xml], lid radius)"""
    out = {}
    for i in TREES:
        x = zipfile.ZipFile(f"{src}/{i}-half.3mf").read("3D/3dmodel.model").decode(); m, *arr = lighter(re.search(r"<mesh>.*?</mesh>", x, re.S)[0]); SHAPE[m] = arr
        b = trimesh.load(f"{src}/{i}-half.stl").bounds; lids = []
        for l in trimesh.load(f"{src}/{i}-lids.stl").split():
            l.apply_translation([*-l.bounds.mean(0)[:2], -l.bounds[0, 2]]); lids.append(mesh_xml(l.vertices, l.faces)); SHAPE[lids[-1]] = [np.asarray(l.vertices), np.asarray(l.faces), np.zeros(len(l.faces), int)]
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
    shots = "".join(f'<metadata key="{k}" value="Metadata/{f}_{{0}}.png"/>' for k, f in (("thumbnail_file", "plate"), ("thumbnail_no_light_file", "plate_no_light"), ("top_file", "top"), ("pick_file", "pick")))
    bed, cols = P["bed"], 3; res, items, objs, px, n, known = [], [], [], [], 0, {}
    for pi, (pname, things) in enumerate(plates):
        ox, oy, inst = pi % cols * bed * 1.2 + P["origin"][0], -(pi // cols) * bed * 1.2 + P["origin"][1], ""
        for name, xml, x, y in things:
            if prusa or xml not in known:
                n += 1; known[xml] = n; res.append(f'<object id="{n}" type="model">{xml.replace("paint_color", "slic3rpe:mmu_segmentation") if prusa else xml}</object>')
            w = q = known[xml]
            if not prusa:
                n += 1; w = n; res.append(f'<object id="{n}" type="model"><components><component objectid="{q}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>')
                objs.append(f'<object id="{n}"><metadata key="name" value="{name}"/><metadata key="extruder" value="1"/><part id="{q}" subtype="normal_part"><metadata key="name" value="{name}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="1"/></part></object>')
                inst += f'<model_instance><metadata key="object_id" value="{n}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="{1000 + n}"/></model_instance>'
            items.append(f'<item objectid="{w}" transform="1 0 0 0 1 0 0 0 1 {x + ox:.4f} {y + oy:.4f} 0" printable="1"/>')
        px.append(f'<plate><metadata key="plater_id" value="{pi + 1}"/><metadata key="plater_name" value="{pname}"/><metadata key="locked" value="false"/>{shots.format(pi + 1)}{inst}</plate>')
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.writestr("[Content_Types].xml", HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>' + ('' if prusa else '<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>') + '</Relationships>')
        z.writestr("3D/3dmodel.model", HEAD + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
                   + ('xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06"><metadata name="slic3rpe:Version3mf">1</metadata><metadata name="slic3rpe:MmPaintingVersion">1</metadata>' if prusa else
                      'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021"><metadata name="Application">BambuStudio-02.00.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">Pacific Northwest tree magnets</metadata>')
                   + f'<resources>{"".join(res)}</resources><build>{"".join(items)}</build></model>')
        if not prusa:
            from PIL import Image
            with Pool(4, maxtasksperchild=1) as pool: pics = pool.map(picture, [([(SHAPE[m][0] + [x, y, 0], *SHAPE[m][1:]) for _, m, x, y in t], 512) for _, t in plates], 1)
            for i, b in enumerate(pics, 1):
                im = Image.open(io.BytesIO(b))
                for f, q in ((f"plate_{i}", 512), (f"plate_{i}_small", 128), (f"plate_no_light_{i}", 256), (f"top_{i}", 256), (f"pick_{i}", 256)):
                    s = io.BytesIO(); im.resize((q, q), Image.LANCZOS).quantize(128, Image.Quantize.FASTOCTREE).save(s, "PNG", optimize=True); z.writestr(f"Metadata/{f}.png", s.getvalue())
            s = {k: v for k, v in settings(P, len(plates), PAL).items() if k != "ironing_type"} | SUPPORT; s["different_settings_to_system"] = [";".join(SUPPORT)] + [""] * (len(PAL) + 1)
            if bed > 260: s["wipe_tower_x"] = ["42"] + ["120"] * (len(plates) - 1); s["wipe_tower_y"] = ["200"] + ["185"] * (len(plates) - 1)      # Snapmaker Space rejects a tower near the edge
            else: s["wipe_tower_x"] = ["98"] * len(plates); s["wipe_tower_y"] = ["170"] * len(plates)
            z.writestr("Metadata/model_settings.config", HEAD + "<config>" + "".join(objs) + "".join(px) + "</config>"); z.writestr("Metadata/project_settings.config", json.dumps(s, indent=1))


if __name__ == "__main__":
    parts = load(sys.argv[1])
    for k, P in TARGET.items(): write(f"{sys.argv[2]}/pnw-tree-magnets-{k}.3mf", P, layout(parts, P["bed"])); print(k, flush=True)
    P = TARGET["snapmaker-u1"]
    for name, things in layout(parts, P["bed"]): write(f"{sys.argv[2]}/check-{name.lower().replace(' ', '-')}.3mf", P, [(name, things)], True)
