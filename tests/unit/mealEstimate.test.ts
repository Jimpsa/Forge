import { describe, expect, it } from 'vitest';
import { logEstimate, resize, totals, type MealEstimate } from '../../src/lib/mealEstimate';
import type { AppState } from '../../src/types';

const est: MealEstimate = {
  name: 'Chicken curry with rice', confidence: 'medium', note: '',
  items: [
    { name: 'Chicken curry', grams: 200, kcal: 300, protein: 30, carbs: 10, fat: 15, fiber: 2 },
    { name: 'Rice, cooked', grams: 150, kcal: 195, protein: 4, carbs: 42, fat: 0.5, fiber: 0.6 },
  ],
};

describe('AI meal estimate', () => {
  it('nutrition follows the grams', () => {
    const half = resize(est.items[0], 100);
    expect(half.kcal).toBe(150);
    expect(half.protein).toBe(15);
  });
  it('adds up the parts', () => {
    const t = totals(est.items);
    expect(t.grams).toBe(350);
    expect(t.kcal).toBe(495);
    expect(t.protein).toBe(34);
  });
  it('logs the meal and keeps it as an own food', () => {
    const st = { foods: [], entries: [] } as unknown as AppState;
    logEstimate(st, est, 'lunch', '2026-12-08');
    expect(st.entries).toHaveLength(1);
    expect(st.entries[0].grams).toBe(350);
    expect(st.entries[0].nutrients.kcal).toBe(495);
    expect(st.foods[0].source).toBe('custom');
    expect(st.foods[0].per100.kcal).toBeCloseTo(141.4, 1);
    expect(st.foods[0].method?.ingredients).toHaveLength(2);
  });
});
