"""The catalog: every World Drive model that becomes a magnet. Run it to write items.json."""
import json, sys
from pathlib import Path

HERE = Path(__file__).parent
ITEMS = []
FRONT = [-.85, .42, -1]            # ahead and to the left of something facing -z, as World Drive's own ride pictures


def add(coll, id, name, src, view=FRONT, make=None, /, **cap):
    ITEMS.append({"id": id, "name": name, "collection": coll, "capture": {"from": src, "view": view, **cap}, **({"make": make} if make else {})})


def many(coll, src, view, text, prefix="", **cap):
    for line in text.strip().splitlines():
        key, name, *rest = [s.strip() for s in line.split("|")]
        extra = json.loads(rest[0]) if rest and rest[0] else {}
        v = extra.pop("view", view); mk = extra.pop("make", None); id = extra.pop("as", prefix + key)
        s = src.replace("*", key) if "*" in src else src
        c = dict(cap) | extra
        if src in ("car", "pro", "moon", "mars"): c["id"] = key
        add(coll, id, name, s, v, mk, **c)


R = "Rides"
many(R, "car", FRONT, """
muscle-car | Muscle car
retro-wedge | Retro wedge
hypercar | Hypercar
cyber-muscle | Cyber muscle car
neon-racer | Neon racer
night-cruiser | Night cruiser
formula-racer | Formula racer
dune-buggy | Dune buggy
farm-truck | Farm truck
ice-cream-van | Ice-cream van
tuk-tuk | Tuk-tuk
golf-cart | Golf cart
lawn-tractor | Lawn tractor
police-cruiser | Police cruiser
chopper | Chopper
sport-bike | Sport bike
dirt-bike | Dirt bike
delivery-moped | Delivery moped
""")
many(R, "pro", FRONT, """
sports-coupe | Sports coupe
monster-truck | Monster truck
city-bus | City bus
hovercraft | Hovercraft
lunar-rover | Lunar rover
flying-saucer | Flying saucer
rocket-dragster | Rocket dragster
road-bike | Road bike
""")
add(R, "pickup-truck", "Pickup truck", "/library/pickup-truck.glb")

S = "Landers & rovers"
many(S, "moon", FRONT, """
apollo11Site | Apollo 11 site | {"as": "apollo-11-site"}
lrv | Moon buggy | {"as": "moon-buggy"}
lunokhod | Lunokhod 1
change4Lander | Chang'e 4 | {"as": "change-4"}
yutu2 | Yutu-2 rover | {"as": "yutu-2"}
vikram | Vikram lander
pragyan | Pragyan rover
slim | SLIM lander
surveyor | Surveyor
lunaLander | Luna 9 | {"as": "luna-9"}
lunaSampleReturn | Luna 16 | {"as": "luna-16"}
lunaLunokhodLander | Luna 17 | {"as": "luna-17"}
odysseus | Odysseus lander
blueGhost | Blue Ghost lander | {"as": "blue-ghost"}
""")
add(S, "apollo-lander", "Apollo lunar module", "/rides/apollo-lm.glb")
add(S, "apollo-descent-stage", "Apollo descent stage", "moon", id="apolloDescentStage")
many(S, "mars", FRONT, """
curiosity | Curiosity
perseverance | Perseverance
ingenuity | Ingenuity helicopter
sojourner | Sojourner
merRover | Spirit & Opportunity | {"as": "opportunity"}
viking | Viking lander
pathfinder | Pathfinder
phoenix | Phoenix
insight | InSight
zhurong | Zhurong rover
beagle2 | Beagle 2 | {"as": "beagle-2"}
""")
many(S, "/rides/hw-*.glb", FRONT, """
lrv | Moon buggy (art) | {"as": "art-lrv"}
lunokhod | Lunokhod (art) | {"as": "art-lunokhod"}
change-4 | Chang'e 4 (art) | {"as": "art-change-4"}
yutu-2 | Yutu-2 (art) | {"as": "art-yutu-2"}
vikram | Vikram (art) | {"as": "art-vikram"}
pragyan | Pragyan (art) | {"as": "art-pragyan"}
slim | SLIM (art) | {"as": "art-slim"}
surveyor | Surveyor (art) | {"as": "art-surveyor"}
luna-9 | Luna 9 (art) | {"as": "art-luna-9"}
luna-16 | Luna 16 (art) | {"as": "art-luna-16"}
luna-17 | Luna 17 (art) | {"as": "art-luna-17"}
change-5 | Chang'e 5 (art) | {"as": "art-change-5"}
""")

