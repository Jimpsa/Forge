// Free meal description without AI: "kanakeitto, 2 ruisleipää ja lasi maitoa" → parts with grams and nutrition.
// Also reads a pasted lunch menu (one dish per line, prices and allergen codes removed) so the person can pick
// the dish they ate. Works offline from data/lunch.ts plus the app's own food database.
import type { AppState, Food } from '../types';
import { DISHES, EXTRA_GRAMS, PARTS, PLATE_GRAMS, type Dish, type Part } from '../data/lunch';
import type { EstimateItem, MealEstimate } from './mealEstimate';
import { searchFoods } from './foodSearch';
import { trs } from '../i18n';

type Lang = 'fi' | 'en' | 'sv';
type PartKey = keyof typeof PARTS;

const NUMBERS: Record<string, number> = {
  puoli: 0.5, puolikas: 0.5, half: 0.5, halv: 0.5, yksi: 1, yhden: 1, one: 1, en: 1, ett: 1, kaksi: 2, kahden: 2, two: 2, två: 2,
  kolme: 3, three: 3, tre: 3, neljä: 4, four: 4, fyra: 4, viisi: 5, five: 5, fem: 5,
};
const SIZES: [RegExp, number][] = [[/^(pien|small|liten|lite)/, 0.7], [/^(iso|suur|large|big|stor)/, 1.3], [/^(tupla|double|dubbel)/, 2]];

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s.,]/gu, ' ').split(/\s+/).filter(Boolean);
/** A stem matches a word that starts with it; longer stems may also sit inside a compound word ("kookoscurrykastike"). */
const hit = (tokens: string[], text: string, stem: string) =>
  stem.includes(' ') ? text.includes(stem) : tokens.some((t) => t.startsWith(stem) || (stem.length >= 5 && t.includes(stem)));

function quantity(tokens: string[]): { factor: number; grams?: number } {
  let factor = 1, grams: number | undefined;
  tokens.forEach((t, i) => {
    const g = /^(\d+(?:[.,]\d+)?)\s*(g|gr|grammaa?|gram)$/.exec(t) ?? (/^\d+(?:[.,]\d+)?$/.test(t) && /^(g|gr|grammaa?|gram)$/.test(tokens[i + 1] ?? '') ? [t, t] : null);
    if (g) { grams = Number(String(g[1]).replace(',', '.')); return; }
    if (/^\d+(?:[.,]\d+)?$/.test(t) || /^\d+(x|kpl|st|pcs)$/.test(t)) factor = Number(t.replace(/[^\d.,]/g, '').replace(',', '.')) || factor;
    else if (NUMBERS[t] !== undefined) factor = NUMBERS[t];
    for (const [re, f] of SIZES) if (re.test(t)) factor *= f;
  });
  return { factor, grams };
}

const item = (key: PartKey, grams: number, lang: Lang): EstimateItem => {
  const p = PARTS[key], f = grams / 100;
  return { name: p.name[lang], grams, kcal: p.per100[0] * f, protein: p.per100[1] * f, carbs: p.per100[2] * f, fat: p.per100[3] * f, fiber: p.per100[4] * f };
};

/** The best-matching part of each kind in a text: the longest matching word wins ("kalapuikot" → breaded fish). */
function partsIn(tokens: string[], text: string): Partial<Record<Part['kind'], PartKey[]>> {
  const best: Partial<Record<Part['kind'], { key: PartKey; len: number }[]>> = {};
  for (const [key, p] of Object.entries(PARTS) as [PartKey, Part][]) {
    const len = Math.max(0, ...p.words.filter((w) => hit(tokens, text, w)).map((w) => w.length));
    if (len) (best[p.kind] ??= []).push({ key, len });
  }
  const out: Partial<Record<Part['kind'], PartKey[]>> = {};
  for (const [kind, list] of Object.entries(best) as [Part['kind'], { key: PartKey; len: number }[]][]) {
    list.sort((a, b) => b.len - a.len);
    // one main protein, carb and sauce per plate; any number of sides and drinks
    out[kind] = kind === 'side' || kind === 'drink' ? list.map((x) => x.key) : [list[0].key];
  }
  return out;
}

