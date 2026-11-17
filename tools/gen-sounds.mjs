#!/usr/bin/env node
// Synthesizes the game's sounds into assets/sounds/*.wav (16-bit mono, 44.1 kHz). Made from
// scratch here, no samples, so there's nothing to license or credit. Deterministic: running it
// again gives the same files.
//
//   node tools/gen-sounds.mjs
import fs from "node:fs";
import path from "node:path";

const RATE = 44100;
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "assets", "sounds");

/** Soft bell: a few inharmonic partials, each fading faster the higher it is. */
function bell(t, freq, decay = 6) {
  const partials = [
    [1, 1],
    [2.0, 0.35],
    [2.76, 0.18],
    [5.4, 0.06],
  ];
  let v = 0;
  for (const [mul, amp] of partials) v += amp * Math.sin(2 * Math.PI * freq * mul * t) * Math.exp(-t * decay * mul);
  return v;
}

/** Attack in seconds, then the given body. */
const attack = (t, a = 0.004) => Math.min(t / a, 1);

function render(seconds, fn) {
  const n = Math.round(seconds * RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / RATE);
  // Normalize to -3 dBFS and fade the last 10 ms so nothing clicks.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 0 ? 0.7 / peak : 1;
  const fade = Math.round(0.01 * RATE);
  for (let i = 0; i < n; i++) out[i] *= gain * Math.min(1, (n - i) / fade);
  return out;
}

/** Notes: [startSeconds, freq, decay, level] played as bells. */
const notes = (list) => (t) => list.reduce((v, [s, f, d = 6, l = 1]) => (t >= s ? v + l * attack(t - s) * bell(t - s, f, d) : v), 0);

const SOUNDS = {
  // A soft wooden "boop" with a little pitch drop.
  tap: render(0.09, (t) => {
    const f = 560 - 1800 * t;
    return attack(t, 0.002) * Math.exp(-t * 45) * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t));
  }),
  // Tiny click for the count-up.
  tick: render(0.03, (t) => attack(t, 0.001) * Math.exp(-t * 160) * Math.sin(2 * Math.PI * 1760 * t)),
  // Two-note chime: bought a bee.
  buy: render(0.35, notes([[0, 659.25, 9], [0.07, 987.77, 8]])),
  // Rising sparkle: bought an upgrade.
  upgrade: render(0.6, notes([[0, 1046.5, 7], [0.06, 1318.5, 7], [0.12, 1568, 6], [0.2, 2093, 5, 0.6]])),
  // The big one: collect "While you were away" (arpeggio up, bell tail).
  collect: render(1.1, notes([[0, 523.25, 5], [0.08, 659.25, 5], [0.16, 783.99, 5], [0.24, 1046.5, 3.5], [0.24, 523.25, 3, 0.5]])),
  // New queen: slow major chord with a gentle vibrato.
  queen: render(1.8, (t) => {
    const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t);
    const chord = [[0, 523.25], [0.12, 659.25], [0.24, 783.99], [0.36, 1046.5]];
    return chord.reduce((v, [s, f]) => (t >= s ? v + attack(t - s, 0.03) * bell(t - s, f * vib, 1.6) : v), 0);
  }),
};

function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return buf;
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, samples] of Object.entries(SOUNDS)) {
  fs.writeFileSync(path.join(OUT, `${name}.wav`), wav(samples));
  console.log(`${name}.wav  ${(samples.length / RATE).toFixed(2)} s`);
}
