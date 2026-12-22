"""Little locals: chunky West Coast animals, about 70 mm tall."""
import numpy as np

from lib import *

C = "Little locals"
S70 = "Prints in one piece with the colours built in, nothing painted."


def finish(body, regions, lo, hi, res=0.6, extra=(), z=0.0):
    """Mesh a body, cut it flat on the bed and split it into colours."""
    T = max(flat(mesh(body, lo, hi, res), z).decompose(), key=lambda m: m.volume())
    rest, parts = paint(T, [(s, mesh(r, lo, hi, res).translate([0, 0, -z])) for s, r in regions])
    return [("body", rest), *parts, *extra]


def eyes(x, y, z, r):
    return ell(x, y, z, r, r, r * 1.12).mirror()


def fur(sdf, amp=0.5, fx=1.1, fz=0.35, seed=0):
    """Soft vertical tufts pressed into the surface."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 6.28, 6)
    def f(P):
        a = np.arctan2(P[:, 1], P[:, 0]) * 14
        n = np.sin(a * fx + ph[0] + 1.3 * np.sin(P[:, 2] * fz + ph[1])) * np.sin(P[:, 2] * fz * 1.7 + ph[2] + 2 * np.sin(a * .37 + ph[3]))
        return sdf(P) - amp * n
    return S(f)


@model("local-black-bear", "Black bear", C,
       "A sitting black bear with a tan muzzle and a sockeye in its paws. " + S70,
       dict(body="black", muzzle="tan", fish="red", head="green"), view=dict(az=-62, el=16, light=1.5))
def bear():
    b = ell(0, 3, 21, 21, 19, 24).blend(ell(0, 0, 36, 15, 14, 14), 8)
    head = ell(0, -4, 55, 16.5, 15, 14.5).blend(ell(0, -17, 51, 7.5, 8, 6.2), 4)
    ears = ell(12.5, -1, 67, 5.4, 3.6, 5.4).mirror().carve(ell(12.8, -4.6, 67.4, 3.2, 2.4, 3.2).mirror(), 1)
    legs = cone((13, 0, 9), (17, -20, 7.5), 9.5, 7.5).mirror()
    feet = ell(17.5, -25, 9, 7, 4.5, 8.5).mirror()
    arms = path([(15, -4, 38), (18, -13, 29), (8, -20, 26)], [6.5, 6, 5.4], 2).mirror()
    body = b.blend(head, 5).blend(ears, 1.5).blend(legs, 4).blend(feet, 2).blend(arms, 2.5).blend(ell(0, 22, 12, 5, 5, 5), 3)
    fish = ell(1, -24, 27, 17, 4, 5.6).blend(ell(19, -24, 27, 3.2, 2, 7), 2.5).blend(cone((0, -24, 31), (4, -24, 34), 2, 1.2), 2)
    fish = fish.carve(ell(23, -24, 27, 2.2, 4, 3), 1)
    eye = eyes(6.6, -17.2, 58, 1.9)
    nose = ell(0, -24.6, 53.6, 3.4, 2.2, 2.5)
    body = body | fish | eye | nose
    pads = ell(17.5, -29.5, 7.5, 3.6, 2, 3.6).mirror() | ell(13.6, -29.3, 13.5, 1.4, 2, 1.4).mirror() | ell(17.5, -29.6, 14.6, 1.4, 2, 1.4).mirror() | ell(21.3, -29.2, 13.5, 1.4, 2, 1.4).mirror()
    muz = ell(0, -21.5, 50.3, 8.6, 9, 6.8) - nose.grow(.05) - ell(0, -30, 47, 5, 4, .5)
    chest = ell(0, -15, 41, 8, 6, 4.5) - ell(0, -14, 46.5, 9, 9, 5)
    F = fish.grow(.05)
    salmon_head = F & half(0, -8.5)
    return finish(body, [("body", eye | nose), ("head", salmon_head), ("fish", F),
                         ("muzzle", (muz | pads | chest) - F)], (-30, -34, 0), (30, 30, 74))


@model("local-beaver", "Beaver", C,
       "A stout little beaver with big orange teeth, a cross-hatched tail and a birch log. " + S70,
       dict(body="brown", dark="black", log="cream", teeth="orange"), view=dict(az=-52, el=18))
def beaver():
    b = ell(0, 3, 20, 20, 19, 23).blend(ell(0, -1, 40, 14.5, 14, 15), 9)
    cheeks = ell(5.5, -14, 45, 6.2, 6, 5.4).mirror(1.5)
    ears = ell(12.4, 0, 55, 3.6, 2.8, 3.8).mirror()
    feet = ell(11, -19, 4, 6.5, 9, 4.6, rz=12).mirror()
    arms = path([(14, -6, 32), (15, -15, 25), (9, -20, 22)], [5, 4.6, 4.2], 2).mirror()
    body = b.blend(cheeks, 4).blend(ears, 2).blend(feet, 3).blend(arms, 2)
    tail = rbox(0, 33, 3.6, 10.5, 19, 3.6, 3.4).blend(ell(0, 40, 3.4, 13, 13, 3.4), 6)
    def hatch(P):
        u, v = (P[:, 0] + P[:, 1]) / 4.6, (P[:, 0] - P[:, 1]) / 4.6
        g = np.minimum(np.abs(u - np.round(u)), np.abs(v - np.round(v))) * 4.6 / 1.41
        return np.maximum(np.maximum(g - 0.45, 5.6 - P[:, 2]), 21 - P[:, 1])
    tail = tail - S(hatch)
    log = cone((-21, -22, 23), (21, -22, 23), 5.2, 5.2) & half(0, 21) & half(0, 21, -1)
    ring = (S(lambda P: np.abs(np.hypot(P[:, 1] + 22, P[:, 2] - 23) - 2.9) - .4) & S(lambda P: 20.4 - np.abs(P[:, 0])))
    eye = eyes(7, -13.2, 50.6, 1.9)
    nose = ell(0, -19.6, 48.6, 4, 2.6, 2.8)
    teeth = rbox(0, -18.2, 40, 2.5, 1.4, 2.9, .5) - rbox(0, -20.1, 39.5, .3, 1.2, 5, .1)
    mask = (log | tail | eye | nose | teeth)
    bark = [ell(-13, -26.8, 24, 2.4, 1.2, .8), ell(2, -27, 21, 3, 1.2, .8), ell(12, -26.6, 25, 2.2, 1.2, .8), ell(-4, -26.4, 26.4, 2, 1.4, .7)]
    marks = bark[0] | bark[1] | bark[2] | bark[3] | ring
    whole = (body | mask)
    return finish(whole, [("dark", eye | nose | tail.grow(.05) | (marks & log.grow(.05))), ("teeth", teeth), ("log", log.grow(.05) | (cheeks.grow(.6) & half(1, -14.5) & half(2, 47.5)) | ell(0, -15, 27, 0.1, .1, .1))],
                  (-25, -34, 0), (25, 56, 62))


@model("local-canada-goose", "Canada goose", C,
       "The boss of the seawall, mid-stare. Black neck, white chinstrap and layered wing feathers. " + S70,
       dict(body="brown", black="black", white="white", feather="tan"), view=dict(az=-38, el=14, light=1.25))
def goose():
    base = cone((0, 1, 1.5), (0, 3, 1.5), 15, 15) & half(2, 3)
    b = ell(0, 6, 28, 17, 27, 17, rx=-10).blend(ell(0, -11, 32, 12, 12, 13), 8)
    tail = ell(0, 33, 35, 9, 10, 4, rx=20)
    legs = cone((6, 2, 2), (6, 4, 18), 3.4, 4).mirror()
    toes = ell(6, -3, 2.6, 5, 8.5, 2.6).mirror()
    neck = path([(0, -15, 34), (0, -20, 46), (0, -17, 59), (0, -18, 68)], [9.5, 6.4, 5.4, 6], 3)
    head = ell(0, -21, 70, 6.8, 9.2, 6.6)
    beak = cone((0, -28, 69), (0, -36, 66.8), 3.9, 1.9)
    wing = None
    lines = None
    for i in range(4):
        w = ell(14.6 - i * .9, 9 + i * 5.2, 31.5 - i * .4 + i * 1.2, 4.6, 17 - i * 1.6, 11 - i * 1.6, rx=-14, rz=-4)
        shell = w.grow(-.0)
        wing = w if wing is None else wing | w
        edge = (S(lambda P, w=w: np.abs(w(P) + .45) - .75))
        if i:
            lines = edge if lines is None else lines | edge
    wing = wing.mirror()
    neckblack = (neck.blend(head, 3)).grow(.05) & half(2, -37.5, -1)
    strap = ell(5.2, -19.5, 67.6, 3.2, 4, 6.4, rx=20).mirror() | ell(0, -20, 63.2, 5.2, 4.4, 3.2)
    eye = eyes(5.5, -25, 72, 1.3)
    body = b.blend(tail, 5).blend(neck, 3).blend(head, 3) | wing | beak | legs | toes | base | eye
    def scallop(P):
        # Rows of scalloped feathers, then long flight feathers at the back.
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2] + .22 * P[:, 1]
        k = np.round((y + 2) / 5.4)
        u = (z / 5.2 + .5 * (k % 2))
        dz = (u - np.round(u)) * 5.2
        d1 = np.abs(y - (5.4 * k - 2) + dz * dz * .42 - 1.2) - .6
        d2 = np.abs((z / 3.4) % 1 - .5) * 3.4 - .55
        return np.where(y < 17, d1, d2)
    feathers = wing.grow(.1) & S(scallop) & S(lambda P: 11.5 - np.abs(P[:, 0]))
    belly = ell(0, 14, 17, 14, 26, 10) - wing.grow(.05)
    return finish(body, [("black", eye), ("white", eye.grow(.75)), ("black", (neckblack - strap) | beak.grow(.1) | legs.grow(.3) & half(2, 17) | toes.grow(.1) & half(2, -3.0, -1) | (tail.grow(.1) & half(1, -36, -1))),
                         ("white", strap | (tail.grow(.2) & S(lambda P: np.maximum(33.5 - P[:, 1], P[:, 1] - 36.2))) | (belly & half(2, -3.0, -1))), ("feather", feathers | (base & half(2, 3.0)))],
                  (-24, -40, 0), (24, 48, 80), .55)


@model("local-barred-owl", "Barred owl", C,
       "A round forest owl with feathered chest bars, a heart-shaped face and a cedar stump to sit on. " + S70,
       dict(body="brown", face="cream", dark="black", beak="yellow"), view=dict(az=-65, el=14))
def owl():
    def stump(P):
        a = np.arctan2(P[:, 1], P[:, 0])
        r = 17.5 + 1.1 * np.sin(9 * a) + .7 * np.sin(17 * a + P[:, 2] * .15) + 5 * np.clip(1 - P[:, 2] / 9, 0, 1) ** 2
        return np.maximum((np.hypot(P[:, 0], P[:, 1]) - r) * .8, P[:, 2] - 14)
    st = S(stump)
    b = ell(0, 1, 36, 18, 16.5, 23).blend(ell(0, -1, 57, 17.5, 15.5, 14), 8)
    wings = ell(15.5, 3, 35, 6, 13, 20, rx=8, ry=6).mirror()
    tail = rbox(0, 17, 20, 7, 3, 11, 2.4, rx=-14)
    disc = (ell(7, -11.5, 58.5, 9.2, 5.6, 9.6, rz=16)).mirror(1.2)
    socket = ell(7, -17.6, 58.8, 6, 2.6, 6.2, rz=16).mirror()
    eye = eyes(6.6, -14.9, 59, 3.6)
    beak = cone((0, -15.5, 57), (0, -18.8, 51.5), 2.7, .9)
    toes = None
    for x in (4.5, 7.5, 10.5):
        t = cone((x, -13, 14.6), (x * 1.02, -18.4, 13.2), 2, 1.5)
        toes = t if toes is None else toes | t
    toes = toes.mirror()
    body = (b.blend(disc, 1.5).carve(socket, 1) | wings).blend(tail, 3) | st | eye | beak | toes
    def bars(P):
        x, z = np.abs(P[:, 0]), P[:, 2]
        k = np.round((z - 20) / 6.2)
        off = (k % 2) * 3.6
        u = (x + off) / 7.2
        dx = (u - np.round(u)) * 7.2
        dz = z - (20 + 6.2 * k) + np.abs(dx) * .55
        return np.maximum.reduce([np.abs(dz) - .95, np.abs(dx) - 2.4, P[:, 1] + 8, z - 45, 16 - z])
    chest = ell(0, -10, 32, 13.4, 10, 17)
    wlines = S(lambda P: np.maximum(np.abs(((P[:, 2] + P[:, 1] * .5) / 7) % 1 - .5) * 7 - .75, 13.5 - np.abs(P[:, 0]))) & wings.grow(.1) & half(2, 46)
    st_top = S(lambda P: np.maximum(np.abs(np.hypot(P[:, 0], P[:, 1]) % 3.2 - 1.6) - .45, 13.2 - P[:, 2])) & st.grow(.1)
    return finish(body, [("dark", eye), ("beak", beak.grow(.05) | toes.grow(.05)),
                         ("face", ((disc.grow(.35) & half(1, -7)) - S(lambda P: np.abs(ell(7, -11.5, 58.5, 9.2, 5.6, 9.6, rz=16)(np.c_[np.abs(P[:, 0]), P[:, 1:]].astype(np.float32)) + 2.6) - .3)) | ((chest & half(1, -6)) - S(bars) - wings.grow(.1)) | wlines | st_top)],
                  (-26, -26, 0), (26, 26, 74))


@model("local-sasquatch", "Sasquatch", C,
       "Caught mid-stride, looking back at the camera, shaggy fur and all. Stands on a mossy forest floor. " + S70,
       dict(body="brown", skin="tan", moss="green", dark="black"), view=dict(az=-72, el=10))
def sasquatch():
    ground = (ell(0, 0, 0, 27, 17, 5) & half(2, 3.6)).blend(ell(18, 7, 3, 6, 5, 4), 2).blend(ell(-20, -5, 2.4, 5, 5, 3.4), 2)
    # Walking toward +x, head turned to the viewer (-y).
    legs = path([(1, -4, 33), (12, -5, 21), (13, -5, 7)], [9, 7.2, 5.6], 3).blend(ell(15.5, -5, 5.6, 8.4, 4.6, 3.6), 3)
    legs2 = path([(-1, 5, 33), (-7, 5, 20), (-15, 5, 9)], [9, 7.2, 5.6], 3).blend(ell(-13, 5, 6, 8.4, 4.6, 3.8, ry=14), 3)
    torso = path([(0, 0, 33), (1, 0, 46), (4, 0, 58)], [11.5, 13, 12.5], 4).blend(ell(4, 0, 60, 11, 17, 8), 5)
    armf = path([(4, -15, 60), (-6, -19, 46), (-2, -20, 32)], [6.6, 5.6, 4.8], 3).blend(ell(-1, -20, 28, 4.6, 4, 5.4), 2)
    armb = path([(4, 15, 60), (13, 18, 47), (23, 15, 37)], [6.6, 5.6, 4.8], 3).blend(ell(25, 14, 34, 4.6, 4, 5), 2)
    head = ell(8, -4, 74, 9.4, 9.4, 11).blend(ell(8, -1, 81, 6.4, 6.4, 6), 4)
    face = ell(8.5, -12, 73, 6, 3, 7.2)
    brow = cone((4.4, -12.6, 77.4), (12.6, -12.6, 77.4), 1.9, 1.9)
    nose = ell(8.5, -14.6, 73.4, 2.1, 1.8, 1.7)
    bod = legs.blend(legs2, 3).blend(torso, 4).blend(armf, 2.4).blend(armb, 3).blend(head, 3.5)
    def shag(P):
        d = bod(P)
        a = np.arctan2(P[:, 1], P[:, 0] - 3)
        q = a * 11 + .22 * P[:, 0] + .18 * P[:, 1]
        t = (P[:, 2] + 2.3 * np.sin(q * 1.0)) / 6.6
        s = 1 - (t % 1)                      # tufts hang down like shingles
        keep = np.clip((P[:, 2] - 9) / 6, 0, 1)
        return d - 1.15 * (s ** 1.5) * keep + .45
    furry = S(shag)
    facekeep = ell(8.5, -13.5, 73, 6.6, 5, 7.8)
    body = furry.carve(facekeep.grow(-.2), .6) | face | brow | nose | ground
    eye = (ell(5.9, -14.6, 75, 1.25, 1.2, 1.35) | ell(11.1, -14.6, 75, 1.25, 1.2, 1.35))
    mouth = ell(8.5, -15, 69.4, 3, 1.4, .5)
    body = body | eye
    skin = (face.grow(.05) | brow | nose) | (ell(-1, -20, 26, 5, 5, 4.4)) | ell(26, 14, 32, 5, 5, 4)
    return finish(body, [("dark", eye | mouth), ("moss", ground.grow(.02) & half(2, 7.6)), ("skin", skin)], (-30, -28, 0), (34, 26, 92), .6)


@model("local-raccoon", "Raccoon", C,
       "A masked bandit hugging a stolen doughnut, with a ringed tail wrapped round its feet. " + S70,
       dict(body="grey", dark="black", light="white", treat="pink"), view=dict(az=-60, el=18))
def raccoon():
    b = ell(0, 3, 20, 18.5, 17, 22).blend(ell(0, 0, 36, 13, 12.5, 12), 8)
    head = ell(0, -3, 53, 19, 14, 13.5).blend(ell(0, -15.5, 48.6, 6, 7, 5), 4)
    ears = cone((13, 0, 62), (15.5, 0, 69), 5.4, 2.6).mirror()
    earin = cone((13, -4.6, 62), (15.3, -3.6, 68), 3.4, 1.3).mirror()
    legs = ell(12.5, -12, 7.4, 7.6, 11, 7.4).mirror()
    feet = ell(13, -21.5, 5.5, 5, 4.4, 6).mirror()
    arms = path([(13, -4, 36), (15.5, -13, 29), (9, -19.5, 25)], [5.4, 5, 4.4], 2).mirror()
    tp = [(6, 17, 9), (20, 15, 9), (27, 3, 9), (26, -11, 9), (20, -21, 9)]
    tail = path(tp, [6, 7.6, 8.4, 8.2, 5], 3)
    dn = S(lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2] - 27) - 6.9, P[:, 1] + 23) - 3.9)
    icing = S(lambda P: np.maximum(np.hypot(np.hypot(P[:, 0], P[:, 2] - 27) - 6.9, P[:, 1] + 23) - 4.3, P[:, 1] + 23.6 + .7 * np.sin(5 * np.arctan2(P[:, 2] - 27, P[:, 0]))))
    eye = eyes(7.6, -15.4, 53.6, 2.3)
    nose = ell(0, -22.4, 50.4, 2.7, 2, 2.1)
    glint = ell(8.4, -17.5, 54.8, .8, .7, .8) | ell(-6.8, -17.5, 54.8, .8, .7, .8)
    body = b.blend(head, 5).blend(ears, 2).carve(earin, .8).blend(legs, 3).blend(feet, 2).blend(arms, 2) | tail | dn | icing | eye | nose
    mask = ell(8.6, -13, 52.6, 8.6, 8, 5, ry=20).mirror()
    def rings(P):
        a = np.arctan2(P[:, 1] - 0, P[:, 0] - 8)
        return (np.abs((a * 2.35 + .2) % 1 - .5) - .24) * 9
    trings = tail.grow(.05) & S(rings)
    brow = (ell(8.4, -13, 58.4, 9, 8, 3.6, ry=20).mirror() | ell(0, -18, 46.4, 6.8, 7.5, 4.6)) - ell(0, -10, 56, 2.2, 20, 12)
    belly = ell(0, -13, 24, 10, 6, 15)
    treat = (dn.grow(.05) | icing.grow(.05))
    return finish(body, [("light", glint), ("dark", eye | nose | (trings) | feet.grow(.05) & half(1, -15) | (ell(9, -20, 25, 5.6, 5, 4.6).mirror() - treat)),
                         ("treat", icing), ("light", dn.grow(.05)), ("dark", mask - half(2, 47.6)), ("light", brow | belly | earin.grow(.5))],
                  (-26, -32, 0), (38, 28, 74), .55)


@model("local-sea-otter", "Sea otter", C,
       "Floating on its back, cracking an urchin on its chest. Lies flat on a desk or a shelf. " + S70,
       dict(body="brown", face="cream", dark="black", urchin="purple"), view=dict(az=-20, el=46))
def otter():
    b = path([(0, -20, 14), (0, 2, 14), (0, 24, 10.5)], [12.5, 14.5, 9.5], 6)
    head = ell(0, -38, 17, 14.5, 13, 13.5)
    muz = ell(4, -38, 29, 5, 5.4, 4).mirror(1)
    ears = ell(13, -43, 17, 2.8, 2.8, 3.2).mirror()
    tail = path([(0, 28, 8), (4, 42, 6), (12, 52, 5)], [7.4, 5.8, 4], 3)
    feet = ell(9, 33, 15, 6, 9, 3.8, rx=38, rz=-12).mirror()
    arms = path([(12, -20, 20), (13, -13, 29), (6.5, -9.5, 33)], [5, 4.6, 4], 2).mirror()
    def spikes(P):
        q = P - np.array([0, -8, 36], np.float32)
        r = np.linalg.norm(q, axis=1) + 1e-6
        th, ph = np.arccos(np.clip(q[:, 2] / r, -1, 1)), np.arctan2(q[:, 1], q[:, 0])
        n = np.maximum(3, np.round(11 * np.sin(np.round(th / .36) * .36)))
        bump = np.cos(th / .36 * TAU) * .5 + .5
        bump *= np.cos(ph * n) * .5 + .5
        return (r - 6.4 - 1.9 * bump) * .7
    urchin = S(spikes)
    eye = eyes(7.8, -41.5, 27.6, 1.8)
    nose = ell(0, -39.6, 32.8, 3, 2.5, 1.7)
    body = b.blend(head, 6).blend(muz, 2).blend(ears, 1.5).blend(tail, 4).blend(feet, 2.4).blend(arms, 2) | urchin | eye | nose
    face = (ell(0, -37, 24, 13.4, 12, 9.5) & half(2, -19, -1) | muz.grow(.3)) - eye - nose
    smile = S(lambda P: np.maximum(np.abs(np.hypot(np.abs(P[:, 0]) - 2.6, P[:, 1] + 36.4) - 2.6) - .35, P[:, 1] * -1 - 36.2)) & half(2, -26, -1)
    toes = feet.grow(.05) & S(lambda P: 1.0 - np.abs((np.abs(P[:, 0]) - 5.5) % 3.4 - 1.7)) & half(1, -34, -1)
    return finish(body, [("dark", eye | nose | smile), ("urchin", urchin.grow(.05)), ("face", face)],
                  (-20, -54, 0), (22, 60, 50), .55, z=1.6)


@model("local-moose", "Moose", C,
       "A long-legged moose with wide palmate antlers and a very serious nose. " + S70,
       dict(body="brown", antler="tan", dark="charcoal", light="cream"), view=dict(az=-42, el=12))
def moose():
    b = ell(0, 6, 40, 13.5, 22, 14).blend(ell(0, -8, 45, 11.5, 11, 13.5), 7).blend(ell(0, -5, 55, 6, 9, 5), 6)
    neck = path([(0, -12, 47), (0, -22, 57)], [10, 8.4], 3)
    head = path([(0, -22, 61), (0, -33, 56), (0, -41, 50)], [8.4, 6.6, 7], 4).blend(ell(0, -43, 48.4, 7, 6.4, 6), 3)
    bell = cone((0, -26, 48), (0, -25, 41), 3.4, 1.6)
    ears = cone((8, -18, 65), (15, -15, 66.6), 3.2, 1.5).mirror()
    legs = path([(7, -9, 38), (8, -10, 20), (8, -10, 3)], [6.8, 4.9, 4.6], 2).mirror()
    legb = path([(7, 18, 38), (8, 22, 21), (8, 18, 3)], [8, 5, 4.6], 2).mirror()
    tail = ell(0, 28, 45, 2.6, 3, 4)
    palm = ell(23, -17, 79, 15, 3.1, 8.6, ry=-24).blend(ell(31, -17, 85, 9, 2.8, 7.6, ry=-30), 4)
    ant = path([(4, -21, 66), (10, -20, 70), (17, -18, 75)], [3.2, 3, 3], 1).blend(palm, 2.5)
    for x, z, dx, dz in [(13.5, 80, -2.5, 6.5), (19.5, 85, -1.5, 7), (26, 89.5, 0, 7), (33, 92, 2.4, 6.4), (38.5, 88, 5, 4), (36, 78.5, 5.4, -.4), (18, 72, 0, 0)]:
        if dx or dz:
            ant = ant.blend(cone((x, -17, z), (x + dx, -19, z + dz), 2.6, 1.2), 1.6)
    ant = ant.mirror()
    eye = eyes(6.7, -28, 62, 1.6)
    nost = ell(4.6, -48.3, 50, 1.4, 1.4, 1.7).mirror()
    body = b.blend(neck, 5).blend(head, 4).blend(bell, 2).blend(ears, 1.5).blend(legs, 3).blend(legb, 3).blend(tail, 2) | ant | eye
    # Feet stand on a small rounded slab so the thin legs print and stay put.
    slab = cone((0, -8, 1.4), (0, 16, 1.4), 15.5, 15.5) & half(2, 3)
    hoof = (legs | legb).grow(.4) & half(2, 8.5) & half(2, -3, -1)
    snout = (head.grow(.3) & half(1, -39.5)) - nost
    return finish(body | slab, [("dark", eye | nost | hoof), ("antler", ant.grow(.05) & half(2, -66, -1)), ("light", (slab & half(2, 3)) | snout | ell(15, -17, 66.2, 5, 1.4, 1.5).mirror())],
                  (-46, -54, 0), (46, 36, 101), .6)
