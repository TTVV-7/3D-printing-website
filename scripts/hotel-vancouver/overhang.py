"""Finds spots that hang out more than `reach` mm past the layer below."""
import model; from manifold3d import JoinType
P = model.build(); w = model.U(list(P.values())); prev = None; z = .1
while z < 143:
    c = w.slice(z)
    if prev is not None:
        o = c - prev.offset(.45, JoinType.Round, 2, 16)
        for q in o.decompose():
            b = q.bounds()
            if q.area() > .5: print(f"z {z:.1f} area {q.area():.2f} at x {b[0]:.1f}..{b[2]:.1f} y {b[1]:.1f}..{b[3]:.1f} | metres z {(z-4)*.8:.1f} x {b[0]*.8:.1f}..{b[2]*.8:.1f} y {b[1]*.8:.1f}..{b[3]*.8:.1f}")
    prev = c; z += .2
