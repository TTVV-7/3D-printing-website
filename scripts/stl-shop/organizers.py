"""Workshop organization: drawers, the labels that slide into them, and a screw gauge card."""
from designs import *

# --- labels ----------------------------------------------------------------
# 0.8 mm of the light colour, 0.4 mm of the dark one: a single colour change by layer, no
# other swaps, and every height works for both 0.1 and 0.2 mm layers.
LW, LH, BASE, INK = 36.0, 11.0, .8, .4
HEAD = {2: (3.8, 2), 2.5: (4.5, 2.5), 3: (5.5, 3), 4: (7, 4), 5: (8.5, 5), 6: (10, 6)}   # socket head: width, height
NUT = {2: 4, 2.5: 5, 3: 5.5, 4: 7, 5: 8, 6: 10}                                         # across flats
num = lambda d: f"{d:g}"


def band(x0, x1, h):
    return CrossSection.square([x1 - x0, h]).translate([x0, -h / 2])


def slits(cs, x0, x1, pitch, w=.38, lean=.9):
    """Light diagonal lines across the shank, so it reads as a thread."""
    n = int((x1 - x0) / pitch)
    s = [poly([(-w / 2 - lean, -6), (w / 2 - lean, -6), (w / 2 + lean, 6), (-w / 2 + lean, 6)]).translate([x0 + (i + .5) * (x1 - x0) / max(n, 1), 0]) for i in range(n)]
    return cs - CrossSection.batch_boolean(s, OpType.Add) if s else cs


def screw_icon(d, L, kind):
    """Side view at real size, up to 10 mm of shank (longer ones get a break mark)."""
    hw, hh = HEAD[d]
    k = min(1, 8.4 / (hw * (1.25 if kind == "flat" else 1.05)))
    if kind == "socket":
        head = rect(hh, hw, .35).translate([-hh / 2, 0])
    elif kind == "button":
        r = hw * .53
        head = (circle(r * 1.12).translate([r * .62, 0]) ^ band(-hh * .62, 0, hw * 1.05))
    else:
        w = hw * 1.18 / 2
        head = poly([(-d * .62, -w), (0, -d / 2), (0, d / 2), (-d * .62, w)]) + band(-d * .62 - .3, -d * .62 + .01, 2 * w)
    show = min(L, 10)
    shank = slits(band(-.01, show, d), .8, show, max(.95, d * .28))
    if L > 10:
        shank -= poly([(5.8, -6), (6.7, -6), (7.9, 6), (7.0, 6)])
    return (head + shank).scale([k, k])


def hexagon(af):
    return ngon(af / math.sqrt(3), 6, 30)


def label(icon, words, cap=3.9):
    """(light base, dark print), centred. The icon sits left, the words fill the rest."""
    room = LW - 4.4
    ink = CrossSection()
    x = -room / 2
    if icon is not None:
        b = icon.bounds()
        ink += icon.translate([x - b[0], -(b[1] + b[3]) / 2])
        x += b[2] - b[0] + 1.8
    t = text(words, cap)
    b = t.bounds()
    k = min(1, (room / 2 - x) / (b[2] - b[0]))
    ink += t.scale([k, k]).translate([(x + room / 2) / 2 if icon is not None else 0, 0])
    return ext(rect(LW, LH, 1), BASE), ext(ink, INK, BASE)


