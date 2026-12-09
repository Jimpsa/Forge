// Recipe library logic: nutrition from the food database, filtering, and logging a portion.
import { RECIPES as BASE_RECIPES, type RecipeDef, type RecipeMeal, type RecipeTag } from '../data/recipes';
import { WORLD_RECIPES } from '../data/recipesWorld';
import { avoidInElimination, histamineOf } from '../data/histamine';
import { BUILTIN_FOODS } from '../data/foods';
import { findFood, scale, sum } from './nutrition';
import { lang } from '../i18n';
import type { AppState, Food, Meal, Nutrients, RecipePlanDay, RecipePlanMeal } from '../types';
import { uid } from './util';

const RECIPES: RecipeDef[] = [...BASE_RECIPES, ...WORLD_RECIPES];
const byName = new Map(BUILTIN_FOODS.map((f) => [f.name, f]));

export interface Recipe extends RecipeDef {
  foods: { food: Food; grams: number }[];
  total: Nutrients;          // whole recipe
  perServing: Nutrients;
  servingGrams: number;
  highProtein: boolean;
  quick: boolean;
  /** Every ingredient is low in histamine (by the app's histamine ratings), and no high-histamine extras. */
  lowHistamine: boolean;
  /** Your own version of this recipe (ingredients changed). */
  tweaked?: boolean;
}

// Extras (spices, garnish) that matter for histamine: citrus, vinegar, soy, tomato, chili, wine.
const HIST_EXTRAS = /(lemon|lime|vinegar|soy|tomato|chili|wine|sitruun|lime|etikka|soija|tomaat|chili|viini|citron|vinäger|soja|tomat|vin\b)/i;
/** Low histamine: no ingredient rated medium or high, no liberator or DAO blocker, no high-histamine extras. */
export const isLowHistamine = (r: RecipeDef) =>
  r.ingredients.every(([n]) => !avoidInElimination(n) && histamineOf(n).level === 'low') && !(r.extra ?? []).some((x) => HIST_EXTRAS.test(x.en));

/** Ingredient names that are not in the food database (should be none; checked by a unit test). */
export const missingIngredients = () => RECIPES.flatMap((r) => r.ingredients.filter(([n]) => !byName.has(n)).map(([n]) => `${r.id}: ${n}`));

/** Nutrition and labels of a recipe made from these foods (the library's, or your own version of it). */
export function computeRecipe(r: RecipeDef, foods: { food: Food; grams: number }[]): Recipe {
  const total = sum(foods.map((x) => scale(x.food.per100, x.grams)));
  const perServing = scale(total, 100 / r.servings);
  const grams = foods.reduce((a, x) => a + x.grams, 0);
  const p = perServing.protein ?? 0, kcal = perServing.kcal ?? 1;
  return {
    ...r, foods, total, perServing,
    servingGrams: Math.round(grams / r.servings),
    // "High protein": a real protein dose for the meal type, or protein is a big share of the calories.
    highProtein: p >= (r.meal === 'snack' ? 15 : 25) || (p * 4) / kcal >= 0.3,
    quick: r.minutes <= 15,
    lowHistamine: isLowHistamine({ ...r, ingredients: foods.map((x) => [x.food.name, x.grams]) }),
  };
}

export const recipes: Recipe[] = RECIPES.map((r) => computeRecipe(r, r.ingredients.filter(([n]) => byName.has(n)).map(([n, g]) => ({ food: byName.get(n)!, grams: g }))));

/** The recipe as you make it: your own version (ingredients removed, swapped or changed) if you saved one. */
export function effectiveRecipe(s: AppState, r: Recipe): Recipe {
  const items = s.recipeTweaks?.[r.id];
  if (!items) return r;
  const foods = items.map(([id, g]) => ({ food: findFood(s, id), grams: g })).filter((x): x is { food: Food; grams: number } => !!x.food && x.grams > 0);
  return { ...computeRecipe(r, foods), tweaked: true };
}

/** Saves your version of a recipe's ingredients (for the whole recipe); the original list clears it. */
export function setRecipeTweak(st: AppState, r: Recipe, items: [string, number][]) {
  const base = recipes.find((x) => x.id === r.id);
  const same = base && base.foods.length === items.length && base.foods.every((x, i) => x.food.id === items[i][0] && Math.abs(x.grams - items[i][1]) < 0.5);
  const all = { ...(st.recipeTweaks ?? {}) };
  if (same) delete all[r.id]; else all[r.id] = items;
  st.recipeTweaks = all;
}

/** Text in the app's language. */
export const rText = (x: { en: string; fi: string; sv: string }) => x[lang() as 'en' | 'fi' | 'sv'] ?? x.en;
export const rSteps = (r: RecipeDef) => r.steps[lang() as 'en' | 'fi' | 'sv'] ?? r.steps.en;

