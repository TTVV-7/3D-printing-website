"""Flexi animals: one print, straight off the bed already jointed.

Each joint is a double-cone peg in a matching socket with a gap all round, so
the pieces swing side to side but can't lift apart. Everything overhangs at 45
degrees or steeper, so nothing needs supports. check_joints() swings every
joint and makes sure nothing touches."""
import numpy as np

from lib import *

C = "Flexi animals"
GAP = 0.45
NOTE = "Prints already jointed."


def sym(s):
    """A shape and its mirror image across y = 0."""
    return s | S(lambda P: s(P * np.array([1, -1, 1], np.float32)))


def peg(r, h, g=0.0):
    """Double cone: widest at mid height. g grows it for the socket."""
    m = h / 2
    n = max(r - m, 1.2)
    pts = [[0, -g if g else 0], [n + g * 1.4, -g if g else 0], [r + g * 1.2, m], [n * .55 + g * 1.4, h + g + (r - m - n) * 0], [0, h + g * 1.6]]
    return revolve(pts, 48)


def joint(body, x, r=5.0, h=9.0, swing=16):
    """Cuts a body lying along x at `x`: the piece behind (smaller x) gets a
    socket, the piece in front (bigger x) keeps the peg. Returns (behind, front)."""
    big = 400
    d = r + 1.7                       # peg centre, behind the cut
    P = [x - d, 0]
    t = math.tan(math.radians(swing))
    slot = poly([[0, -3.2 / 2 - GAP], [big, -3.2 / 2 - GAP - (big) * t], [big, 3.2 / 2 + GAP + big * t], [0, 3.2 / 2 + GAP]]).translate(P)
    zone = box(big, big, big, z=-big / 2)
    behind = body ^ zone.translate([x - big / 2, 0, 0])
    front = body ^ zone.translate([x + big / 2 + GAP, 0, 0])
    # The front piece's face is swept back so it can swing.
    wedge = poly([[x + GAP, 0], [x + GAP + big * t, big], [x - 1, big], [x - 1, -big], [x + GAP + big * t, -big]])
    front = front - ext(wedge, big, -big / 2)
    neckbody = hull(ext(rect(.1, 3.2).translate([x - d, 0]), h * .8), ext(rect(.1, 3.2).translate([x + 2.2, 0]), h * .8))
    pegm = peg(r, h).translate([*P, 0])
    front = front + (pegm + neckbody)
    sock = peg(r, h, GAP).translate([*P, 0]) + ext(slot, h * .8 + GAP * 1.4 + 1, -1).trim_by_plane([-1, 0, 0], -(x + 1))
    return behind - sock, front


def chain(body, cuts, **k):
    """Cuts a body into pieces along x, tail (small x) to nose."""
    parts, rest = [], body
    for i, x in enumerate(sorted(cuts, reverse=True)):
        kw = {a: (b[len(cuts) - 1 - i] if isinstance(b, (list, tuple)) else b) for a, b in k.items()}
        rest, front = joint(rest, x, **kw)
        parts.append((front, x - kw.get("r", 5.0) - 1.7))
    parts.append((rest, None))
    return parts


def colour(parts, regions):
    out = []
    for p in parts:
        rest, col = paint(p, regions)
        out += [("body", rest), *[(s, m) for s, m in col if not m.is_empty()]]
    # one solid per colour: pieces don't touch each other
    slots = dict.fromkeys(s for s, _ in out)
    return [(s, union([m for t, m in out if t == s])) for s in slots]


def check_joints(parts, name, deg=12):
    for i in range(len(parts) - 1):
        front, px = parts[i]
        back = parts[i + 1][0]
        g = front.min_gap(back, 2)
        hit = max((front.translate([-px, 0, 0]).rotate([0, 0, a]).translate([px, 0, 0]) ^ back).volume() for a in (-deg, -deg / 2, deg / 2, deg))
        lift = (front.translate([0, 0, 3]) ^ back).volume()
        assert g > 0.3, f"{name} joint {i}: gap {g:.2f}"
        assert hit < 0.05, f"{name} joint {i}: binds {hit:.2f}"
        assert lift > 0.5, f"{name} joint {i}: pulls apart upwards"
        assert len(front.decompose()) == 1 and len(back.decompose()) == 1, f"{name} joint {i}: loose bits {len(front.decompose())} {len(back.decompose())}"


