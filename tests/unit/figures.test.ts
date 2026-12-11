import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { BUILTIN_EXERCISES } from '../../src/data/exercises';
import { EXERCISE_TIPS } from '../../src/data/exerciseTips';
import { MUSCLE_NAMES } from '../../src/lib/figures';
import fi from '../../src/i18n/fi.json';
import sv from '../../src/i18n/sv.json';

const dir = path.resolve(__dirname, '../../public/figures');
const read = (f: string) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString('utf8'));

describe('exercise figures', () => {
  it('every built-in exercise has an animation, a thumbnail and three form cues', () => {
    const thumbs = read('thumbs.fig');
    for (const e of BUILTIN_EXERCISES) {
      const f = read(`${e.id}.fig`);
      expect(f.frames.length, e.name).toBeGreaterThanOrEqual(24);
      expect(f.muscles.length, e.name).toBeGreaterThan(0);
      for (const m of f.muscles) expect(MUSCLE_NAMES[m], `${e.name}: ${m}`).toBeTruthy();
      expect(thumbs[e.id], e.name).toBeTruthy();
      expect(EXERCISE_TIPS[e.name]?.length, e.name).toBe(3);
    }
    expect(Object.keys(EXERCISE_TIPS).filter((n) => !BUILTIN_EXERCISES.some((e) => e.name === n))).toEqual([]);
  });
  it('cues and muscle names are translated', () => {
    const keys = [...Object.values(EXERCISE_TIPS).flat(), ...Object.values(MUSCLE_NAMES)];
    expect(keys.filter((k) => !(k in fi) || !(k in sv))).toEqual([]);
  });
});
