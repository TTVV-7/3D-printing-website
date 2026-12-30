"""python3 export.py <out.3mf>: the print file for a Snapmaker U1 with four 0.4 nozzles (uses the coasters' 3MF writer)."""
import sys, json, zipfile; sys.path.insert(0, "/mnt/project-files/coasters/source")
PATH = sys.argv.pop(1); import build as K, model
from pathlib import Path
K.COLOURS |= {"beige": "#D3BE9C", "teal": "#3FA9A0", "gold": "#E0A92E"}
P = model.build(); order = [("beige", "stone"), ("teal", "copper"), ("black", "black"), ("gold", "gold")]
S = K.Presets(); print("bed temp in Snapmaker's preset", S.settings(["black"], {}).get("textured_plate_temp"))
extra = {"textured_plate_temp": ["65"] * 4, "textured_plate_temp_initial_layer": ["65"] * 4, "sparse_infill_density": "10%", "enable_support": "0", "brim_type": "no_brim"}
K.write(Path(PATH), "Hotel Vancouver, 1:800 | T1 beige, T2 teal, T3 black, T4 gold | PLA, 0.4 nozzle, 0.2 mm", [("Hotel Vancouver 1:800", [(c, P[n]) for c, n in order])], [(112, 95)], [c for c, _ in order], S, extra)
z = zipfile.ZipFile(PATH); j = json.loads(z.read("Metadata/project_settings.config")); print({k: j.get(k) for k in ("textured_plate_temp", "layer_height", "nozzle_diameter", "filament_colour", "wipe_tower_x", "enable_prime_tower", "sparse_infill_density", "printer_settings_id", "prime_tower_width")})
