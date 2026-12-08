// AI meal estimate: a meal eaten out (described in words or found on a restaurant's menu page) split into
// parts with grams and nutrition. The person can adjust each part's grams before logging.
import type { AppState, Meal, Nutrients } from '../types';
import { uid } from './util';

export interface EstimateItem { name: string; grams: number; kcal: number; protein: number; carbs: number; fat: number; fiber: number }
export interface MealEstimate { name: string; items: EstimateItem[]; confidence: 'low' | 'medium' | 'high'; note: string }

const KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const;

/** One part at a new amount: its nutrition follows the grams (the AI's numbers are per the grams it gave). */
export function resize(item: EstimateItem, grams: number): EstimateItem {
  const f = item.grams > 0 ? grams / item.grams : 0;
  const out = { ...item, grams };
  for (const k of KEYS) out[k] = item[k] * f;
  return out;
}

export function totals(items: EstimateItem[]): Required<Pick<Nutrients, 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber'>> & { grams: number } {
  const t = { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const x of items) { t.grams += x.grams; for (const k of KEYS) t[k] += x[k] || 0; }
  return t;
}

/** Logs the meal and keeps it as one of the person's own foods (with its parts), so it can be logged again. */
export function logEstimate(st: AppState, est: MealEstimate, meal: Meal, date: string) {
  const items = est.items.filter((x) => x.grams > 0);
  const t = totals(items);
  const grams = Math.max(1, Math.round(t.grams));
  const per = (v: number) => (v * 100) / grams;
  const id = 'ai-' + uid();
  const name = est.name.trim() || 'Meal';
  st.foods.push({
    id, name, source: 'custom',
    per100: { kcal: per(t.kcal), protein: per(t.protein), carbs: per(t.carbs), fat: per(t.fat), fiber: per(t.fiber) },
    servings: [{ label: '1 portion', grams }],
    method: { ingredients: items.map((x) => ({ name: x.name, grams: Math.round(x.grams) })), steps: [] },
  });
  st.entries.push({ id: uid(), date, meal, foodId: id, name, grams, nutrients: { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, fiber: t.fiber } });
}
