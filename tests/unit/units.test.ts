import { describe, expect, it } from 'vitest';
import { amountText, cupGrams, isLiquid, quarters } from '../../src/lib/units';
import { effectiveRecipe, recipes, setRecipeTweak } from '../../src/lib/recipes';
import { BUILTIN_FOODS } from '../../src/data/foods';
import type { AppState } from '../../src/types';

describe('units', () => {
  it('knows drinks', () => {
    for (const n of ['Milk, 1.5% fat', 'Oat drink, fortified', 'Orange juice', 'Coffee, black', 'Cooking cream 15%', 'Water']) expect(isLiquid(n)).toBe(true);
    for (const n of ['Milk chocolate', 'Cream cheese', 'Watermelon', 'Whey protein powder', 'Ice cream, vanilla', 'Oats, rolled (dry)']) expect(isLiquid(n)).toBe(false);
  });
  it('shows drinks in ml and litres, food in grams', () => {
    expect(amountText('Milk, 1.5% fat', 250, 'metric')).toBe('250 ml');
    expect(amountText('Water', 1500, 'metric')).toBe('1.5 l');
    expect(amountText('Oats, rolled (dry)', 60, 'metric')).toBe('60 g');
  });
  it('shows cups where they fit, grams elsewhere', () => {
    expect(quarters(1.5)).toBe('1½');
    expect(quarters(0.25)).toBe('¼');
    expect(amountText('Milk, 1.5% fat', 240, 'cups')).toBe('1 cup');
    expect(amountText('Oats, rolled (dry)', 40, 'cups')).toBe('½ cup');
    expect(amountText('Chicken breast, cooked', 150, 'cups')).toBe('150 g');
    expect(cupGrams('White rice, cooked')).toBe(160);
  });
});

describe('your own version of a recipe', () => {
  const oats = recipes.find((r) => r.id === 'overnight-oats')!;
  const milk = BUILTIN_FOODS.find((f) => f.name === 'Milk, 1.5% fat')!.id;
  const oatDrink = BUILTIN_FOODS.find((f) => f.name === 'Oat drink, fortified')!.id;
  it('removes milk and recalculates', () => {
    const st = { foods: [], entries: [] } as unknown as AppState;
    setRecipeTweak(st, oats, oats.foods.filter((x) => x.food.id !== milk).map((x) => [x.food.id, x.grams]));
    const mine = effectiveRecipe(st, oats);
    expect(mine.tweaked).toBe(true);
    expect(mine.foods.some((x) => x.food.id === milk)).toBe(false);
    expect(mine.perServing.kcal!).toBeLessThan(oats.perServing.kcal!);
  });
  it('swaps milk for oat drink', () => {
    const st = { foods: [], entries: [] } as unknown as AppState;
    setRecipeTweak(st, oats, oats.foods.map((x) => [x.food.id === milk ? oatDrink : x.food.id, x.grams]));
    expect(effectiveRecipe(st, oats).foods.some((x) => x.food.id === oatDrink)).toBe(true);
  });
  it('going back to the original clears your version', () => {
    const st = { foods: [], entries: [], recipeTweaks: { 'overnight-oats': [] } } as unknown as AppState;
    setRecipeTweak(st, oats, oats.foods.map((x) => [x.food.id, x.grams]));
    expect(st.recipeTweaks?.['overnight-oats']).toBeUndefined();
    expect(effectiveRecipe(st, oats)).toBe(oats);
  });
});