const dishIn = (tokens: string[], text: string): Dish | undefined => {
  let best: { d: Dish; len: number } | undefined;
  for (const d of DISHES) for (const w of d.words) if (hit(tokens, text, w) && (!best || w.length > best.len)) best = { d, len: w.length };
  return best?.d;
};

export interface Described { title: string; items: EstimateItem[]; keys: PartKey[]; dish?: boolean }

/** One piece of a description: a dish, a plate built from parts, extras, or a food from the database. */
function describeChunk(s: AppState, chunk: string, lang: Lang): Described | null {
  const text = chunk.toLowerCase().trim();
  if (!/\p{L}{3,}/u.test(text)) return null;
  const tokens = words(text);
  const { factor, grams } = quantity(tokens);
  const found = partsIn(tokens, text);
  const dish = dishIn(tokens, text);
  let items: EstimateItem[] = [];
  let title = '';
  let keys: PartKey[] = [];
  const extras = (exclude: PartKey[]) => [...(found.side ?? []), ...(found.drink ?? [])].filter((k) => !exclude.includes(k))
    .map((k) => item(k, (EXTRA_GRAMS[k] ?? PLATE_GRAMS[PARTS[k].kind]), lang));
  if (dish) {
    items = [...dish.parts.map(([k, g]) => item(k, g, lang)), ...extras(dish.parts.map(([k]) => k))];
    title = dish.name[lang];
    keys = dish.parts.map(([k]) => k);
  } else if (found.protein || found.carb || found.sauce || found.veg) {
    const main = [found.protein?.[0], found.sauce?.[0], found.carb?.[0], found.veg?.[0]].filter(Boolean) as PartKey[];
    items = [...main.map((k) => item(k, PLATE_GRAMS[PARTS[k].kind], lang)), ...extras(main)];
    title = main.map((k) => PARTS[k].name[lang].split(',')[0]).join(', ');
    keys = [...main, ...(found.side ?? []), ...(found.drink ?? [])];
  } else if (found.side || found.drink) {
    items = extras([]);
    title = items.map((x) => x.name.split(',')[0]).join(', ');
    keys = [...(found.side ?? []), ...(found.drink ?? [])];
  } else {
    // Not a lunch word: look it up in the food database (your foods and earlier picks first).
    const q = tokens.filter((t) => !/^\d/.test(t) && NUMBERS[t] === undefined && !SIZES.some(([re]) => re.test(t))).join(' ');
    const hitFood: Food | undefined = q ? searchFoods(s, q, 1)[0]?.food : undefined;
    if (!hitFood) return null;
    const portion = hitFood.piece ?? hitFood.servings.find((x) => x.grams > 1)?.grams ?? 100;
    const g = portion;
    const n = hitFood.per100;
    items = [{ name: trs(hitFood.name), grams: g, kcal: (n.kcal ?? 0) * g / 100, protein: (n.protein ?? 0) * g / 100, carbs: (n.carbs ?? 0) * g / 100, fat: (n.fat ?? 0) * g / 100, fiber: (n.fiber ?? 0) * g / 100 }];
    title = trs(hitFood.name);
  }
  if (grams && items.length) {
    const total = items.reduce((a, x) => a + x.grams, 0) || 1;
    const k = grams / total;
    items = items.map((x) => scaleItem(x, k));
  } else if (factor !== 1) items = items.map((x) => scaleItem(x, factor));
  return { title, items, keys, dish: !!dish };
}

const scaleItem = (x: EstimateItem, k: number): EstimateItem =>
  ({ ...x, grams: Math.round(x.grams * k), kcal: x.kcal * k, protein: x.protein * k, carbs: x.carbs * k, fat: x.fat * k, fiber: x.fiber * k });

