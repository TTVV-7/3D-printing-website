"""Quick flat pictures of the drawings: python3 preview.py out.png"""
import sys
from PIL import Image, ImageDraw
import draw
C = {"black": "#1C1C1E", "white": "#F6F4EE", "blue": "#2456B8", "orange": "#F2711C", "brown": "#5A3A24", "beige": "#DDBE92"}
def pic(art, s=8):
    wood = isinstance(art, draw.Wood)
    n = int(104 * s); im = Image.new("RGB", (n, n), "#d9dde2"); d = ImageDraw.Draw(im); T = lambda p: [((x + 52) * s, (52 - y) * s) for x, y in p]
    d.ellipse([2 * s, 2 * s, 102 * s, 102 * s], fill="#1C1C1E") if not wood else d.polygon(T(draw.bark().exterior.coords), fill="#5A3A24")
    d.ellipse([4.7 * s, 4.7 * s, 99.3 * s, 99.3 * s], fill="#050506") if not wood else 0
    m = Image.new("L", (n, n)); 
    for c, g in art.tiles().items():
        m = Image.new("L", (n, n)); q = ImageDraw.Draw(m)
        for p in getattr(g, "geoms", [g]):
            q.polygon(T(p.exterior.coords), fill=255)
            for h in p.interiors: q.polygon(T(h.coords), fill=0)
        # holes can hold islands: redraw smaller pieces on top
        for p in sorted(getattr(g, "geoms", [g]), key=lambda p: -p.envelope.area)[1:]:
            q.polygon(T(p.exterior.coords), fill=255)
            for h in p.interiors: q.polygon(T(h.coords), fill=0)
        im.paste(C[c] if c != "black" else "#2c2c30", mask=m)
    return im.resize((n // 2, n // 2), Image.LANCZOS)
if __name__ == "__main__":
    ims = [pic(f(), 12) for _, s in draw.SETS.values() for f in s.values()]; w = ims[0].width; W = Image.new("RGB", (w * 4, w * 3))
    for k, i in enumerate(ims): W.paste(i, (k % 4 * w, k // 4 * w))
    W.save(sys.argv[1])
