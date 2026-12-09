// "Goes well with": ingredients that are often used together. Learned from the recipe library, your own
// recipes and the foods you log in the same meal, so it gets more personal the more you use the app.
// Offline and free (no AI).
import type { AppState, Food } from '../types';
import { allFoods } from './nutrition';
import { recipes } from './recipes';
import { avoidInElimination } from '../data/histamine';

type Pairs = Map<string, Map<string, number>>;

function add(p: Pairs, a: string, b: string, w: number) {
  if (a === b) return;
  const m = p.get(a) ?? new Map<string, number>(); m.set(b, (m.get(b) ?? 0) + w); p.set(a, m);
}
function addGroup(p: Pairs, ids: string[], w: number) {
  const u = [...new Set(ids)];
  for (const a of u) for (const b of u) add(p, a, b, w);
}

/** Typical amount of a food in one portion of the library's recipes (median), else its first serving or 100 g. */
const TYPICAL = (() => {
  const by = new Map<string, number[]>();
  for (const r of recipes) for (const x of r.foods) (by.get(x.food.id) ?? by.set(x.food.id, []).get(x.food.id)!).push(x.grams / r.servings);
  const out = new Map<string, number>();
  for (const [id, list] of by) { list.sort((a, b) => a - b); out.set(id, Math.round(list[Math.floor(list.length / 2)] / 5) * 5); }
  return out;
})();
export const typicalGrams = (f: Food) => TYPICAL.get(f.id) ?? (f.servings.find((x) => x.grams > 1)?.grams ?? 100);

/** Everything known about which foods go together. Library recipes count 1, your recipes 2, your meals 0.5. */
export function pairings(s: AppState): Pairs {
  const p: Pairs = new Map();
  for (const r of recipes) addGroup(p, r.foods.map((x) => x.food.id), 1);
  for (const f of s.foods) if (f.source === 'recipe' && f.ingredients?.length) addGroup(p, f.ingredients.map((x) => x.foodId), 2);
  const meals = new Map<string, string[]>();
  for (const e of s.entries) (meals.get(`${e.date}|${e.meal}`) ?? meals.set(`${e.date}|${e.meal}`, []).get(`${e.date}|${e.meal}`)!).push(e.foodId);
  for (const ids of meals.values()) if (ids.length > 1 && ids.length <= 8) addGroup(p, ids, 0.5);
  return p;
}

export type Role = 'protein' | 'veg' | 'carb' | 'fat' | 'other';
/** A food's main role on the plate, from its nutrition per 100 g. */
export function roleOf(f: Food): Role {
  const n = f.per100, kcal = n.kcal ?? 0, p = n.protein ?? 0, c = n.carbs ?? 0, fat = n.fat ?? 0;
  if (kcal <= 0) return 'other';
  if (p * 4 / kcal >= 0.3 && p >= 8) return 'protein';
  if (kcal < 60 && c < 12) return 'veg';
  if (c * 4 / kcal >= 0.5 && c >= 10) return 'carb';
  if (fat * 9 / kcal >= 0.6) return 'fat';
  return 'other';
}

export interface Suggestion { food: Food; grams: number; role: Role; score: number }

/** Foods that go well with the ones chosen so far, best first. In histamine-aware mode high-histamine foods are left out. */
export function suggestPairings(s: AppState, chosen: string[], opts: { histamine?: boolean; limit?: number } = {}): Suggestion[] {
  if (!chosen.length) return [];
  const p = pairings(s);
  const foods = new Map(allFoods(s).map((f) => [f.id, f]));
  const score = new Map<string, number>();
  for (const id of chosen) for (const [other, w] of p.get(id) ?? []) score.set(other, (score.get(other) ?? 0) + w);
  const out: Suggestion[] = [];
  for (const [id, sc] of score) {
    const f = foods.get(id);
    if (!f || chosen.includes(id) || f.source === 'recipe') continue;
    if (opts.histamine && avoidInElimination(f.name)) continue;
    out.push({ food: f, grams: typicalGrams(f), role: roleOf(f), score: sc });
  }
  out.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name));
  return out.slice(0, opts.limit ?? 8);
}

/** What the plate is missing: a protein, a vegetable or a carb source (only when it has a couple of things). */
export function missingRoles(s: AppState, chosen: string[]): Role[] {
  if (chosen.length < 2) return [];
  const foods = new Map(allFoods(s).map((f) => [f.id, f]));
  const have = new Set(chosen.map((id) => foods.get(id)).filter(Boolean).map((f) => roleOf(f!)));
  return (['protein', 'veg', 'carb'] as Role[]).filter((r) => !have.has(r));
}
