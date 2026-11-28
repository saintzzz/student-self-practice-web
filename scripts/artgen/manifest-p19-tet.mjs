// P2-5 seasonal trail: Tet (lunar new year) variants of the 5 generated
// land hero arts. LandArt prepends `land-{key}-tet.webp` inside the Tet
// date window and falls back to the normal chain when the file or the
// season is absent. Queue after manifest-p18:
//   CDP=http://localhost:9223 node scripts/artgen/run-flow.mjs --manifest=manifest-p19-tet.mjs --project=1b790253
//   python3 scripts/artgen/resize2.py
// Entries are JSON literals (resize2.py parses the array with json.loads).
const SCENE = 'Children storybook background illustration, soft-3D painterly style with rounded toy-like shapes and gentle volumetric lighting, warm golden dusk light near the horizon fading into deep indigo-blue evening sky above with a few early stars, no text, no letters, no watermark, no characters, no people, wide panoramic landscape composition with clear open sky at the top and detailed ground at the bottom, for a Vietnamese kids English-learning app. Vietnamese Tet lunar new year dressing: glowing red paper lanterns hanging, yellow apricot mai blossoms, small red li xi envelopes, festive warm red-gold accents everywhere.';

export const ASSETS = [
  { "id": "land-playground-tet", "dir": "lands", "size": 1024, "q": 88, "out": "lands/land-playground-tet.webp",
    "prompt": `${SCENE} Scene: a cheerful playground on a green lawn - a wooden swing set, a small blue slide, a red ball on the grass, daisy flowers.` },
  { "id": "land-town-tet", "dir": "lands", "size": 1024, "q": 88, "out": "lands/land-town-tet.webp",
    "prompt": `${SCENE} Scene: a cute Vietnamese village street - small colorful houses with tiled roofs along a curving road, round green trees, warm windows glowing.` },
  { "id": "land-jungle-tet", "dir": "lands", "size": 1024, "q": 88, "out": "lands/land-jungle-tet.webp",
    "prompt": `${SCENE} Scene: a lush jungle clearing - big tropical leaves and hanging vines, a toucan on a branch, bright jungle flowers, soft mist.` },
  { "id": "land-city-tet", "dir": "lands", "size": 1024, "q": 88, "out": "lands/land-city-tet.webp",
    "prompt": `${SCENE} Scene: a friendly city skyline at dusk - rounded navy towers with warm amber windows, a small red bus on the road, street lamps glowing.` },
  { "id": "land-space-tet", "dir": "lands", "size": 1024, "q": 88, "out": "lands/land-space-tet.webp",
    "prompt": `${SCENE} Scene: a moon surface adventure - gray craters, a small white rocket ship with red fins standing on the ground, colorful planets and stars in the deep sky.` },
];
