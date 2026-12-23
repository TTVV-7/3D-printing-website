"""python build.py <out> [id ...]: STLs, multi-colour 3MFs, checks, and the files render.py reads."""
import json, os, struct, sys, traceback
from multiprocessing import Pool
import numpy as np
from organizers import DESIGNS
from lib import union
import importlib.util
spec = importlib.util.spec_from_file_location("shopbuild", os.path.join(os.path.dirname(os.path.abspath(__file__)), "../shop-models/build.py"))
shop = importlib.util.module_from_spec(spec); spec.loader.exec_module(shop)


def stl(path, m):
    V, F = shop.arrays(m)
    t = V[F]
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    rec = np.zeros(len(F), np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")]))
    rec["n"], rec["v"] = n, t
    open(path, "wb").write(b"\0" * 80 + struct.pack("<I", len(F)) + rec.tobytes())


def picture(out, name, shown, info):
    d = {}
    for i, (c, m) in enumerate(shown):
        d[f"v{i}"], d[f"f{i}"] = shop.arrays(m.simplify(.02))
    np.savez(f"{out}/{name}.npz", slots=[f"{i}" for i in range(len(shown))], hexes=[shop.PAL[c] for c, _ in shown], **d)
    json.dump(dict(id=name, **info), open(f"{out}/{name}.json", "w"), indent=1)


def layout(parts):
    """Every file in the download, laid out flat for the second picture."""
    cols = ["orange", "sky", "yellow", "teal", "red", "purple", "green"]
    items = []
    for i, (n, m) in enumerate(parts.items()):
        bb = m.bounding_box()
        c = ("black" if any("patch" in k for k in parts) else "grey") if n == "face" else n.split("-")[-1] if n.startswith("colour") else "grey" if n.startswith("clip") else cols[i % 7]
        items.append((c, m.translate([-bb[0], -bb[1], -bb[2]]), bb[3] - bb[0], bb[4] - bb[1]))
    items.sort(key=lambda t: -t[3])
    wide = max(1.25 * sum((a + 10) * (b + 10) for *_, a, b in items) ** .5, max(t[2] for t in items))
    x = y = row = 0
    res = []
    for c, m, a, b in items:
        if x and x + a > wide:
            x, y, row = 0, y - row - 10, 0
        res.append((c, m.translate([x, y - b, 0])))
        x, row = x + a + 10, max(row, b)
    return res


def one(a):
    id, out = a
    try:
        D = DESIGNS[id]
        parts, shown, *multi = D["build"]()
        os.makedirs(f"{out}/{id}/files", exist_ok=True)
        rep, bad = [], []
        for n, m in parts.items():
            bb = m.bounding_box(); s = [bb[i + 3] - bb[i] for i in range(3)]
            over, bed = shop.overhang(m); g, h, _ = shop.price(m.volume(), m.surface_area(), "PLA")
            pcs = len([p for p in m.decompose() if p.volume() > .01])
            if max(s[:2]) > 250 or s[2] > 250: bad.append(f"{n} too big")
            if abs(bb[2]) > .02: bad.append(f"{n} off bed {bb[2]:.2f}")
            if m.is_empty() or m.volume() <= 0: bad.append(f"{n} empty")
            if pcs > 1 and not D.get("pieces") and not n.startswith("colour"): bad.append(f"{n} {pcs} pieces")
            if over > D.get("bridges", 25): bad.append(f"{n} overhang {over:.0f}mm2")
            stl(f"{out}/{id}/files/{n}.stl", m)
            rep.append(dict(file=n, size=[round(x, 1) for x in s], grams=round(g, 1), hours=round(h, 1), overhang=round(over), bed=round(bed)))
        for n, ps in (multi[0] if multi else {}).items():
            shop.write3mf(f"{out}/{id}/files/{n}.3mf", ps, {c: c for c, _ in ps})
        picture(out, id, shown, dict(view=D.get("view", {}), parts=rep, warnings=bad))
        picture(out, id + "--files", layout(parts), dict(view=dict(az=-80, el=48)))
        return f"{id}\n" + "\n".join(f"   {r['file']:28s}{r['size']} {r['grams']}g {r['hours']}h over={r['overhang']} bed={r['bed']}" for r in rep) + f"\n   {bad or 'ok'}"
    except Exception:
        return f"{id} FAILED {traceback.format_exc()[-600:]}"


if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    with Pool(4) as p:
        for r in p.imap_unordered(one, [(i, out) for i in (sys.argv[2:] or DESIGNS)]): print(r, flush=True)
