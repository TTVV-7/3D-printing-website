"""Builds models: python build.py <out dir> [id ...]. Writes <id>.npz (parts for
render.py and web.mjs), <id>.3mf (to print) and <id>.json (size, price, checks)."""
import importlib, json, math, os, sys, time, traceback, zipfile
from multiprocessing import Pool

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lib
from lib import union

PAL = json.load(open(os.path.join(HERE, "palette.json")))
for f in sorted(os.listdir(HERE)):
    if f.startswith("m_") and f.endswith(".py"):
        importlib.import_module(f[:-3])

# The quote form's own maths (src/lib/estimateMath.js, site.config.js `estimate`).
RATE = {"PLA": (1.24, 0.08), "PETG": (1.27, 0.09), "TPU": (1.21, 0.15)}


def price(volume, area, material):
    dens, per = RATE[material]
    shell = min(volume, area * 0.9)
    g = (shell + (volume - shell) * 0.15) * 1.1 / 1000 * dens
    h = g / 28 + 0.15
    return g, h, max(10, round(g * per + h * 3 + 5))


def arrays(m):
    me = m.to_mesh()
    return np.asarray(me.vert_properties)[:, :3].astype(np.float32), np.asarray(me.tri_verts).astype(np.int32)


def write3mf(path, parts, colours):
    slots = list(dict.fromkeys(s for s, _ in parts))
    x = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<resources>\n<basematerials id="1">']
    x += [f'<base name="{s}" displaycolor="{PAL[colours[s]].upper()}FF"/>' for s in slots]
    x.append("</basematerials>")
    for i, (s, m) in enumerate(parts):
        V, F = arrays(m)
        x.append(f'<object id="{i+2}" name="{s}" type="model" pid="1" pindex="{slots.index(s)}"><mesh><vertices>')
        x.append("".join('<vertex x="%.4f" y="%.4f" z="%.4f"/>' % tuple(v) for v in V))
        x.append("</vertices><triangles>")
        x.append("".join('<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(t) for t in F))
        x.append("</triangles></mesh></object>")
    n = len(parts) + 2
    x.append(f'<object id="{n}" type="model"><components>' + "".join(f'<component objectid="{i+2}"/>' for i in range(len(parts))) + "</components></object>")
    x.append(f'</resources><build><item objectid="{n}"/></build></model>')
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", "".join(x))


def overhang(m):
    """Area (mm2) facing down steeper than 50 degrees from vertical, off the bed."""
    V, F = arrays(m)
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    n = np.cross(b - a, c - a)
    A = np.linalg.norm(n, axis=1) / 2
    nz = n[:, 2] / (2 * A + 1e-12)
    zc = (a[:, 2] + b[:, 2] + c[:, 2]) / 3
    z0 = V[:, 2].min()
    down = (nz < -math.cos(math.radians(40))) & (zc > z0 + 0.25)
    bed = (nz < -0.99) & (zc < z0 + 0.05)
    return float(A[down].sum()), float(A[bed].sum())


def one(args):
    id, out = args
    t = time.time()
    try:
        R = lib.REGISTRY[id]
        res = R["build"]()
        # A builder returns parts as printed, or (printed parts, parts as shown).
        printed, shown = res if isinstance(res, tuple) else (res, res)
        info = {k: v for k, v in R.items() if k != "build"}
        whole = union([m for _, m in printed])
        total = sum(m.volume() for _, m in printed)
        bb = whole.bounding_box()
        size = [bb[i + 3] - bb[i] for i in range(3)]
        over, bed = overhang(whole)
        g, h, p = price(whole.volume(), whole.surface_area(), R["material"])
        bits = sorted((m.volume() for m in whole.decompose() if m.volume() > 0.01), reverse=True)
        pieces = len(bits)
        sb = union([m for _, m in shown]).bounding_box()
        problems = []
        if max(size) > 268 and not R.get("plates"): problems.append("too big")
        if abs(bb[2]) > 0.02: problems.append(f"not on bed z={bb[2]:.2f}")
        if total - whole.volume() > 1 + 0.002 * total: problems.append(f"colours overlap {total - whole.volume():.1f}")
        if len({s for s, _ in printed}) > 4: problems.append("over 4 colours")
        for s, m in printed + shown:
            if s not in R["colours"]: problems.append(f"no colour for {s}")
            if m.is_empty(): problems.append(f"empty {s}")
        info.update(size=[round(sb[i + 3] - sb[i]) for i in range(3)], bed=[round(x, 1) for x in size], grams=round(g), hours=round(h, 1), price=p,
                    pieces=pieces, overhang=round(over), bedArea=round(bed), tris=sum(m.num_tri() for _, m in shown), problems=problems)
        write3mf(f"{out}/{id}.3mf", printed, R["colours"])
        d = {}
        for i, (s, m) in enumerate(shown):
            V, F = arrays(m.simplify(0.03))
            d[f"v{i}"], d[f"f{i}"] = V, F
        np.savez(f"{out}/{id}.npz", slots=[s for s, _ in shown], hexes=[PAL[R["colours"][s]] for s, _ in shown], **d)
        json.dump(info, open(f"{out}/{id}.json", "w"), indent=1)
        return f"{id:26s} {info['bed']} {info['grams']}g {info['hours']}h ${p} pcs={pieces} over={over:.0f} bed={bed:.0f} tris={info['tris']} {time.time()-t:.0f}s {problems or ''}" + (f" bits {[round(b, 2) for b in bits[1:6]]}" if pieces > 1 else '')
    except Exception:
        return f"{id} FAILED\n{traceback.format_exc()[-350:]}"


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    ids = sys.argv[2:] or list(lib.REGISTRY)
    ids = [i for q in ids for i in lib.REGISTRY if i == q or i.startswith(q.rstrip("*")) and q.endswith("*")]
    with Pool(4) as p:
        for r in p.imap_unordered(one, [(i, out) for i in ids]):
            print(r, flush=True)
