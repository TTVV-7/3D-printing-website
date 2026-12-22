"""The shop's list of ready-to-print models:

    python scripts/shop-models/catalog.py <build.py out dir> <pictures dir>

Writes src/models/ready.js from build.py's sizes and prices, and the card
pictures (public/models/ready/<id>.webp) from render.py's PNGs. Run web.mjs
first: the list has each 3D file's size in it.
"""
import json, os, sys
import numpy as np
from pathlib import Path
from PIL import Image

out, pics = Path(sys.argv[1]), Path(sys.argv[2])
root = Path(__file__).resolve().parents[2]
pub = root / "public/models/ready"
palette = json.loads((Path(__file__).parent / "palette.json").read_text())

FILAMENTS = dict(black="Black", white="White", grey="Grey", charcoal="Charcoal", red="Red", orange="Orange", yellow="Yellow", green="Green",
                 forest="Forest green", sage="Sage", teal="Teal", sky="Sky blue", blue="Blue", navy="Navy", purple="Purple", pink="Pink",
                 terracotta="Terracotta", brown="Brown", tan="Tan", cream="Cream", warmwhite="Warm white")

# Shop order. The line under each heading.
COLLECTIONS = {
    "Little locals": "Palm-sized West Coast animals, printed in colour in one piece. Nothing painted.",
    "Flexi animals": "Fidgets that print already jointed.",
    "Planters & vases": "For windowsills, desks and shelves.",
    "Lamps & lanterns": "Made for LED tea lights and puck lights, never a real flame.",
    "Desk": "Stands, pots and holders for the place you work.",
    "Home": "For walls, shelves, sinks and gardens.",
    "Games & gifts": "To play with, hang up or give away.",
}

# id: (what people search for, colour part labels)
WORDS = {
    "local-black-bear": ("Black bear figurine", dict(body="Bear", muzzle="Muzzle", fish="Salmon", head="Salmon head")),
    "local-beaver": ("Beaver figurine", dict(body="Beaver", dark="Tail and nose", log="Birch log", teeth="Teeth")),
    "local-canada-goose": ("Canada goose figurine", dict(body="Body", black="Neck", white="Chinstrap", feather="Feathers")),
    "local-barred-owl": ("Barred owl figurine", dict(body="Feathers", face="Face", dark="Eyes", beak="Beak")),
    "local-sasquatch": ("Sasquatch figurine", dict(body="Fur", skin="Face", moss="Moss", dark="Eyes")),
    "local-raccoon": ("Raccoon figurine", dict(body="Fur", dark="Mask and rings", light="Light fur", treat="Doughnut")),
    "local-sea-otter": ("Sea otter figurine", dict(body="Fur", face="Face", dark="Nose and eyes", urchin="Urchin")),
    "local-moose": ("Moose figurine", dict(body="Moose", antler="Antlers", dark="Hooves and nose", light="Muzzle")),
    "flexi-orca": ("Articulated orca fidget toy", dict(body="Orca", white="Patches", saddle="Saddle")),
    "flexi-sockeye": ("Articulated salmon fidget toy", dict(body="Body", head="Head", dark="Spots and eyes", light="Belly")),
    "flexi-garter-snake": ("Articulated snake fidget toy", dict(body="Snake", stripe="Stripe", tongue="Tongue")),
    "flexi-axolotl": ("Articulated axolotl fidget toy", dict(body="Axolotl", gills="Gills", dark="Eyes")),
    "vase-candy-twist": ("Spiral striped vase", dict(body="Vase", twist="Stripes", rim="Rim")),
    "planter-north-shore": ("Mountain plant pot with saucer", dict(body="Sky", far="Far ridge", mid="Middle ridge", near="Near ridge")),
    "planter-gem": ("Geometric plant pot with saucer", dict(body="Pot", base="Base")),
    "planter-fair-isle": ("Knit sweater plant pot", dict(body="Main yarn", yarn="Pattern", accent="Cedars")),
    "planter-herb": ("Self-watering herb planter", dict(body="Pot", tank="Water tank")),
    "planter-d20": ("D20 dice planter", dict(body="Dice", number="Numbers")),
    "lantern-forest": ("Forest LED tea light lantern", dict(trees="Trees", sky="Sky", moon="Moon")),
    "lantern-moon": ("Small moon lamp with stand", dict(moon="Moon", stand="Stand")),
    "lantern-origami": ("Origami LED table lamp shade", dict(shade="Shade", base="Base")),
    "phone-stand-ranges": ("Mountain phone stand", dict(near="Near ridge", mid="Middle ridge", far="Far ridge", snow="Snow")),
    "headphone-cedar": ("Tree headphone stand", dict(bark="Bark", moss="Moss", stone="Stones")),
    "organiser-honeycomb": ("Honeycomb desk organizer", dict(comb="Comb", honey="Honey", bee="Bee", wing="Wings")),
    "card-holder-fluke": ("Whale tail business card holder", dict(water="Water", whale="Whale", foam="Foam")),
    "name-plate-peaks": ("Custom desk name plate", dict(base="Base", peaks="Mountains", snow="Snow", name="Name")),
    "pen-pot-octopus": ("Octopus pen holder", dict(body="Octopus", sucker="Suckers", dark="Eyes")),
    "coasters-contour": ("Topographic map coaster set", dict(low="Low ground", mid="Middle ground", high="High ground", tray="Tray")),
    "key-rack-ridge": ("Wall-mounted mountain key holder", dict(far="Far ridge", near="Near ridge", snow="Snow and pegs")),
    "house-number": ("Custom house number sign", dict(plate="Plate", number="Numbers", trees="Trees")),
    "soap-dish-monstera": ("Monstera leaf soap dish with drip tray", dict(leaf="Leaf", vein="Veins", tray="Tray")),
    "bookends-forest": ("Forest bookends", dict(near="Near trees", mid="Middle trees", far="Far trees", bear="Bear")),
    "herb-markers": ("Custom herb garden markers", dict(stake="Stakes", leaf="Names")),
    "dice-tower-keep": ("Castle dice tower with tray", dict(stone="Stone", roof="Roof", wood="Wood", dark="Windows")),
    "tic-tac-toe-peaks": ("Tic-tac-toe game set", dict(board="Board", tree="Cedars", peak="Peaks", snow="Snow")),
    "heart-box": ("Personalized heart box", dict(box="Box", lid="Lid", inlay="Initials")),
    "snowflake-ornaments": ("Snowflake Christmas ornaments", dict(flake="Snowflakes", inlay="Inlay")),
}

