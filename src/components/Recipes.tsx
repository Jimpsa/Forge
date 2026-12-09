// Diet → Recipes: browse the recipe library, plan a week of recipes, keep a shopping list,
// and log a portion that fits the day.
import { useEffect, useMemo, useRef, useState } from 'react';
import { amountText, quarters, unitOf } from '../lib/units';
import { searchFoods } from '../lib/foodSearch';
import { ArrowUpRight, ChefHat, Clock } from 'lucide-react';
import { Share } from '@capacitor/share';
import { Seg, Sheet } from './ui';
import { askConfirm, notify } from './confirm';
import { getState, mutate, useAppState } from '../lib/storage';
import { dailyTargets, entriesFor, isTrainingDay, mealBudget, sum } from '../lib/nutrition';
import { aiAvailable, callAi } from '../lib/cloud';
import { errorText } from '../lib/ai';
import { photoForAi } from '../lib/image';
import {
  effectiveRecipe, setRecipeTweak,
  logAiMeal, type AiMeal,
  addPlanToShopping, addToShopping, defaultMeal, filterRecipes, logRecipe, planWeek,
  recipeById, recipes, rSteps, rText, shopGrams, type Filter, type PlanDiet, type Recipe,
} from '../lib/recipes';
import { fmt, today, uid } from '../lib/util';
import { lang, tr, trs } from '../i18n';
import { MEALS, type Meal, type RecipePlanDay, type RecipePlanMeal } from '../types';
import type { RecipeMeal } from '../data/recipes';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'high-protein', label: 'High protein' },
  { key: 'quick', label: 'Quick' },
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'pescetarian', label: 'Fish' },
  { key: 'meal-prep', label: 'Meal prep' },
  { key: 'nordic', label: 'Nordic' },
  { key: 'low-histamine', label: 'Low histamine' },
];
const SLOT_MEAL: Record<RecipePlanMeal['slot'], Meal> = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'snacks' };
const SLOT_LABEL: Record<RecipePlanMeal['slot'], string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
const WEEKDAY = () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];

export function RecipesCard({ onOpen }: { onOpen: () => void }) {
  const s = useAppState();
  const day = s.recipePlan?.days.find((d) => d.weekday === WEEKDAY());
  const todayNames = day?.meals.filter((m) => m.slot === 'lunch' || m.slot === 'dinner').map((m) => recipeById(m.recipeId)).filter(Boolean).map((r) => rText(r!.name));
  return (
    <button type="button" className="promo" onClick={onOpen}>
      <span className="promo-ico"><ChefHat /></span>
      <span className="grow"><span className="promo-t">{tr('Recipes')}</span>
        <span className="promo-s">{todayNames?.length ? tr('Today: {v0}', { v0: todayNames.join(' · ') }) : tr('{v0} high-protein recipes, from breakfast to dinner', { v0: recipes.length })}</span></span>
      <ArrowUpRight className="promo-arrow" />
    </button>
  );
}

const Macros = ({ r, k = 1 }: { r: Recipe; k?: number }) => (
  <span className="num">{fmt((r.perServing.kcal ?? 0) * k)} kcal · {fmt((r.perServing.protein ?? 0) * k)} g {tr('protein')}</span>
);

type View = 'recipes' | 'plan' | 'shopping' | 'fridge';
interface Open { r: Recipe; portions?: number; meal?: Meal }

