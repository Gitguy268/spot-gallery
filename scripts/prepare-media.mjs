// Builds media/ and data.js from the Spot pictures, animations and 3D scans
// that already live in the author's public GitHub repositories.
//
//   npm run media
//
// Each item names its source as "repo:path" (the first one is the file used;
// any others are byte-identical or visually identical copies elsewhere).
// Sources are downloaded once into .cache/src (git-ignored).
//
// Every published file is stripped of all metadata (EXIF, XMP, IPTC, C2PA,
// ICC), and engraved collar tags are pixelated with per-item `mask` boxes
// ([x, y, w, h] in source pixels). Needs ImageMagick 7, cwebp and exiftool.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, copyFileSync, statSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cache = join(root, ".cache");
const OWNER = "Gitguy268";
const BRANCH = { BlackLabSpotsShop: "main" };

// kind: photo | ai | art | screenshot | animation | model
const items = [
  // Photos of the real Spot, from BlackLabSpotsShop
  { id: "tongue-out", kind: "photo", title: "Tongue out", alt: "Young Spot licking his nose in the garden, red collar", from: ["BlackLabSpotsShop:src/assets/spot-book-1.jpeg"], mask: [[330, 1250, 145, 190]] },
  { id: "toy-pile", kind: "photo", title: "Toy pile", alt: "Puppy Spot on his bed among plush toys, with a blue and yellow fleece over his back", from: ["BlackLabSpotsShop:src/assets/spot-book-2.jpeg"], mask: [[705, 1045, 125, 125]] },
  { id: "table-leg", kind: "photo", title: "By the table leg", alt: "Spot lying on a tiled floor next to a wooden table leg, looking up", from: ["BlackLabSpotsShop:src/assets/spot-book-3.jpeg"] },
  { id: "fire-rug", kind: "photo", title: "Fireside", alt: "Spot sitting on a white rug in front of a brick fireplace with a fire burning", from: ["BlackLabSpotsShop:src/assets/spot-book-4.jpeg"], mask: [[390, 1050, 110, 120]] },
  { id: "sit", kind: "photo", title: "Sit", alt: "Puppy Spot sitting on a stone floor, looking up at the camera", from: ["BlackLabSpotsShop:src/assets/spot-book-5.jpeg"], mask: [[1035, 855, 120, 120]] },
  { id: "frosty-garden", kind: "photo", title: "Frosty morning", alt: "Spot smiling with his mouth open in a frosty garden", from: ["BlackLabSpotsShop:src/assets/spot-book-6.jpeg"], mask: [[510, 1300, 110, 150]] },
  { id: "snow-dig", kind: "photo", title: "Snow digger", alt: "Spot behind clumps of snow in a snowy garden", from: ["BlackLabSpotsShop:src/assets/spot-book-7.jpeg"] },
  { id: "orange-scarf", kind: "photo", title: "Orange scarf", alt: "Spot sitting in the snow with an orange scarf, snowflakes on his head", from: ["BlackLabSpotsShop:src/assets/spot-book-8.jpeg"], mask: [[930, 1310, 110, 100]] },
  { id: "nose", kind: "photo", title: "Nose", alt: "Very close, out-of-focus view of Spot's nose over a knitted blanket", from: ["BlackLabSpotsShop:src/assets/spot-book-9.jpeg"] },
  { id: "film-floor", kind: "photo", title: "Film camera, floor", alt: "Spot lying on a tiled floor, photographed on film with a flash", from: ["BlackLabSpotsShop:src/assets/spot-scanner-1.jpeg"], mask: [[590, 1025, 120, 120]] },
  { id: "grillz", kind: "photo", title: "Grillz, black and white edit", alt: "Black and white edit of Spot grinning with silver grills and white earbuds", from: ["BlackLabSpotsShop:src/assets/spot-scanner-2.png"], mask: [[700, 1090, 125, 135]] },
  { id: "film-sofa", kind: "photo", title: "Film camera, sofa", alt: "Spot lying on an orange sofa in the evening, photographed on film", from: ["BlackLabSpotsShop:src/assets/spot-scanner-3.jpeg"] },
  { id: "tongue-out-2", kind: "photo", title: "Tongue out, again", alt: "Young Spot with his tongue out in the garden, red collar", from: ["BlackLabSpotsShop:src/assets/spot-scanner-4.jpeg"], mask: [[585, 1310, 80, 80]] },
  { id: "floor-nap", kind: "photo", title: "Floor nap", alt: "Spot lying with his head on the floor, looking at the camera", from: ["BlackLabSpotsShop:src/assets/spot-scanner-5.jpeg"], mask: [[790, 1000, 70, 130]] },
  { id: "close-up", kind: "photo", title: "Close-up", alt: "Close-up of Spot's face lying on a wooden floor", from: ["BlackLabSpotsShop:src/assets/spot-scanner-6.jpeg"], mask: [[690, 1280, 300, 310]] },

  // AI portraits made from photos of Spot (already cleaned in spot-moodboard)
  ...[
    ["blanket-maple", "Maple-leaf blanket", "Spot sitting under a green maple-leaf blanket", ["spot-light:docs/spot/spot-blanket.webp", "spot-light-hd:docs/spot/spot-blanket.webp"]],
    ["blanket-bow", "Pink bow nap", "Spot as a puppy lying in a white blanket with a pink bow"],
    ["basket-tartan", "Tartan basket", "Spot in a wicker basket with a red tartan blanket", ["BlackLabSpotsShop:src/assets/spot-cozy.png"]],
    ["fireside-bowtie", "Bow tie by the fire", "Spot in a red cable-knit sweater and tartan bow tie by a candlelit fireplace", ["spot-light:docs/spot/spot-fireplace.webp", "spot-light-hd:docs/spot/spot-fireplace.webp"]],
    ["fireside-basket", "Fireside basket", "Spot in a white Santa hat in a basket in front of a fire"],
    ["scarf-gifts", "Scarf & presents", "Spot in a striped scarf among wrapped presents"],
    ["tree-fireplace", "Tree, fire, Spot", "Spot in a Santa hat between a stone fireplace and a Christmas tree"],
    ["blanket-cutout", "Blanket cape", "Spot sitting with a grey bone-print blanket over his back"],
    ["profile-blanket", "Side profile", "Spot in profile wrapped in a grey bone-print blanket"],
    ["back-blanket", "Back view", "Spot seen from behind under a grey blanket"],
    ["right-blanket", "Looking right", "Spot looking right under a grey bone-print blanket"],
    ["santa-jumper", "Fair Isle jumper", "Puppy Spot in a Santa hat and green Fair Isle jumper"],
    ["santa-gingham", "Gingham bandana", "Spot in a Santa hat with a red gingham bandana", ["spot-light:docs/spot/spot-bandana.webp", "spot-light-hd:docs/spot/spot-bandana.webp", "spot-screensaver:assets/spot-bandana.webp"]],
    ["paw-sweater", "Paw-print sweater", "Puppy Spot in a paw-print sweater and Santa hat", ["BlackLabSpotsShop:src/assets/spot-festive.png"]],
    ["striped-sweater", "Striped sweater", "Spot in a red striped sweater and Santa hat"],
    ["reindeer", "Reindeer Spot", "Puppy Spot with reindeer antlers and a yellow scarf"],
    ["navy-sweater", "Navy reindeer knit", "Spot in a navy reindeer sweater on a sheepskin rug"],
    ["pink-sweater", "Pink sweater", "Puppy Spot lying down in a pink sweater and Santa hat"],
    ["snowfield", "First snow", "Puppy Spot in a red bobble hat sitting in a snowy field"],
    ["jingle-bandana", "Jingle bell", "Spot in a jingle-bell Santa hat and green tartan bandana"],
    ["bobble-hat", "Bobble hat", "Spot in a red and white bobble hat with a fluffy collar"],
    ["teal-scarf", "Teal scarf", "Puppy Spot in a Santa hat and teal scarf"],
    ["santa-sweater", "Santa Spot", "Spot in a Santa hat and grey knitted sweater on a tiled floor"],
    ["santa-cutout", "Santa Spot, cut out", "Spot sitting in a Santa hat and grey sweater"],
    ["snowy-santa", "Snowflake nose", "Spot in a Santa hat with snowflakes on his nose"],
    ["snow-nose", "Snowy nose", "Close-up of Spot's snowy nose under a Santa hat"],
    ["greeting-card", "Merry Christmas", "Spot in a red bow tie by the fire, with a Merry Christmas greeting"],
    ["earbuds", "Grillz & earbuds", "Spot grinning with silver grills and white earbuds by a fire"],
  ].map(([id, title, alt, also = []]) => ({ id, kind: "ai", title, alt, from: [`spot-moodboard:assets/img/${id}.webp`, ...also] })),

  // AI art and logos
  { id: "snow-render", kind: "art", title: "Game-ready Spot", alt: "A glossy game-style render of Spot standing in the snow", from: ["spot-moodboard:assets/img/snow-render.webp"], ai: true },
  { id: "emoji", kind: "art", title: "Spot emoji", alt: "A smiling 3D emoji of Spot with a red collar and snow on his fur", from: ["spot-moodboard:assets/img/emoji.webp"], ai: true },
  { id: "friends", kind: "art", title: "Lamb & axolotl pals", alt: "Puppy Spot in a red collar lying in the grass with a green lamb and a pink axolotl", from: ["spot-moodboard:assets/img/friends.webp"], ai: true },
  { id: "labrador-life", kind: "art", title: "Labrador life", alt: "An illustrated badge of a black lab with a tennis ball in a wreath", from: ["spot-moodboard:assets/img/labrador-life.webp"], ai: true },
  { id: "logo-spot-light", kind: "art", title: "Spot-light logo", alt: "App icon: Spot's face with a red collar and a red laser dot", from: ["spot-light:docs/logo.png", "spot-light-hd:docs/logo.png"], project: "spot-light" },
  { id: "logo-spot-fetch", kind: "art", title: "Spot apporteert logo", alt: "Round badge of Spot holding a tennis ball, red collar", from: ["spot-fetch:docs/logo.png"], project: "spot-fetch" },
  { id: "logo-spot-snake", kind: "art", title: "Biscuit Snake logo", alt: "Pixel-art Spot above a biscuit-coloured snake", from: ["spot-snake:docs/logo.png"], project: "spot-snake" },

  // Screenshots of the Spot games and apps
  { id: "hd-living-room", kind: "screenshot", title: "Spot-light HD", alt: "Spot-light HD: Spot chasing the laser dot in the living room", from: ["spot-light-hd:docs/screenshot.jpg"], project: "spot-light-hd" },
  { id: "hd-closeup", kind: "screenshot", title: "Mid-leap", alt: "Spot-light HD: close-up of Spot leaping for the dot", from: ["spot-light-hd:docs/closeup.jpg"], project: "spot-light-hd" },
  { id: "hd-places", kind: "screenshot", title: "Three places", alt: "Spot-light HD: the garden, the living room and the snowy cabin side by side", from: ["spot-light-hd:docs/places.jpg"], project: "spot-light-hd" },
  { id: "hd-retro", kind: "screenshot", title: "8-bit Spot", alt: "Spot-light HD in the 8-bit look", from: ["spot-light-hd:docs/retro.jpg"], project: "spot-light-hd" },
  { id: "hd-title", kind: "screenshot", title: "Pick a game", alt: "Spot-light HD title screen with seven game modes", from: ["spot-light-hd:docs/title.jpg"], project: "spot-light-hd" },
  { id: "classic", kind: "screenshot", title: "Spot-light classic", alt: "The original Spot-light: Spot on a teal rug chasing the dot", from: ["spot-light:docs/screenshot.jpg"], project: "spot-light" },
  { id: "classic-title", kind: "screenshot", title: "Spot-light title", alt: "Spot-light title screen with Dodge, Endless and Lure", from: ["spot-light:docs/title.jpg"], project: "spot-light" },
  { id: "classic-views", kind: "screenshot", title: "2D, 3D and 8-bit", alt: "Spot-light in four views: 2D, 3D, normal and 8-bit", from: ["spot-light:docs/views.jpg"], project: "spot-light" },
  { id: "saver-closeup", kind: "screenshot", title: "Napping by the fire", alt: "Spot screensaver: the 3D scan of Spot napping in a blanket by the fire", from: ["spot-screensaver:docs/closeup.jpg"], project: "spot-screensaver" },
  { id: "saver-cabin-3d", kind: "screenshot", title: "Cabin, 3D", alt: "Spot screensaver: Spot in his blanket by the cabin fire, with his bed", from: ["spot-screensaver:docs/screenshot.jpg"], project: "spot-screensaver" },
  { id: "saver-dream", kind: "screenshot", title: "Garden dream", alt: "Spot screensaver: Spot dreaming of running through a garden", from: ["spot-screensaver:docs/dream.jpg"], project: "spot-screensaver" },
  { id: "saver-cabin", kind: "screenshot", title: "Cabin nap, vector", alt: "Spot screensaver vector style: Spot in a blanket by a log-cabin fire", from: ["spot-screensaver:docs/vector.jpg"], project: "spot-screensaver" },
  { id: "saver-butterfly", kind: "screenshot", title: "Butterfly chase", alt: "Spot screensaver vector dream: Spot running after a butterfly", from: ["spot-screensaver:docs/vector-dream.jpg"], project: "spot-screensaver" },
  { id: "fetch-park", kind: "screenshot", title: "Fetch in the park", alt: "Spot apporteert: Spot in a 3D park with a ball, status bars and buttons", from: ["spot-fetch:docs/screenshot.jpg"], project: "spot-fetch" },
  { id: "fetch-photo", kind: "screenshot", title: "Photo mode", alt: "Spot apporteert photo mode: Spot standing on the grass with lens controls", from: ["spot-fetch:docs/photo-mode.jpg"], project: "spot-fetch" },
  { id: "cli-fetch", kind: "screenshot", title: "Terminal fetch", alt: "spot-cli: pixel-art Spot waiting for a ball in the terminal", from: ["spot-cli:docs/shot-fetch.png"], project: "spot-cli" },
  { id: "cli-pet", kind: "screenshot", title: "Terminal Spot", alt: "spot-cli: pixel-art Spot with hearts in the terminal", from: ["spot-cli:docs/shot-light-pet.png"], project: "spot-cli" },
  { id: "cli-room", kind: "screenshot", title: "Spot's room", alt: "spot-cli dark theme: Spot with hearts, a bowl and his status bars", from: ["spot-cli:docs/shot-pet.png"], project: "spot-cli" },
  { id: "cli-comeback", kind: "screenshot", title: "Comeback pup", alt: "spot-cli: Spot does zoomies after tests go from red to green", from: ["spot-cli:docs/shot-comeback.png"], project: "spot-cli" },
  { id: "moodboard-board", kind: "screenshot", title: "Moodboard: pinboard", alt: "Spot moodboard: portraits pinned to a cork board", from: ["spot-moodboard:docs/board.jpg"], project: "spot-moodboard" },
  { id: "moodboard-gallery", kind: "screenshot", title: "Moodboard: gallery", alt: "Spot moodboard: a clean masonry gallery of portraits", from: ["spot-moodboard:docs/gallery.jpg"], project: "spot-moodboard" },
  { id: "moodboard-cozy", kind: "screenshot", title: "Moodboard: cozy", alt: "Spot moodboard: the cozy Christmas look on a dark wall", from: ["spot-moodboard:docs/cozy.jpg"], project: "spot-moodboard" },
  { id: "camp-yard", kind: "screenshot", title: "Spot the tutor", alt: "edu-code-camp in the yard look, with Spot as the tutor in the welcome card", from: ["edu-code-camp:docs/images/look-yard.webp"], project: "edu-code-camp" },

  // Animations (recordings of the games)
  { id: "anim-hd", kind: "animation", title: "Spot-light HD in motion", alt: "Animation: Spot chasing the laser dot around the living room", from: ["spot-light-hd:docs/demo.webp"], project: "spot-light-hd" },
  { id: "anim-classic", kind: "animation", title: "Spot-light in motion", alt: "Animation: Spot running after the dot on the teal rug", from: ["spot-light:docs/demo.webp"], project: "spot-light" },
  { id: "anim-saver", kind: "animation", title: "Screensaver, 3D", alt: "Animation: Spot napping by the fire in the 3D screensaver", from: ["spot-screensaver:docs/demo.webp"], project: "spot-screensaver" },
  { id: "anim-saver-vector", kind: "animation", title: "Screensaver, vector", alt: "Animation: the vector screensaver, Spot napping and dreaming", from: ["spot-screensaver:docs/vector-demo.webp"], project: "spot-screensaver" },
  { id: "anim-fetch", kind: "animation", title: "Fetch in motion", alt: "Animation: a ball is thrown across the park and Spot runs after it", from: ["spot-fetch:docs/demo.webp"], project: "spot-fetch" },
  { id: "anim-snake", kind: "animation", title: "Biscuit Snake in motion", alt: "Animation: Spot's biscuit snake eating biscuits", from: ["spot-snake:docs/demo.gif"], project: "spot-snake" },
  { id: "anim-cli", kind: "animation", title: "spot-cli in motion", alt: "Animation: Spot reacting to passing and failing tests in the terminal", from: ["spot-cli:docs/demo.gif"], project: "spot-cli" },
  { id: "anim-cli-room", kind: "animation", title: "spot-cli room", alt: "Animation: petting, feeding and playing with Spot in his terminal room", from: ["spot-cli:docs/room.gif"], project: "spot-cli" },
  { id: "anim-moodboard", kind: "animation", title: "Moodboard in motion", alt: "Animation: switching between the three moodboard looks", from: ["spot-moodboard:docs/demo.webp"], project: "spot-moodboard" },
  { id: "anim-camp", kind: "animation", title: "edu-code-camp in motion", alt: "Animation: a lesson in edu-code-camp, with Spot as the tutor", from: ["edu-code-camp:docs/images/demo.gif"], project: "edu-code-camp" },

  // 3D
  { id: "scan-blanket", kind: "model", title: "3D model: Spot in a blanket", alt: "A 3D model of Spot sitting with a bone-print blanket over his back", from: ["spot-screensaver:assets/spot-blanket.glb", "BlackLabSpotsShop:public/models/spot-model-2.glb"], project: "spot-screensaver", ai: true },
];

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 256 << 20, ...opts });
const parse = (s) => { const i = s.indexOf(":"); return { repo: s.slice(0, i), path: s.slice(i + 1) }; };
const branches = {};
const branchOf = (repo) => (branches[repo] ??= BRANCH[repo] || sh("gh", ["api", `repos/${OWNER}/${repo}`, "--jq", ".default_branch"]).trim());