export type Filter = 'high-protein' | 'quick' | 'low-histamine' | RecipeTag;
export function filterRecipes(list: Recipe[], meal: RecipeMeal | 'all', filters: Filter[], query: string) {
  const q = query.trim().toLowerCase();
  return list.filter((r) => (meal === 'all' || r.meal === meal)
    && filters.every((f) => f === 'high-protein' ? r.highProtein : f === 'quick' ? r.quick : f === 'low-histamine' ? r.lowHistamine
      : f === 'vegetarian' ? r.tags.includes('vegetarian') || r.tags.includes('vegan')
      : r.tags.includes(f))
    && (!q || [r.name.en, r.name.fi, r.name.sv, ...r.ingredients.map(([n]) => n)].some((t) => t.toLowerCase().includes(q))));
}

/** The meal slot a recipe is usually eaten at, given the time of day. */
export function defaultMeal(r: Recipe, hour = new Date().getHours()): Meal {
  if (r.meal === 'breakfast') return 'breakfast';
  if (r.meal === 'snack') return 'snacks';
  return hour < 15 ? 'lunch' : 'dinner';
}

// ---------- shopping list ----------
/** Adds a recipe's ingredients (for `portions` portions) to the shopping list; the same food adds up. */
export function addToShopping(st: AppState, r: Recipe, portions: number) {
  const list = (st.shopping ??= []);
  const k = portions / r.servings;
  for (const x of r.foods) {
    const grams = x.grams * k;
    const open = list.find((i) => i.foodId === x.food.id && !i.done);
    if (open) open.grams = (open.grams ?? 0) + grams;
    else list.push({ id: uid(), name: x.food.name, foodId: x.food.id, grams });
  }
  for (const e of r.extra ?? []) {
    const name = rText(e);
    if (!list.some((i) => !i.foodId && !i.done && i.name === name)) list.push({ id: uid(), name });
  }
}

/** A gram amount people shop with: 5 g steps, 10 g past 100 g, 50 g past 1 kg. */
export const shopGrams = (g: number) => (g >= 1000 ? Math.round(g / 50) * 50 : g >= 100 ? Math.round(g / 10) * 10 : Math.max(5, Math.round(g / 5) * 5));

// ---------- week plan ----------
export type PlanDiet = 'any' | 'vegetarian' | 'vegan' | 'pescetarian';
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHARE = { breakfast: 0.25, lunch: 0.32, dinner: 0.33, snack: 0.1 } as const;

const dietOk = (r: Recipe, d: PlanDiet) => d === 'any' ? true
  : d === 'vegan' ? r.tags.includes('vegan')
  : d === 'vegetarian' ? r.tags.includes('vegetarian') || r.tags.includes('vegan')
  : r.tags.includes('pescetarian') || r.tags.includes('vegetarian') || r.tags.includes('vegan');

