import { describe, expect, it } from 'vitest';
import { checkServings, packPieces } from '../../src/lib/servings';
import { BUILTIN_FOODS } from '../../src/data/foods';

describe('store product portions', () => {
  it('Imatran riisipiirakka: the 140 g "serving" is 2 pies, one pie is 70 g', () => {
    const r = checkServings('Imatran Riisipiirakka', 140, '140 g', '6 kpl');
    expect(r.piece).toBe(70);
    expect(r.servings).toEqual([{ label: '1 piece', grams: 70 }, { label: '2 pcs', grams: 140 }]);
  });
  it('a correct one-piece serving is not shown twice', () => {
    const r = checkServings('Rukiinen Imatran Riisipiirakka', 70, '70 g');
    expect(r.servings).toEqual([{ label: '1 piece', grams: 70 }]);
  });
  it('reads pieces from the pack text', () => {
    expect(packPieces('280g / 10 kpl.', 280)).toEqual({ count: 10, piece: 28 });
    expect(packPieces('6 x 70 g', undefined)).toEqual({ count: 6, piece: 70 });
    expect(packPieces('4 st, 240 g', undefined)).toEqual({ count: 4, piece: 60 });
    expect(packPieces('6 kpl', 420)).toEqual({ count: 6, piece: 70 });
    expect(packPieces('500 g', 500)).toBeUndefined();
    expect(checkServings('Kunnon Kuoreton Nakki', 28, '1 nakki (28 g)', '280g / 10 kpl.', 280).piece).toBe(28);
  });
  it('a pack-derived piece that makes no sense falls back to the typical weight', () => {
    expect(checkServings('Karjalanpiirakka', undefined, undefined, '6 kpl', 4200).piece).toBe(70);
  });
  it('single-serve packs and whole-pack servings are labelled honestly', () => {
    expect(checkServings('Pehmeä rasvaton maitorahka', 250, '250 g', '250 g', 250).servings).toEqual([{ label: 'whole pack', grams: 250 }]);
    expect(checkServings('Maitorahka', 100, '100 g', '250 g', 250).servings).toEqual([{ label: 'whole pack', grams: 250 }]);
    expect(checkServings('Kaurahiutale', 100, '100 g', '1 kg', 1000).servings).toEqual([]);
  });
  it('does not mistake tortilla chips for a tortilla', () => {
    expect(checkServings('Tortillasipsit', 30, '30 g').piece).toBeUndefined();
  });
});

describe('built-in foods', () => {
  it('calories match protein, carbs and fat (no typo in the numbers)', () => {
    const bad: string[] = [];
    for (const f of BUILTIN_FOODS) {
      const n = f.per100; if (n.kcal === undefined || n.protein === undefined || n.carbs === undefined || n.fat === undefined) continue;
      const alcohol = /wine|beer|spirits|lager/i.test(f.name);
      if (alcohol) continue;
      const est = 4 * n.protein + 4 * n.carbs + 9 * n.fat; // fiber/polyols make labels a little lower
      if (Math.abs(est - n.kcal) > Math.max(25, n.kcal * 0.2)) bad.push(`${f.name}: ${n.kcal} kcal vs ${Math.round(est)} from macros`);
    }
    expect(bad).toEqual([]);
  });
  it('portions and piece weights agree and are realistic', () => {
    const bad: string[] = [];
    for (const f of BUILTIN_FOODS) {
      for (const s of f.servings) if (!(s.grams > 0 && s.grams <= 600)) bad.push(`${f.name}: ${s.label} ${s.grams} g`);
      if (f.piece) {
        const one = f.servings.find((s) => /^1 /.test(s.label) && !/cup|tbsp|tsp|dl|glass|bowl|portion|handful|can|half|pinch|row|slice/.test(s.label));
        if (one && Math.abs(one.grams - f.piece) > 0.1 * f.piece) bad.push(`${f.name}: piece ${f.piece} g vs ${one.label} ${one.grams} g`);
      }
    }
    expect(bad).toEqual([]);
  });
});