@model("flexi-orca", "Flexi orca", C,
       "A resident orca that swims through your fingers: white eye patches, a grey saddle and a tall dorsal fin. " + NOTE,
       dict(body="black", white="white", saddle="grey"), view=dict(az=-52, el=30, light=1.5), print_check=True)
def orca():
    b = path([(62, 0, 13), (40, 0, 15.5), (8, 0, 15), (-30, 0, 11), (-62, 0, 8.4)], [9.5, 15.2, 15.6, 10.6, 5.4], 8)
    b = S(lambda P, b=b: b(P * np.array([1, 1.06, 1], np.float32)))
    fin = (cone((12, 0, 26), (-2, 0, 46), 6.6, 2.0).blend(cone((2, 0, 26), (-2, 0, 45), 6, 2), 2)) & S(lambda P: np.abs(P[:, 1]) - 2.3 + (P[:, 2] - 28) * .05)
    flip = ell(33, 19.5, 5.4, 9, 12, 3.4, rz=24)
    flip = sym(flip)
    fl = ell(-75, 10, 4.6, 6.4, 13, 3.2, rz=-24)
    fluke = (fl | S(lambda P: fl(P * np.array([1, -1, 1], np.float32)))).blend(cone((-60, 0, 6), (-74, 0, 4.6), 5, 4), 4)
    body = b.blend(flip, 3).blend(fluke, 3) | fin
    lo, hi = (-86, -34, 0), (74, 34, 50)
    T = flat(mesh(body, lo, hi, .6), 1.6)
    parts = chain(T, [-51, -34, -16, 18], r=[4.4, 5.2, 6, 6.4], h=[7.5, 9, 10.5, 11], swing=[18, 18, 16, 13])
    check_joints(parts, "orca", 10)
    patch = sym(ell(51, 13.5, 19.6, 7, 6, 3.3, ry=-14))
    belly = (ell(40, 0, 1, 34, 17, 9) | ell(8, 0, 0, 44, 16, 5.4) | sym(ell(-10, 14, 8, 15, 6, 4.4, ry=24))) - flip.grow(.6)
    saddle = ell(-7, 0, 30, 11, 14, 8) - fin.grow(.05)
    R = [(s, mesh(r, lo, hi, .6).translate([0, 0, -1.6])) for s, r in [("white", patch | belly), ("saddle", saddle)]]
    return colour([p for p, _ in parts], R)


@model("flexi-sockeye", "Flexi sockeye salmon", C,
       "Spawning colours: bright red back, green head, hooked jaw. Give it a wiggle and send it upstream. " + NOTE,
       dict(body="red", head="green", dark="black", light="cream"), view=dict(az=-58, el=26), print_check=True)