def label_sets():
    def bolts(d, socket, button, flat):
        s = [(f"M{num(d)}x{L} {k}", label(screw_icon(d, L, k), f"M{num(d)}×{L}")) for k, Ls in (("socket", socket), ("button", button), ("flat", flat)) for L in Ls]
        a = min(NUT[d], 7.8)
        hexa, hole = hexagon(a), circle(a * .27)
        ins = slits(rect(6.2, 5.6, .5), -2.7, 2.7, 1.1, lean=1.2) - rect(.7, 7)
        s += [(f"M{num(d)} nut", label(hexa - hole, f"M{num(d)} nut", 3.6)),
              (f"M{num(d)} lock nut", label(hexa - (circle(a * .42) - circle(a * .35)) - circle(a * .24), f"M{num(d)} lock", 3.6)),
              (f"M{num(d)} washer", label(circle(a * .5) - hole, f"M{num(d)} washer", 3.6))]
        return s + ([(f"M{num(d)} insert", label(ins, f"M{num(d)} insert", 3.6))] if d <= 5 else [])
    words = ["Magnets", "Bearings", "Springs", "O-rings", "Nozzles", "Hot ends", "PTFE tube", "Zip ties", "Heat shrink", "Wire", "Connectors", "LEDs",
             "Resistors", "Switches", "Fuses", "Batteries", "SD cards", "USB", "Standoffs", "Wood screws", "Drywall", "Drill bits", "Hex keys", "Misc"]
    return {
        "m2-m2.5": bolts(2, (4, 6, 8, 10), (), (6,)) + bolts(2.5, (5, 6, 8, 10), (), ()),
        "m3": bolts(3, (5, 6, 8, 10, 12, 16, 20, 25, 30, 40), (6, 8, 10, 12, 16), (6, 8, 10, 12, 16)),
        "m4": bolts(4, (6, 8, 10, 12, 16, 20, 25, 30, 40), (8, 10, 12, 16), (8, 10, 12, 16)),
        "m5-m6": bolts(5, (8, 10, 12, 16, 20, 25, 30, 40), (8, 10, 12, 16), ()) + bolts(6, (10, 12, 16, 20, 25, 30, 40), (), ()),
        "words": [(w, label(None, w)) for w in words],
    }