/** Deterministic shuffle, so the same seed gives the same week. */
function shuffled<T>(list: T[], seed: number) {
  const a = [...list]; let x = seed || 1;
  const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const portionFor = (r: Recipe, kcal: number) => Math.min(2.5, Math.max(0.5, Math.round((kcal / (r.perServing.kcal ?? kcal)) * 2) / 2));

/**
 * A week of recipes: breakfast, lunch, dinner and a snack each day, portions sized to the day's calories
 * (training days get more). A meal-prep dinner becomes the next day's lunch, like real leftovers.
 * Low histamine: only low-histamine recipes, and no leftovers (histamine builds up in stored food).
 */
export function planWeek(dayKcal: (training: boolean) => number, trainingDays: string[], diet: PlanDiet, seed: number, lowHistamine = false): RecipePlanDay[] {
  const ok = (r: Recipe) => dietOk(r, diet) && (!lowHistamine || r.lowHistamine);
  const pool = (m: RecipeMeal) => {
    const list = recipes.filter((r) => r.meal === m && ok(r));
    // never leave a slot empty: fall back to the diet alone if no low-histamine recipe fits it
    return shuffled(list.length ? list : recipes.filter((r) => r.meal === m && dietOk(r, diet)), seed + m.length);
  };
  const breakfasts = pool('breakfast'), mains = pool('main'), snacks = pool('snack');
  const days: RecipePlanDay[] = [];
  let mi = 0; let leftover: Recipe | undefined;
  const nextMain = (avoid: string[]) => {
    for (let t = 0; t < mains.length; t++) { const r = mains[(mi + t) % mains.length]; if (!avoid.includes(r.id)) { mi += t + 1; return r; } }
    return mains[mi++ % mains.length];
  };
  WEEK.forEach((wd, i) => {
    const training = trainingDays.includes(wd);
    const kcal = dayKcal(training);
    const recent = days.slice(-2).flatMap((d) => d.meals.map((m) => m.recipeId));
    const b = breakfasts[i % breakfasts.length], s = snacks[i % snacks.length];
    const lunch = leftover ?? nextMain(recent);
    const dinner = nextMain([...recent, lunch.id]);
    days.push({ weekday: wd, training, meals: [
      { slot: 'breakfast', recipeId: b.id, portions: portionFor(b, kcal * SHARE.breakfast) },
      { slot: 'lunch', recipeId: lunch.id, portions: portionFor(lunch, kcal * SHARE.lunch), ...(leftover ? { leftover: true } : {}) },
      { slot: 'dinner', recipeId: dinner.id, portions: portionFor(dinner, kcal * SHARE.dinner) },
      { slot: 'snack', recipeId: s.id, portions: portionFor(s, kcal * SHARE.snack) },
    ] });
    leftover = !lowHistamine && dinner.tags.includes('meal-prep') ? dinner : undefined;
    balance(days[days.length - 1], kcal);
  });
  return days;
}

/** Nudges portions by half a portion at a time while that brings the day closer to its calorie goal. */
function balance(day: RecipePlanDay, goal: number) {
  for (let step = 0; step < 6; step++) {
    const total = planDayKcal(day);
    let best: { m: RecipePlanMeal; to: number; gap: number } | undefined;
    for (const m of day.meals) {
      const per = recipeById(m.recipeId)?.perServing.kcal ?? 0;
      for (const to of [m.portions - 0.5, m.portions + 0.5]) {
        if (to < 0.5 || to > 2.5) continue;
        const gap = Math.abs(total + (to - m.portions) * per - goal);
        if (gap < Math.abs(total - goal) && (!best || gap < best.gap)) best = { m, to, gap };
      }
    }
    if (!best) return;
    best.m.portions = best.to;
  }
}

export const recipeById = (id: string) => recipes.find((r) => r.id === id);
export const planDayKcal = (d: RecipePlanDay) => d.meals.reduce((a, m) => a + (recipeById(m.recipeId)?.perServing.kcal ?? 0) * m.portions, 0);
export const planDayProtein = (d: RecipePlanDay) => d.meals.reduce((a, m) => a + (recipeById(m.recipeId)?.perServing.protein ?? 0) * m.portions, 0);

/** Shopping list for the whole plan. A leftover lunch was already cooked with the dinner before it. */
export function addPlanToShopping(st: AppState, days: RecipePlanDay[]) {
  for (let i = 0; i < days.length; i++) for (const m of days[i].meals) {
    const r = recipeById(m.recipeId); if (!r) continue;
    if (m.leftover) continue;
    const next = days[i + 1]?.meals.find((x) => x.slot === 'lunch' && x.leftover && x.recipeId === m.recipeId);
    addToShopping(st, r, m.portions + (next?.portions ?? 0));
  }
}

/** A meal the AI suggested from the user's fridge. */
export interface AiMeal { name: string; minutes: number; ingredients: { name: string; grams: number }[]; steps: string[]; kcal: number; protein: number; uses: string[]; missing: string[] }

/** Logs an AI-suggested meal: saved as the user's own food (with the AI's calorie and protein estimate). */
export function logAiMeal(st: AppState, m: AiMeal, meal: Meal, date: string) {
  const grams = Math.max(1, Math.round(m.ingredients.reduce((a, x) => a + (x.grams || 0), 0)));
  const id = 'ai-' + uid();
  const per100: Nutrients = { kcal: (m.kcal * 100) / grams, protein: (m.protein * 100) / grams };
  st.foods.push({ id, name: m.name, per100, source: 'custom', servings: [{ label: '1 serving', grams }], method: { ingredients: m.ingredients, steps: m.steps, minutes: m.minutes } });
  st.entries.push({ id: uid(), date, meal, foodId: id, name: m.name, grams, nutrients: { kcal: m.kcal, protein: m.protein } });
}

/** Saves the recipe as one of the user's foods (so it can be found and logged again) and logs `servings` of it. */
export function logRecipe(st: AppState, r: Recipe, servings: number, meal: Meal, date: string) {
  const id = 'r-' + r.id;
  const totalGrams = r.foods.reduce((a, x) => a + x.grams, 0) || 1;
  const per100 = scale(r.total, (100 * 100) / totalGrams);
  const food: Food = {
    id, name: rText(r.name), per100, source: 'recipe',
    servings: [{ label: '1 serving', grams: r.servingGrams }],
    ingredients: r.foods.map((x) => ({ foodId: x.food.id, grams: x.grams })),
  };
  const i = st.foods.findIndex((f) => f.id === id);
  if (i >= 0) st.foods[i] = { ...st.foods[i], ...food, favorite: st.foods[i].favorite }; else st.foods.push(food);
  const grams = Math.round(r.servingGrams * servings);
  st.entries.push({ id: uid(), date, meal, foodId: id, name: food.name, grams, nutrients: scale(per100, grams) });
}