export function RecipesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  const [view, setView] = useState<View>('recipes');
  const [sel, setSel] = useState<Open | null>(null);
  // The library's search, meal tab and filters live here, so closing a recipe returns to the same list,
  // with the recipe you looked at highlighted.
  const [lib, setLib] = useState<LibState>({ meal: 'all', filters: [], q: '' });
  const [lastId, setLastId] = useState<string | null>(null);
  if (!open) return null;
  const openCount = (s.shopping ?? []).filter((i) => !i.done).length;
  return (
    <>
      <Sheet open={!sel} onClose={onClose} title={tr('Recipes')}>
        <div className="stack">
          <Seg value={view === 'fridge' ? 'recipes' : view} onChange={setView} options={[
            { value: 'recipes', label: tr('Recipes') },
            { value: 'plan', label: tr('Week plan') },
            { value: 'shopping', label: openCount ? tr('Shopping ({v0})', { v0: openCount }) : tr('Shopping') },
          ]} />
          {view === 'recipes' ? <>{aiAvailable() && (
              <button type="button" className="promo" style={{ marginBottom: 0 }} onClick={() => setView('fridge')}>
                <span className="promo-ico">✨</span>
                <span className="grow"><span className="promo-t">{tr('What can I make?')} <span className="pill accent">{tr('Premium')}</span></span><span className="promo-s">{tr('Tell the AI what’s in your fridge and get meals that fit your day')}</span></span>
              </button>)}
              <Library st={lib} setSt={setLib} lastId={sel ? null : lastId} onOpen={(r) => { setLastId(r.id); setSel({ r }); }} /></>
            : view === 'fridge' ? <Fridge onBack={() => setView('recipes')} onLogged={onClose} />
            : view === 'plan' ? <WeekPlan onOpen={setSel} onShopping={() => setView('shopping')} />
            : <ShoppingList />}
        </div>
      </Sheet>
      {sel && <RecipeDetail key={sel.r.id} {...sel} onBack={() => setSel(null)} onDone={() => { setSel(null); onClose(); }} />}
    </>
  );
}

interface LibState { meal: RecipeMeal | 'all'; filters: Filter[]; q: string }

function Library({ st, setSt, lastId, onOpen }: { st: LibState; setSt: (x: LibState) => void; lastId: string | null; onOpen: (r: Recipe) => void }) {
  const s = useAppState();
  const { meal, filters, q } = st;
  const list = useMemo(() => filterRecipes(recipes, meal, filters, q), [meal, filters, q]);
  const toggle = (f: Filter) => setSt({ ...st, filters: filters.includes(f) ? filters.filter((y) => y !== f) : [...filters, f] });
  const picked = useRef<HTMLButtonElement>(null);
  // Back from a recipe: bring it into view again.
  useEffect(() => { picked.current?.scrollIntoView({ block: 'center' }); }, [lastId]);
  return (
    <>
      <Seg value={meal} onChange={(m) => setSt({ ...st, meal: m })} options={[{ value: 'all', label: tr('All') }, { value: 'breakfast', label: tr('Breakfast') }, { value: 'main', label: tr('Lunch & dinner') }, { value: 'snack', label: tr('Snacks') }]} />
      <input type="search" placeholder={tr('Search recipes or ingredients')} value={q} onChange={(e) => setSt({ ...st, q: e.target.value })} />
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {FILTERS.map((f) => (
          <button key={f.key} type="button" className={'btn sm fchip' + (filters.includes(f.key) ? ' primary' : '')} aria-pressed={filters.includes(f.key)} onClick={() => toggle(f.key)}>{tr(f.label)}</button>
        ))}
      </div>
      {list.length === 0 && <p className="small muted">{tr('No recipes match. Try removing a filter.')}</p>}
      {list.map((r) => (
        <button key={r.id} ref={r.id === lastId ? picked : undefined} type="button" className={'list-item recipe-row' + (r.id === lastId ? ' picked' : '')} aria-current={r.id === lastId ? 'true' : undefined} onClick={() => onOpen(r)}>
          <div className="grow">
            <div style={{ fontWeight: 600 }}>{rText(r.name)}</div>
            <div className="tiny muted"><Macros r={effectiveRecipe(s, r)} /> · {tr('{v0} min', { v0: r.minutes })}{s.recipeTweaks?.[r.id] ? ` · ${tr('Your version')}` : ''}</div>
          </div>
          {r.highProtein && <span className="pill accent">{tr('High protein')}</span>}
        </button>
      ))}
    </>
  );
}