info = {i: json.loads((out / f"{i}.json").read_text()) for i in WORDS}
names = list(COLLECTIONS)
lines = []
for id, d in sorted(info.items(), key=lambda kv: names.index(kv[1]["collection"])):
    search, labels = WORDS[id]
    assert set(labels) == set(d["colours"]), id
    assert not d["problems"], id
    im = Image.open(pics / f"{id}.png").convert("RGBA").resize((800, 600), Image.LANCZOS)
    # Fade the floor shadow out before the picture's edge.
    a = np.asarray(im).copy()
    edge = [np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n * .16), 0, 1) for n in (600, 800)]
    fade = np.minimum(edge[0][:, None], edge[1][None, :])
    al = a[..., 3] / 255
    a[..., 3] = np.where(al > .9, a[..., 3], a[..., 3] * fade * fade * (3 - 2 * fade))
    im = Image.fromarray(a)
    im.save(pub / f"{id}.webp", quality=84, method=4)
    lines.append(json.dumps(dict(
        id=id, name=d["name"], search=search, collection=d["collection"], about=d["about"],
        file=f"/models/ready/{id}.glb", preview=f"/models/ready/{id}.webp", mb=round(os.path.getsize(pub / f"{id}.glb") / 1e6, 1) or .1,
        material=d["material"], price=d["price"], sizeMm=[round(s) for s in d["size"]],
        colours=[dict(slot=s, label=labels[s], colour=c) for s, c in d["colours"].items()],
        **({"personal": d["personal"]} if d.get("personal") else {}),
    ), ensure_ascii=False))

(root / "src/models/ready.js").write_text(f"""// Ready-to-print shop models. Written by scripts/shop-models/catalog.py (see the
// README there): change a design and rerun it rather than editing here. To hide
// one, or add photos of a real print, use READY_EXTRAS in catalog.js.

// Filament colours offered in the shop's colour picker.
export const FILAMENTS = {json.dumps({k: dict(name=n, hex=palette[k]) for k, n in FILAMENTS.items()}, ensure_ascii=False, indent=2)};

// Line under each collection's heading.
export const COLLECTION_NOTES = {json.dumps(COLLECTIONS, ensure_ascii=False, indent=2)};

export const ready = [
  {(","+chr(10)+"  ").join(lines)},
];
""")
print(len(lines), "models")
