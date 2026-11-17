#!/usr/bin/env node
// Generates Tiny Hive's art from tools/art-manifest.json into assets/art/ (and the app icon into
// assets/images/icon.png). Ported from Tiny Trade's tools/gen-art.mjs (itself from Tiny Coffee). Uses
// the shared image pipeline (~/Developer/image-creation: its OpenAI key and node_modules; set
// IMAGE_PIPELINE to it when running from somewhere else). Quality is "low" unless the manifest entry
// or --quality says otherwise.
//
// Everything is in the family's storybook ink look (bold dark-brown ink outlines, flat cel fills, a
// light painted texture, warm honey-and-cream daylight): no glossy toy 3D look. Only the app icon
// keeps the soft rounded rendering of its sibling icons.
//
//   node tools/gen-art.mjs                 generate everything that is missing
//   node tools/gen-art.mjs --only a,b      only these names
//   node tools/gen-art.mjs --force         regenerate even if the image exists
//   node tools/gen-art.mjs --quality medium        override every entry's quality
//   node tools/gen-art.mjs --model gpt-image-1.5   override every entry's model
//
// Picking by eye (assets/ is not touched until --install; tools/candidates is git-ignored):
//   node tools/gen-art.mjs --only hive_1 --candidates 2 --out tools/candidates --preview
//       writes tools/candidates/hive_1_1.png, _2 (numbering continues over what is there) and, with
//       --preview, the cut-out, trimmed, final-size version next to each (hive_1_1.final.png)
//   node tools/gen-art.mjs --install hive_1=tools/candidates/hive_1_2.png
//       sizes and converts that file like a fresh generation and puts it in assets/
// Every fresh generation also keeps its raw picture in tools/candidates/raw/<name>.png; before a
// --force regeneration the first try is copied to tools/first-outputs/ (both git-ignored).
// After the icon or hive_4 changed: node tools/make-app-icons.mjs
//
// A manifest entry is { name, kind, description } plus, optionally:
//   refs     style reference pictures. With refs the picture is made with images.edit, so the model
//            copies their look. Either the name of a set in `refSets` below or a list of paths: a
//            path is relative to the folder the pipeline lives in (~/Developer), "art:<name>" is a
//            picture already in assets/art and "repo:<path>" a file in this repository. A kind names
//            a default set (`refs` in `kinds`).
//   fidelity "high" keeps the refs' details more faithfully (images.edit's input_fidelity); for the
//            hive's growth stages and a new pose of the queen
//   px       final square size in pixels (overrides the kind's)
//   flop     true mirrors the picture left-right (a bee or truck drawn facing left)
//   model    default gpt-image-1.5
//   quality  default low
//
// Order matters for the sets that copy an approved picture: hive_1 before hive_2..4, bee_worker
// before the other bees, queen_point before queen_cheer. A set whose "art:" picture is not there
// yet simply goes without it, so run those first ones on their own (--only) before the rest.
//
// Shipped (all low quality, 29 pictures generated on 17.11.2026; first tries in tools/first-outputs):
// - hive_1: candidate 1 of 2 from the second try (the first came out fuzzy and plush, not inked;
//   the manifest now asks for flat cel straw).
// - hive_3: candidate 2 of 2 from the second try (the first was a single dome, not two tiers).
// - queen_point: candidate 3 (the crown was a brown lump in tries 1 and 2).
// - queen_cheer: candidate 1 of 2 from the second try (the first had a grey ground shadow, erased
//   with tools/remove-ground.mjs, and only a tiny crown).
// - Everything else is the first and only picture.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const pipeline = process.env.IMAGE_PIPELINE || path.resolve(root, "../image-creation");
const siblings = path.dirname(pipeline);
const require = createRequire(path.join(pipeline, "package.json"));
const OpenAI = require("openai").default ?? require("openai");
const { toFile } = require("openai");
const sharp = require("sharp");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const list = (name) => opt(name, "").split(",").filter(Boolean);
const qualityOverride = opt("quality", null);
const modelOverride = opt("model", null);
const only = list("only");
const force = flag("force");
const preview = flag("preview");
const concurrency = Number(opt("concurrency", "4"));
const candidates = Number(opt("candidates", "0"));
const outDir = opt("out", null);
const installs = list("install").map((pair) => pair.split("="));
if (candidates && !outDir) throw new Error("--candidates needs --out <folder>");

