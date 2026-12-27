"""The backs: a message, a small picture, the set's name and MADE IN CANADA, in the plate's own colours, level with the surface. Drawn as you read them; build.py mirrors them."""
import math
import numpy as np
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union
from draw import circ, ell, line, poly, star, heart, blob, ripple, tree, curve

def lettering(text, size, y, wide=99):
    from matplotlib.textpath import TextPath
    from matplotlib.font_manager import FontProperties
    f = FontProperties(family="DejaVu Sans", weight="bold"); t = TextPath((0, 0), text, size=size, prop=f); b = t.get_extents(); k = min(1, wide / b.width); g = Polygon()
    for p in t.to_polygons(closed_only=True):
        if len(p) > 3: g = g.symmetric_difference(Polygon(p).buffer(0))
    from shapely import affinity as af
    return af.translate(af.scale(g, k, k, origin=(0, 0)), -k * (b.x0 + b.x1) / 2, y)

def waves(y, w=17): return [("blue", ripple(2.4, y + 9, 1.3, 11, 0, -w, w)), ("white", ripple(2.4, y + 4.6, 1.3, 11, 3, -w, w)), ("orange", ripple(2.4, y + .2, 1.3, 11, 0, -w * .7, w * .7))]
Y = 18                                    # the small picture stands on this line
def road(): sun = circ(0, Y + 3, 9).intersection(box(-50, Y + 3, 50, 60)); m = poly((-21, Y + 3), (-13, Y + 11.5), (-8.6, Y + 6.8), (-5, Y + 3)).union(poly((5, Y + 3), (11, Y + 9), (14, Y + 6.6), (16, Y + 8.4), (21, Y + 3))); return [("blue", m.difference(sun.buffer(.9))), ("orange", sun)] + [("white", box(x, Y - .6, x + 7, Y + 1.4)) for x in (-20.5, -10.5, -.5 - 3 + 3, 9.5, )]
def boat(): return waves(Y)
def earth():
    e = circ(0, Y + 6, 8); land = unary_union([blob((-6, Y + 8), (-2, Y + 12), (2, Y + 11), (-1, Y + 7), (-4, Y + 5)), blob((1, Y + 3), (5, Y + 5), (6, Y + 1.4), (3, Y - .6))]).intersection(e.buffer(-.9))
    return [("blue", e.difference(land)), ("orange", land)] + [("white", star(x, y, r)) for x, y, r in ((-16, Y + 9, 3.6), (15, Y + 11, 3), (17, Y + 2, 3.4), (-14, Y, 2.8))]
def ufo(): d = ell(0, Y + 7.6, 14, 3.2); dome = circ(0, Y + 8.4, 5.6).intersection(box(-9, Y + 8.4, 9, 60)).difference(d.buffer(.8)); beam = poly((-5, Y + 4.4), (5, Y + 4.4), (10, Y - 1.4), (-10, Y - 1.4)).difference(d.buffer(.9)); return [("white", d), ("orange", dome), ("blue", beam)] + [("orange", star(x, y, 3)) for x, y in ((-20, Y + 4), (20, Y + 4))]
def tail(): t = Polygon(curve((-1.8, Y + 1), (-2.6, Y + 6), (-12, Y + 11.4), (-6, Y + 13), (0, Y + 10.4), (6, Y + 13), (12, Y + 11.4), (2.6, Y + 6), (1.8, Y + 1))).buffer(0); w = ripple(2.4, Y + .4, 1.2, 11, 0, -18, 18); return [("white", t.difference(w.buffer(.9))), ("blue", w)]
def light(): t = poly((-3.4, Y - 1), (-2.2, Y + 8), (2.2, Y + 8), (3.4, Y - 1)); return [("white", t), ("orange", unary_union([circ(0, Y + 11, 1.9), poly((4, Y + 11), (20, Y + 14.4), (20, Y + 7.6)), poly((-4, Y + 11), (-20, Y + 14.4), (-20, Y + 7.6))])), ("blue", unary_union([line(2, (-16, Y), (-6, Y)), line(2, (6, Y), (16, Y))]))]
def range_(): m = poly((-20, Y - 1), (-7, Y + 12), (-1, Y + 5.4), (5, Y + 10), (17, Y - 1)); caps = m.intersection(poly((-20, Y + 14), (-20, Y + 7), (-8.4, Y + 6.4), (-6.6, Y + 8), (-4, Y + 6.4), (20, Y + 6.4), (20, Y + 14))); s = circ(13, Y + 9.6, 3.8).difference(m.buffer(.9)); return [("blue", m.difference(caps.buffer(.0))), ("white", caps), ("orange", s)]
def fish(): b = ell(-2, Y + 6.6, 11, 4.4).union(poly((6, Y + 6.6), (15, Y + 11.6), (13, Y + 6.6), (15, Y + 1.6))); eye = circ(-9, Y + 7.6, 1); return [("orange", b.difference(eye)), ("white", eye), ("blue", ripple(2.4, Y - .8, 1, 11, 0, -17, 17))]
def leaf(): return [("beige", unary_union([tree(-11, Y - 1, 11, 4), tree(0, Y - 1, 15, 5.4), tree(11, Y - 1, 11, 4)]))]
def hearts(): return [("beige", unary_union([heart(0, Y + 6, 15), heart(-14, Y + 5, 8), heart(14, Y + 5, 8)]))]
def rope(): return [("beige", unary_union([circ(0, Y + 5.4, r).difference(circ(0, Y + 5.4, r - 1.3)) for r in (7, 4.4)] + [circ(0, Y + 5.4, 1.6)]))]
def paws(): return [("beige", unary_union([circ(0, Y + 2.6, 4.4).union(ell(0, Y + 1.4, 5.4, 3.2))] + [ell(x, y, 1.9, 2.6, t) for x, y, t in ((-7.4, Y + 6.4, 25), (-2.8, Y + 10.2, 8), (2.8, Y + 10.2, -8), (7.4, Y + 6.4, -25))]))]

SAY = {"Open road": (("TAKE THE", "LONG WAY"), road), "Tugboat": (("SMALL BOAT,", "BIG PULL"), boat), "Moon rover": (("NO TRAFFIC", "UP HERE"), earth), "Flying saucer": (("JUST", "VISITING"), ufo),
       "Orca": (("OH, WHALE",), tail), "Lighthouse": (("LEAVE THE", "LIGHT ON"), light), "Coast mountains": (("GONE", "OUTSIDE"), range_), "Sockeye salmon": (("GO AGAINST", "THE FLOW"), fish),
       "Split log": (("STICK", "AROUND"), leaf), "Carved heart": (("WOOD YOU", "BE MINE?"), hearts), "Knot": (("WHY", "KNOT?"), rope), "Bear paw": (("BEAR", "WITH ME"), paws)}

def back(name, series):
    """{colour: shape}"""
    lines, pic = SAY[name]; wood = series == "Log slices"; main, second = ("beige", "beige") if wood else ("white", "orange"); out = {}
    parts = pic() + [(main, lettering(l, 13.5, y, 72)) for l, y in zip(lines, (2, -13) if len(lines) == 2 else (-6,))]
    parts += [(second, circ(0, 0, 45).difference(circ(0, 0, 43.4))), (second, lettering(series.upper(), 6.2, -25.5)), (main, lettering("MADE IN CANADA", 5, -34, 46))]
    for c, g in parts: out[c] = out.get(c, Polygon()).union(g)
    for c in out: out[c] = out[c].buffer(-.2).buffer(.2)
    seen = Polygon()
    for c in out: out[c] = out[c].difference(seen); seen = seen.union(out[c])
    return out
