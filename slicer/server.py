"""The slicer behind the quote form's firm price (see slicer/README.md).

POST /slice?type=stl|3mf&quality=standard&material=PLA&scale=1, the model as
the body, answers with what one print of it takes:

  { "ok": true, "grams": 41.1, "hours": 1.09, "plates": 1, "colours": 1, "supportGrams": 0.4, "sha256": "..." }
  { "ok": false, "reason": "too-big", "sha256": "..." }

The hash is of the bytes received, so the Worker can remember the answer.

It runs OrcaSlicer from the command line with the shop's Snapmaker U1 settings
(slicer/profiles/). Nothing is kept: each file lives in its own temporary
folder, deleted when the answer goes out.
"""
import hashlib
import json
import os
import re
import resource
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import time
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import parse_qs, urlsplit
from xml.etree import ElementTree
from xml.parsers import expat
from xml.sax.saxutils import quoteattr

ORCA = os.environ.get("ORCA", "/opt/orcaslicer/bin/orca-slicer")
PROFILES = Path(__file__).parent / "profiles"
QUALITIES = ("draft", "standard", "fine", "extra-fine")
MATERIALS = ("PLA", "PETG", "TPU")
MAX_BYTES = 90 * 1024 * 1024
MAX_XML = 600 * 1024 * 1024  # a 3MF unzipped: a small zip can hold a huge file
MAX_TRIANGLES = 3_000_000
MAX_ITEMS = 60
MAX_COLOURS = 4  # the U1 has four toolheads
TIMEOUT = int(os.environ.get("SLICE_TIMEOUT", "120"))
UNIT_MM = {"micron": 0.001, "millimeter": 1, "centimeter": 10, "inch": 25.4, "foot": 304.8, "meter": 1000}

# One slice at a time: the container has one CPU.
busy = Lock()


class Refused(Exception):
    """A file that can't be priced, with a reason the site knows."""


# --- Reading a 3MF ----------------------------------------------------------
# A customer's project file also carries their own printer, infill and speeds,
# which mustn't set the price. A one-colour file becomes one STL per item on
# its plates; a multi-colour one is copied with only its shapes and which
# colour goes where. This follows the same rules as parse3mf in
# src/lib/meshEstimate.js, so both see one model.

def local(name):
    return name.rsplit(":", 1)[-1]


def read_model(data):
    """{unit, objects: {id: (vertices, triangles, components)}, items, paint, materials}"""
    out = {"unit": 1, "objects": {}, "items": [], "paint": set(), "materials": set()}
    state = {"obj": None, "n": 0}

    def start(tag, a):
        tag = local(tag)
        if tag == "vertex":
            state["obj"][0].append((float(a["x"]), float(a["y"]), float(a["z"])))
        elif tag == "triangle":
            state["n"] += 1
            if state["n"] > MAX_TRIANGLES:
                raise Refused("too-detailed")
            state["obj"][1].append((int(a["v1"]), int(a["v2"]), int(a["v3"])))
            if len(a) > 3:
                for k, v in a.items():
                    if local(k) in ("paint_color", "mmu_segmentation"):
                        out["paint"].add(v)
                if "p1" in a:
                    out["materials"].add((a.get("pid"), a["p1"]))
        elif tag == "object":
            state["obj"] = out["objects"][a["id"]] = ([], [], [])
        elif tag == "component":
            path = next((v for k, v in a.items() if local(k) == "path"), None)
            state["obj"][2].append((path, a["objectid"], a.get("transform")))
        elif tag == "item":
            if a.get("printable") != "0":
                path = next((v for k, v in a.items() if local(k) == "path"), None)
                out["items"].append((path, a["objectid"], a.get("transform")))
        elif tag == "model":
            out["unit"] = UNIT_MM.get(a.get("unit", "millimeter"), 1)

    p = expat.ParserCreate()
    p.StartElementHandler = start
    # No entity tricks: a 3MF has no use for a DTD.
    def no_dtd(*_):
        raise Refused("unreadable")
    p.StartDoctypeDeclHandler = no_dtd
    p.Parse(data, True)
    return out


IDENTITY = (1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0)


