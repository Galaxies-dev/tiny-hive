import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const requires = (file) =>
  [...readFileSync(resolve(here, file), 'utf8').matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]);

const native = requires('images.ts');
const web = requires('images.web.ts');
const kb = (path) => statSync(resolve(here, path)).size / 1024;

describe('web art (images.web.ts)', () => {
  it('has a WebP copy of every native picture, in the same order', () => {
    expect(native.length).toBeGreaterThan(0);
    expect(web).toEqual(native.map((p) => p.replace('/assets/art/', '/assets/art/web/').replace(/\.png$/, '.webp')));
  });

  it('points at files that exist', () => {
    for (const p of [...native, ...web]) expect(existsSync(resolve(here, p)), p).toBe(true);
  });

  it('keeps every web picture small (the first hive was a 533 KB PNG)', () => {
    for (const p of web) expect(kb(p), p).toBeLessThan(80);
  });
});
