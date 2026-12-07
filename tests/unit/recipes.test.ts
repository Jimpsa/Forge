import { describe, expect, it } from 'vitest';
import { addPlanToShopping, addToShopping, filterRecipes, logRecipe, missingIngredients, planDayKcal, planWeek, recipeById, recipes, shopGrams } from '../../src/lib/recipes';
import { defaultState } from '../../src/lib/storage';

describe('recipe library', () => {
  it('uses only foods from the database', () => { expect(missingIngredients()).toEqual([]); });
  it('has sensible nutrition per serving', () => {
    for (const r of recipes) {
      const k = r.perServing.kcal ?? 0;
      const [lo, hi] = r.meal === 'snack' ? [100, 500] : r.meal === 'breakfast' ? [250, 750] : [350, 950];
      expect(k, `${r.id} kcal ${Math.round(k)}`).toBeGreaterThanOrEqual(lo);
      expect(k, `${r.id} kcal ${Math.round(k)}`).toBeLessThanOrEqual(hi);
      expect(r.steps.fi.length, r.id).toBe(r.steps.en.length);
      expect(r.steps.sv.length, r.id).toBe(r.steps.en.length);
      expect(r.extra?.every((x) => x.fi && x.sv) ?? true, r.id).toBe(true);
    }
  });
  it('has unique ids and enough choice per meal', () => {
    expect(new Set(recipes.map((r) => r.id)).size).toBe(recipes.length);
    for (const m of ['breakfast', 'main', 'snack'] as const) expect(recipes.filter((r) => r.meal === m).length).toBeGreaterThanOrEqual(6);
    expect(recipes.filter((r) => r.highProtein).length).toBeGreaterThan(recipes.length / 2);
  });
  it('filters', () => {
    const vegan = filterRecipes(recipes, 'all', ['vegan'], '');
    expect(vegan.length).toBeGreaterThan(2);
    expect(filterRecipes(recipes, 'all', ['vegetarian'], '').length).toBeGreaterThan(vegan.length);
    expect(filterRecipes(recipes, 'main', [], 'lohi').map((r) => r.id)).toContain('salmon-soup');
  });
  it('plans a week sized to the calorie goal, with leftovers', () => {
    const days = planWeek((training) => (training ? 2600 : 2300), ['Mon', 'Wed', 'Fri'], 'any', 42);
    expect(days).toHaveLength(7);
    for (const d of days) {
      expect(d.meals.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'dinner', 'snack']);
      const kcal = planDayKcal(d), goal = d.training ? 2600 : 2300;
      expect(kcal, `${d.weekday} ${Math.round(kcal)} vs ${goal}`).toBeGreaterThan(goal * 0.9);
      expect(kcal, `${d.weekday} ${Math.round(kcal)} vs ${goal}`).toBeLessThan(goal * 1.1);
      expect(d.meals[1].recipeId === d.meals[2].recipeId).toBe(false);
    }
    for (let i = 1; i < 7; i++) {
      const lunch = days[i].meals[1];
      if (lunch.leftover) expect(lunch.recipeId).toBe(days[i - 1].meals[2].recipeId);
    }
    expect(planWeek(() => 2400, [], 'any', 42)).toEqual(planWeek(() => 2400, [], 'any', 42));
    const vegan = planWeek(() => 2400, [], 'vegan', 7);
    expect(vegan.every((d) => d.meals.every((m) => recipeById(m.recipeId)!.tags.includes('vegan')))).toBe(true);
  });
  it('builds a shopping list that adds up and counts leftovers once', () => {
    const s = defaultState();
    const chili = recipes.find((x) => x.id === 'beef-chili')!;
    addToShopping(s, chili, 4); addToShopping(s, chili, 2);
    const beef = s.shopping!.find((i) => i.foodId === 'b-ground-beef-10-fat-cooked')!;
    expect(Math.round(beef.grams!)).toBe(750);
    expect(s.shopping!.filter((i) => !i.foodId)).toHaveLength(1); // the spice line is not repeated
    const plan = [
      { weekday: 'Mon', training: false, meals: [{ slot: 'dinner' as const, recipeId: 'beef-chili', portions: 1 }] },
      { weekday: 'Tue', training: false, meals: [{ slot: 'lunch' as const, recipeId: 'beef-chili', portions: 1, leftover: true }] },
    ];
    const t = defaultState(); addPlanToShopping(t, plan);
    expect(Math.round(t.shopping!.find((i) => i.foodId === 'b-ground-beef-10-fat-cooked')!.grams!)).toBe(250); // 2 portions of 4
    expect(shopGrams(1234)).toBe(1250); expect(shopGrams(123)).toBe(120); expect(shopGrams(12)).toBe(10);
  });
  it('logs a portion and saves the recipe as a food', () => {
    const s = defaultState(); const r = recipes.find((x) => x.id === 'beef-chili')!;
    logRecipe(s, r, 1.5, 'dinner', '2026-12-07');
    expect(s.foods.find((f) => f.id === 'r-beef-chili')?.source).toBe('recipe');
    const e = s.entries[0];
    expect(e.grams).toBe(Math.round(r.servingGrams * 1.5));
    expect(Math.abs(e.nutrients.kcal! - r.perServing.kcal! * 1.5)).toBeLessThan(3); // portion rounded to whole grams
    logRecipe(s, r, 1, 'lunch', '2026-12-07');
    expect(s.foods.filter((f) => f.id === 'r-beef-chili')).toHaveLength(1);
  });
});