def matrix(text):
    v = [float(n) for n in text.split()] if text else []
    return tuple(v) if len(v) == 12 else IDENTITY


def times(a, b):
    """a then b, as 3MF writes them (row vectors, 4x3)."""
    rows = []
    for r in range(4):
        x, y, z = a[r * 3 : r * 3 + 3]
        t = 1 if r == 3 else 0
        rows += [x * b[c] + y * b[3 + c] + z * b[6 + c] + t * b[9 + c] for c in range(3)]
    return tuple(rows)


def painted(code):
    """The filaments in one triangle's paint_color: a tree of splits, written
    as hex digits from the last back to the first (as OrcaSlicer reads it)."""
    found, digits = set(), [int(c, 16) for c in reversed(code)]
    i, left = 0, 1
    while left and i < len(digits):
        d = digits[i]
        i += 1
        left -= 1
        if d & 3:
            left += (d & 3) + 1  # split into this many more
            continue
        state = d >> 2
        if state == 3:
            state = 3 + (digits[i] if i < len(digits) else 0)
            i += 1
        if state:
            found.add(state)
    return found


def colours_of(z, models, root):
    """(filament numbers used, a cleaned model_settings.config) for a project
    that says which filament each part is printed in."""
    names = {n.lower(): n for n in z.namelist()}
    used, kept = set(), []
    wanted = {oid for _, oid, _ in models[root]["items"]}
    config = names.get("metadata/model_settings.config")
    if config:
        for obj in ElementTree.fromstring(z.read(config)).findall("object"):
            if obj.get("id") not in wanted:
                continue
            def read(node):
                return {m.get("key"): m.get("value") for m in node.findall("metadata")}
            own = int(read(obj).get("extruder") or 1) or 1
            parts = obj.findall("part")
            if not parts:
                used.add(own)
            kept.append(f'<object id={quoteattr(obj.get("id"))}><metadata key="extruder" value="{own}"/>')
            for part in parts:
                meta = read(part)
                n = int(meta.get("extruder") or 0) or own
                kind = part.get("subtype", "normal_part")
                if kind == "normal_part":
                    used.add(n)
                kept.append(f'<part id={quoteattr(part.get("id"))} subtype={quoteattr(kind)}><metadata key="extruder" value="{n}"/>')
                if meta.get("matrix"):
                    kept.append(f'<metadata key="matrix" value={quoteattr(meta["matrix"])}/>')
                kept.append("</part>")
            kept.append("</object>")
    elif "metadata/slic3r_pe_model.config" in names:
        # PrusaSlicer writes its parts another way: too rare to follow.
        text = z.read(names["metadata/slic3r_pe_model.config"]).decode("utf8", "replace")
        if len(set(re.findall(r'key="extruder" value="([1-9]\d*)"', text))) > 1:
            raise Refused("colours")
    for m in models.values():
        for code in m["paint"]:
            used |= painted(code)
        # Colours from CAD programs aren't tied to filaments at all.
        if not config and len(m["materials"]) > 1:
            raise Refused("colours")
    return used or {1}, '<?xml version="1.0" encoding="UTF-8"?>\n<config>' + "".join(kept) + "</config>"


