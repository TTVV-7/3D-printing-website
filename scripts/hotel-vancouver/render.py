"""python3 render.py out_prefix [view ...]"""
import bpy, math, pickle, sys
from mathutils import Vector
D = pickle.load(open("/tmp/hv.pkl", "rb")); OUT = sys.argv[1]; views = sys.argv[2:]; draft = "draft" in views
RGB = {"stone": "D3BE9C", "copper": "3FA9A0", "gold": "E0A92E", "black": "1C1C1E", "table": "DAD7D0"}
bpy.ops.wm.read_factory_settings(use_empty=True); Sc = bpy.context.scene
for n in RGB:
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; c = [int(RGB[n][i:i + 2], 16) / 255 for i in (0, 2, 4)]
    b.inputs["Base Color"].default_value = (*[(v / 12.92 if v < .04 else ((v + .055) / 1.055) ** 2.4) for v in c], 1); b.inputs["Roughness"].default_value = .3 if n == "gold" else .55
for n, (V, F) in D.items():
    me = bpy.data.meshes.new(n); me.from_pydata(V.tolist(), [], F.tolist()); me.materials.append(bpy.data.materials[n]); Sc.collection.objects.link(bpy.data.objects.new(n, me))
bpy.ops.mesh.primitive_plane_add(size=40000); bpy.context.object.data.materials.append(bpy.data.materials["table"])
def light(loc, size, power):
    l = bpy.data.lights.new("a", "AREA"); l.size = size; l.energy = power; o = bpy.data.objects.new("a", l); Sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 40, 60)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
light((450, -450, 500), 260, 6e6); light((-600, -200, 350), 500, 2.4e6); light((0, 700, 500), 400, 3e6)
w = bpy.data.worlds.new("w"); Sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .75
Sc.render.engine = "CYCLES"; Sc.cycles.samples = 10 if draft else 24; Sc.cycles.use_denoising = True; Sc.view_settings.view_transform = "Standard"; Sc.render.image_settings.file_format = "JPEG"; Sc.render.image_settings.quality = 92
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); Sc.collection.objects.link(cam); Sc.camera = cam; cam.data.clip_end = 6000
V = {"front": ((190, -420, 250), (0, 34, 62), 88, (1200, 1500)), "back": ((-300, 480, 210), (0, 42, 62), 96, (1200, 1500)), "street": ((90, -470, 60), (0, 30, 70), 70, (1200, 1500)), "roof": ((110, -230, 200), (0, 30, 106), 74, (1500, 1200)), "side": ((480, 60, 150), (0, 40, 66), 68, (1200, 1500))}
for k in views or V:
    if k == "draft": continue
    eye, look, lens, size = V[k]; cam.location = eye; cam.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = lens
    Sc.render.resolution_x, Sc.render.resolution_y = [int(v * (.7 if draft else 1)) for v in size]; Sc.render.filepath = f"{OUT}-{k}.jpg"; bpy.ops.render.render(write_still=True)
