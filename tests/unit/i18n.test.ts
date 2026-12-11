import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import fi from '../../src/i18n/fi.json';
import sv from '../../src/i18n/sv.json';

const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
// English plural suffixes ("day{v1}" → "days") don't exist in Finnish/Swedish, so those may drop the placeholder.
const pluralSuffix = (k: string) => /[a-z]\{v\d\}/.test(k);

describe('translations', () => {
  it('Finnish and Swedish cover the same strings', () => {
    expect(Object.keys(fi).filter((k) => !(k in sv))).toEqual([]);
    expect(Object.keys(sv).filter((k) => !(k in fi))).toEqual([]);
  });
  it('keep every placeholder', () => {
    const bad: string[] = [];
    for (const [lang, d] of [['fi', fi], ['sv', sv]] as const)
      for (const [k, v] of Object.entries(d as Record<string, string>)) if (!pluralSuffix(k) && ph(k) !== ph(v)) bad.push(`${lang}: ${k}`);
    expect(bad).toEqual([]);
  });
  it('use typographic quotes, not straight ones', () => {
    const bad = [...Object.entries(fi), ...Object.entries(sv)].filter(([, v]) => /"/.test(v as string)).map(([k]) => k);
    expect(bad).toEqual([]);
  });
  it('code never appends an English plural "s" to translated words', () => {
    const files: string[] = [];
    const walk = (d: string) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) files.push(p); } };
    walk(path.resolve(__dirname, '../../src'));
    const bad = files.filter((f) => /trs\([^)]*\?\s*'s'\s*:\s*''|trs\([^)]*\?\s*''\s*:\s*'s'/.test(fs.readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
