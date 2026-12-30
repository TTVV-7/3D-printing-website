"""python3 catalog.py <World Drive checkout> <pictures> <checks.json>: writes the website's catalog and its pictures.

checks.json comes from check.py (colours, size and weight of every piece's print file).
"""
import json, sys
from pathlib import Path
from PIL import Image
import worlds

HERE = Path(__file__).parent; SITE = HERE / "../.."
FREE = ("CC Attribution", "CC BY 4.0", "CC0")
ORDER = ["Planets & moons", "Rides", "Work machines", "Landers & rovers", "Vancouver", "World landmarks", "Moon base & Mars colony", "Animals", "Planes & boats", "Pets", "Coasters"]


def credits(repo):
    """Capture source -> {title, author, url} for the models that other people made."""
    who = {}
    for c in json.loads((repo / "drive/public/cars/cars.json").read_text()): who["car", c["id"]] = c["source"]
    lib = {l["file"].split("/")[-1]: l for l in json.loads((repo / "public/library/library.json").read_text())}
    wild = json.loads((repo / "drive/public/cities/kit/wild/wild.json").read_text())
    assert "CC BY 4.0" in wild["licence"]
    animals = {m["id"]: {"title": m["name"], "author": m["author"], "url": m["url"], "license": "CC BY 4.0"} for m in wild["models"]}
    def of(c):
        f = c["from"]
        if f == "car": return who["car", c["id"]]
        if f.startswith("/library/"):
            l = lib[f.split("/")[-1]]; return None if l.get("own") or not l.get("source") else l["source"]
        if "/wild/" in f: return animals[Path(f).stem]
        if f.endswith("colony-hq.glb"): return {"title": "Habitat Lander Pod", "author": "jmleach1987", "url": "https://sketchfab.com/3d-models/habitat-lander-pod-9a55af34f7654097bd72f0642d83ccce", "license": "CC Attribution"}
    return of


if __name__ == "__main__":
    repo, pics, checks = map(Path, sys.argv[1:]); of = credits(repo); worlds.start(repo)
    made = {r["id"]: r for r in json.loads(checks.read_text())}
    rows, out = [], SITE / "public/magnets"; out.mkdir(exist_ok=True)
    pieces = [(i["id"], i["name"], i["collection"], of(i["capture"])) for i in json.loads((HERE / "items.json").read_text())]
    pieces += [(i, worlds.name(i), "Coasters" if i.endswith("-coaster") else "Planets & moons", {"title": "planet pictures", "author": "Solar System Scope", "url": "https://www.solarsystemscope.com/textures/", "license": "CC BY 4.0"} if i.removesuffix("-coaster") in ("jupiter", "neptune") else None) for i in worlds.IDS]
    for id, name, coll, src in pieces:
        if src: assert src["license"].startswith(FREE), (id, src["license"])
        r = made[id]; assert not r.get("error") and not r["bad"], r
        im = Image.open(pics / f"{id}.png").convert("RGB"); k = 440 / max(im.size)
        im = im.resize([round(s * k) for s in im.size], Image.LANCZOS); im.save(out / f"{id}.webp", quality=80, method=6)
        rows.append({"id": id, "name": name, "in": ORDER.index(coll), "colours": r["colours"], "size": r["size"], "w": im.width, "h": im.height} | ({"by": [src["title"], src["author"], src["url"]]} if src else {}))
    rows.sort(key=lambda r: r["in"])
    for f in out.glob("*.webp"):
        if f.stem not in {r["id"] for r in rows}: f.unlink()
    dst = SITE / "src/magnets/catalog.json"; dst.parent.mkdir(exist_ok=True)
    dst.write_text('{"collections":' + json.dumps(ORDER) + ',\n"pieces":[\n' + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]}\n")
    print(len(rows), sum(f.stat().st_size for f in out.glob("*.webp")) // 1024, "KB")
