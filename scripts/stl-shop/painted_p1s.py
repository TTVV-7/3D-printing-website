"""python painted_p1s.py <dir>: painted.py's magnets as project files for the Bambu P1S with a 0.2 nozzle.

That printer changes colour by layer height only: the first 0.4 mm is black and the rest one colour, so the name
engraved in the back shows in that colour. Reads <id>.npz, writes <id>-magnet-bambu.3mf and check-<id>-bambu.stl.
"""
import os, sys, numpy as np, manifold3d as mf
from phone_plates import PRINTERS, write
from painted import NAMES

FRONT = {"robin": "#B5512E", "bird-chickadee": "#E9DFC8", "bird-varied-thrush": "#C8632F", "bird-junco": "#8A9BA8", "bird-nuthatch": "#64788A",
         "bird-stellers-jay": "#2A5CB0", "bird-goldfinch": "#E3AE2B", "monarch": "#E8842A", "cactus": "#3E6B47"}
SWAP = .4


def make(a):
    dir, id = a; d = np.load(f"{dir}/{id}.npz"); s = mf.Manifold(mf.Mesh(d["V"].astype(np.float32), d["F"].astype(np.uint32))); assert s.status() == mf.Error.NoError
    b = s.bounding_box(); s = s.translate([-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0]); top, back = s.split_by_plane([0, 0, 1], SWAP); name = NAMES[id] + " magnet"
    write(f"{dir}/{id}-magnet-bambu.3mf", PRINTERS["bambu-p1s-0.2"], [(name, [(name, [(1, top), (2, back)])])], [FRONT[id], "#1E1E1E"])
    m = s.to_mesh(); V, F = np.asarray(m.vert_properties)[:, :3] + [128, 128, 0], np.asarray(m.tri_verts)
    t = np.zeros(len(F), np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])); t["v"] = V[F]
    with open(f"{dir}/check-{id}-bambu.stl", "wb") as f: f.write(b"\0" * 80 + np.uint32(len(F)).tobytes() + t.tobytes())
    return id, len(top.decompose()), round(abs(s.volume() - top.volume() - back.volume()), 3), os.path.getsize(f"{dir}/{id}-magnet-bambu.3mf")


if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(4) as p:
        for r in p.imap_unordered(make, [(sys.argv[1], i) for i in FRONT]): print(*r, flush=True)
