"""What looking at all of them changed: pieces left out, turned round, renamed or recoloured."""

# Too plain, too busy or too thin to be a good magnet, or nearly the same as another one.
WEAK = """hypercar night-cruiser apollo-11-site moon-buggy lunokhod change-4 yutu-2 vikram pragyan slim surveyor art-surveyor luna-9 luna-16 luna-17
apollo-lander art-luna-16 base-mass-driver base-dome-city base-drill colony-digger colony-hauler colony-greenhouse colony-terraformer
colony-lab colony-methane ambulance-type-3 hydrodemolition-robot rail-gondola-coal seal tuna gull convention-centre vancouver-house
louvre-pyramid buckingham-palace ferry-building diet haji-ali tokyo-station gherkin colony-hotel breakwater-hotel carlyle-hotel
christ-the-redeemer telehandler-10k-raised-45 crane-carry-deck-mammoet-1824 concrete-boom-pump-deployed""".split()
# Buildings whose owners are known for guarding the name or outline on souvenirs. Ask before selling these.
GUARDED = "space-needle transamerica-pyramid tokyo-skytree tokyo-tower london-eye cn-tower taj-mahal-palace biltmore-hotel".split()

BOW = [-.85, .42, 1]               # bow or nose toward you
TURN = {i: BOW for i in """plane-jumbo-hump plane-jet plane-light plane-regional plane-heli boat-fishing boat-sailing boat-yacht ship-cargo ship-tanker
ship-passenger ship-ferry ship-icebreaker ship-tug ship-pilot""".split()}
TURN |= {"pickup-truck": [1, .42, -.85], "pup": [-.8, .3, 1], "cat": [-.6, .25, 1], "robo-pup": [-.7, .3, 1], "martian": [-.5, .15, 1], "colony-martian": [-.5, .15, 1]}

SPACE = {"ban": ["tan", "terracotta", "cream", "brown"], "force": ["yellow"]}
MAKE = {
    "ice-cream-van": {"colours": ["white", "red", "sky", "charcoal"], "bright": 1.25},
    "pickup-truck": {"colours": ["red", "black", "white"], "repaint": {"white": "red"}, "bright": 1.15},
    "elephant": {"colours": ["grey"], "base": "charcoal"},
    "bear": {"colours": ["brown", "black"]},
    "camel": {"colours": ["tan"], "base": "brown"},
    "humpback": {"colours": ["charcoal", "white"], "bright": 1.5},
    "dolphin": {"colours": ["charcoal", "grey", "white"], "bright": 1.5},
    "shark": {"colours": ["grey", "white"], "base": "charcoal", "bright": 1.3},
    "steam-clock": {"colours": ["black", "cream", "tan", "grey"], "bright": 1.2},
    "big-ben": {"colours": ["tan", "white", "charcoal"], "bright": 1.15},
    "harbour-centre": {"colours": ["grey", "white", "charcoal"]},
    "colosseum": {"colours": ["tan"], "base": "brown"},
    "arc-de-triomphe": {"colours": ["cream"], "base": "tan"},
    "india-gate": {"colours": ["tan"], "base": "brown"},
    "palace-of-fine-arts": {"colours": ["tan"], "base": "brown"},
    "statue-of-liberty": {"colours": ["sage", "grey"], "base": "charcoal"},
    "rocket": {"base": "red"}, "lions-gate": {"size": 92},
    "curiosity": {"base": "black"}, "perseverance": {"base": "charcoal"},
    **{i: SPACE for i in "art-lrv art-lunokhod art-change-4 art-yutu-2 art-vikram art-pragyan art-slim art-luna-9 art-luna-17 art-change-5".split()},
}
NAME = {"semi-tractor-t800": ("semi-truck", None),
        "apollo-descent-stage": ("apollo-descent-stage", "Apollo descent stage")}


def tune(items):
    items[:] = [i for i in items if i["id"] not in WEAK + GUARDED]
    for i in items:
        id = i["id"]
        if id in TURN: i["capture"]["view"] = TURN[id]
        if id in MAKE: i["make"] = i.get("make", {}) | MAKE[id]
        if id in NAME: i["id"], n = NAME[id]; i["name"] = n or i["name"]
        if id.startswith("art-"): i["id"] = id[4:].replace("lrv", "moon-buggy"); i["name"] = i["name"].replace(" (art)", "")
