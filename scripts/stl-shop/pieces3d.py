"""Every sculpted four-colour piece by name, for render3d.py."""
from relief import RELIEF


def build(id): return RELIEF[id]["build"](), RELIEF[id]["pal"]
