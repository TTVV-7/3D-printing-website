"""python render3d.py <out.png> <columns> <az,el> id ...: a studio picture of finished pieces, colours as printed."""
import sys, math, numpy as np, importlib, os
from multiprocessing import Pool


def shot(a):
    id, az, el, px, path = a
    import bpy; from pieces3d import build
    res, pal = build(id); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; pts = []
    for k, m in res:
        g = m.to_mesh(); V, T = np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts); me = bpy.data.meshes.new("m"); me.from_pydata(V.tolist(), [], T.tolist()); me.update(); pts.append(V)
        o = bpy.data.objects.new("o", me); sc.collection.objects.link(o); mt = bpy.data.materials.new("c"); mt.use_nodes = True; b = next(n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        c = [int(pal[k - 1][i:i + 2], 16) / 255 for i in (1, 3, 5)]; b.inputs["Base Color"].default_value = [(x / 12.92 if x < .04 else ((x + .055) / 1.055) ** 2.4) for x in c] + [1]; b.inputs["Roughness"].default_value = .55; me.materials.append(mt)
    P = np.vstack(pts); lo, hi = P.min(0), P.max(0); mid = (lo + hi) / 2; az, el = math.radians(az), math.radians(el); d = np.array([math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)])
    from mathutils import Vector
    def aim(o, frm, to): o.location = frm; o.rotation_euler = (Vector(to) - Vector(frm)).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam; aim(cam, mid + d * 300, mid); cam.data.type = "ORTHO"; cam.data.clip_end = 1000
    r = np.cross([0, 0, 1], d); r /= np.linalg.norm(r); u = np.cross(d, r); w, h = np.ptp(P @ r) * 1.05, np.ptp(P @ u) * 1.05; q = P @ u; q2 = P @ r; c = mid + u * ((q.max() + q.min()) / 2 - mid @ u) + r * ((q2.max() + q2.min()) / 2 - mid @ r); cam.location = c + d * 300
    cam.data.ortho_scale = max(w, h); sc.render.resolution_x, sc.render.resolution_y = int(w * px), int(h * px)
    for v, e, s in ((d * .5 + r * -.7 + u * .9, 9e5, 120), (d * .7 + r * 1 + u * .2, 3e5, 200)): L = bpy.data.lights.new("l", "AREA"); L.energy = e * 1.2; L.size = s; o = bpy.data.objects.new("l", L); sc.collection.objects.link(o); aim(o, mid + v * 260, mid)
    wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); wd.node_tree.nodes["Background"].inputs[1].default_value = .45
    sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.threads_mode = "FIXED"; sc.render.threads = 1; sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"; sc.render.filepath = path; bpy.ops.render.render(write_still=True); return path


if __name__ == "__main__":
    from PIL import Image; out, cols, view, ids = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4:]; az, el = map(float, view.split(",")); os.makedirs(out + ".d", exist_ok=True)
    with Pool(4, maxtasksperchild=1) as p: fs = p.map(shot, [(i, az, el, float(os.environ.get("PX", 7)), f"{out}.d/{i}.png") for i in ids], 1)
    im = [Image.open(f) for f in fs]; rows = [im[i:i + cols] for i in range(0, len(im), cols)]; W = max(i.width for i in im) + 24; hs = [max(i.height for i in r) + 24 for r in rows]
    s = Image.new("RGB", (W * cols, sum(hs)), "white"); y = 0
    for r, h in zip(rows, hs):
        for j, i in enumerate(r): s.paste(i, (j * W + (W - i.width) // 2, y + h - 12 - i.height), i)
        y += h
    s.save(out)
