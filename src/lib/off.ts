// Open Food Facts — free, open product database (3M+ products, barcodes). https://world.openfoodfacts.org
import type { Food, Nutrients } from '../types';
import { checkServings } from './servings';

const BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,brands,nutriments,serving_size,serving_quantity,quantity,product_quantity';

/* eslint-disable @typescript-eslint/no-explicit-any */
function toFood(p: any): Food | null {
  const n = p?.nutriments;
  const name = p?.product_name?.trim();
  if (!n || !name) return null;
  const g = (k: string) => (typeof n[k] === 'number' ? n[k] : n[k] !== undefined && !isNaN(+n[k]) ? +n[k] : undefined);
  const mg = (k: string) => { const v = g(k); return v === undefined ? undefined : v * 1000; };
  const ug = (k: string) => { const v = g(k); return v === undefined ? undefined : v * 1e6; };
  let kcal = g('energy-kcal_100g');
  if (kcal === undefined && g('energy_100g') !== undefined) kcal = g('energy_100g')! / 4.184;
  if (kcal === undefined) return null;
  const per100: Nutrients = {
    kcal, protein: g('proteins_100g'), carbs: g('carbohydrates_100g'), fat: g('fat_100g'), fiber: g('fiber_100g'),
    sugar: g('sugars_100g'), satFat: g('saturated-fat_100g'), cholesterol: mg('cholesterol_100g'),
    sodium: mg('sodium_100g') ?? (g('salt_100g') !== undefined ? g('salt_100g')! * 400 : undefined),
    potassium: mg('potassium_100g'), calcium: mg('calcium_100g'), iron: mg('iron_100g'), magnesium: mg('magnesium_100g'),
    zinc: mg('zinc_100g'), vitA: ug('vitamin-a_100g'), vitC: mg('vitamin-c_100g'), vitD: ug('vitamin-d_100g'), vitB12: ug('vitamin-b12_100g'),
  };
  for (const k of Object.keys(per100) as (keyof Nutrients)[]) if (per100[k] === undefined) delete per100[k];
  // Portions are checked: per-piece weight from the pack ("6 kpl", "6 x 70 g") or typical weights, and the
  // database's "serving" relabelled when it is really several pieces or the whole pack.
  const { piece, servings } = checkServings(name, Number(p.serving_quantity), p.serving_size, p.quantity, p.product_quantity);
  return { id: 'off-' + p.code, name, brand: p.brands?.split(',')[0]?.trim(), per100, servings, source: 'off', barcode: p.code, portionsChecked: true, ...(piece ? { piece } : {}) };
}

const SEARCH = 'https://search.openfoodfacts.org/search';
const cleanBrand = (b: unknown) => (Array.isArray(b) ? b[0] : typeof b === 'string' ? b.split(',')[0] : undefined)?.replace(/^[a-z]{2}:/, '').trim();

async function searchNew(query: string, finland: boolean, signal?: AbortSignal, size = 25) {
  const q = finland ? `${query} countries:"en:finland"` : query;
  const url = `${SEARCH}?q=${encodeURIComponent(q)}&page_size=${size}&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = await res.json();
  return (data.hits ?? []).map((h: any) => toFood({ ...h, brands: cleanBrand(h.brands) })).filter(Boolean) as Food[];
}

/** Store brands in Finland: a brand word in the search ("rainbow jogurtti") becomes a brand filter. */
const BRANDS = ['pirkka', 'rainbow', 'kotimaista', 'x-tra', 'xtra', 'coop', 'valio', 'arla', 'atria', 'hk', 'snellman', 'fazer',
  'oatly', 'apetit', 'saarioinen', 'felix', 'järvikylä', 'juustoportti', 'k-menu', 'menu', 'eldorado', 'paulig',
  'barilla', 'yosa', 'alpro', 'planti', 'härkis', 'pouttu', 'kariniemen', 'myllärin'];
/** Simple Finnish plural → singular for search ("kananmunat" → "kananmuna", "banaanit" → "banaani"). */
const singular = (w: string) => (w.length > 4 && /[aeiouyäö]t$/.test(w) ? w.slice(0, -1) : w);
const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Other ways to ask when the search as typed finds little: without the brand word (filtered by brand) and in singular. */
export function searchVariants(query: string): { q: string; brand?: string }[] {
  const ws = words(query);
  const out: { q: string; brand?: string }[] = [];
  const brand = ws.find((w) => BRANDS.includes(w));
  const rest = ws.filter((w) => w !== brand).map(singular);
  if (brand && rest.length) {
    out.push({ q: `${rest.join(' ')} brands:"xx:${brand}"`, brand });
    out.push({ q: `${rest.join(' ')} brands:"xx:${brand[0].toUpperCase()}${brand.slice(1)}"`, brand });
    out.push({ q: rest.join(' '), brand });
  }
  const sing = ws.map(singular).join(' ');
  if (sing !== ws.join(' ') && !brand) out.push({ q: sing });
  if (ws.length > 1 && !brand) for (const w of ws) if (w.length > 3) out.push({ q: singular(w) });
  return out;
}

/** How well a product matches the words typed (name and brand): best first. */
export function matchScore(f: Food, query: string) {
  const hay = norm(`${f.name} ${f.brand ?? ''}`);
  return words(query).reduce((n, w) => n + (hay.includes(norm(singular(w))) ? 1 : 0), 0);
}

async function searchOld(query: string, signal?: AbortSignal): Promise<Food[]> {
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=25&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = await res.json();
  return (data.products ?? []).map(toFood).filter(Boolean) as Food[];
}

/** Store products: Finnish ones first (Pirkka, Rainbow, Kotimaista, Valio…), then the rest of the world. */
export async function searchOff(query: string, signal?: AbortSignal): Promise<Food[]> {
  const [fi, world] = await Promise.allSettled([searchNew(query, true, signal), searchNew(query, false, signal)]);
  const finnish = fi.status === 'fulfilled' ? fi.value : [];
  let list = [...finnish, ...(world.status === 'fulfilled' ? world.value : [])];
  if (fi.status === 'rejected' && world.status === 'rejected') {
    if (signal?.aborted) throw fi.reason;
    list = await searchOld(query, signal); // the older search endpoint as a fallback
  } else if (finnish.length < 5) {
    // Few Finnish hits for e.g. "rainbow jogurtti" or "kananmunat": ask again in other ways.
    const more = await Promise.allSettled(searchVariants(query).slice(0, 4).map((v) => searchNew(v.q, true, signal)));
    const extra = more.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    const worldHits = world.status === 'fulfilled' ? world.value : [];
    // Finnish products first, then the best-matching ones on top (the sort keeps that order for equal matches).
    list = [...finnish, ...extra, ...worldHits].sort((a, b) => matchScore(b, query) - matchScore(a, query));
  }
  const seen = new Set<string>();
  return list.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true))).slice(0, 40);
}

export async function lookupBarcode(code: string): Promise<Food | null> {
  const res = await fetch(`${BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (!res.ok) return null;
  const data = await res.json();
  return data.status === 1 ? toFood(data.product) : null;
}