B = "Moon base & Mars colony"
many(B, "/rides/base-*.glb", FRONT, """
dome-city | Dome city
drill | Ice drill
greenhouse | Moon greenhouse
habitat | Moon habitat
hauler | Tank hauler
helium | Helium-3 harvester
launch | Launch pad
mass-driver | Mass driver
observatory | Observatory
refinery | Refinery
solar | Solar panels
trade-port | Trade port
lander | Base lander
""", prefix="base-")
many(B, "/rides/colony-*.glb", FRONT, """
hq | Colony HQ
digger | Mars digger
drill | Mars drill
electrolyser | Electrolyser
greenhouse | Mars greenhouse
habitat | Mars habitat
hauler | Mars hauler
lab | Mars lab
methane | Methane plant
reactor | Reactor
silo | Silo
smelter | Smelter
spaceport | Spaceport
terraformer | Terraformer
monument | Colony monument
martian | Martian
dome | Mars dome
ore-truck | Ore truck
workshop | Mars workshop
""", prefix="colony-")
add(B, "rocket", "World Drive rocket", "/rides/rocket.glb", [-.6, .25, -1])
add(B, "astronaut", "Astronaut", "astronaut", [-.3, .1, -1])
add(B, "lunar-garage", "Lunar garage", "/garages/lunar-garage.glb")
add(B, "dome-hangar", "Dome hangar", "/garages/dome-hangar.glb")

P = "Pets"
pup = ["pup-body", "pup-head", "pup-leg-0", "pup-leg-1", "pup-leg-2", "pup-leg-3", "pup-tail"]
add(P, "pup", "Moon pup", "/rides/pets.glb", [-.8, .3, -1], node=pup)
add(P, "cat", "Garage cat", "/rides/pets.glb", [-.8, .3, -1], node=["cat-body", "cat-head", "cat-tail"])
add(P, "robo-pup", "Robo-pup", "/rides/pets.glb", [-.8, .3, -1], node=["bot-antenna", "bot-body", "bot-eyes", "bot-head"] + [f"bot-wheel-{i}" for i in range(6)])

F = "Planes & boats"
many(F, "/rides/planes.glb", FRONT, """
heli | Helicopter
jumbo-hump | Jumbo jet
jet | Private jet
light | Light plane
regional | Propliner
""", prefix="plane-")
many(F, "/rides/boats.glb", FRONT, """
fishing | Fishing boat
runabout | Runabout
sailing-up | Sailboat | {"as": "boat-sailing"}
yacht | Yacht
rib | Inflatable
""", prefix="boat-")
many(F, "/rides/ships.glb", FRONT, """
cargo | Container ship
tanker | Tanker
passenger | Cruise ship
ferry | Ferry
icebreaker | Icebreaker
tug | Tugboat
pilot | Pilot boat
""", prefix="ship-")
for i in ITEMS:
    if i["collection"] == F: i["capture"]["node"] = {"boat-sailing": "sailing-up"}.get(i["id"], i["id"].split("-", 1)[1])

W = "Work machines"
many(W, "/library/*.glb", FRONT, """
mini-excavator-cad | Mini excavator
excavator-40t | Big excavator
excavator-wheeled-13t | Wheeled excavator
backhoe-loader-cad | Backhoe loader
crawler-dozer-20t | Bulldozer
wheel-loader | Wheel loader
skid-steer-loader-cad | Skid steer
compact-track-loader | Track loader
articulated-dump-truck | Dump truck
concrete-mixer-truck | Mixer truck
concrete-boom-pump-deployed | Concrete boom pump
roller-single-drum-84in | Road roller
telehandler-10k-raised-45 | Telehandler
forklift-5000lb | Forklift
fire-engine-pumper | Fire engine
ambulance-type-3 | Ambulance
school-bus | School bus
semi-tractor-t800 | Semi truck
hydrovac-truck | Hydrovac truck
water-truck-4000gal | Water truck
flatbed-truck-loaded | Flatbed truck
box-truck-16ft | Box truck
railcar-mover | Railcar mover
road-sweeper | Road sweeper
crane-carry-deck-mammoet-1824 | Carry deck crane
helical-pile-install | Pile installer
drill-jumbo-2-boom | Tunnel drill jumbo
road-rail-excavator-16t | Road-rail excavator
radial-stacker-100ft | Stacker conveyor
hydrodemolition-robot | Demolition robot
atv-utility-4x4 | Quad bike
porta-potty-cad | Porta potty
wheelbarrow | Wheelbarrow
light-tower-led | Light tower
traffic-drum-36in | Traffic drum
barricade-type-3-road-closed | Road closed barricade
arrow-board-trailer | Arrow board
site-office-10x40-cad | Site office
rail-gondola-coal | Coal car
centerbeam-flatcar-lumber | Lumber car
""")

