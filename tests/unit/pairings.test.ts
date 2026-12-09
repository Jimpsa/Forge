import { describe, expect, it } from 'vitest';
import { missingRoles, roleOf, suggestPairings, typicalGrams } from '../../src/lib/pairings';
import { BUILTIN_FOODS } from '../../src/data/foods';
import type { AppState } from '../../src/types';

const st = (extra: Partial<AppState> = {}) => ({ foods: [], entries: [], ...extra }) as unknown as AppState;
const id = (name: string) => BUILTIN_FOODS.find((f) => f.name === name)!.id;
const names = (xs: { food: { name: string } }[]) => xs.map((x) => x.food.name);

describe('goes well with', () => {
  it('suggests foods used together in recipes', () => {
    const s = suggestPairings(st(), [id('Chicken breast, cooked')]);
    expect(s.length).toBeGreaterThan(3);
    expect(names(s)).not.toContain('Chicken breast, cooked');
    expect(s.every((x) => x.grams > 0)).toBe(true);
  });
  it('learns from your own meals', () => {
    const meal = (d: string) => [{ id: 'a' + d, date: d, meal: 'lunch', foodId: id('Chicken breast, cooked'), name: '', grams: 100, nutrients: {} },
      { id: 'b' + d, date: d, meal: 'lunch', foodId: id('Lingonberries'), name: '', grams: 50, nutrients: {} }];
    const s = suggestPairings(st({ entries: [...meal('2026-12-01'), ...meal('2026-12-02'), ...meal('2026-12-03'), ...meal('2026-12-04'), ...meal('2026-12-05'), ...meal('2026-12-06'), ...meal('2026-12-07'), ...meal('2026-12-08'), ...meal('2026-12-09'), ...meal('2026-12-10'), ...meal('2026-12-11'), ...meal('2026-12-12')] as never }), [id('Chicken breast, cooked')]);
    expect(names(s).slice(0, 3)).toContain('Lingonberries');
  });
  it('leaves out high-histamine foods in histamine-aware mode', () => {
    const s = suggestPairings(st(), [id('Pasta, cooked')], { histamine: true, limit: 50 });
    expect(names(s).some((n) => /tomato|spinach|cheddar|parmesan|feta/i.test(n))).toBe(false);
  });
  it('knows the role of a food and what a plate is missing', () => {
    expect(roleOf(BUILTIN_FOODS.find((f) => f.name === 'Chicken breast, cooked')!)).toBe('protein');
    expect(roleOf(BUILTIN_FOODS.find((f) => f.name === 'Broccoli')!)).toBe('veg');
    expect(roleOf(BUILTIN_FOODS.find((f) => f.name === 'White rice, cooked')!)).toBe('carb');
    expect(missingRoles(st(), [id('Chicken breast, cooked'), id('White rice, cooked')])).toEqual(['veg']);
    expect(typicalGrams(BUILTIN_FOODS.find((f) => f.name === 'White rice, cooked')!)).toBeGreaterThan(100);
  });
});