def read_3mf(path, multi):
    """Triangle lists, one per printable item; or, for a multi-colour project,
    writes the cleaned copy to `multi` and returns None."""
    with zipfile.ZipFile(path) as z:
        infos = [i for i in z.infolist() if i.filename.lower().endswith(".model")]
        if not infos or sum(i.file_size for i in infos) > MAX_XML:
            raise Refused("too-detailed" if infos else "unreadable")
        models = {"/" + i.filename.lstrip("/"): read_model(z.read(i)) for i in infos}
        rels = next((z.read(n).decode("utf8", "replace") for n in z.namelist() if n.lower() == "_rels/.rels"), "")
    m = re.search(r'Target="([^"]+\.model)"', rels, re.I)
    root = "/" + m[1].lstrip("/") if m else next((p for p in models if p.lower() == "/3d/3dmodel.model"), None)
    if root not in models:
        raise Refused("unreadable")

    with zipfile.ZipFile(path) as z:
        used, config = colours_of(z, models, root)
        if len(used) > 1:
            if max(used) > MAX_COLOURS:
                raise Refused("colours")
            if len(models[root]["items"]) > MAX_ITEMS:
                raise Refused("too-many-parts")
            if sum(len(o[1]) for m in models.values() for o in m["objects"].values()) > MAX_TRIANGLES:
                raise Refused("too-detailed")
            with zipfile.ZipFile(multi, "w", zipfile.ZIP_DEFLATED, compresslevel=1) as out:
                for i in z.infolist():
                    if i.filename.lower().endswith((".model", ".rels")) or i.filename == "[Content_Types].xml":
                        with z.open(i) as src, out.open(i.filename, "w", force_zip64=True) as dst:
                            shutil.copyfileobj(src, dst)
                out.writestr("Metadata/model_settings.config", config)
            return None

    total = 0

    def emit(out, path, oid, mat, depth):
        nonlocal total
        model = models.get(path)
        obj = model and model["objects"].get(oid)
        if not obj or depth > 16:
            return
        verts, tris, comps = obj
        if tris:
            total += len(tris)
            if total > MAX_TRIANGLES:
                raise Refused("too-detailed")
            u = model["unit"]
            a, b, c, d, e, f, g, h, i, x, y, w = mat
            v = [(p * u * a + q * u * d + r * u * g + x, p * u * b + q * u * e + r * u * h + y, p * u * c + q * u * f + r * u * i + w) for p, q, r in verts]
            flip = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) < 0
            n = len(v)
            for t in tris:
                if max(t) < n:
                    out.append((v[t[0]], v[t[2]], v[t[1]]) if flip else (v[t[0]], v[t[1]], v[t[2]]))
        for cpath, cid, ct in comps:
            emit(out, cpath or path, cid, times(matrix(ct), mat), depth + 1)

    items = []
    for ipath, oid, t in models[root]["items"]:
        out = []
        emit(out, ipath or root, oid, matrix(t), 0)
        if out:
            items.append(out)
        if len(items) > MAX_ITEMS:
            raise Refused("too-many-parts")
    if not items:
        raise Refused("unreadable")
    return items


def write_stl(path, tris):
    pack = struct.Struct("<12fH").pack
    with open(path, "wb") as f:
        f.write(b"\0" * 80 + struct.pack("<I", len(tris)))
        f.writelines(pack(0, 0, 0, *a, *b, *c, 0) for a, b, c in tris)


# --- Slicing ----------------------------------------------------------------

def multi_settings(work, quality, material):
    """The same settings with four filaments, told apart by name and colour, and
    the prime tower that cleans each nozzle between colours."""
    process = json.loads((PROFILES / f"process-{quality}.json").read_text())
    (work / "process.json").write_text(json.dumps({**process, "enable_prime_tower": "1"}))
    filament = json.loads((PROFILES / f"filament-{material}.json").read_text())
    paths = []
    for n, colour in enumerate(("#FF0000", "#00FF00", "#0000FF", "#FFFF00"), 1):
        paths.append(work / f"filament-{n}.json")
        paths[-1].write_text(json.dumps({**filament, "name": f"Colour {n}", "filament_settings_id": [f"Colour {n}"], "filament_colour": [colour]}))
    return work / "process.json", ";".join(map(str, paths))


