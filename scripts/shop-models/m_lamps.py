"""Lanterns, all sized for an LED tea light or puck (never a flame)."""
import numpy as np

from lib import *
from scenery import *

C = "Lamps & lanterns"
LED = "Made for an LED tea light or puck light, never a real flame."


@model("lantern-forest", "Cedar forest lantern", C,
       "Dark firs in front of a glowing sky with a full moon behind them. " + LED,
       dict(trees="black", sky="warmwhite", moon="yellow"), view=dict(az=-90, el=12, light=.55, glow=dict(sky=.5, moon=.9)))
def forest():
    R, H = 45, 120
    W = TAU * R
    sleeve = cyl(R, H, n=192) - cyl(R - 1.0, H + 2, z=-1, n=192)
    rng = np.random.default_rng(4)
    cs = []
    x = -W / 2 + 13
    while x < W / 2 - 12:
        h = rng.uniform(48, 104)
        if abs(x) < 17: h = rng.uniform(40, 56)
        cs.append(conifer(h, h * rng.uniform(.27, .34), int(rng.integers(6, 9)), .1, x, 0))
        x += rng.uniform(9, 14.5)
    trees = wrap(ext(CrossSection.batch_boolean(cs, OpType.Add) ^ rect(W - 1, 2 * H), 1.7, -.6), R)
    f = ridge(W, 7, 11, 8, peaks=9)
    hills = wrap(ext(range_cs(f, -W / 2 + .3, W / 2 - .3, 0, 400, -W / 2), 1.7, -.6), R)
    moon = wrap(ext(circle(12.5, 64).translate([3, 84]), 1.7, -1.3), R)
    birds = []
    for bx, bz, s in ((-19, 90, 1), (-12, 97, .8), (-26, 99, .7)):
        w = [(-6, 1.4), (-3, 3.0), (0, .6), (3, 3.0), (6, 1.4), (3, 1.7), (0, -1.0), (-3, 1.7)]
        birds.append(poly([(bx + a * s, bz + b * s) for a, b in w]))
    birds = wrap(ext(CrossSection.batch_boolean(birds, OpType.Add), 1.7, -.6), R)
    ring = lambda z, h, r=1.7: cyl(R + r, h, z=z, n=192) - cyl(R - 1, h + 2, z=z - 1, n=192)
    top = ring(H - 4, 4) + revolve([[R - .5, H - 6.2], [R + 1.7, H - 4], [R - .5, H - 4]], 192)
    floor = cyl(R + 1.7, 3, n=192) - (cyl(23, 5, z=-1, n=96) - box(4, 60, 9, z=-3) - box(60, 4, 9, z=-3))
    seam = wrap(ext(conifer(98, 27, 8, .1, 0, 0), 1.7, -.6), R).rotate([0, 0, 180])
    dark = union([trees, hills, birds, top, ring(0, 6), floor, seam])
    glow = (sleeve + moon) - dark
    return [("trees", dark), ("sky", glow - moon), ("moon", glow ^ moon)]


@model("lantern-moon", "Crater moon lamp", C,
       "A pocket moon with real-looking seas and craters that show up when it's lit, on a three-legged walnut-brown stand. " + LED,
       dict(moon="warmwhite", stand="brown"), view=dict(az=-70, el=10, light=.6, glow=dict(moon=.42)))