// ---------------- what can I make? (AI, Premium) ----------------
function Fridge({ onBack, onLogged }: { onBack: () => void; onLogged: () => void }) {
  const s = useAppState();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [meals, setMeals] = useState<AiMeal[] | null>(null);
  const [open, setOpen] = useState<number | null>(0);
  const photo = useRef<HTMLInputElement>(null);
  const t = today(), hour = new Date().getHours();
  const target = dailyTargets(s.profile, isTrainingDay(s, t));
  const eaten = sum(entriesFor(s, t).map((e) => e.nutrients));
  // Size one meal: what's left today spread over the main meals still to come.
  const mealsLeft = hour < 11 ? 3 : hour < 16 ? 2 : 1;
  const kcalLeft = Math.max(350, Math.min(1200, (target.kcal - (eaten.kcal ?? 0)) / mealsLeft));
  const proteinLeft = Math.max(20, Math.min(70, (target.protein - (eaten.protein ?? 0)) / mealsLeft));
  const slot: Meal = hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : 'dinner';

  const ask = async (file?: File) => {
    setErr(''); setBusy(true);
    try {
      const r = await callAi<{ meals: AiMeal[] }>('fridge', {
        ingredients: text, ...(file ? { image: await photoForAi(file) } : {}),
        kcalLeft, proteinLeft, diet: s.recipePlan?.diet ?? 'any', lang: lang(),
      });
      setMeals(r.meals); setOpen(0);
    } catch (e) { setErr(tr(errorText((e as { code?: string })?.code))); }
    finally { setBusy(false); }
  };

  return (
    <>
      <p className="small">{tr('List what you have, or take a photo of your fridge. You’ll get 3 meals of about {v0} kcal with plenty of protein.', { v0: fmt(kcalLeft) })}</p>
      <textarea rows={3} placeholder={tr('e.g. eggs, spinach, feta, half an onion, rice')} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="grid2">
        <button className="btn primary" disabled={busy || !text.trim()} onClick={() => ask()}>{tr('✨ Suggest meals')}</button>
        <button className="btn" disabled={busy} onClick={() => photo.current?.click()}>{tr('📷 From a photo')}</button>
      </div>
      <input ref={photo} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ask(f); }} />
      {busy && <p className="tiny muted">{tr('Thinking of something good… this takes a few seconds.')}</p>}
      {err && <p className="tiny" style={{ color: 'var(--danger)' }}>{err}</p>}
      {meals?.map((m, i) => (
        <div key={i} className="card flat" style={{ margin: 0, padding: 12 }}>
          <button type="button" className="recipe-row" style={{ border: 0, padding: 0 }} onClick={() => setOpen(open === i ? null : i)}>
            <div style={{ fontWeight: 700 }}>{m.name}</div>
            <div className="tiny muted num">≈ {fmt(m.kcal)} kcal · {fmt(m.protein)} g {tr('protein')} · {tr('{v0} min', { v0: m.minutes })}</div>
          </button>
          {open === i && (
            <div className="stack" style={{ marginTop: 8 }}>
              <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>{m.ingredients.map((x, j) => <li key={j}><span className="num">{amountText(x.name, x.grams)}</span> {x.name}</li>)}</ul>
              <ol className="small" style={{ paddingLeft: 18, margin: 0 }}>{m.steps.map((x, j) => <li key={j} style={{ marginTop: 4 }}>{x}</li>)}</ol>
              {m.missing.length > 0 && <p className="tiny muted" style={{ margin: 0 }}>{tr('You may need: {v0}', { v0: m.missing.join(', ') })}</p>}
              <div className="grid2">
                <button className="btn primary" onClick={() => { mutate((st) => logAiMeal(st, m, slot, t)); onLogged(); notify(tr('Logged {v0} to {v1}.', { v0: m.name, v1: tr(MEALS.find((x) => x.key === slot)!.label).toLowerCase() })); }}>{tr('Log this meal')}</button>
                {m.missing.length > 0
                  ? <button className="btn" onClick={() => { mutate((st) => { for (const name of m.missing) (st.shopping ??= []).push({ id: uid(), name }); }); notify(tr('Added to your shopping list.')); }}>{tr('🛒 Add missing items')}</button>
                  : <span />}
              </div>
            </div>
          )}
        </div>
      ))}
      {meals && <p className="tiny muted">{tr('Calories and protein are AI estimates. Check them if you track closely.')}</p>}
      <button className="btn block ghost" onClick={onBack}>{tr('Back to recipes')}</button>
    </>
  );
}

