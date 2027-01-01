// The typefaces lettering is set in: the forty-eight the name keyrings have
// always used (design.printyours.ca, src/typefaces.py), served unmodified from
// public/fonts/faces with their licences.
//
// What a keyring needs of each, measured there rather than guessed:
//   weld    how far each letter grows before the word is joined into one
//           piece (a fat face needs little, a light script the full 0.5 mm);
//   gap     how close one letter's ink is set to the last one's;
//   minCap  the letter height (mm) under which the weld fills in the face's
//           counters, the holes in a, e and o. Smaller still prints; the
//           letters just start to close up.

export const FACES = {
  sans: { label: "Sans", group: "Plain", file: "LiberationSans-Bold.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "Plain and heavy." },
  geometric: { label: "Geometric", group: "Plain", file: "Poppins-Bold.ttf", weld: 0.5, gap: -0.15, minCap: 12, note: "Circular bowls and a single-storey a, the widest counters here, and the one that holds up smallest after the sans." },
  rounded: { label: "Rounded", group: "Plain", file: "Chewy-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 16, note: "Soft and bouncy, drawn with a fat marker." },
  script: { label: "Script", group: "Plain", file: "Pacifico-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 20, note: "A brush script." },
  slab: { label: "Slab", group: "Plain", file: "AlfaSlabOne-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 18, note: "Fat slab serifs, heavy enough that the weld is barely needed." },
  condensed: { label: "Condensed", group: "Plain", file: "BebasNeue-Regular.ttf", weld: 0.4, gap: 0.3, minCap: 16, note: "Tall narrow capitals, lower case comes out as capitals too." },
  fraktur: { label: "Fraktur", group: "Blackletter", file: "UnifrakturMaguntia-Book.ttf", weld: 0.5, gap: -0.15, minCap: 12, note: "Broken-stroke blackletter, the Mainz kind, with a hairline on every curve." },
  schwabacher: { label: "Schwabacher", group: "Blackletter", file: "UnifrakturCook-Bold.ttf", weld: 0.5, gap: -0.15, minCap: 17, note: "Heavier blackletter with a rounder bowl." },
  pirate: { label: "Pirate", group: "Blackletter", file: "PirataOne-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 12, note: "A single-weight blackletter drawn tighter than the others, the gothic that sets smallest, and the one for a long name." },
  rocker: { label: "Rocker", group: "Blackletter", file: "NewRocker-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 13, note: "Blackletter with the corners knocked off, halfway to a band logo." },
  medieval: { label: "Medieval", group: "Blackletter", file: "MedievalSharp.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "A sharp-nibbed medieval hand, and the surprise of the set: it measures as well as the plain sans, 10 mm with its counters still holes." },
  quill: { label: "Quill", group: "Ornate", file: "EagleLake-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 12, note: "Pointed-pen calligraphy with a swelling stroke and a long tail on half the letters." },
  uncial: { label: "Uncial", group: "Ornate", file: "UncialAntiqua-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 15, note: "Round uncial capitals, the shape of an illuminated manuscript." },
  almendra: { label: "Almendra", group: "Ornate", file: "AlmendraDisplay-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "An ornate old-style with fine serifs and a swash on the capitals." },
  filigree: { label: "Filigree", group: "Ornate", file: "Astloch-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 11, note: "Thin gothic filigree, hairlines throughout." },
  tattoo: { label: "Tattoo", group: "Ornate", file: "MiltonianTattoo-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 26, note: "Fine ornamental tattoo lettering." },
  emblem: { label: "Emblem", group: "Ornate", file: "EmblemaOne-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 10, note: "Heavy inline capitals." },
  nouveau: { label: "Nouveau", group: "Ornate", file: "Federant-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "Art-nouveau capitals with a flick on every terminal." },
  roman: { label: "Roman", group: "Ornate", file: "CinzelDecorative-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "Classical Roman capitals with a swash and a leaf on the terminals, the lettering off a monument." },
  western: { label: "Western", group: "Western", file: "Rye-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 26, note: "Wood-type western: heavy slabs with an inline down each stroke." },
  saloon: { label: "Saloon", group: "Western", file: "Sancreek-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 22, note: "Spurred western display, all barbs and brackets." },
  caesar: { label: "Caesar", group: "Western", file: "CaesarDressing-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 14, note: "Roughly chiselled Roman capitals, as though cut with a blunt tool." },
  stone: { label: "Stone", group: "Western", file: "Piedra-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 20, note: "Letters drawn as cut stone with a crack through each one." },
  varsity: { label: "Varsity", group: "Western", file: "Graduate-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "Collegiate slab, the letter off an American jacket." },
  drip: { label: "Drip", group: "Horror", file: "Nosifer-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 12, note: "Heavy capitals with the paint running off the bottom." },
  bones: { label: "Bones", group: "Horror", file: "Butcherman-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 26, note: "Scratched horror capitals drawn as loose strokes, so its counters are gaps rather than holes." },
  creep: { label: "Creep", group: "Horror", file: "Creepster-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 22, note: "Lumpy horror lettering with a dripping crossbar." },
  metal: { label: "Metal", group: "Horror", file: "MetalMania-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 26, note: "Spiky metal-band lettering drawn as a great many small pieces, and the slowest of the set to build." },
  neon: { label: "Neon", group: "Dimensional", file: "Monoton-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 26, note: "Four parallel lines to a stroke, like a neon tube." },
  shadow: { label: "Shadow", group: "Dimensional", file: "VastShadow-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "A fat slab with a cast shadow behind it." },
  bevel: { label: "Bevel", group: "Dimensional", file: "BungeeShade-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 26, note: "Three-dimensional block capitals with an extruded side." },
  comic: { label: "Comic", group: "Comic", file: "Bangers-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 21, note: "Brush-drawn comic lettering on a slant, the sound-effect face." },
  titan: { label: "Titan", group: "Comic", file: "TitanOne-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 24, note: "Fat rounded poster capitals with almost no daylight in them." },
  lucky: { label: "Lucky", group: "Comic", file: "LuckiestGuy-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 22, note: "Comic-book capitals, the ones on the cover rather than in the speech bubble." },
  chunky: { label: "Chunky", group: "Comic", file: "BowlbyOne-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 13, note: "Heavy grotesque with round bowls, and the one comic face that sets small, 13 mm, because its counters stayed holes instead of narrowing to slots." },
  marker: { label: "Marker", group: "Comic", file: "PermanentMarker-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 18, note: "Felt-tip handwriting with a dry edge to every stroke." },
  stencil: { label: "Stencil", group: "Stencil", file: "StardosStencil-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "A serif cut into stencil strips." },
  spray: { label: "Spray", group: "Stencil", file: "SairaStencilOne-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 10, note: "Heavier stencil with wide breaks you can see at any size, the one to pick if you want the stencil to read as a stencil." },
  military: { label: "Military", group: "Stencil", file: "BlackOpsOne-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 10, note: "Stencilled military slab, the kind sprayed on a crate." },
  retro: { label: "Retro", group: "Retro", file: "Lobster-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 18, note: "The retro sign script, bold and connected." },
  deco: { label: "Deco", group: "Retro", file: "Righteous-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 13, note: "Geometric deco capitals with clipped corners." },
  marquee: { label: "Marquee", group: "Retro", file: "Limelight-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 10, note: "High-contrast deco display, the lettering on a theatre front." },
  groovy: { label: "Groovy", group: "Retro", file: "Shrikhand-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 16, note: "Heavy slanted display with a seventies bulge to every curve." },
  racing: { label: "Racing", group: "Retro", file: "RacingSansOne-Regular.ttf", weld: 0.35, gap: 0.25, minCap: 11, note: "Italic speed-lettering off the side of a car." },
  orbit: { label: "Orbit", group: "Tech", file: "Orbitron-wght.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "Wide geometric science-fiction capitals." },
  techno: { label: "Techno", group: "Tech", file: "Audiowide-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "Rounded techno capitals with a slot cut in the heavy strokes." },
  arcade: { label: "Arcade", group: "Tech", file: "PressStart2P-Regular.ttf", weld: 0.4, gap: -0.15, minCap: 11, note: "An eight-bit face, every stroke a whole number of pixels wide." },
  pixel: { label: "Pixel", group: "Tech", file: "Silkscreen-Regular.ttf", weld: 0.5, gap: -0.15, minCap: 10, note: "A smaller, tighter pixel face than the arcade one, drawn for a screen that did not have many." },
};

export const FACE_GROUPS = ["Plain","Blackletter","Ornate","Western","Horror","Dimensional","Comic","Stencil","Retro","Tech"];

export const DEFAULT_FACE = "sans";

// A face by key, the plain sans for one that isn't known.
export function faceOf(key) {
  return FACES[key] ?? FACES[DEFAULT_FACE];
}

// Where a face's file is served.
export const faceUrl = (key) => `/fonts/faces/${encodeURIComponent(faceOf(key).file)}`;
