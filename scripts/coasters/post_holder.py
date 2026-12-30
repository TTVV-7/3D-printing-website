"""python3 post_holder.py <out>: a holder posted on its own (West Coast), for MakerWorld (P1S with AMS) and Snapmaker Space (U1), with plate pictures."""
import subprocess, sys, types
src = open(__file__.replace("post_holder", "post")).read().split("C = [")[0]; ns = {}; exec(src, ns); B, Bambu = ns["B"], ns["Bambu"]
for site, P in (("snapmaker-U1", B.Presets()), ("bambu-P1S", Bambu())):
    raw, f = f"/tmp/coast/wch-{site}.3mf", B.OUT / f"west-coast-holder-{site}-0.4-nozzle.3mf"
    B.write(raw, "Holder: blue and white PLA, 0.4 nozzle", [("West Coast holder", B.holder("west-coast"))], [(P.BED / 2, P.BED / 2)], ["blue", "white"], P, {})
    subprocess.run([sys.executable, str(B.HERE / "previews.py"), raw, str(f)], check=True)