/** "kanakeitto, 2 ruisleipää ja lasi maitoa" → one estimate with every part. `unknown` lists what wasn't understood. */
export function describeMeal(s: AppState, text: string, lang: Lang): MealEstimate & { unknown: string[] } {
  const parts: Described[] = [], unknown: string[] = [];
  for (const chunk of text.split(/\n|,|;|\+/).map((c) => c.trim()).filter(Boolean)) {
    // "karjalanpaisti ja perunamuusi" is one dish; "kanakeitto ja 2 ruisleipää" is a dish and an extra.
    let dishKeys: PartKey[] = [];
    for (const sub of chunk.split(/\s+(?:ja|sekä|and|och|with|med)\s+/i).map((x) => x.trim()).filter(Boolean)) {
      const d = describeChunk(s, sub, lang);
      if (!d) { unknown.push(sub); continue; }
      if (d.dish) dishKeys = d.keys;
      else if (dishKeys.length && d.keys.length && d.keys.every((k) => dishKeys.includes(k))) continue; // already part of the dish
      parts.push(d);
    }
  }
  return {
    name: parts.map((p) => p.title).filter(Boolean).join(' + ').slice(0, 80),
    items: parts.flatMap((p) => p.items),
    confidence: unknown.length ? 'low' : 'medium',
    note: '',
    unknown,
  };
}

// ---------------- lunch menus ----------------

const MENU_NOISE = /\b(maanantai|tiistai|keskiviikko|torstai|perjantai|lauantai|sunnuntai|monday|tuesday|wednesday|thursday|friday|måndag|tisdag|onsdag|torsdag|fredag|lounas|lunch|buffet|klo|kello)\b/gi;

/** Cleans one menu line: prices, allergen codes (L, G, M, VE…) and times go; the dish text stays. */
export function cleanMenuLine(line: string): string {
  return line
    .replace(/\d+[.,]\d{1,2}\s*(€|e|eur)?/gi, ' ').replace(/€/g, ' ')
    .replace(/\d{1,2}[.:]\d{2}\s*[–-]\s*\d{1,2}[.:]\d{2}/g, ' ')
    .replace(/\((?:\s*\*?[A-ZÄÖ]{1,4}\*?\s*,?)+\)/g, ' ')
    .replace(/(\s|^)(?:\*?(?:L|VL|G|M|VE|VEG|V|K|A|SO|SE|KA|PÄ|\*)\*?,?)(?=\s|$)/g, ' ')
    .replace(MENU_NOISE, ' ')
    .replace(/[-–•·:|]+\s*$/, '').replace(/^\s*[-–•·:|*]+/, '')
    .replace(/\s+/g, ' ').trim();
}

/** Pasted text that looks like a lunch menu: several dish lines, prices or allergen codes. */
export function looksLikeMenu(text: string): boolean {
  const lines = text.split(/\n/).map((l) => l.trim()).filter((l) => /\p{L}{3,}/u.test(l));
  return lines.length >= 3 || /\d+[.,]\d{2}\s*€|€\s*\d/.test(text) || /\((?:[A-ZÄÖ]{1,3},?\s*){2,}\)/.test(text);
}

/** Each dish line of a menu with its estimate (null when the line isn't food, e.g. "Jälkiruoka" alone). */
export function readMenu(s: AppState, text: string, lang: Lang): { line: string; est: MealEstimate | null }[] {
  const out: { line: string; est: MealEstimate | null }[] = [];
  for (const raw of text.split(/\n/)) {
    const line = cleanMenuLine(raw);
    if (!/\p{L}{3,}/u.test(line) || line.split(' ').length < 1) continue;
    const tokens = words(line);
    const dish = dishIn(tokens, line.toLowerCase());
    const found = partsIn(tokens, line.toLowerCase());
    // A menu line is one dish: build it from the whole line, not comma by comma.
    let d: Described | null = null;
    if (dish || found.protein || found.carb || found.sauce || found.veg) d = describeChunk(s, line, lang);
    out.push({ line, est: d && d.items.length ? { name: line.charAt(0).toUpperCase() + line.slice(1), items: d.items, confidence: 'low', note: '' } : null });
  }
  return out;
}