// ---------------- week plan ----------------
function WeekPlan({ onOpen, onShopping }: { onOpen: (o: Open) => void; onShopping: () => void }) {
  const s = useAppState();
  const plan = s.recipePlan;
  const [diet, setDiet] = useState<PlanDiet>(plan?.diet ?? 'any');
  // Low histamine: on by default for people who use the histamine-aware mode.
  const [lowHist, setLowHist] = useState<boolean>(plan?.lowHistamine ?? !!s.settings?.histamine);
  const trainDays = s.program?.weekdays ?? ['Mon', 'Wed', 'Fri'];
  const make = (seed: number, d = diet, lh = lowHist) => {
    const days = planWeek((training) => dailyTargets(getState().profile, training).kcal, trainDays, d, seed, lh);
    mutate((st) => { st.recipePlan = { createdAt: today(), diet: d, seed, days, lowHistamine: lh }; });
  };
  const dietSeg = <>
    <Seg value={diet} onChange={(d) => { setDiet(d); if (plan) make(plan.seed, d); }} options={[{ value: 'any', label: tr('Everything') }, { value: 'vegetarian', label: tr('Vegetarian') }, { value: 'vegan', label: tr('Vegan') }, { value: 'pescetarian', label: tr('Fish') }]} />
    <label className="row small" style={{ gap: 10 }}>
      <input type="checkbox" style={{ width: 'auto' }} checked={lowHist} onChange={(e) => { setLowHist(e.target.checked); if (plan) make(plan.seed, diet, e.target.checked); }} />
      <span>{tr('Low histamine')} <span className="muted">{tr('(cooked fresh every day, no leftovers)')}</span></span>
    </label>
  </>;

  if (!plan) return (
    <>
      <p className="small">{tr('Get a week of recipes sized to your calorie goal: breakfast, lunch, dinner and a snack every day. Training days get bigger portions, and meal-prep dinners turn into the next day’s lunch.')}</p>
      {dietSeg}
      <button className="btn primary block" onClick={() => make(Date.now() % 100000)}>{tr('Plan my week')}</button>
    </>
  );

  // Day totals use your own versions of the recipes.
  const dayTotal = (d: RecipePlanDay, k: 'kcal' | 'protein') => d.meals.reduce((a, m) => { const r = recipeById(m.recipeId); return a + (r ? (effectiveRecipe(s, r).perServing[k] ?? 0) * m.portions : 0); }, 0);
  const wd = WEEKDAY();
  const order = [...plan.days.slice(plan.days.findIndex((d) => d.weekday === wd)), ...plan.days.slice(0, plan.days.findIndex((d) => d.weekday === wd))];
  return (
    <>
      {dietSeg}
      {order.map((d) => {
        const target = dailyTargets(s.profile, d.training).kcal;
        const isToday = d.weekday === wd;
        return (
          <div key={d.weekday} className="card flat" style={{ margin: 0, padding: 12, borderColor: isToday ? 'var(--accent)' : undefined }}>
            <div className="row between">
              <strong>{isToday ? tr('Today') : trs(d.weekday)}{d.training ? <span className="pill" style={{ marginLeft: 6 }}>{tr('Training day')}</span> : null}</strong>
              <span className="tiny muted num">{tr('{v0} of {v1} kcal · {v2} g protein', { v0: fmt(dayTotal(d, 'kcal')), v1: fmt(target), v2: fmt(dayTotal(d, 'protein')) })}</span>
            </div>
            {d.meals.map((m) => {
              const r = recipeById(m.recipeId); if (!r) return null;
              return (
                <div key={m.slot} className="row" style={{ gap: 8, marginTop: 8 }}>
                  <span className="tiny muted" style={{ width: 68, flex: 'none' }}>{tr(SLOT_LABEL[m.slot])}</span>
                  <button type="button" className="btn-link grow small" style={{ textAlign: 'left' }} onClick={() => onOpen({ r, portions: m.portions, meal: SLOT_MEAL[m.slot] })}>
                    {rText(r.name)}{m.portions !== 1 ? ` ${fmt(m.portions, 1)}×` : ''}{m.leftover ? <span className="pill" style={{ marginLeft: 6 }}>{tr('Leftovers')}</span> : null}
                  </button>
                  <span className="tiny muted num">{fmt((effectiveRecipe(s, r).perServing.kcal ?? 0) * m.portions)}</span>
                </div>
              );
            })}
          </div>
        );
      })}
      <button className="btn primary block" onClick={() => { mutate((st) => addPlanToShopping(st, plan.days)); onShopping(); }}>{tr('🛒 Add the week to my shopping list')}</button>
      <div className="grid2">
        <button className="btn" onClick={() => make((plan.seed * 7 + 13) % 100000)}>{tr('New suggestions')}</button>
        <button className="btn ghost" onClick={async () => { if (await askConfirm(tr('Remove this week plan?'), tr('Remove'))) mutate((st) => { st.recipePlan = undefined; }); }}>{tr('Remove plan')}</button>
      </div>
      <p className="tiny muted">{tr('Tap a meal to see the recipe and log it. Portions are sized to your calorie goal; protein follows from the recipes.')}</p>
    </>
  );
}

