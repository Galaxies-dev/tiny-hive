#!/usr/bin/env node
// Derives the other app pictures from assets/images/icon.png (the generated AppIcon, 1024, opaque)
// and assets/art/hive_4.png, so nothing of the Expo template is left. Run after either changed.
// Ported from Tiny Trade. Also puts the icon into the iOS icon bundle assets/expo.icon (app.json ios.icon).
//   android-icon-foreground.png  the icon at 72%, its edges faded out (adaptive icons crop the outer third)
//   android-icon-background.png  the icon's own cream-to-peach gradient
//   android-icon-monochrome.png  the grand hive's silhouette (themed icons)
//   splash-icon.png              the grand hive cut-out (shown on paper #FBF3E4, see app.json)
//   favicon.png                  the icon with rounded corners
import fs from "node:fs";
import path from "node:path";
import { root, sharp } from "./lib.mjs";

const images = path.join(root, "assets/images");
const icon = path.join(images, "icon.png");
const cog = path.join(root, "assets/art/hive_4.png");
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const svg = (s) => Buffer.from(s);

// The background gradient: the icon's own edge colours, top and bottom.
const edge = async (top) => {
  const { data } = await sharp(icon).extract({ left: 0, top, width: 1024, height: 8 }).resize(1, 1).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return `rgb(${data[0]},${data[1]},${data[2]})`;
};
const [topColour, bottomColour] = [await edge(0), await edge(1016)];
await sharp(svg(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${topColour}"/><stop offset="1" stop-color="${bottomColour}"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/></svg>`))
  .png().toFile(path.join(images, "android-icon-background.png"));

const inner = 736;
const fade = await sharp(svg(`<svg xmlns="http://www.w3.org/2000/svg" width="${inner}" height="${inner}"><defs><filter id="b"><feGaussianBlur stdDeviation="34"/></filter></defs><rect x="70" y="70" width="${inner - 140}" height="${inner - 140}" rx="150" fill="#fff" filter="url(#b)"/></svg>`)).png().toBuffer();
const faded = await sharp(icon).resize(inner, inner).ensureAlpha().composite([{ input: fade, blend: "dest-in" }]).png().toBuffer();
const pad = (1024 - inner) / 2;
await sharp(faded).extend({ top: pad, bottom: pad, left: pad, right: pad, background: clear }).png().toFile(path.join(images, "android-icon-foreground.png"));

const shape = await sharp(cog).resize(520, 520, { fit: "contain", background: clear }).extractChannel("alpha").toBuffer();
const white = await sharp({ create: { width: 520, height: 520, channels: 3, background: "#ffffff" } }).joinChannel(shape).png().toBuffer();
await sharp(white).extend({ top: 252, bottom: 252, left: 252, right: 252, background: clear }).png().toFile(path.join(images, "android-icon-monochrome.png"));

await sharp(cog).png().toFile(path.join(images, "splash-icon.png"));

const round = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="21" fill="#fff"/></svg>`);
await sharp(icon).resize(96, 96).ensureAlpha().composite([{ input: round, blend: "dest-in" }]).png().toFile(path.join(images, "favicon.png"));
// The iOS icon bundle (Icon Composer format): one full-bleed layer, the opaque icon itself.
const bundle = path.join(root, "assets/expo.icon");
await sharp(icon).png().toFile(path.join(bundle, "Assets/icon.png"));
const [r, g, b] = await (async () => {
  const { data } = await sharp(icon).extract({ left: 0, top: 0, width: 1024, height: 8 }).resize(1, 1).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return [...data].map((v) => (v / 255).toFixed(5));
})();
const iconJson = {
  fill: { solid: `extended-srgb:${r},${g},${b},1.00000` },
  groups: [
    {
      layers: [{ "image-name": "icon.png", name: "icon", glass: false }],
      shadow: { kind: "neutral", opacity: 0.5 },
      translucency: { enabled: false, value: 0.5 },
    },
  ],
  "supported-platforms": { circles: ["watchOS"], squares: "shared" },
};
fs.writeFileSync(path.join(bundle, "icon.json"), JSON.stringify(iconJson, null, 2) + "\n");
console.log("app icons written");