def sockeye():
    b = path([(66, 0, 12), (44, 0, 15), (12, 0, 16), (-28, 0, 12.5), (-58, 0, 10)], [6.4, 13, 15, 10.5, 6.2], 8)
    b = S(lambda P, b=b: b(P * np.array([1, 1.38, 1], np.float32)) * .8)
    jaw = path([(58, 0, 14.5), (72, 0, 13.4), (75.5, 0, 9.8)], [5, 3.4, 1.7], 2).blend(path([(56, 0, 8), (70, 0, 5.4), (72.6, 0, 7.4)], [4.6, 2.7, 1.6], 1.5), .6)
    slab = lambda t: S(lambda P: np.abs(P[:, 1]) - t)
    # Hump and fins are thin upright blades that lean back.
    dors = (cone((14, 0, 27), (0, 0, 38), 7, 3).blend(cone((0, 0, 27), (-5, 0, 35), 5, 2.4), 3)) & slab(1.9)
    adip = cone((-34, 0, 22), (-40, 0, 27), 3, 1.6) & slab(1.6)
    tail = (path([(-62, 0, 10), (-76, 0, 21)], [6, 5], 1).blend(path([(-62, 0, 10), (-76, 0, 4)], [6, 5], 1), 3).carve(ell(-86, 0, 12, 8, 9, 7), 2)) & slab(2.2)
    pec = ell(34, 11.5, 4.6, 10, 6.4, 2.8, rz=-38)
    body = b.blend(jaw, 3).blend(sym(pec), 2) | dors | adip | tail
    lo, hi = (-88, -22, 0), (80, 22, 42)
    T = flat(mesh(body, lo, hi, .55), 1.5)
    cuts = [-48, -33, -17, 0, 20]
    parts = chain(T, cuts, r=[3.7, 4.2, 4.8, 5.2, 5.4], h=[6.6, 7.6, 8.8, 9.6, 10], swing=[18, 18, 16, 15, 13])
    check_joints(parts, "sockeye", 10)
    eye = sym(ell(56, 7.4, 17.4, 2.1, 3, 2.1))
    ring = sym(ell(56, 7.2, 17.4, 3.1, 3, 3.1))
    mouth = S(lambda P: np.maximum(np.abs(P[:, 2] - 10.2 - .05 * (P[:, 0] - 60)) - .55, 60 - P[:, 0]))
    gill = S(lambda P: np.abs(np.hypot(P[:, 0] - 52, P[:, 2] - 13) - 14) - .55) & half(0, 45)
    head = S(lambda P: 38.5 + 1.6 * np.cos(P[:, 2] * .3) - P[:, 0]) - pec.grow(.4)
    spots = None
    for x, z in [(28, 25.6), (22, 27.4), (15, 25), (8, 26.6), (-8, 25.4), (-14, 23), (-22, 23.4), (-29, 21), (-38, 18.6), (3, 24), (32, 23), (-71, 17), (-73, 11), (-70, 6)]:
        s = ell(x, 0, z, 1.25, 20, 1.0)
        spots = s if spots is None else spots | s
    belly = half(2, 5.2) & half(0, 38) & S(lambda P: -54 - P[:, 0])
    R = [(s, mesh(r, lo, hi, .55).translate([0, 0, -1.5])) for s, r in
         [("dark", eye | (mouth & head) | (gill & head) | spots), ("light", ring | belly - sym(pec).grow(.3)), ("head", head)]]
    return colour([p for p, _ in parts], R)


@model("flexi-garter-snake", "Flexi garter snake", C,
       "Sixteen linked segments with a yellow racing stripe and a forked tongue. It coils, slithers and hangs off a monitor. " + NOTE,
       dict(body="black", stripe="yellow", tongue="red"), view=dict(az=-68, el=44, light=1.4), print_check=True)
