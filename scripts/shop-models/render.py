"""Product pictures: python render.py <out dir> <picture dir> <samples> <width> [id ...]
A studio shot of each model on a clear background, in its filament colours."""
import json, math, os, sys

import bpy
import numpy as np
from mathutils import Vector

out, pics, samples, width, *ids = sys.argv[1:]
os.makedirs(pics, exist_ok=True)
width = int(width)


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def plastic(hexv, glow):
    m = bpy.data.materials.new(hexv)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(hexv), 1)
    b.inputs["Roughness"].default_value = 0.5
    b.inputs["Specular IOR Level"].default_value = 0.35
    if glow:
        b.inputs["Emission Color"].default_value = (1, 0.62, 0.25, 1)
        b.inputs["Emission Strength"].default_value = glow
    # Fine horizontal layer lines, 0.2 mm apart, as a light bump.
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w = nt.nodes.new("ShaderNodeTexWave")
    w.bands_direction = "Z"
    w.inputs["Scale"].default_value = 0.3142 / 0.3
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.05
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    nt.links.new(w.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def render(id):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    info = json.load(open(f"{out}/{id}.json"))
    d = np.load(f"{out}/{id}.npz")
    view = info.get("view") or {}
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    allv = []
    for i, (slot, hx) in enumerate(zip(d["slots"], d["hexes"])):
        V, F = d[f"v{i}"], d[f"f{i}"]
        me = bpy.data.meshes.new(str(slot))
        me.from_pydata(V.tolist(), [], F.tolist())
        me.update()
        o = bpy.data.objects.new(str(slot), me)
        sc.collection.objects.link(o)
        me.materials.append(plastic(str(hx), (view.get("glow") or {}).get(str(slot), 0)))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(1 if view.get("flat") else 32))
        lo, hi = np.minimum(lo, V.min(0)), np.maximum(hi, V.max(0))
        allv.append(V)
    allv = np.concatenate(allv)
    c = Vector(((lo + hi) / 2).tolist())
    R = float(np.linalg.norm(hi - lo)) / 2

    az, el = math.radians(view.get("az", -60)), math.radians(view.get("el", 22))
    dirv = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 85
    cam.data.clip_end = 1e5
    aspect = 4 / 3
    q = (-dirv).to_track_quat("-Z", "Y")
    cam.rotation_euler = q.to_euler()
    # Fit the points to the frame.
    M = np.array(q.to_matrix())
    tanx = 18 / 85
    tany = tanx / aspect
    p = (allv - np.array(c)) @ M
    dist = R * 3
    sx = sy = 0.0
    for _ in range(12):
        z = dist - p[:, 2]
        x0, x1 = ((p[:, 0] - sx) / z).min(), ((p[:, 0] - sx) / z).max()
        y0, y1 = ((p[:, 1] - sy) / z).min(), ((p[:, 1] - sy) / z).max()
        sx += (x0 + x1) / 2 * dist
        sy += (y0 + y1) / 2 * dist
        dist *= max((x1 - x0) / 2 / tanx, (y1 - y0) / 2 / tany) / 0.9
    pos = np.array(c) + M @ np.array([sx, sy, dist])
    cam.location = pos.tolist()

    def area(offset, size, power, col=(1, 1, 1)):
        l = bpy.data.lights.new("l", "AREA")
        l.size = size * R
        l.energy = power * R * R
        l.color = col
        o = bpy.data.objects.new("l", l)
        right = M @ np.array([1, 0, 0]); 
        fwd = np.array([dirv.x, dirv.y, 0]); fwd /= np.linalg.norm(fwd)
        o.location = (np.array(c) + R * (offset[0] * right + offset[1] * fwd + offset[2] * np.array([0, 0, 1]))).tolist()
        o.rotation_euler = (c - o.location).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
    k = view.get("light", 1)
    area((-2.2, 1.6, 2.6), 1.6, 62 * k)
    area((2.8, 1.2, 1.0), 2.4, 16 * k, (0.93, 0.96, 1))
    area((0.8, -2.6, 2.2), 1.6, 34 * k)
    w = bpy.data.worlds.new("w"); sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.95, 0.97, 1, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.42 * k
    # Soft contact shadow on an invisible floor.
    bpy.ops.mesh.primitive_plane_add(size=R * 40, location=(c.x, c.y, float(lo[2]) - 0.02))
    bpy.context.object.is_shadow_catcher = True

    sc.render.engine = "CYCLES"
    sc.cycles.samples = int(samples)
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x, sc.render.resolution_y = width, round(width / aspect)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.filepath = os.path.abspath(f"{pics}/{id}.png")
    bpy.ops.render.render(write_still=True)


for id in ids or sorted(f[:-5] for f in os.listdir(out) if f.endswith(".json")):
    render(id)
