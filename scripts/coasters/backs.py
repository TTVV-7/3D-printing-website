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

# the Print Yours logo, from the website's src/components/Logo.jsx
MARK = "M323 21C322 22,310 28,291 36C286 38,276 43,267 47C243 58,242 58,227 65C208 74,152 99,132 109C128 111,120 114,115 117C101 123,85 130,58 142C46 148,33 154,31 155C28 156,26 158,26 158C26 158,31 161,36 164C42 167,56 174,68 180C113 204,119 207,120 207C120 207,138 199,159 190L196 173 395 173L594 172 609 164C617 160,623 156,623 156C623 155,617 152,582 136C569 131,553 123,546 120C539 117,529 112,524 110C518 107,508 103,501 99C494 96,484 92,479 90C469 85,390 50,358 35C347 30,336 25,332 23C327 21,325 20,323 21M622 171C618 173,611 177,607 179C603 182,592 188,582 193C573 199,559 207,551 211L537 219 537 242L537 265 491 265L446 265 446 369L446 474 449 479C454 489,460 494,486 508C498 515,510 522,511 523C513 525,513 526,513 556L513 586 521 582C525 579,533 575,538 572C551 564,590 542,609 531C615 528,623 523,626 521L632 518 632 342C632 245,632 166,631 166C631 166,627 168,622 171M20 343L20 517 26 520C31 524,90 557,102 564C107 566,113 570,117 572C129 579,133 581,133 580C133 580,133 569,133 556L133 534 136 528C139 523,140 522,164 504C190 485,201 475,207 460C215 444,215 437,215 345L215 266 213 266C212 265,207 265,204 265C197 265,197 265,174 277C146 290,118 303,114 303C114 303,114 283,114 260L114 216 105 212C82 200,39 178,30 173L20 168 20 343M281 266C280 266,280 321,280 387C280 486,280 509,279 516C273 550,260 570,232 586C222 592,205 602,195 609C192 610,190 612,190 612C191 613,194 615,218 629C225 633,239 640,248 645C256 650,276 661,292 670C308 679,322 687,323 688C326 690,321 692,386 656C406 644,428 632,434 628C441 624,448 620,451 619L455 616 434 604C422 598,403 587,392 581L372 570 372 418L372 266 326 265C302 265,281 265,281 266"
WORDMARK = "M190 22C186 27,187 40,192 42C198 43,207 42,209 40C213 37,213 26,210 22C206 19,194 19,190 22M332 38L332 46 326 46L320 46 320 56L320 66 326 66L332 66 332 84C332 106,333 110,339 117C345 122,349 123,368 123L384 123 384 114L384 105 373 105C362 105,357 104,355 99C354 98,354 90,354 82L354 66 369 66L383 66 383 56L383 46 368 46L354 46 354 38L354 29 343 29L332 29 332 38M143 47C132 49,125 55,122 65C121 67,121 81,121 96L121 123 132 123L143 123 143 100C143 65,143 66,166 66L179 66 179 56L178 46 163 46C154 46,145 47,143 47M239 48C233 49,228 54,225 59C223 63,222 65,222 93L222 123 233 123L244 123 244 120C245 118,245 106,245 94C245 64,243 66,267 66C292 66,289 63,290 96L290 123 302 123L313 123 313 95C313 63,313 61,305 54C298 47,295 46,267 46C250 46,242 47,239 48M393 47C393 48,393 61,393 76C394 106,394 107,400 113C408 121,410 121,433 122C452 122,457 122,462 120C466 118,465 128,461 131L458 134 428 134L398 134 398 144L398 154 432 154C471 153,473 153,480 145C488 137,488 137,488 90L488 46 476 46L465 46 465 71L464 97 462 100C459 102,459 103,443 103C425 103,420 102,418 99C417 97,416 90,416 74C416 61,416 49,416 48C416 46,416 46,405 46C396 46,394 46,393 47M513 48C508 50,502 55,500 61C498 65,498 68,497 82C497 102,498 108,504 114C511 122,512 122,542 123C572 123,575 122,583 115C589 108,590 104,590 83C590 65,589 64,587 59C584 54,578 49,572 47C566 45,518 46,513 48M598 75C599 108,599 108,605 115C613 122,615 123,645 123C675 123,677 123,684 116C691 108,692 103,691 71L691 46 680 46L669 46 669 72C669 107,671 104,646 104C619 104,622 107,621 72L621 46 609 46L598 46 598 75M718 47C708 51,703 56,701 65C700 68,700 81,700 96L700 122 712 123L723 123 723 97L723 71 725 68C728 66,728 66,743 66L758 66 758 56L758 46 740 46C729 46,721 47,718 47M779 47C765 51,760 76,771 87C776 93,779 94,801 94C812 94,821 94,822 95C824 96,824 100,823 102C821 103,820 104,793 104L766 104 765 113L765 122 770 123C781 124,827 123,831 121C847 114,847 86,832 78C828 76,826 75,807 75L786 75 785 72C784 69,784 69,786 68C787 66,791 66,811 66C825 66,837 66,837 65C839 65,839 63,839 55L839 46 811 46C795 46,781 47,779 47M902 47C897 49,892 54,889 60C887 63,886 65,886 83C886 103,886 103,888 108C894 120,898 121,936 121L967 121 967 112L967 102 940 102C906 102,908 103,908 84C908 65,905 67,940 66L968 66 968 56L968 46 937 46C913 46,905 46,902 47M34 48L20 48 21 99L21 150 31 150L42 150 42 137L42 123 67 123C95 122,97 122,104 114C110 107,111 104,111 85C111 62,109 57,96 51L90 48 69 47C58 47,42 48,34 48M990 49C984 53,981 57,981 64L982 70 990 69C995 69,999 69,1000 68C1001 67,1016 66,1033 67C1045 67,1047 68,1047 73L1047 76 1019 76C991 76,990 77,986 79C974 85,972 108,983 116C989 121,994 121,1033 121L1070 120 1070 93C1070 61,1069 59,1060 52C1052 47,1050 47,1021 47C995 47,994 47,990 49M189 86L189 123 200 123L212 123 212 86L212 49 200 49L189 49 189 86M522 68C520 71,520 71,520 84C520 104,520 104,545 104C568 103,567 104,567 85C567 72,566 69,564 67C563 66,554 66,544 66C525 66,525 66,522 68M41 85L42 104 62 104L83 104 86 101L89 98 89 85C89 67,90 68,62 67L41 67 41 85M1000 94C997 96,996 100,999 102C1002 104,1047 105,1047 103C1047 102,1047 100,1047 97L1047 93 1025 93C1009 93,1002 93,1000 94M854 102C852 104,852 105,852 111C853 120,854 122,864 122C875 122,876 121,876 110C876 100,875 99,864 99C858 99,857 99,854 102"