const env = fs.readFileSync(path.join(pipeline, ".env"), "utf8");
const apiKey = env.match(/^OPENAI_API_KEY=(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");
if (!apiKey) throw new Error(`No OPENAI_API_KEY in ${pipeline}/.env`);
const openai = new OpenAI({ apiKey });

const noText =
  "FORBIDDEN: any text, words, letters, numbers, labels, signs with writing, or logos. Zero typography. Jar labels, signs and flags stay blank";

// The family's storybook ink look for a single cut-out sprite (worded as in Tiny Trade).
const spriteStyle =
  "The style: a clean cartoon storybook look with very thick, bold, confident ink outlines in a very dark chocolate brown (#3B2A1E), almost black, around the whole silhouette and around every single part and interior detail (heavy lines of even weight, exactly as heavy and dark as on the references), flat cel-style colour fills with simple soft shading in two tones and only a light painted texture, bright warm daylight. Matte, hand-made and cosy. Not a 3D render, not smooth glossy plastic or clay, no shiny specular highlights, no gradients like an app icon, not a soft painting, no shapes without outlines: it must look drawn with ink lines like the references";
const spritePalette =
  "Colours: a warm cosy honey-meadow palette: paper cream (#FBF3E4), honey gold (#F2B33D) and amber, fresh grass green (#9BC27A), dark ink brown (#3B2A1E), straw and wheat tan, warm wood brown, with small accents of flower pink, lavender, sky blue and poppy red. No neon, no purple cast, not dark or gloomy";
const cutOut =
  "centred, fully visible with a small margin on all sides, isolated on a fully transparent background with a hard crisp inked edge: no ground, no floor, no table, no drop shadow or cast shadow under it, no glow or halo around it, no scenery, no sky, no sparkles, no motion lines. The picture ends at the subject's own ink outline: under it there is nothing at all, no painted ground patch, no smear, no loose brush strokes. Glass is painted solid in opaque pale colours, not see-through";
const spriteRefs =
  "in exactly the art style of the reference images (a market stall in a storybook town, a small wooden stand, a coffee cup, a honey pot and, if there are more, sprites of this same game; they are for style only, do not copy them or their contents)";

const sprite = (px, refs, intro, extra, people = false) => ({
  size: "1024x1024",
  resize: [px, px],
  background: "transparent",
  matte: true,
  format: "png",
  refs,
  prompt: (d) =>
    `Draw a NEW hand-drawn game sprite of the ${intro} described below, for a cosy idle game about a little beehive on a grass island, ${spriteRefs}. ${spriteStyle}. ${spritePalette}. ${extra} Subject: ${d}. One single subject, ${cutOut}${people ? "" : ", no people, no hands"}. ${noText}`,
});

// The hive on its little floating grass island: the same camera for all four growth stages.
const island =
  "The hive stands in the middle of its own small rounded floating island: a flat, soft, cushion-like top of fresh grass green (#9BC27A) with a few tiny tufts and two or three tiny daisies, and under it a short rounded underside of warm brown earth with a few little stones and roots, like a tiny floating island in a storybook. Seen from the front and slightly from above (a gentle three-quarter top view), the island's flat top an oval. The island is part of the sprite and its inked lower edge is where the sprite ends: no water, no sky, no clouds around it.";

// One prompt recipe per kind of asset.
const kinds = {
  // The first hive: defines the hive, the island and the camera.
  hive: sprite(1024, "sprites", "straw beehive on its grass island", island),
  // Hive growth stages 2-4: copy hive_1 (refs art:hive_1, fidelity high).
  hivestage: {
    ...sprite(1024, "hive", "straw beehive on its grass island", island),
    prompt: (d) =>
      `The SAME straw skep beehive and the SAME little floating grass island as in the FIRST reference image, drawn in exactly the same hand-drawn ink art style, line weight, colours, straw texture and camera angle (front, slightly from above), centred in the same way, but at a later growth stage: ${d}. The other reference images are for style only. ${spriteStyle}. ${spritePalette}. ${island} One single hive on one island, ${cutOut}, no people, no hands. ${noText}`,
  },
  // A bee that flies around the hive: reads at about 40 pt.
  bee: sprite(
    256,
    "bees",
    "little flying bee",
    "Seen in a flat side view (profile) as it flies, its head and face pointing to the RIGHT edge of the picture, both small translucent-looking wings painted solid pale cream-white with a faint sky-blue tint and ink outlines, raised above its back. Cute and round with a big friendly head, big dark round eyes with a white shine and a tiny smile, two little antennae. Few, big, simple shapes with extra thick outlines that read at the size of a fingertip."
  ),
  // Objects on the island and in the shop (flower patch, beekeeper, truck).
  object: sprite(
    384,
    "sprites",
    "game object",
    "Seen from the front and a little from above, filling most of the picture. Few, big, simple shapes with thick outlines that read at a small size.",
    true
  ),
  // Island decorations bought with upgrades.
  deco: sprite(
    384,
    "decos",
    "small island decoration",
    "It is a small decoration that the game places on the grass of a tiny floating island next to a beehive: seen from the front and a little from above, few, big, simple shapes with thick outlines, filling most of the picture. It stands on nothing: no grass patch, no soil, no ground under it."
  ),
  // A small symbol for the interface: reads at 28 pt.
  icon: sprite(
    256,
    "sprites",
    "interface icon",
    "It is a small interface icon: ONE big, bold, chunky, simple shape seen straight from the front, with very few interior details, extra thick outlines and strong clear colours, filling most of the picture, so it still reads at the size of a fingertip."
  ),
  // The queen bee, the guide (square, bigger). The first pose.
  guide: {
    size: "1024x1024",
    resize: [512, 512],
    background: "transparent",
    matte: true,
    format: "png",
    refs: "guide",
    prompt: (d) =>
      `Draw a NEW hand-drawn mascot character for a cosy storybook idle game about a little beehive, ${spriteRefs}. ${spriteStyle}. ${spritePalette}. Character: ${d}. Full body, head to feet fully visible with a margin on all sides. One single character, ${cutOut}. ${noText}`,
  },
  // Another pose of a character that already exists (refs: its picture, fidelity high).
  pose: {
    size: "1024x1024",
    resize: [512, 512],
    background: "transparent",
    matte: true,
    format: "png",
    prompt: (d) =>
      `The same character as in the reference image, in exactly the same hand-drawn ink art style, line weight, proportions, face, markings, clothes and level of detail, and in exactly the same colours, sampled from the reference. Drawn in a new pose: ${d}. Full body, head to feet fully visible with a little margin on all sides. One single character, ${cutOut}. ${noText}`,
  },
  // The app icon, in the family of the Tiny Harvest, Tiny Hospital and Tiny Trade icons.
  appicon: {
    size: "1024x1024",
    resize: [1024, 1024],
    background: "opaque",
    format: "png",
    refs: "siblingIcons",
    prompt: (d) =>
      `Create a NEW mobile game app icon that clearly belongs to the same family as the reference app icons: the same soft, chunky, rounded cartoon rendering with gentle shading, and above all the same background: a very pale, calm, warm cream-to-soft-peach gradient (cream white at the top, soft peach-pink towards the bottom, as in the references), with a soft white glow behind the subject and a few tiny faint white four-point sparkles. The background stays pale and desaturated: no yellow, no orange, no brown, no blue, no strong colour, so that the subject is by far the most saturated and contrasting thing in the picture. The subject itself looks warm, cosy and hand-made: matte painted straw, grass and wood with soft painterly shading and a soft dark-brown outline, like a storybook illustration, NOT shiny plastic, not glossy, no hard specular highlights, not a slick 3D render. Subject: ${d}. One single big subject, centred, filling about 70% of the height, with a clear, strong silhouette that still reads at thumbnail size. Full-bleed square: the background runs to all four edges, no border, no frame, no rounded corners. ${noText}`,
  },
};

const manifest = JSON.parse(fs.readFileSync(path.join(here, "art-manifest.json"), "utf8"));
const artDir = path.join(root, "assets/art");

function target(asset) {
  const kind = kinds[asset.kind];
  const ext = kind.format === "jpeg" ? "jpg" : "png";
  if (asset.kind === "appicon") return { dir: path.join(root, "assets/images"), file: "icon.png" };
  return { dir: artDir, file: `${asset.name}.${ext}` };
}

// Named sets of reference pictures, so the manifest (or a kind) can say "refs": "bees".
const hospitalArt = "TinyHospital/TinyHospital/Resources/Assets.xcassets";
const harvestArt = "tiny-harvest/harvest-game/assets/images";
const lemonadeArt = "tiny-lemonade/TinyLemonade/Resources/Assets.xcassets";
const coffeeArt = "tiny-coffee/TinyCoffee/Resources/Assets.xcassets";
const tradeArt = "tiny-trade/assets/art";
const inkStall = "tiny-lemonade/tools/art-refs/ink_stall.png";
const inkStand = `${lemonadeArt}/stand_2.imageset/stand_2.png`;
const latte = `${coffeeArt}/drink_latte.imageset/drink_latte.png`;
// Tiny Trade's approved honey pot: the family's ink sprite look on a honey subject.
const honeyPot = `${tradeArt}/good_honey.png`;
const style = [inkStall, inkStand, latte, honeyPot];
const refSets = {
  // Style only, for sprites.
  sprites: style,
  // Hive stages copy the approved first hive (FIRST image, with fidelity high).
  hive: ["art:hive_1", ...style],
  // The bees copy the approved worker bee.
  bees: [...style, "art:bee_worker"],
  // The decorations share the approved hive's island scale and line weight.
  decos: [...style, "art:hive_1"],
  // The guide: also Tiny Trade's guide gull, so the family's mascots match.
  guide: [...style, `${tradeArt}/guide_point.png`],
  siblingIcons: [`${hospitalArt}/AppIcon.appiconset/icon.png`, `${harvestArt}/icon.png`, "tiny-trade/assets/images/icon.png"],
};
const artFile = (name) => {
  const file = fs.existsSync(artDir) && fs.readdirSync(artDir).find((f) => f.replace(/\.(png|jpe?g)$/, "") === name);
  return file ? path.join(artDir, file) : null;
};
// An "art:" picture that is not made yet (or is the asset itself) is left out.
const refsOf = (asset) => {
  const refs = asset.refs ?? kinds[asset.kind].refs ?? [];
  return (typeof refs === "string" ? refSets[refs] : refs).filter(
    (ref) => !ref.startsWith("art:") || (ref !== `art:${asset.name}` && artFile(ref.slice(4)))
  );
};

// A reference picture goes up 1024 px on its long side: enough to carry the style.
async function reference(ref) {
  let file = ref.startsWith("repo:") ? path.join(root, ref.slice("repo:".length)) : path.resolve(siblings, ref);
  if (ref.startsWith("art:")) file = artFile(ref.slice("art:".length));
  const buffer = await sharp(file).resize(1024, 1024, { fit: "inside" }).png().toBuffer();
  return toFile(buffer, `${path.basename(file).replace(/\.\w+$/, "")}.png`, { type: "image/png" });
}

// Asks for `n` pictures of the asset; raw PNG buffers.
async function request(asset, n) {
  const kind = kinds[asset.kind];
  const options = {
    model: modelOverride ?? asset.model ?? "gpt-image-1.5",
    prompt: kind.prompt(asset.description),
    n,
    size: kind.size,
    quality: qualityOverride ?? asset.quality ?? "low",
    output_format: "png",
    background: kind.background,
  };
  const refs = refsOf(asset);
  const response = refs.length
    ? await openai.images.edit({
        ...options,
        image: await Promise.all(refs.map(reference)),
        ...(asset.fidelity ? { input_fidelity: asset.fidelity } : {}),
      })
    : await openai.images.generate(options);
  return response.data.map((d) => Buffer.from(d.b64_json, "base64"));
}

// Cuts a picture out hard along its ink outline (kinds with `matte`). The model's "transparent"
// pictures are not clean: the body is only 98% opaque, and it likes to add a soft see-through
// ground shadow or glow. Everything under 38% opacity goes, everything over 88% becomes solid, and
// specks that are left floating beside the object are dropped. (A painted, opaque ground patch
// cannot be removed this way: pick another candidate.)
async function matte(raw) {
  const { data, info } = await sharp(raw).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const count = width * height;
  for (let p = 0; p < count; p++) {
    data[p * 4 + 3] = Math.max(0, Math.min(255, Math.round(((data[p * 4 + 3] - 96) * 255) / 128)));
  }
  const speck = count * 0.0002;
  const seen = new Uint8Array(count);
  for (let start = 0; start < count; start++) {
    if (seen[start] || data[start * 4 + 3] === 0) continue;
    const island = [start];
    seen[start] = 1;
    for (let i = 0; i < island.length; i++) {
      const p = island[i];
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q >= 0 && q < count && !seen[q] && data[q * 4 + 3] > 0) {
          seen[q] = 1;
          island.push(q);
        }
      }
    }
    if (island.length < speck) for (const p of island) data[p * 4 + 3] = 0;
  }
  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

// Sizes and converts a raw picture: the final file's bytes. A cut-out is trimmed to its subject and
// centred in its square with a 4% margin, so every sprite of a set fills its box the same way.
async function finish(asset, raw) {
  const kind = kinds[asset.kind];
  const [width, height] = asset.px ? [asset.px, asset.px] : kind.resize;
  const opaque = kind.background === "opaque";
  let image;
  if (opaque) {
    image = sharp(raw).resize(width, height, { fit: "cover" }).flatten({ background: "#F7EBD3" });
  } else {
    const clear = { r: 0, g: 0, b: 0, alpha: 0 };
    const pad = Math.round(width * 0.04);
    const cut = await sharp(kind.matte ? await matte(raw) : raw).trim({ threshold: 1 }).toBuffer();
    image = sharp(cut)
      .resize(width - 2 * pad, height - 2 * pad, { fit: "contain", background: clear })
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background: clear });
  }
  if (asset.flop) image = image.flop();
  return (kind.format === "jpeg" ? image.jpeg({ quality: 88 }) : image.png()).toBuffer();
}