A = "Animals"
many(A, "/cities/kit/wild/*.glb", [1, .3, .55], """
orca | Orca | {"view": [1, 0.35, 0.4]}
humpback | Humpback whale | {"clip": "swim"}
dolphin | Dolphin | {"clip": "swim"}
shark | Shark | {"clip": "swim"}
seal | Seal
turtle | Sea turtle | {"clip": "swim", "view": [0.7, 0.8, 0.5]}
clownfish | Clownfish
tang | Blue tang
tuna | Tuna | {"clip": "swim"}
bear | Bear | {"clip": "stand"}
elk | Elk | {"clip": "stand"}
cow | Cow | {"clip": "stand"}
hare | Hare | {"clip": "stand"}
elephant | Elephant | {"clip": "stand"}
giraffe | Giraffe | {"clip": "walk"}
zebra | Zebra | {"clip": "stand"}
camel | Camel | {"clip": "stand"}
goose | Canada goose | {"clip": "stand"}
gull | Gull | {"clip": "fly"}
""")

V = "Vancouver"
C = "World landmarks"
ico = "/cities/kit/icons/*.glb"
N = [.6, .4, 1]
many(V, "/cities/kit/landmarks.glb", N, """
bc_place | BC Place | {"as": "bc-place"}
canada_place | Canada Place | {"as": "canada-place"}
harbour_centre | Harbour Centre | {"as": "harbour-centre"}
lions_gate_tower | Lions Gate Bridge tower | {"as": "lions-gate"}
science_world | Science World | {"as": "science-world"}
""")
for i in ITEMS:
    if i["collection"] == V: i["capture"]["node"] = i["id"].replace("-", "_").replace("lions_gate", "lions_gate_tower")
add(V, "steam-clock", "Gastown steam clock", "/cities/kit/steam-clock.glb", N)
many(V, ico, N, """
bloedel-conservatory | Bloedel Conservatory
burrard-bridge | Burrard Bridge
convention-centre | Convention Centre
dominion-building | Dominion Building
marine-building | Marine Building
planetarium | Planetarium
public-library | Public Library
sun-tower | Sun Tower
vancouver-city-hall | City Hall
vancouver-house | Vancouver House
""")
many(C, ico, N, """
arc-de-triomphe | Arc de Triomphe
notre-dame | Notre-Dame
sacre-coeur | Sacré-Cœur
louvre-pyramid | Louvre Pyramid
opera-garnier | Palais Garnier
invalides-dome | Les Invalides
big-ben | Big Ben
tower-bridge | Tower Bridge
london-eye | London Eye
st-pauls | St Paul's Cathedral
buckingham-palace | Buckingham Palace
westminster-abbey | Westminster Abbey
white-tower | Tower of London
albert-hall | Royal Albert Hall
battersea | Battersea Power Station
gherkin | The Gherkin
nelsons-column | Nelson's Column
colosseum | Colosseum
leaning-tower | Leaning Tower of Pisa
statue-of-liberty | Statue of Liberty
space-needle | Space Needle
cn-tower | CN Tower
christ-the-redeemer | Christ the Redeemer
coit-tower | Coit Tower
dragon-gate | Dragon Gate
ferry-building | Ferry Building
grace-cathedral | Grace Cathedral
palace-of-fine-arts | Palace of Fine Arts
sentinel-building | Sentinel Building
sf-city-hall | San Francisco City Hall
transamerica-pyramid | Transamerica Pyramid
sutro-tower | Sutro Tower
tokyo-tower | Tokyo Tower
tokyo-skytree | Tokyo Skytree
sensoji | Senso-ji
sensoji-pagoda | Senso-ji pagoda
hozomon | Hozomon gate
kaminarimon | Kaminarimon gate
tokyo-station | Tokyo Station
zojoji-gate | Zojo-ji gate
diet | National Diet
cocoon-tower | Cocoon Tower
gateway-of-india | Gateway of India
india-gate | India Gate
lotus-temple | Lotus Temple
qutub-minar | Qutub Minar
red-fort | Red Fort
humayuns-tomb | Humayun's Tomb
jama-masjid | Jama Masjid
akshardham | Akshardham
csmt | CSMT station
taj-mahal-palace | Taj Mahal Palace
haji-ali | Haji Ali Dargah
colony-hotel | Colony Hotel, Miami
breakwater-hotel | Breakwater Hotel, Miami
carlyle-hotel | Carlyle Hotel, Miami
freedom-tower | Freedom Tower, Miami
lifeguard-tower | Miami lifeguard tower
biltmore-hotel | Biltmore Hotel
vizcaya | Vizcaya
""")

if __name__ == "__main__":
    from tune import tune
    tune(ITEMS)
    (HERE / "items.json").write_text(json.dumps(ITEMS, indent=1, ensure_ascii=False))
    print(len(ITEMS))