def orca(work, files, quality, material, scale, multi=False):
    out = work / "out"
    out.mkdir()
    process, filaments = PROFILES / f"process-{quality}.json", f"{PROFILES}/filament-{material}.json"
    # Turning a model over can change every layer's colours, so a multi-colour
    # one stays the way up it was made.
    placing = ["--orient", "1", "--arrange", "1"]
    if multi:
        process, filaments = multi_settings(work, quality, material)
        placing = ["--orient", "0", "--arrange", "1", "--allow-rotations", "--allow-multicolor-oneplate", "--allow-newer-file"]
    cmd = [
        ORCA, "--debug", "1",
        "--load-settings", f"{PROFILES}/machine.json;{process}",
        "--load-filaments", filaments,
        *(["--scale", str(scale)] if scale != 1 else []),
        *placing, "--slice", "0",
        "--export-statistics", "--outputdir", str(out), *map(str, files),
    ]
    log = open(work / "log", "wb")
    proc = subprocess.Popen(cmd, stdout=log, stderr=log, cwd=work, start_new_session=True, env={**os.environ, "HOME": str(work), "LC_ALL": "C"})
    try:
        code = proc.wait(TIMEOUT)
    except subprocess.TimeoutExpired:
        os.killpg(proc.pid, signal.SIGKILL)
        proc.wait()
        raise Refused("too-slow")
    finally:
        log.close()
    stats = [json.loads(p.read_text())["summary"] for p in sorted(out.glob("plate_*.statistics.json"))]
    if code or not stats:
        text = (work / "log").read_text(errors="replace")[-2000:]
        print("slicer failed", code, text.replace("\n", " | "), file=sys.stderr, flush=True)
        big = re.search(r"exceed|outside|too (large|big)|no object is fully inside|can not be arranged|out of", text, re.I)
        raise Refused("too-big" if big else "wont-slice")
    fils = [f for s in stats for f in s["filaments"]]
    colours = len({f["id"] for f in fils if f["weight"] > 0})
    if multi and colours < 2:
        raise Refused("colours")  # the slicer didn't see them
    return {
        "colours": colours,
        "grams": round(sum(s["weight"] for s in stats), 2),
        "hours": round(sum(s["time"] for s in stats) / 3600, 3),
        "plates": len(stats),
        "supportGrams": round(sum(f.get("support", {}).get("weight", 0) for f in fils), 2),
    }


def price_file(kind, body, quality, material, scale):
    work = Path(tempfile.mkdtemp(prefix="slice-"))
    try:
        src = work / f"model.{kind}"
        src.write_bytes(body)
        if kind == "3mf":
            files, multi = [], work / "colours.3mf"
            items = read_3mf(src, multi)
            if items is None:
                return orca(work, [multi], quality, material, scale, multi=True)
            for n, tris in enumerate(items):
                files.append(work / f"part-{n + 1}.stl")
                write_stl(files[-1], tris)
        else:
            files = [src]
        return orca(work, files, quality, material, scale)
    except (zipfile.BadZipFile, expat.ExpatError, ElementTree.ParseError, KeyError, ValueError, TypeError, IndexError):
        raise Refused("unreadable")
    finally:
        shutil.rmtree(work, ignore_errors=True)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def answer(self, status, obj):
        data = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.answer(200, {"ok": True})

    def do_POST(self):
        size = int(self.headers.get("content-length") or 0)
        if not 0 < size <= MAX_BYTES:
            self.close_connection = True
            return self.answer(413, {"ok": False, "reason": "file-size"})
        body = self.rfile.read(size)
        url = urlsplit(self.path)
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        kind, quality, material = q.get("type"), q.get("quality", "standard"), q.get("material", "PLA")
        try:
            scale = float(q.get("scale", 1))
        except ValueError:
            scale = 0
        if url.path != "/slice" or kind not in ("stl", "3mf") or quality not in QUALITIES or material not in MATERIALS or not 0 < scale <= 100:
            return self.answer(400, {"ok": False, "reason": "bad-request"})
        with busy:
            started = time.monotonic()
            try:
                result = {"ok": True, **price_file(kind, body, quality, material, scale)}
            except Refused as r:
                result = {"ok": False, "reason": str(r)}
            except Exception as e:  # noqa: BLE001 - answer something, whatever broke
                print("slice error", repr(e), file=sys.stderr, flush=True)
                result = {"ok": False, "reason": "wont-slice"}
            result["seconds"] = round(time.monotonic() - started, 2)
        result["sha256"] = hashlib.sha256(body).hexdigest()
        # The most memory any slice (or this server) has used so far.
        result["peakMb"] = max(resource.getrusage(w).ru_maxrss for w in (resource.RUSAGE_CHILDREN, resource.RUSAGE_SELF)) // 1024
        self.answer(200, result)

    def log_message(self, *_):
        pass  # no file names or addresses in the logs


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8080"))), Handler).serve_forever()