// ---------------- shopping list ----------------
function ShoppingList() {
  const s = useAppState();
  const list = s.shopping ?? [];
  const [text, setText] = useState('');
  const label = (i: (typeof list)[number]) => (i.grams ? `${amountText(i.name, shopGrams(i.grams))} ${trs(i.name)}` : trs(i.name));
  const share = async () => {
    const body = [tr('Shopping list'), ...list.filter((i) => !i.done).map((i) => '• ' + label(i))].join('\n');
    try { await Share.share({ title: tr('Shopping list'), text: body }); }
    catch { try { await navigator.clipboard.writeText(body); notify(tr('Copied to the clipboard.')); } catch { /* nothing to do */ } }
  };
  const add = () => { const name = text.trim(); if (!name) return; mutate((st) => { (st.shopping ??= []).push({ id: uid(), name }); }); setText(''); };
  const sorted = [...list.filter((i) => !i.done), ...list.filter((i) => i.done)];
  return (
    <>
      <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input placeholder={tr('Add an item, e.g. coffee')} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" disabled={!text.trim()}>{tr('Add')}</button>
      </form>
      {list.length === 0 && <p className="small muted">{tr('Your shopping list is empty. Add a recipe’s ingredients from the recipe, or the whole week from the week plan.')}</p>}
      {sorted.map((i) => (
        <label key={i.id} className="row small" style={{ gap: 10, padding: '6px 0', borderBottom: '1px solid var(--border)', opacity: i.done ? 0.5 : 1 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={!!i.done} onChange={(e) => mutate((st) => { const x = st.shopping?.find((y) => y.id === i.id); if (x) x.done = e.target.checked; })} />
          <span className="grow" style={{ textDecoration: i.done ? 'line-through' : undefined }}>{label(i)}</span>
          <button type="button" className="icon-btn" style={{ width: 28 }} aria-label={tr('Remove')} onClick={(e) => { e.preventDefault(); mutate((st) => { st.shopping = st.shopping?.filter((y) => y.id !== i.id); }); }}>✕</button>
        </label>
      ))}
      {list.length > 0 && (
        <div className="grid2">
          <button className="btn" onClick={share}>{tr('Share list')}</button>
          <button className="btn ghost" onClick={async () => {
            const done = list.some((i) => i.done);
            if (done) mutate((st) => { st.shopping = st.shopping?.filter((y) => !y.done); });
            else if (await askConfirm(tr('Clear the whole shopping list?'), tr('Clear'))) mutate((st) => { st.shopping = []; });
          }}>{list.some((i) => i.done) ? tr('Remove ticked items') : tr('Clear list')}</button>
        </div>
      )}
    </>
  );
}

// ---------------- recipe ----------------
/** "½ portion", "1 portion", "1½ portions". */
const portionWord = (x: number) => (x <= 1 ? tr('{v0} portion', { v0: quarters(x) }) : tr('{v0} portions', { v0: quarters(x) }));

/** The ingredients, editable: change an amount, swap an ingredient for another food, remove it, or add one.
 *  Your version is remembered for this recipe; "Original recipe" brings the library version back. */
function IngredientEditor({ r, k }: { r: Recipe; k: number }) {
  const s = useAppState();
  const [pick, setPick] = useState<{ swap?: number } | null>(null);
  const [q, setQ] = useState('');
  const items: [string, number][] = r.foods.map((x) => [x.food.id, x.grams]);
  const save = (next: [string, number][]) => mutate((st) => setRecipeTweak(st, r, next));
  const hits = q.trim() ? searchFoods(s, q, 6).map((x) => x.food).filter((f) => f.source !== 'recipe') : [];
  const choose = (id: string) => {
    if (pick?.swap !== undefined) save(items.map((x, i) => (i === pick.swap ? [id, x[1]] : x)));
    else { const f = hits.find((x) => x.id === id); save([...items, [id, f?.servings.find((v) => v.grams > 1)?.grams ?? 100]]); }
    setPick(null); setQ('');
  };
  return (
    <div style={{ marginTop: 6 }}>
      {r.foods.map((x, i) => (
        <div key={x.food.id + i} className="row" style={{ gap: 6, marginTop: 4 }}>
          <input type="number" inputMode="decimal" min={0} style={{ width: 64, padding: 6 }} aria-label={tr('{v0}, amount', { v0: trs(x.food.name) })}
            value={Math.round(x.grams * k)} onChange={(e) => save(items.map((y, j) => (j === i ? [y[0], Math.max(0, Number(e.target.value) || 0) / k] : y)))} />
          <span className="tiny muted" style={{ width: 20 }}>{unitOf(x.food.name)}</span>
          <button type="button" className="btn-link grow small" style={{ textAlign: 'left' }} aria-label={tr('Swap {v0}', { v0: trs(x.food.name) })} onClick={() => { setPick({ swap: i }); setQ(''); }}>{trs(x.food.name)} <span className="muted">⇄</span></button>
          <button type="button" className="icon-btn" style={{ width: 28 }} aria-label={tr('Remove {v0}', { v0: trs(x.food.name) })} onClick={() => save(items.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      {pick ? (
        <div className="card flat" style={{ margin: '8px 0 0', padding: 10 }}>
          <div className="small" style={{ marginBottom: 6 }}>{pick.swap !== undefined ? tr('Swap {v0} for…', { v0: trs(r.foods[pick.swap]?.food.name ?? '') }) : tr('Add an ingredient')}</div>
          <input autoFocus placeholder={tr('Search foods, e.g. oat drink')} value={q} onChange={(e) => setQ(e.target.value)} />
          {hits.map((f) => <div key={f.id} className="list-item click" onClick={() => choose(f.id)}><span className="grow small">{trs(f.name)}</span></div>)}
          <button type="button" className="btn sm ghost block" style={{ marginTop: 6 }} onClick={() => { setPick(null); setQ(''); }}>{tr('Cancel')}</button>
        </div>
      ) : (
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          <button type="button" className="btn sm" onClick={() => setPick({})}>{tr('+ Ingredient')}</button>
          {r.tweaked && <button type="button" className="btn sm ghost" onClick={() => mutate((st) => { const all = { ...(st.recipeTweaks ?? {}) }; delete all[r.id]; st.recipeTweaks = all; })}>{tr('Original recipe')}</button>}
          {r.tweaked && <span className="tiny muted" style={{ alignSelf: 'center' }}>{tr('Your version')}</span>}
        </div>
      )}
    </div>
  );
}

function RecipeDetail({ r: base, portions: planned, meal: plannedMeal, onBack, onDone }: Open & { onBack: () => void; onDone: () => void }) {
  const s = useAppState();
  // Your own version of the recipe (ingredients removed, swapped or changed) is used everywhere below.
  const r = effectiveRecipe(s, base);
  const t = today();
  const target = dailyTargets(s.profile, isTrainingDay(s, t));
  const eaten = sum(entriesFor(s, t).map((e) => e.nutrients));
  const left = target.kcal - (eaten.kcal ?? 0);
  const perKcal = r.perServing.kcal ?? 1;
  // Suggested portion: what fits this meal's share of the day's calories (half-portion steps).
  const fitFor = (m: Meal) => { const b = mealBudget(s, t, m); return b >= 30 ? Math.min(3, Math.max(0.5, Math.round((b / perKcal) * 2) / 2)) : 0; };
  const [meal, setMealRaw] = useState<Meal>(plannedMeal ?? defaultMeal(r));
  // From the week plan: the planned portion. Otherwise the portion that fits this meal of your day,
  // or half a portion when little is left today.
  const [portions, setPortionsRaw] = useState(() => planned ?? (fitFor(plannedMeal ?? defaultMeal(r)) || (left > 0 && left < perKcal * 0.75 ? 0.5 : 1)));
  const [touched, setTouched] = useState(!!planned);
  const setPortions: typeof setPortionsRaw = (v) => { setTouched(true); setPortionsRaw(v); };
  // Changing the meal follows the new meal's fit, until you set the portion yourself.
  const setMeal = (m: Meal) => { setMealRaw(m); if (!touched) { const f = fitFor(m); if (f) setPortionsRaw(f); } };
  const [cookFor, setCookFor] = useState(r.servings);
  const k = cookFor / r.servings;
  const after = left - perKcal * portions;
  const suggested = fitFor(meal);
  const mealName = tr(MEALS.find((m) => m.key === meal)!.label).toLowerCase();

  const log = () => {
    mutate((st) => logRecipe(st, r, portions, meal, t));
    onDone();
    notify(tr('Logged {v0} to {v1}.', { v0: rText(r.name), v1: tr(MEALS.find((m) => m.key === meal)!.label).toLowerCase() }));
  };

  return (
    <Sheet open onClose={onBack} title={rText(r.name)}>
      <div className="stack">
        <div className="row small muted" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: 4 }}><Clock size={14} />{tr('{v0} min', { v0: r.minutes })}</span>
          {r.highProtein && <span className="pill accent">{tr('High protein')}</span>}
          {r.lowHistamine && <span className="pill accent">{tr('Low histamine')}</span>}
          {r.tags.map((x) => <span key={x} className="pill">{tr(FILTERS.find((f) => f.key === x)?.label ?? x)}</span>)}
        </div>
        {r.lowHistamine && r.servings > 1 && <p className="tiny muted" style={{ margin: 0 }}>{tr('Low histamine tip: eat it freshly made and freeze extra portions straight away, as histamine builds up in leftovers in the fridge.')}</p>}
        {/* 1. What you eat: one amount, its nutrition, and Log. */}
        <div className="card flat" style={{ margin: 0 }}>
          <div className="row between">
            <h3 style={{ margin: 0 }}>{tr('You eat')}</h3>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm ghost" aria-label={tr('Smaller portion')} onClick={() => setPortions((x) => Math.max(0.5, x - 0.5))}>−</button>
              <span className="num small" style={{ minWidth: 92, textAlign: 'center', fontWeight: 700 }}>{portionWord(portions)}</span>
              <button className="btn sm ghost" aria-label={tr('Bigger portion')} onClick={() => setPortions((x) => Math.min(3, x + 0.5))}>+</button>
            </div>
          </div>
          <p className="tiny muted" style={{ margin: '4px 0 8px', textAlign: 'right' }}>{tr('about {v0} g', { v0: fmt(r.servingGrams * portions) })}</p>
          <div className="grid2" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, textAlign: 'center' }}>
            {(['kcal', 'protein', 'carbs', 'fat'] as const).map((n) => (
              <div key={n} className="card flat" style={{ padding: '8px 4px', margin: 0 }}>
                <div className="num" style={{ fontWeight: 800, fontSize: '1.1rem' }}>{fmt((r.perServing[n] ?? 0) * portions)}{n === 'kcal' ? '' : ' g'}</div>
                <div className="tiny muted">{tr(n === 'kcal' ? 'kcal' : n === 'protein' ? 'Protein' : n === 'carbs' ? 'Carbs' : 'Fat')}</div>
              </div>
            ))}
          </div>
          {suggested > 0 && suggested !== portions && (
            <div className="row small" style={{ gap: 8, padding: '8px 10px', borderRadius: 12, background: 'var(--accent-soft)', marginTop: 8 }}>
              <span className="grow">{tr('Suggested: {v0} (≈ {v1} kcal) fits your {v2}', { v0: portionWord(suggested), v1: fmt(perKcal * suggested), v2: mealName })}</span>
              <button type="button" className="btn sm" onClick={() => setPortions(suggested)}>{tr('Use')}</button>
            </div>
          )}
          <p className="tiny muted" style={{ margin: '8px 0' }}>
            {after >= 0 ? tr('{v0} kcal left today after this', { v0: fmt(after) }) : tr('{v0} kcal over today’s goal', { v0: fmt(-after) })}
          </p>
          <Seg value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.key, label: tr(m.label) }))} />
          <button className="btn primary block" style={{ marginTop: 10 }} onClick={log}>{tr('Log {v0} · {v1} kcal', { v0: portionWord(portions), v1: fmt(perKcal * portions) })}</button>
        </div>

        {/* 2. Cooking: how much the recipe makes and the ingredients for the number of portions you cook. */}
        <div>
          <h3 style={{ margin: 0 }}>{tr('Cooking')}</h3>
          <p className="tiny muted" style={{ margin: '2px 0 8px' }}>{tr('This recipe makes {v0}. One portion is about {v1} g and {v2} kcal.', { v0: portionWord(r.servings), v1: fmt(r.servingGrams), v2: fmt(perKcal) })}</p>
          <div className="row between">
            <strong className="small">{tr('Ingredients for {v0}', { v0: portionWord(cookFor) })}</strong>
            <div className="row" style={{ gap: 6 }}>
              <span className="tiny muted">{tr('Cook for')}</span>
              <button className="btn sm ghost" aria-label={tr('Fewer portions')} onClick={() => setCookFor((x) => Math.max(1, x - 1))}>−</button>
              <span className="num" style={{ minWidth: 18, textAlign: 'center' }}>{cookFor}</span>
              <button className="btn sm ghost" aria-label={tr('More portions')} onClick={() => setCookFor((x) => Math.min(12, x + 1))}>+</button>
            </div>
          </div>
          <IngredientEditor r={r} k={k} />
          {r.extra?.length ? <ul className="small muted" style={{ paddingLeft: 18, margin: '4px 0 6px' }}>{r.extra.map((x, i) => <li key={i}>{rText(x)}</li>)}</ul> : null}
          <p className="tiny muted" style={{ margin: '0 0 8px' }}>{tr('All {v0} portions: {v1} kcal · {v2} g protein', { v0: cookFor, v1: fmt((r.perServing.kcal ?? 0) * cookFor), v2: fmt((r.perServing.protein ?? 0) * cookFor) })}</p>
          <button className="btn sm block" onClick={() => { mutate((st) => addToShopping(st, r, cookFor)); notify(tr('Added to your shopping list.')); }}>{tr('🛒 Add to shopping list')}</button>
        </div>

        {/* 3. Method */}
        <div>
          <h3 style={{ margin: 0 }}>{tr('Method')}</h3>
          <ol className="small" style={{ paddingLeft: 18, marginTop: 6 }}>{rSteps(r).map((x, i) => <li key={i} style={{ marginTop: 4 }}>{x}</li>)}</ol>
        </div>
        <button className="btn block ghost" onClick={onBack}>{tr('Back')}</button>
      </div>
    </Sheet>
  );
}