def snake():
    # Every link is the same piece at its own size, laid out along an S.
    n = 16
    L = 14.5
    amp = 56
    links, pos, ang = [], np.array([0.0, 0.0]), 0.0
    angs = [amp * math.cos(i * TAU / 16) for i in range(n)]
    place = []
    for i in range(n):
        s = min(1.0, .62 + .38 * min(1, (n - 1 - i) / 7))
        s = min(s, 1.0)
        place.append((pos.copy(), angs[i], s))
        a0 = math.radians(angs[i])
        pos = pos - L * np.array([math.cos(a0), math.sin(a0)])
    r, h = 3.9, 7.2
    out = {"body": [], "stripe": [], "tongue": []}
    solids = []
    for i, (p, a, s) in enumerate(place):
        s2 = place[i + 1][2] if i + 1 < n else s
        body = hull(*[ext(CrossSection.batch_hull([circle(w * .6, 40).translate([sy * w * .4, w * .6]) for sy in (-1, 1)] + [rect(w * 1.3, .1).translate([0, .05])]), .1).rotate([90, 0, 90]).translate([x, 0, 0])
                      for x, w in [(-L - 4.4, 6.8 * s2), (-L - 2, 8.8 * s2), (-10.2, 8.8 * s), (-6.7, 3.4 * s)]])
        if i == n - 1:
            body = mesh(path([(-7.6, 0, 4.6), (-26, 0, 3), (-46, 0, 1.8)], [5.0, 3.2, 1.6], 2), (-50, -7, 0), (-1, 7, 11), .5).trim_by_plane([0, 0, 1], 0).trim_by_plane([-1, 0, 0], 6.2)
        elif i == 0:
            hd = path([(-12, 0, 6), (4, 0, 6.6), (16, 0, 5.6)], [6.6, 8.6, 5.6], 5)
            hd = S(lambda P, hd=hd: hd(P * np.array([1, .84, 1], np.float32)))
            brow = ell(9, 6.4, 11, 4, 2.4, 1.8) | ell(9, -6.4, 11, 4, 2.4, 1.8)
            body = mesh(hd.blend(brow, 1.5), (-L - 6, -12, 0), (24, 12, 17), .5).trim_by_plane([0, 0, 1], 0).trim_by_plane([1, 0, 0], -L - 4.4)
        # Socket at the back for the next link's peg.
        if i < n - 1:
            t = 3.0
            slot = poly([[0, -t / 2 - GAP], [-40, -t / 2 - GAP - 40 * .55], [-40, t / 2 + GAP + 40 * .55], [0, t / 2 + GAP]])
            body = body - (peg(r, h, GAP) + ext(slot, h * .8 + 1.6, -1)).translate([-L, 0, 0])
        if i > 0:
            # Peg at the front, joined by a neck.
            body = body + peg(r, h) + hull(ext(rect(.1, 3), h * .8), ext(rect(.1, 3).translate([-8, 0]), h * .8))
        solids.append(body)
        st = box(120, 2.7 * s, 40, z=9 * min(s, s2) if i else 7)
        side = union([box(120, 20, 1.5 * s, z=4.1 * s).translate([0, sg * (10 + 5.6 * s), 0]) for sg in (-1, 1)])
        reg = [("stripe", (st + side))]
        if i == 0:
            eye = union([ball(1.7, (9.4, sg * 7.4, 8.6), 32) for sg in (-1, 1)])
            tong = box(12, 2, 1.4, z=0).translate([25, 0, 0]) + union([ext(poly([[30, -1], [37, sg * 3.4], [36.2, sg * 4.6], [29, sg * .9]] if sg > 0 else [[29, -.9], [36.2, -4.6], [37, -3.4], [30, 1]]), 1.4) for sg in (-1, 1)])
            body = body + tong + eye
            solids[-1] = body
            reg = [("tongue", tong - ball(0.1)), ("stripe", eye), ("stripe", (st ^ box(40, 40, 60).translate([-18, 0, 0])) + (side ^ box(40, 60, 60).translate([-18, 0, 0])))]
        rest, col = paint(body, reg)
        T = lambda m: m.rotate([0, 0, a]).translate([p[0], p[1], 0])
        out["body"].append(T(rest))
        for sl, m in col:
            if not m.is_empty():
                out[sl].append(T(m))
        solids[-1] = T(solids[-1])
    for i in range(n - 1):
        g = solids[i].min_gap(solids[i + 1], 2)
        assert g > .28, f"snake joint {i}: gap {g:.2f}"
        assert (solids[i].translate([0, 0, 3]) ^ solids[i + 1]).volume() > .5, f"snake joint {i} lifts out"
        assert len(solids[i].decompose()) == 1, f"snake link {i} in bits"
    P = [(s, union(m)) for s, m in out.items()]
    bb = union([m for _, m in P]).bounding_box()
    # Diagonal on the bed if it needs it.
    return [(s, m.translate([-(bb[0] + bb[3]) / 2, -(bb[1] + bb[4]) / 2, 0])) for s, m in P]


