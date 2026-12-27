"""python3 render.py <set>: pictures of the set (Cycles), from the same meshes as the print files."""
import bpy, math, pickle, sys
import numpy as np
key = sys.argv[1]; D = pickle.load(open(f"/tmp/coast/{key}.pkl", "rb")); OUT = f"/tmp/coast/{key}"
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
RGB = {"black": "1C1C1E", "white": "F2F0EA", "blue": "1F50B4", "orange": "F0681A", "brown": "4E3120", "beige": "D8B888", "table": "C9B59B" if key != "log" else "8FA39A"}
def mat(n, rough=.5):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; c = [int(RGB[n][i:i + 2], 16) / 255 for i in (0, 2, 4)]
    b.inputs["Base Color"].default_value = (*[(v / 12.92 if v < .04 else ((v + .055) / 1.055) ** 2.4) for v in c], 1); b.inputs["Roughness"].default_value = rough; return m
M = {n: mat(n) for n in RGB}
def put(name, loc, rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); S.collection.objects.link(e); e.location = loc; e.rotation_euler = [math.radians(a) for a in rot]; e.rotation_mode = "XYZ"
    for c, V, F in D[name]:
        k = name + c; me = bpy.data.meshes.get(k)
        if not me: me = bpy.data.meshes.new(k); me.from_pydata(V.tolist(), [], F.tolist()); me.materials.append(M[c])
        o = bpy.data.objects.new(k, me); S.collection.objects.link(o); o.parent = e
names = [n for n in D if n != "holder"]
bpy.ops.mesh.primitive_plane_add(size=4000); bpy.context.object.data.materials.append(M["table"])
def light(loc, size, power):
    l = bpy.data.lights.new("a", "AREA"); l.size = size; l.energy = power; o = bpy.data.objects.new("a", l); S.collection.objects.link(o); o.location = loc
    from mathutils import Vector; o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
light((-350, 250, 420), 260, 4.6e6); light((400, -200, 500), 500, 1.5e6)
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .3
S.render.engine = "CYCLES"; S.cycles.samples = 24; S.cycles.use_denoising = True; S.view_settings.view_transform = "Standard"; S.render.image_settings.file_format = "JPEG"; S.render.image_settings.quality = 92
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; cam.data.clip_end = 5000
def shot(path, eye, look, lens, size):
    from mathutils import Vector
    cam.location = eye; cam.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = lens; S.render.resolution_x, S.render.resolution_y = size; S.render.filepath = path; bpy.ops.render.render(write_still=True)
def wipe():
    for o in [o for o in S.collection.objects if o.type == "EMPTY" or o.parent]: bpy.data.objects.remove(o)
if len(sys.argv) > 2:
    for i, n in enumerate(names): put(n, ((i % 2) * 108 - 54, 54 - (i // 2) * 108, 4.4), (0, 180, 0))
    shot(OUT + "-backs.jpg", (0, -40, 620), (0, 0, 0), 90, (1400, 1400)); sys.exit()
for i, n in enumerate(names): put(n, ((i % 2) * 108 - 54, 54 - (i // 2) * 108, 0))
shot(OUT + "-top.jpg", (0, -40, 620), (0, 0, 0), 90, (1400, 1400)); wipe()
put("holder", (62, 62, 0), (0, 0, 20))
for k, n in enumerate(names[1:3]): put(n, (62, 62, 2.45 + 4.45 * k), (0, 0, 20 if key == "log" else 0))
put(names[0], (-62, 20, 0)); put(names[3], (20, -62, 0), (0, 0, 0))
shot(OUT + "-set.jpg", (-60, -430, 330), (4, 6, 0), 62, (1600, 1200))
