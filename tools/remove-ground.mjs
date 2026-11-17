#!/usr/bin/env node
// node tools/remove-ground.mjs in.png out.png [minLum]
// Removes a pale ground patch or shadow smear under a raw sprite (ported from Tiny Coffee): floods
// from the lowest opaque light pixels through light pixels and is stopped by the dark ink outline.
// Run it on a raw candidate, look at the result, then --install the result with gen-art.mjs.
import { sharp } from "./lib.mjs";
const [inp, out, minLum = "165"] = process.argv.slice(2);
const { data, info } = await sharp(inp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const n = w * h;
const lum = (p) => data[p * 4] * 0.3 + data[p * 4 + 1] * 0.59 + data[p * 4 + 2] * 0.11;
const light = (p) => data[p * 4 + 3] > 40 && lum(p) > Number(minLum);
let bottom = 0;
for (let p = n - 1; p >= 0; p--) if (data[p * 4 + 3] > 200) { bottom = Math.floor(p / w); break; }
const seen = new Uint8Array(n), q = [];
for (let y = bottom - 6; y <= bottom; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (light(p) && !seen[p]) { seen[p] = 1; q.push(p); } }
for (let i = 0; i < q.length; i++) { const p = q[i], x = p % w; for (const r of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (r >= 0 && r < n && !seen[r] && light(r)) { seen[r] = 1; q.push(r); } }
console.log("erased", q.length, "of", n, "bottom row", bottom);
for (const p of q) data[p * 4 + 3] = 0;
await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toFile(out);
