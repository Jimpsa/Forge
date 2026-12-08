// Food search that remembers you: foods you have logged before, your favorites and your own foods come first,
// and a food whose name starts with what you type beats one that only contains it.
import type { AppState, Food } from '../types';
import { allFoods } from './nutrition';
import { trs } from '../i18n';

/** How many times each food was logged (all of the person's history). */
export function logCounts(s: AppState): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of s.entries) m.set(e.foodId, (m.get(e.foodId) ?? 0) + 1);
  return m;
}

export function searchFoods(s: AppState, query: string, limit = 40): { food: Food; uses: number }[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const counts = logCounts(s);
  const own = new Set(s.foods.map((f) => f.id));
  const q = terms.join(' ');
  const hits: { food: Food; uses: number; score: number; i: number }[] = [];
  allFoods(s).forEach((f, i) => {
    const names = [f.name, trs(f.name)].map((n) => n.toLowerCase());
    const hay = `${names.join(' ')} ${f.brand ?? ''} ${f.keywords ?? ''}`.toLowerCase();
    if (!terms.every((t) => hay.includes(t))) return;
    const uses = counts.get(f.id) ?? 0;
    let score = Math.min(uses, 20) * 10 + (f.favorite ? 30 : 0) + (own.has(f.id) ? 5 : 0);
    if (names.some((n) => n.startsWith(q))) score += 15;
    else if (names.some((n) => n.split(/[\s,()-]+/).some((w) => w.startsWith(terms[0])))) score += 8;
    hits.push({ food: f, uses, score, i });
  });
  hits.sort((a, b) => b.score - a.score || a.i - b.i);
  return hits.slice(0, limit).map(({ food, uses }) => ({ food, uses }));
}
