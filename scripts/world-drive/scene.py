"""python3 scene.py <World Drive checkout> <captures>: the catalog page's top picture and link preview, a fridge door of pieces lit as one scene."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import print_files as f, worlds
from relief import COLOURS, P, picture

HERE = Path(__file__).parent
# (piece, centre x and y in mm from the top left, turn in degrees)
DOOR = [("monster-truck", 36, 33, -4), ("earth", 94, 31, 0), ("rocket", 138, 42, 8), ("science-world", 184, 31, 3), ("steam-clock", 233, 48, 5), ("excavator-40t", 40, 84, 5),
        ("saturn", 104, 82, -4), ("orca", 182, 84, -6), ("tuk-tuk", 29, 134, -6), ("curiosity", 83, 134, 4), ("robo-pup", 136, 124, -5), ("olympus-mons", 184, 136, 0), ("astronaut", 233, 125, 6)]


def door(pieces, w, h, bg):
    H = np.zeros((int(h / P), int(w / P))); idx = np.full(H.shape, -1); out = np.zeros(H.shape, bool); names = []
    for id, x, y, turn in pieces:
        p = f.load(id, CAP); pad = 60; q = {k: np.pad(p[k], pad, constant_values=v) for k, v in (("H", 0), ("idx", -1), ("out", False))}
        ids = [names.index(n) if n in names else names.append(n) or len(names) - 1 for n in p["names"] + [p["base"]]]
        c = np.where(q["out"], np.array(ids)[q["idx"]], -1)               # -1 picks the last: the base
        R = lambda a, o, v: nd.rotate(a, turn, reshape=True, order=o, cval=v)
        Hh, o, c = R(q["H"], 1, 0), R(q["out"].astype(float), 1, 0) > .5, R(c, 0, -1); c = np.where(o & (c < 0), ids[-1], c)
        t, l = int(y / P - o.shape[0] / 2), int(x / P - o.shape[1] / 2)
        a, b = max(t, 0), max(l, 0); o = o[a - t:, b - l:][:H.shape[0] - a, :H.shape[1] - b]; s = np.s_[a:a + o.shape[0], b:b + o.shape[1]]
        Hh, c = Hh[a - t:, b - l:][:o.shape[0], :o.shape[1]], c[a - t:, b - l:][:o.shape[0], :o.shape[1]]
        if (out[s] & o).any(): print(id, "overlaps another piece")
        H[s] = np.where(o, Hh, H[s]); idx[s] = np.where(o, c, idx[s]); out[s] |= o
    return picture(dict(H=H, out=out, idx=idx, names=names, base="black"), bg=bg)


if __name__ == "__main__":
    repo, CAP = sys.argv[1:]; worlds.start(repo); dst = HERE / "../../public/magnets"; dst.mkdir(exist_ok=True)
    im = door(DOOR, 256, 168, (214, 229, 236))
    im.resize((1600, round(1600 * im.height / im.width)), Image.LANCZOS).save(dst / "door.jpg", quality=84, optimize=True, progressive=True)
    w = im.width; im.crop((0, 0, w, round(w * 630 / 1200))).resize((1200, 630), Image.LANCZOS).save(dst / "og.jpg", quality=84, optimize=True)
