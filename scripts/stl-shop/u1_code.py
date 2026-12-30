"""python u1_code.py <file.3mf | folder> ...: put Snapmaker Orca's own start, end and filament-change code into U1 project files, in place.

The U1 preset in the main OrcaSlicer repository uses settings that Snapmaker Orca 2.4.2 doesn't know, so its files stop there with
"machine_start_gcode Parsing error". The code comes from the profile inside the installed app (not in this repo; 0.4 mm nozzle only).
"""
import json, os, sys, zipfile
PROFILE = os.environ.get("U1_PROFILE", "/mnt/project-files/stl-shop/u1-profile/Snapmaker U1 (0.4 nozzle).json")
KEYS = ("machine_start_gcode", "machine_end_gcode", "change_filament_gcode")


def code():
    d = json.load(open(PROFILE)); return {k: d[k] for k in KEYS}


def fix(path):
    """True if the file is for the U1 with a 0.4 mm nozzle and was changed."""
    conf = "Metadata/project_settings.config"
    with zipfile.ZipFile(path) as z:
        if conf not in z.namelist(): return False
        s = json.loads(z.read(conf)); new = s | code()
        if s.get("printer_settings_id") != "Snapmaker U1 (0.4 nozzle)" or new == s: return False
        with zipfile.ZipFile(path + ".tmp", "w", zipfile.ZIP_DEFLATED) as o:
            for i in z.infolist(): o.writestr(i, json.dumps(new, indent=1) if i.filename == conf else z.read(i), zipfile.ZIP_DEFLATED)
    os.replace(path + ".tmp", path); return True


if __name__ == "__main__":
    for a in sys.argv[1:]:
        for f in [a] if os.path.isfile(a) else sorted(os.path.join(r, n) for r, _, ns in os.walk(a) for n in ns if n.endswith(".3mf")):
            print("fixed  " if fix(f) else "as it was", f)