def sheet(labels, cols=6):
    """One set laid out ready to print: (light, dark)."""
    at = [((i % cols - (cols - 1) / 2) * (LW + 2), -(i // cols) * (LH + 2)) for i in range(len(labels))]
    return tuple(union([l[1][k].translate([x, y, 0]) for l, (x, y) in zip(labels, at)]) for k in (0, 1))


@design("hardware-drawer-labels", view=dict(az=-78, el=58), pieces=True)
def hardware_labels():
    S = {n: sheet(l) for n, l in label_sets().items()}
    parts = {n: a + b for n, (a, b) in S.items()}
    a, b = S["m3"]
    return parts, [("white", a), ("black", b)], {n: [("white", a), ("black", b)] for n, (a, b) in S.items()}


# --- drawers ---------------------------------------------------------------
W, H, D, PITCH = 100.0, 46.0, 120.0, 48.0      # one unit; units stack every 48 mm
SIDE, FLOOR, BACK = 1.2, 1.2, 1.6
FRONT, FACE_H = 4.0, 47.3
SLIDE = .35                                    # drawer to case, each side


def shell(mid=False):
    """Printed standing on its back, so the case is one straight extrusion with no supports."""
    yz = lambda x0, x1, y0, y1: CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0])
    outer = rect(W, H, 1.2).translate([0, H / 2])
    inner = yz(-W / 2 + SIDE, W / 2 - SIDE, FLOOR, H - FLOOR)
    feet, rail = CrossSection(), CrossSection()
    for x in (-32, 32):
        rail += poly([(-3.5, -.01), (3.5, -.01), (4.7, 1.8), (-4.7, 1.8)]).translate([x, H])
        block = yz(-10, 10, -2, .01) - poly([(-3.8, -2.1), (3.8, -2.1), (5.0, .1), (-5.0, .1)])
        feet += block.translate([x, 0])
    s = ext(outer, D) - ext(inner, D, BACK)
    s += ext(rail, D - 2.4) + ext(feet, D)
    s += ext(yz(-37.5, -26.5, -2, .01) + yz(26.5, 37.5, -2, .01), 2, D - 2)       # the next case stops here
    if mid:
        s += ext(yz(-SIDE / 2, SIDE / 2, FLOOR - .1, H - FLOOR + .1), D)
    top = H - FLOOR                                                                # lip that keeps the drawer from falling out
    lip = hull(box(W - 2 * SIDE + .2, .1, 2.6, 0, D - 2.6).translate([0, top, 0]), box(W - 2 * SIDE + .2, 1.8, .8, 0, D - .8).translate([0, top - .85, 0]))
    return s + lip


def drawer(cell, face, ribs):
    """Floor down. Inside runs back from y = 0, the front plate is at y < 0."""
    bw, bd, t = cell - 2 * SLIDE, D - BACK - .5, 1.2
    iw = bw - 2 * t
    side_h, back_h = 39.2, H - 2 * FLOOR - .5   # the taller back meets the lip; lift the front to get past it
    b = box(bw, bd, side_h).translate([0, bd / 2, 0]) - box(iw, bd - 1.6, 60, 0, 1.2).translate([0, (bd - 1.6) / 2, 0])
    b += box(bw, 1.6, back_h).translate([0, bd - .8, 0])
    R = 12                                                                         # scoop, to slide small parts out
    b += (box(iw + .1, R, R, 0, 1.1).translate([0, R / 2 - .01, 0]) - cyl(R, iw + 2).rotate([0, 90, 0]).translate([-iw / 2 - 1, R, 1.1 + R]))
    for y in ribs:
        for s in (-1, 1):
            for dy in (-1.75, 1.75):
                b += box(1.6, 1.6, 36, 0, 1.1).translate([s * (iw / 2 - .75), y + dy, 0])
    plate = hull(ext(rect(face, FACE_H, 2), FRONT - .8), ext(rect(face - 1.6, FACE_H - 1.6, 1.4), FRONT))
    f = plate.rotate([90, 0, 0]).translate([0, 0, FACE_H / 2])
    z0 = 34.4                                                                      # label slot, open at the top
    f -= box(LW + .7, 1.5, 30, 0, z0).translate([0, -FRONT + 1.0 + .75, 0])
    f -= hull(box(LW - 3.2, 2, 30, 0, z0 + 1.2).translate([0, -FRONT + .4, 0]), box(LW - 1.8, .02, 30, 0, z0 + .5).translate([0, -FRONT, 0]))
    cup = lambda w, p, z, h: ext(rect(w, 2 * p, min(p, w / 2) * .75) ^ CrossSection.square([w, p + 1]).translate([-w / 2, -p]), h, z)
    o = hull(cup(30, .6, 4, .5), cup(46, 15, 18.4, 7.6))
    i = hull(cup(26, .5, 7.2, .5), cup(42, 13, 19.6, .5), cup(42, 13, 30, 1)) - box(80, 20, 60).translate([0, 10, 0])
    return b + f + ((o - i) - box(80, 20, 60).translate([0, 10.3, 0])).translate([0, -FRONT, 0])


def divider(cell):
    iw = cell - 2 * SLIDE - 2.4
    return box(iw - .5, 36, 1.6, 1)


RIBS = (39.0, 78.0)


@design("stacking-parts-drawers", view=dict(az=-62, el=22), bridges=90)
def drawers():
    full, half = W - 2 * SIDE, (W - 3 * SIDE) / 2
    parts = {"case-1-drawer": shell(), "case-2-drawers": shell(True),
             "drawer-wide": drawer(full, W - .6, RIBS), "drawer-half": drawer(half, W / 2 - .5, RIBS),
             "divider-wide": divider(full), "divider-half": divider(half)}
    L = dict(l for s in label_sets().values() for l in s)
    use = lambda m: m.rotate([90, 0, 0]).translate([0, D, 0])            # case as it stands on the bench, front at y = 0
    shown = []

    def tag(name, x, y, z):
        return [(c, m.rotate([90, 0, 0]).translate([x, y - FRONT + 2.42, z + 34.4 + LH / 2 + .1])) for c, m in zip(("white", "black"), L[name])]
    cx = (half + SIDE) / 2
    rows = [("1", ["Magnets"], 0), ("2", ["M4x12 button", "M4x20 socket"], 0), ("2", ["M3x8 socket", "M3x16 flat"], 58), ("1", ["Hex keys"], 0)]
    for r, (kind, tags, out) in enumerate(rows):
        z = r * PITCH
        shown.append(("charcoal", use(parts["case-1-drawer" if kind == "1" else "case-2-drawers"]).translate([0, 0, z])))
        for i, t in enumerate(tags):
            x = 0 if kind == "1" else (-cx, cx)[i]
            o = out if i == 0 else 0
            dr = parts["drawer-wide" if kind == "1" else "drawer-half"].translate([x, -o, z + FLOOR])
            shown.append(("orange", dr))
            shown += tag(t, x, -o, z + FLOOR)
            if o:
                for y in RIBS:
                    shown.append(("orange", parts["divider-half"].rotate([90, 0, 0]).translate([x, y - o + .8, z + FLOOR + 1.3 + 18])))
    return parts, shown


# --- gauge card ------------------------------------------------------------
SIZES = [2, 2.5, 3, 4, 5, 6]
KEY = {2: 1.5, 2.5: 2, 3: 2.5, 4: 3, 5: 4, 6: 5}               # ISO 4762 socket head screws
TAP = {2: 1.6, 2.5: 2.05, 3: 2.5, 4: 3.3, 5: 4.2, 6: 5}        # coarse thread
CLEAR = {2: 2.4, 2.5: 2.9, 3: 3.4, 4: 4.5, 5: 5.5, 6: 6.6}     # ISO 273 medium
PASS = {2: 2.25, 2.5: 2.75, 3: 3.3, 4: 4.3, 5: 5.3, 6: 6.3}


@design("screw-gauge-card", view=dict(az=-78, el=56))
def gauge():
    CW, CH, T = 85.6, 54.0, 1.6
    col = {d: x for d, x in zip(SIZES, (-23.6, -12.6, -1.2, 10.4, 22.6, 35.4))}
    card, ink = rect(CW, CH, 3), CrossSection()
    edge = -CW / 2
    for mm in range(0, 81):                                      # zero is the card's own edge: hook the screw head over it
        tall = 4.2 if mm % 10 == 0 else 3.1 if mm % 5 == 0 else 2.0
        if mm:
            ink += CrossSection.square([.32, tall]).translate([edge + mm - .16, CH / 2 - .5 - tall])
        if mm and mm % 10 == 0:
            ink += text(str(mm), 2.1).translate([edge + mm, CH / 2 - 6.5])
    y = dict(head=14.6, hole=8.2, nut=-2.6, key=-12.0, tap=-17.2, clear=-22.4)
    for d, x in col.items():
        ink += text(f"M{num(d)}", 3.0).translate([x, y["head"]])
        card -= circle(PASS[d] / 2).translate([x, y["hole"]])
        card -= hexagon(NUT[d] + .25).translate([x, y["nut"]])
        for row, tab in (("key", KEY), ("tap", TAP), ("clear", CLEAR)):
            ink += text(num(tab[d]), 2.3).translate([x, y[row]])
    for row, w in (("hole", "SCREW"), ("nut", "NUT"), ("key", "KEY"), ("tap", "TAP"), ("clear", "CLEAR")):
        t = text(w, 1.9)
        ink += t.translate([edge + 3 - t.bounds()[0], y[row]])
    for v in (-9.4, -14.6, -19.8):
        ink += rect(CW - 6, .3).translate([0, v])
    a, b = ext(card, T), ext(ink, INK, T)
    props = [("grey", (ext(hexagon(8), 4) - cyl(2.2, 9, -1)).translate([col[5], y["nut"], .4]))]
    up = lambda m: m.translate([0, 0, 8])
    return {"screw-gauge-card": a + b}, [("white", up(a)), ("black", up(b))] + [(c, up(m)) for c, m in props], {"screw-gauge-card": [("white", a), ("black", b)]}