async function source(ref) {
  const { repo, path } = parse(ref);
  const file = join(cache, "src", repo, path);
  if (!existsSync(file)) {
    const url = `https://raw.githubusercontent.com/${OWNER}/${repo}/${branchOf(repo)}/${path}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return file;
}

const size = (f) => sh("magick", ["identify", "-format", "%w %h\n", f]).trim().split("\n")[0].split(" ").map(Number);
const webp = (from, to, q) => sh("cwebp", ["-quiet", "-metadata", "none", "-q", String(q), "-alpha_q", "90", from, "-o", to]);
const strip = (f) => sh("exiftool", ["-q", "-all=", "-overwrite_original", f]);
// after stripping, write back only the licence and author as XMP, so they travel with the file
const SITE = "https://gitguy268.github.io/spot-gallery/";
const CC = "https://creativecommons.org/licenses/by-sa/4.0/";
const tag = (f, ai) => sh("exiftool", ["-q", "-overwrite_original",
  "-XMP-dc:Creator=Lucas Van De Weerd",
  "-XMP-dc:Rights=© 2026 Lucas Van De Weerd. Licensed under CC BY-SA 4.0.",
  `-XMP-xmpRights:WebStatement=${SITE}`, "-XMP-xmpRights:Marked=True",
  `-XMP-cc:License=${CC}`, "-XMP-cc:AttributionName=Lucas Van De Weerd", `-XMP-cc:AttributionURL=${SITE}`,
  ...(ai ? ["-XMP-iptcExt:DigitalSourceType=http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"] : []),
  f]);

// a still image: strip, pixelate masks, cap the size
function still(src, out, mask = [], frame) {
  const args = frame == null ? [`${src}[0]`] : [src, "-coalesce"];
  if (frame > 0) args.push("-delete", `0-${frame - 1}`);
  if (frame != null) args.push("-delete", "1--1");
  args.push("-auto-orient", "-strip", "-colorspace", "sRGB");
  for (const [x, y, w, h] of mask) {
    // blocks of ~1/14 of the box, so no engraving survives
    args.push("(", "+clone", "-crop", `${w}x${h}+${x}+${y}`, "+repage",
      "-scale", "7%", "-scale", `${w}x${h}!`, ")", "-geometry", `+${x}+${y}`, "-composite");
  }
  args.push("-resize", "2048x2048>", out);
  sh("magick", args);
}

const tmp = join(cache, "tmp");
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
for (const d of ["img", "thumb", "anim", "3d"]) {
  rmSync(join(root, "media", d), { recursive: true, force: true });
  mkdirSync(join(root, "media", d), { recursive: true });
}

const out = [];
const seen = new Set();
for (const it of items) {
  if (seen.has(it.id)) throw new Error(`duplicate id ${it.id}`);
  seen.add(it.id);
  const src = await source(it.from[0]);
  const ext = extname(src).toLowerCase();
  const png = join(tmp, `${it.id}.png`);
  const entry = { id: it.id, kind: it.kind, title: it.title, alt: it.alt, sources: it.from.map(parse) };
  if (it.project) entry.project = it.project;
  if (it.ai || it.kind === "ai") entry.ai = true;
  const img = join(root, "media/img", `${it.id}.webp`);

  if (it.kind === "animation") {
    const file = `media/anim/${it.id}${ext}`;
    copyFileSync(src, join(root, file));
    strip(join(root, file));
    const frames = Number(sh("magick", ["identify", "-format", "%n\n", src]).split("\n")[0]);
    still(src, png, [], it.frame ?? Math.floor(frames / 2));
    webp(png, img, 82);
    entry.anim = file;
    entry.frames = frames;
  } else if (it.kind === "model") {
    const file = `media/3d/${it.id}.glb`;
    copyFileSync(src, join(root, file));
    sh("node", [join(root, "scripts/render-glb.mjs"), src, png, "1400"], { stdio: ["ignore", "ignore", "inherit"] });
    sh("magick", [png, "-trim", "+repage", "-bordercolor", "none", "-border", "4%", png]);
    webp(png, img, 84);
    entry.model = file;
  } else if (ext === ".webp" && !it.mask) {
    // already clean and web-sized: keep the bytes, only make sure no metadata is left
    copyFileSync(src, img);
    strip(img);
    sh("magick", [`${src}[0]`, png]);
  } else {
    still(src, png, it.mask);
    webp(png, img, ext === ".png" && it.kind !== "photo" ? 90 : 84);
  }
  const thumb = join(root, "media/thumb", `${it.id}.webp`);
  const tpng = join(tmp, `${it.id}-t.png`);
  sh("magick", [png, "-resize", "720x720>", tpng]);
  webp(tpng, thumb, 78);
  const [w, h] = size(img);
  entry.w = w; entry.h = h;
  for (const f of [img, thumb, entry.anim && join(root, entry.anim)].filter(Boolean)) tag(f, entry.ai);
  entry.bytes = statSync(join(root, entry.anim || entry.model || `media/img/${it.id}.webp`)).size;
  out.push(entry);
  console.log(`${it.kind.padEnd(10)} ${it.id.padEnd(18)} ${w}x${h}`);
}

writeFileSync(join(root, "data.js"),
  "// Generated by scripts/prepare-media.mjs. Do not edit by hand.\n" +
  `window.SPOT_MEDIA = ${JSON.stringify(out, null, 1)};\n`);
rmSync(tmp, { recursive: true, force: true });
console.log(`${out.length} items written`);
