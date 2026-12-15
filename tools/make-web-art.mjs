#!/usr/bin/env node
// Web copies of the art: assets/art/*.png → assets/art/web/*.webp, scaled to what a browser shows
// (src/ui/art/images.web.ts). The native apps keep the PNGs. Run again after any art change:
//   node tools/make-web-art.mjs
import fs from "node:fs";
import path from "node:path";
import { root, sharp } from "./lib.mjs";

// Longest edge in pixels: about 2-3x the largest size each kind is drawn at on a phone.
const MAX = [
  [/^hive_/, 640],
  [/^queen_/, 384],
  [/^bee_/, 128],
  [/^jelly$/, 96],
  [/./, 256], // flower patch, beekeeper, truck, decorations
];

const src = path.join(root, "assets/art");
const out = path.join(src, "web");
fs.mkdirSync(out, { recursive: true });

let before = 0;
let after = 0;
for (const file of fs.readdirSync(src).filter((f) => f.endsWith(".png")).sort()) {
  const name = path.basename(file, ".png");
  const max = MAX.find(([re]) => re.test(name))[1];
  const target = path.join(out, `${name}.webp`);
  await sharp(path.join(src, file))
    .resize(max, max, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(target);
  const a = fs.statSync(path.join(src, file)).size;
  const b = fs.statSync(target).size;
  before += a;
  after += b;
  console.log(`${name.padEnd(16)} ${String(Math.round(a / 1024)).padStart(4)} KB → ${String(Math.round(b / 1024)).padStart(3)} KB (${max}px)`);
}
console.log(`${"total".padEnd(16)} ${String(Math.round(before / 1024)).padStart(4)} KB → ${String(Math.round(after / 1024)).padStart(3)} KB`);
