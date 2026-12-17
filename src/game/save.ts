import { GENERATOR_COUNT, UPGRADE_COUNT } from './constants';
import type { Save } from './types';

const UPS_MAX = 2 ** UPGRADE_COUNT - 1;

export function serialize(save: Save): string {
  const { v, t, honey, life, gens, ups, jelly, queens, guards } = save;
  return JSON.stringify({ v, t, honey, life, gens, ups, jelly, queens, guards });
}

function isNonNegNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x) && x >= 0;
}

function isNonNegInt(x: unknown): x is number {
  return isNonNegNumber(x) && Number.isInteger(x);
}

/** Parses and strictly validates a save (string or object). Returns null if anything is off. */
export function deserialize(raw: unknown): Save | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return null;
  const o = obj as Record<string, unknown>;
  if (o.v !== 1) return null;
  if (!isNonNegNumber(o.t) || !isNonNegNumber(o.honey) || !isNonNegNumber(o.life)) return null;
  if (!Array.isArray(o.gens) || o.gens.length !== GENERATOR_COUNT || !o.gens.every(isNonNegInt)) return null;
  if (!isNonNegInt(o.ups) || o.ups > UPS_MAX) return null;
  if (!isNonNegInt(o.jelly) || !isNonNegInt(o.queens)) return null;
  // Added with predators: saves from before (and from older app versions) have no guards.
  if (o.guards !== undefined && !isNonNegInt(o.guards)) return null;
  return {
    v: 1,
    t: o.t,
    honey: o.honey,
    life: o.life,
    gens: [...(o.gens as number[])],
    ups: o.ups,
    jelly: o.jelly,
    queens: o.queens,
    guards: (o.guards as number | undefined) ?? 0,
  };
}

/** UTF-8 byte length of the serialized save. */
export function saveBytes(save: Save): number {
  return utf8Length(serialize(save));
}

/** UTF-8 byte length without relying on TextEncoder (keeps the module runtime-agnostic). */
export function utf8Length(str: string): number {
  let bytes = 0;
  for (const ch of str) {
    const cp = ch.codePointAt(0)!;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** Conflict rule: higher life wins; tie goes to higher t; full tie keeps `a`. */
export function pickSave(a: Save | null, b: Save | null): Save | null {
  if (!a) return b;
  if (!b) return a;
  if (a.life !== b.life) return a.life > b.life ? a : b;
  return b.t > a.t ? b : a;
}

/**
 * Rounds honey and lifetime honey down to 0.1 before persisting, so the stored JSON stays short
 * and readable (it's shown in the debug menu and on camera). Rounding down never grants honey.
 */
export function compactSave(save: Save): Save {
  const down = (x: number) => (x < 1e15 ? Math.floor(x * 10) / 10 : x);
  return { ...save, gens: [...save.gens], honey: down(save.honey), life: down(save.life) };
}