def moon():
    R = 52
    nu, nv = 520, 260
    rng = np.random.default_rng(12)
    dirs = rng.normal(size=(150, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    rad = np.clip(rng.pareto(1.7, 150) * .05 + .045, .045, .2)
    ph = np.linspace(-np.pi / 2, np.pi / 2, nv)
    th = np.arange(nu) * TAU / nu
    waves = [(rng.normal(size=3) * k, rng.uniform(0, TAU), a) for k, a in ((1.4, .9), (2.0, .7), (3.6, .45), (7, .25), (13, .14))]
    def rr(p):
        D = np.stack([np.cos(p) * np.cos(th), np.cos(p) * np.sin(th), np.full(nu, np.sin(p))], 1)
        h = sum(a * np.sin(D @ k + o) for k, o, a in waves)
        for d, c in zip(dirs, rad):
            a = np.arccos(np.clip(D @ d, -1, 1)) / c
            h = h + np.where(a < 1.7, (np.where(a < 1, -1 + a ** 2 * 1.45, .45 * np.exp(-((a - 1) / .22) ** 2 * 1.0)) ) * min(2.2, 7 * c ** .8), 0)
        return R + h * .8
    V, F = [], []
    for p in ph[1:-1]:
        r = rr(p)
        V.append(np.c_[r * np.cos(p) * np.cos(th), r * np.cos(p) * np.sin(th), r * np.sin(p)])
    m = len(V)
    V = np.r_[np.concatenate(V), [[0, 0, -R], [0, 0, R]]]
    i = np.arange(nu); j = (i + 1) % nu
    for k in range(m - 1):
        a, b = k * nu, (k + 1) * nu
        F += [np.c_[a + i, a + j, b + j], np.c_[a + i, b + j, b + i]]
    F += [np.c_[np.full(nu, m * nu), j, i], np.c_[np.full(nu, m * nu + 1), (m - 1) * nu + i, (m - 1) * nu + j]]
    ball_ = to_manifold(V, np.concatenate(F))
    cut = -math.sqrt(R * R - 36 ** 2)
    lamp = (ball_ - Manifold.sphere(R - 3.6, 160)).trim_by_plane([0, 0, 1], cut) 
    lamp = max(lamp.decompose(), key=lambda q: q.volume())
    z0 = lamp.bounding_box()[2]
    # Stand: a ring the moon nests in, on three splayed legs.
    ring = revolve([[25, 20], [38, 20], [43.5, 31], [41, 31], [37, 23.4], [25, 23.4]], 128)
    leg = hull(cyl(4.4, 1, z=0, n=40).translate([47, 0, 0]), cyl(4.4, .1, z=22, n=40).translate([34.6, 0, 0]))
    puck = cyl(25.5, 2.4, z=20, n=96) - union([cyl(2, 9, z=17, n=20).translate([15 * math.cos(a), 15 * math.sin(a), 0]) for a in np.arange(6) * TAU / 6])
    stand = spin(leg, 3) + ring + puck
    lampz = lamp.translate([0, 0, 24 - z0])
    stand2 = stand - (Manifold.sphere(R + 1.4, 128).translate([0, 0, 24 - z0])) .trim_by_plane([0, 0, 1], 23.4)
    stand2 = max(stand2.decompose(), key=lambda q: q.volume())
    printed = [("moon", lamp.translate([0, 0, -z0])), ("stand", flat(stand2.rotate([180, 0, 0]).translate([122, 0, 60]), 60 - stand2.bounding_box()[5]))]
    return printed, [("moon", lampz - stand2), ("stand", stand2)]


@model("lantern-origami", "Origami pleat lamp", C,
       "Crisp folded-paper pleats that twist one way and then back. Lights up a bedside table softly. " + LED,
       dict(shade="warmwhite", base="terracotta"), view=dict(az=-62, el=14, light=.7, glow=dict(shade=.36)))
def origami():
    H, n = 150, 20
    def shell(inset):
        def f(t, z):
            u = np.clip(z / H, 0, 1)
            tw = (.5 - abs(u - .5)) * 1.15
            a = t * n / TAU
            tri = np.abs((a % 1) - .5) * 4 - 1
            r = 37 + 17 * math.sin(np.pi * (u * .86 + .1)) + 5.2 * tri - inset
            return r * np.cos(t + tw), r * np.sin(t + tw)
        return f
    nu = n * 16
    shade = surface(shell(0), nu, np.linspace(0, H, 91)) - surface(shell(1.5), nu, np.linspace(-1, H + 1, 91))
    base = revolve([[0, 0], [44, 0], [46, 2], [46, 9], [44, 11], [31.0, 11], [31.0, 16], [28.6, 16], [28.6, 3], [0, 3]], 160)
    base = base - box(9, 60, 5, z=4).translate([0, 40, 0])
    printed = [("shade", shade), ("base", base.translate([118, 0, 0]))]
    return printed, [("shade", shade.translate([0, 0, 11.05])), ("base", base)]