async function install(asset, raw) {
  const out = target(asset);
  const dir = outDir ?? out.dir;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, out.file), await finish(asset, raw));
}

async function generate(asset) {
  if (!kinds[asset.kind]) throw new Error(`${asset.name}: unknown kind ${asset.kind}`);
  if (candidates) {
    fs.mkdirSync(outDir, { recursive: true });
    const files = [];
    let index = 1;
    for (const raw of await request(asset, candidates)) {
      while (fs.existsSync(path.join(outDir, `${asset.name}_${index}.png`))) index++;
      fs.writeFileSync(path.join(outDir, `${asset.name}_${index}.png`), raw);
      if (preview) fs.writeFileSync(path.join(outDir, `${asset.name}_${index}.final.png`), await finish(asset, raw));
      files.push(`${asset.name}_${index}.png`);
    }
    console.log(`  ${files.join(" ")}`);
    return "ok";
  }
  const out = target(asset);
  if (fs.existsSync(path.join(out.dir, out.file)) && !force) return "skip";
  const [raw] = await request(asset, 1);
  // A regeneration keeps the first try (the video shows first outputs).
  const firstDir = path.join(here, "first-outputs");
  if (fs.existsSync(path.join(out.dir, out.file)) && !fs.existsSync(path.join(firstDir, out.file))) {
    fs.mkdirSync(firstDir, { recursive: true });
    fs.copyFileSync(path.join(out.dir, out.file), path.join(firstDir, out.file));
  }
  // The raw picture is kept too, so a sprite can be re-cut without paying for it again.
  fs.mkdirSync(path.join(here, "candidates/raw"), { recursive: true });
  fs.writeFileSync(path.join(here, "candidates/raw", `${asset.name}.png`), raw);
  await install(asset, raw);
  return "ok";
}

if (installs.length) {
  for (const [name, file] of installs) {
    const asset = manifest.find((a) => a.name === name);
    if (!asset || !file) throw new Error(`--install ${name}=${file}: unknown asset or missing file`);
    await install(asset, fs.readFileSync(file));
    console.log(`✓ installed ${name}`);
  }
  process.exit(0);
}

const queue = manifest.filter((a) => only.length === 0 || only.includes(a.name));
let failed = 0;
async function worker() {
  for (let asset = queue.shift(); asset; asset = queue.shift()) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const result = await generate(asset);
        if (result === "ok") console.log(`✓ ${asset.name}`);
        break;
      } catch (error) {
        if (attempt === 3) {
          failed++;
          console.error(`✗ ${asset.name}: ${error.message}`);
        } else await new Promise((r) => setTimeout(r, 4000 * attempt));
      }
    }
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
