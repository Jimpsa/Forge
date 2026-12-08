import { describe, expect, it } from 'vitest';
import { searchFoods } from '../../src/lib/foodSearch';
import type { AppState } from '../../src/types';

const st = (entries: string[], foods = []) => ({
  foods, entries: entries.map((foodId, i) => ({ id: 'e' + i, date: '2026-12-01', meal: 'lunch', foodId, name: foodId, grams: 100, nutrients: {} })),
}) as unknown as AppState;

describe('food search remembers you', () => {
  it('puts foods you have logged before first', () => {
    const plain = searchFoods(st([]), 'rice').map((x) => x.food.name);
    const often = plain.at(-1)!;
    const id = searchFoods(st([]), 'rice').find((x) => x.food.name === often)!.food.id;
    const ranked = searchFoods(st([id, id, id]), 'rice');
    expect(ranked[0].food.name).toBe(often);
    expect(ranked[0].uses).toBe(3);
  });
  it('prefers names that start with what you type', () => {
    const r = searchFoods(st([]), 'egg');
    expect(r[0].food.name.toLowerCase().startsWith('egg')).toBe(true);
  });
  it('returns nothing for an empty search', () => {
    expect(searchFoods(st([]), '  ')).toEqual([]);
  });
});