@model("flexi-axolotl", "Flexi axolotl", C,
       "A smiling pink axolotl with frilly gills and a paddle tail. " + NOTE,
       dict(body="pink", gills="purple", dark="black"), view=dict(az=-42, el=36), print_check=True)
def axolotl():
    head = ell(48, 0, 11, 17, 20, 12)
    b = path([(38, 0, 10), (14, 0, 11), (-14, 0, 10), (-40, 0, 9)], [11.5, 13, 11, 8], 8)
    tail = path([(-38, 0, 9), (-62, 0, 9), (-80, 0, 8)], [8, 7, 3.4], 5)
    blade = ell(-58, 0, 12, 24, 1.9, 11) & half(2, 0, -1)
    legs = None
    for x, dx in [(28, 7), (-1, -6)]:
        l = path([(x, 9, 6), (x + dx, 20, 4.6), (x + dx * 1.3, 25, 3.6)], [5, 4, 3.4], 2)
        for q in (-3.4, 0, 3.4):
            l = l.blend(cone((x + dx * 1.3, 25, 3), (x + dx * 1.3 + q * 1.3, 30.5 - abs(q) * .4, 2.7), 2.2, 1.7), .8)
        legs = l if legs is None else legs | l
    gills = None
    for k, (y, z, ex, ey, ez) in enumerate([(14, 17, 25, 27, 26), (16.5, 12, 21, 34, 15), (15, 7, 24, 32, 5)]):
        stem = cone((37, y, z), (ex, ey, ez), 3.4, 2)
        g = stem
        for t in (.35, .55, .75, .95):
            c = np.array([37, y, z]) * (1 - t) + np.array([ex, ey, ez]) * t
            for sg in (-1, 1):
                e = c + np.array([-3.6, .6, sg * 3.6 if k != 2 else sg * 1.2]) * (1.15 - t * .3) + (np.array([sg * 2.6, 0, 0]) if k == 2 else 0)
                g = g.blend(cone(tuple(c), tuple(e), 1.7, 1.1), .6)
        gills = g if gills is None else gills | g
    G = sym(gills)
    body = b.blend(head, 6).blend(tail, 4).blend(sym(legs), 2.5) | blade | G
    eye = sym(ell(56, 14, 15.4, 2.3, 2.6, 2.3))
    body = body | eye
    lo, hi = (-88, -42, 0), (68, 42, 34)
    T = flat(mesh(body, lo, hi, .55), 1.4)
    T = max(T.decompose(), key=lambda m: m.volume())
    parts = chain(T, [-64, -50, -34, -17.5, 14], r=[3.7, 4.2, 4.8, 5.2, 5.6], h=[6.6, 7.6, 8.8, 9.6, 10], swing=[18, 18, 17, 15, 14])
    check_joints(parts, "axolotl", 10)
    smile = S(lambda P: np.abs(P[:, 2] - 8.6 - .012 * P[:, 1] ** 2) - .6) & half(0, -57, -1) & S(lambda P: np.abs(P[:, 1]) - 11)
    freck = None
    for x, y, z in [(44, 6, 23), (40, -5, 22.6), (49, -8, 21.6), (20, 5, 23), (6, -5, 22), (-6, 4, 21), (-24, -3, 19), (52, 3, 22)]:
        f = ell(x, y, z, 1.5, 1.5, 3)
        freck = f if freck is None else freck | f
    R = [(s, mesh(r, lo, hi, .55).translate([0, 0, -1.4])) for s, r in [("dark", eye | smile), ("gills", (G - head.grow(.2)) | freck | (blade.grow(.1) - path([(-38, 0, 9), (-62, 0, 9), (-80, 0, 8)], [8, 7, 3.4], 5).grow(.2)))]]
    return colour([p for p, _ in parts], R)