def svg(d, n=8):
    """An SVG path of M, L and C commands as a shape (even-odd), y up."""
    import re
    g, pts, cmd, i = Polygon(), [], "", 0; tok = re.findall(r"[MLC]|-?[\d.]+", d)
    def close():
        nonlocal g
        if len(pts) > 3: g = g.symmetric_difference(Polygon(pts).buffer(0))
    while i < len(tok):
        if tok[i] in "MLC":
            cmd = tok[i]; i += 1
            if cmd == "M": close(); pts = []
        k = 6 if cmd == "C" else 2; v = [float(q) for q in tok[i:i + k]]; i += k
        if cmd == "C":
            p = [np.array(pts[-1])] + [np.array((v[j], -v[j + 1])) for j in (0, 2, 4)]
            pts += [tuple((1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t * t * (1 - t) * p[2] + t ** 3 * p[3]) for t in np.linspace(0, 1, n + 1)[1:]]
        else: pts.append((v[0], -v[1])); cmd = "L" if cmd == "M" else cmd
    close(); return g

def logo(mark=46, word=80):
    """The cube over the name, as on the website, middle at 0,0: cube height and name width in mm."""
    from shapely import affinity as af
    def put(g, k, y): a, b, c, d = g.bounds; return af.translate(af.scale(g, k, k, origin=(0, 0)), -k * (a + c) / 2, y - k * (b + d) / 2)
    m, w = svg(MARK), svg(WORDMARK); h = lambda g: g.bounds[3] - g.bounds[1]
    g = put(m, mark / h(m), 9).buffer(-.12).union(put(w, word / (w.bounds[2] - w.bounds[0]), -24)); return g.buffer(.03).simplify(.01)

# inside the holders: what you see once the last coaster is out, in the holder's own second colour
def sea_level():
    sail = unary_union([poly((-1, 25), (-1, 43), (-13, 25), r=.4), poly((1.2, 25), (1.2, 39), (10.5, 25), r=.4), poly((-13, 23), (12, 23), (8, 18), (-9, 18), r=.6)])
    waves_ = [ripple(2.2, y, 1.4, 14, s, -x, x) for y, s, x in ((13.6, 3.5, 39), (8.4, 3.5, 42))]
    f = ell(0, 0, 10, 4.6).union(poly((7, 0), (15.5, 5.6), (13, 0), (15.5, -5.6), r=.5)).difference(circ(-5.6, 1.1, 1.1)).difference(line(.9, *curve((-2, 3.4), (-.6, 0), (-2, -3.4), closed=False)))
    from shapely import affinity as af
    small = af.translate(af.scale(f, -.62, .62, origin=(0, 0)), 17, -33)
    bubbles = [circ(x, y, r) for x, y, r in ((-21, -17.5, 1.5), (-24, -13.6, 1), (8.4, -28.6, 1.1), (6, -25, .8))]
    star5 = Polygon([((5 if k % 2 == 0 else 2.3) * math.sin(k * math.pi / 5), (5 if k % 2 == 0 else 2.3) * math.cos(k * math.pi / 5)) for k in range(10)]).buffer(.7)
    weed = [line(1.8, *[(x + 1.3 * math.sin(k * .55 + p), y0 + k * h / 12) for k in range(13)]) for x, y0, h, p in ((-19, -38, 11, 0), (-14, -40.5, 13, 1.4), (-9, -41.5, 10, .4))]
    return unary_union([sail, *waves_, lettering("SEA LEVEL", 13, -9, 74), af.translate(f, -9 + 2, -19), small, *bubbles, *weed, af.translate(af.rotate(star5, 12), 27, -22)])

def out_of_logs():
    flame = blob((0, 36), (3.4, 27), (9.6, 21), (11.4, 12), (7, 3.6), (0, 1.6), (-7, 3.6), (-11.4, 12), (-8.6, 19), (-6, 16), (-3.4, 25))
    inner = blob((.6, 20), (4.6, 13), (4.6, 7.4), (0, 4.4), (-4.6, 7.4), (-4.2, 12), (-1.4, 14))
    fire = flame.difference(inner.buffer(.9)).union(inner.buffer(-.5))
    logs = []
    for s in (1, -1):
        bar = line(6.4, (-17 * s, -7.4), (17 * s, .6 - 1)); end = circ(17 * s, -.4, 3.2)
        g = bar.difference(end.exterior.buffer(.45)).difference(circ(17 * s, -.4, 1.3).exterior.buffer(.4)); logs.append(g)
    top = logs[0]; under = logs[1].difference(line(6.4, (-17, -7.4), (17, -.4)).buffer(1))
    fire = fire.difference(unary_union([line(6.4, (-17 * s, -7.4), (17 * s, -.4)) for s in (1, -1)]).buffer(1))
    woods = [tree(x, y, h, w) for x, y, h, w in ((-33, -7, 25, 7.4), (-23, 5, 17, 5), (33, -7, 25, 7.4), (23, 5, 17, 5))]
    stars = [star(x, y, r) for x, y, r in ((-14, 33, 3.4), (15, 35, 3), (-24, 30, 2.4), (24, 29, 2.6))]
    return unary_union([fire, top, under, lettering("OUT OF", 11.5, -24, 60), lettering("LOGS", 11.5, -37.4, 60), *woods, *stars])
