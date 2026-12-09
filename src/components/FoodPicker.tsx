import { trs } from '../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Food, Meal, NutrientKey, Nutrients } from '../types';
import { NUTRIENTS, MEALS } from '../types';
import { getState, mutate, useAppState } from '../lib/storage';
import { allFoods, findFood, mealBudget, recipePer100, scale } from '../lib/nutrition';
import { lookupBarcode, searchOff } from '../lib/off';
import { fmt, uid } from '../lib/util';
import { NumField, Seg, Sheet } from './ui';
import { IS_ARTIFACT } from '../lib/env';
import { PLATFORM } from '../lib/app';
import { aiAvailable } from '../lib/cloud';
import { MealEstimate } from './MealEstimate';
import { DescribeMeal } from './DescribeMeal';
import { searchFoods, logCounts } from '../lib/foodSearch';
import { amountText, cupGrams, isLiquid, unitsSetting } from '../lib/units';
import { missingRoles, suggestPairings, type Role } from '../lib/pairings';
import { nativeCall, nativeCallWithin } from '../lib/native';
import { App } from '@capacitor/app';
import { haptic, sound } from '../lib/fx';
import { HistBadge, HistNote } from './Histamine';
import { CUTS, SPECIES, buildMeatFood, looksLikeMeat, type Species } from '../data/meats';
import { tr } from '../i18n';

type Tab = 'search' | 'meat' | 'scan' | 'create' | 'recipe' | 'ai' | 'describe';

export function FoodPicker({ open, onClose, date, meal: initialMeal }: { open: boolean; onClose: () => void; date: string; meal: Meal }) {
  const [tab, setTab] = useState<Tab>('search');
  const [picked, setPicked] = useState<Food | null>(null);
  const [meal, setMeal] = useState<Meal>(initialMeal);
  useEffect(() => { if (open) { setMeal(initialMeal); setPicked(null); setTab('search'); } }, [open, initialMeal]);

  const choose = (f: Food) => {
    // Persist foods that came from the online DB so they work offline and show up in "recent".
    if ((f.source === 'off' || f.id.startsWith('m-')) && !getState().foods.some((x) => x.id === f.id)) mutate((s) => { s.foods.unshift(f); });
    setPicked(f);
  };

  return (
    <Sheet open={open} onClose={onClose} tall={!picked} title={trs(picked ? tr("Amount") : tr("Add food"))}>
      {picked ? (
        <AmountStep food={picked} date={date} meal={meal} setMeal={setMeal} onBack={() => setPicked(null)}
          onAdd={(grams) => {
            mutate((s) => { s.entries.push({ id: uid(), date, meal, foodId: picked.id, name: picked.name, grams, nutrients: scale(picked.per100, grams) }); });
            haptic('tick'); sound('tick');
            onClose();
          }} />
      ) : (
        <>
          <Seg value={tab} onChange={setTab} options={[{ value: 'search' as Tab, label: tr("Search") }, { value: 'meat' as Tab, label: tr("Meat") }, ...(IS_ARTIFACT ? [] : [{ value: 'scan' as Tab, label: tr("Scan") }]), { value: 'create', label: tr("New") }, { value: 'recipe', label: tr("Recipe") }]} />
          <div style={{ marginTop: 14 }}>
            {tab === 'search' && <SearchTab onPick={choose} onMeat={() => setTab('meat')} onDescribe={() => setTab('describe')} onAi={aiAvailable() ? () => setTab('ai') : undefined} />}
            {tab === 'describe' && <DescribeMeal date={date} meal={meal} setMeal={setMeal} onDone={onClose} onBack={() => setTab('search')} onAi={aiAvailable() ? () => setTab('ai') : undefined} />}
            {tab === 'ai' && <MealEstimate date={date} meal={meal} setMeal={setMeal} onDone={onClose} onBack={() => setTab('search')} />}
            {tab === 'meat' && <MeatTab onPick={choose} />}
            {tab === 'scan' && <ScanTab onPick={choose} />}
            {tab === 'create' && <CreateFood onCreated={choose} />}
            {tab === 'recipe' && <RecipeBuilder onCreated={choose} />}
          </div>
        </>
      )}
    </Sheet>
  );
}

function FoodRow({ f, onPick, uses = 0 }: { f: Food; onPick: (f: Food) => void; uses?: number }) {
  const p = f.per100;
  return (
    <div className="list-item click" onClick={() => onPick(f)}>
      <div className="grow">
        <div>{trs(f.name)} {f.source === 'recipe' && <span className="pill accent">{tr("recipe")}</span>}{trs(f.favorite && ' ★')} <HistBadge name={f.name} />{uses > 0 && <span className="tiny muted" title={tr('Logged {v0} times', { v0: uses })}> ↺ {uses}×</span>}</div>
        <div className="tiny muted">{trs(f.brand ? f.brand + ' · ' : '')}{fmt(p.kcal)}{' '}{tr("kcal · P")}{' '}{fmt(p.protein, 1)} · C {fmt(p.carbs, 1)} · F {fmt(p.fat, 1)}{' '}{tr("per 100 g")}</div>
      </div>
      <span className="muted">›</span>
    </div>
  );
}

function SearchTab({ onPick, onMeat, onDescribe, onAi }: { onPick: (f: Food) => void; onMeat: () => void; onDescribe: () => void; onAi?: () => void }) {
  const s = useAppState();
  const [q, setQ] = useState('');
  const [online, setOnline] = useState<Food[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');

  const local = useMemo(() => {
    const all = allFoods(s);
    if (!q.trim()) {
      const recentIds = [...new Set([...s.entries].reverse().map((e) => e.foodId))].slice(0, 12);
      const recent = recentIds.map((id) => all.find((f) => f.id === id)).filter(Boolean) as Food[];
      const favs = all.filter((f) => f.favorite && !recentIds.includes(f.id));
      return [...favs, ...recent];
    }
    return searchFoods(s, q).map((x) => x.food);
  }, [s, q]);
  const uses = useMemo(() => logCounts(s), [s]);

  const ctrl = useRef<AbortController | null>(null);
  const goOnline = async () => {
    if (!q.trim()) return;
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    setStatus('loading');
    try { setOnline(await searchOff(q, ctrl.current.signal)); setStatus('idle'); }
    catch (e) { if ((e as Error).name !== 'AbortError') setStatus('error'); }
  };
  // Store products load by themselves while typing (no need to press the button).
  useEffect(() => {
    setOnline([]); setStatus('idle');
    if (IS_ARTIFACT || q.trim().length < 3) return;
    const t = setTimeout(() => { void goOnline(); }, 700);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <form className="row search-bar" onSubmit={(e) => { e.preventDefault(); goOnline(); }}>
        <input autoFocus placeholder={tr("Search foods, e.g. 'oats' or a brand")} value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      {!q.trim() && <div className={onAi ? 'grid2' : ''} style={{ marginTop: 8 }}>
        <button className="btn block" onClick={onDescribe}>{tr('✍️ Describe a meal')}</button>
        {onAi && <button className="btn block" onClick={onAi}>{tr('✨ Estimate with AI')}</button>}
      </div>}
      <div style={{ marginTop: 8 }}>
        {!q.trim() && <div className="tiny muted" style={{ margin: '6px 0' }}>{trs(local.length ? tr("Favorites & recent") : tr("Type to search the built-in database and your foods."))}</div>}
        {local.map((f) => <FoodRow key={f.id} f={f} onPick={onPick} uses={q.trim() ? uses.get(f.id) ?? 0 : 0} />)}
        {q.trim() && looksLikeMeat(q) && (
          <div className="list-item click" onClick={onMeat} style={{ background: 'var(--surface-2)', borderRadius: 10, padding: '10px 12px', marginTop: 6 }}>
            <div className="grow"><div>{tr("🥩 Build the exact cut & fat %")}</div><div className="tiny muted">{tr("Choose cut, set fat % (e.g. mince 5–20%) and raw or cooked weight")}</div></div>
            <span className="muted">›</span>
          </div>
        )}
        {q.trim() && !IS_ARTIFACT && (
          <div style={{ marginTop: 10 }}>
            {online.length > 0 && <div className="tiny muted" style={{ margin: '6px 0' }}>{tr('Store products (Finnish first)')}</div>}
            {(status === 'loading' || online.length === 0) && <button className="btn block" onClick={goOnline} disabled={status === 'loading'}>
              {trs(status === 'loading' ? tr("Searching Open Food Facts…") : tr("Search online for “{v0}”", { v0: q }))}
            </button>}
            {status === 'error' && <p className="small" style={{ color: 'var(--danger)' }}>{tr("Couldn’t reach Open Food Facts. Check your connection.")}</p>}
            {online.filter((f) => !local.some((l) => l.id === f.id)).map((f) => <FoodRow key={f.id} f={f} onPick={onPick} />)}
          </div>
        )}
      </div>
    </div>
  );
}

declare global { interface Window { BarcodeDetector?: any } } // eslint-disable-line @typescript-eslint/no-explicit-any

function MeatTab({ onPick }: { onPick: (f: Food) => void }) {
  const [species, setSpecies] = useState<Species>('beef');
  const [cutKey, setCutKey] = useState(CUTS.beef[0].key);
  const cut = CUTS[species].find((c) => c.key === cutKey) ?? CUTS[species][0];
  const [fat, setFat] = useState(cut.fat);
  const [cooked, setCooked] = useState<'raw' | 'cooked'>('raw');
  const pickSpecies = (sp: Species) => { setSpecies(sp); setCutKey(CUTS[sp][0].key); setFat(CUTS[sp][0].fat); };
  const pickCut = (key: string) => { setCutKey(key); setFat(CUTS[species].find((c) => c.key === key)!.fat); };
  const food = buildMeatFood(species, cut, fat, cooked === 'cooked');
  const isLiver = cut.key === 'liver';
  return (
    <div className="stack">
      <div className="row wrap" style={{ gap: 6 }}>
        {(Object.keys(SPECIES) as Species[]).map((sp) => (
          <button key={sp} className={'btn sm' + (sp === species ? ' primary' : '')} onClick={() => pickSpecies(sp)}>{trs(SPECIES[sp].label.replace(' (moose, deer, reindeer)', ''))}</button>
        ))}
      </div>
      <label className="field"><span>{tr("Cut")}</span>
        <select value={cut.key} onChange={(e) => pickCut(e.target.value)}>{CUTS[species].map((c) => <option key={c.key} value={c.key}>{trs(c.name)}</option>)}</select>
      </label>
      {!isLiver && (
        <div>
          <div className="row between small"><span>{tr("Fat content")}{trs(cut.mince ? tr(" (as on the pack)") : '')}</span><strong className="num">{fat}%</strong></div>
          <input type="range" min={cut.min} max={cut.max} step={1} value={fat} onChange={(e) => setFat(+e.target.value)} style={{ padding: 0 }} aria-label={tr("Fat percent")} />
          <div className="row between tiny muted"><span>{cut.min}{tr("% lean")}</span><span>{tr("typical")}{' '}{cut.fat}%</span><span>{cut.max}%</span></div>
        </div>
      )}
      <div>
        <div className="small" style={{ marginBottom: 4 }}>{tr("I’m weighing it…")}</div>
        <Seg value={cooked} onChange={setCooked} options={[{ value: 'raw', label: tr("Raw") }, { value: 'cooked', label: tr("Cooked") }]} />
        <p className="tiny muted" style={{ marginTop: 4 }}>{trs(cooked === 'raw' ? tr("Most accurate: weigh before cooking.") : tr("Cooked weight (fried/grilled without added fat{v0}). Log oil or butter separately.", { v0: cut.mince ? ', fat drained' : '' }))}</p>
      </div>
      <div className="small muted">{tr("Per 100 g:")}</div>
      <NutrientTable n={food.per100} />
      <button className="btn primary block" onClick={() => onPick(food)}>{tr("Continue with")}{' '}{trs(food.name.toLowerCase())}</button>
      <p className="tiny muted">{tr("Estimated from reference values (USDA): protein falls ~0.28 g for every 1% more fat. Pack labels beat estimates — for a specific product, scan it or add it under “New”.")}</p>
    </div>
  );
}

// In the phone apps the web view has no camera barcode reader, so a small native plugin does it:
// Apple's own scanner on iPhone, Google's code scanner on Android.
const NATIVE_SCAN = PLATFORM === 'ios' || PLATFORM === 'android';
const scanError = (e: unknown) => {
  const code = (e as { code?: string })?.code;
  if (code === 'camera_denied') return PLATFORM === 'ios'
    ? 'Voimo isn’t allowed to use the camera. Turn it on in Settings → Voimo → Camera, or type the barcode below.'
    : 'Voimo isn’t allowed to use the camera. Allow it in the phone’s settings, or type the barcode below.';
  if (code === 'unsupported') return 'This phone can’t scan barcodes with the camera. Type the barcode number below.';
  if (code === 'unavailable') return 'The scanner is still being downloaded by Google Play services. Try again in a minute, or type the barcode below.';
  if (code === 'UNIMPLEMENTED' || /unable to find plugin|not implemented/i.test(String((e as Error)?.message ?? ''))) return 'Scanning needs the latest version of the app. Type the barcode number below.';
  return 'Camera unavailable. Enter the barcode number instead.';
};

function ScanTab({ onPick }: { onPick: (f: Food) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [errCode, setErrCode] = useState('');
  const supported = !NATIVE_SCAN && typeof window !== 'undefined' && !!window.BarcodeDetector;
  const scanNative = async () => {
    setMsg(''); setErrCode('');
    try {
      await nativeCallWithin(4000, 'BarcodeScanner', 'isSupported'); // answers at once if the scanner is in the app
      const r = await nativeCall<{ value?: string; cancelled?: boolean }>('BarcodeScanner', 'scan');
      if (r.value) lookup(r.value);
    }
    catch (e) {
      setMsg(scanError(e));
      const code = String((e as { code?: string })?.code ?? (e as Error)?.message ?? '');
      const build = await App.getInfo().then((i) => i.build, () => '?'); // which installed app build, for bug reports
      setErrCode(`${code} · build ${build}`);
    }
  };
  useEffect(() => { if (NATIVE_SCAN) void scanNative(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lookup = async (c: string) => {
    const local = allFoods(getState()).find((f) => f.barcode === c);
    if (local) return onPick(local);
    setMsg(`Looking up ${c}…`);
    try {
      const f = await lookupBarcode(c);
      if (f) onPick(f); else setMsg(`No product found for ${c}. You can add it under “New food”.`);
    } catch { setMsg('Lookup failed — check your connection.'); }
  };

  useEffect(() => {
    if (!supported) return;
    let stream: MediaStream | undefined, raf = 0, stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        const tick = async () => {
          if (stop || !video.current) return;
          try { const r = await det.detect(video.current); if (r[0]) { stop = true; lookup(r[0].rawValue); return; } } catch { /* frame not ready */ }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch { setMsg('Camera unavailable. Enter the barcode number instead.'); }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [supported]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack">
      {NATIVE_SCAN ? <button className="btn primary block" onClick={scanNative}>{tr("📷 Scan a barcode")}</button>
        : supported ? <video ref={video} className="scanner" muted playsInline /> : <p className="small muted">{tr("Camera scanning isn’t supported in this browser (works in Chrome on Android). Type the barcode instead:")}</p>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (code.trim()) lookup(code.trim()); }}>
        <input inputMode="numeric" placeholder={tr("Barcode number")} value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn primary">{tr("Look up")}</button>
      </form>
      {msg && <p className="small muted">{trs(msg)}</p>}
      {msg && errCode && <p className="tiny muted">{tr('Error code')}: {errCode}</p>}
    </div>
  );
}

function AmountStep({ food, date, meal, setMeal, onAdd, onBack }: { food: Food; date: string; meal: Meal; setMeal: (m: Meal) => void; onAdd: (g: number) => void; onBack: () => void }) {
  const state = useAppState();
  // Drinks are typed in ml (1 ml ≈ 1 g); with the cups setting, a cup comes first where it fits.
  const liquid = isLiquid(food.name);
  const cup = unitsSetting() === 'cups' ? cupGrams(food.name) : undefined;
  const servings = [...(cup ? [{ label: tr('cup'), grams: cup }] : []), ...food.servings, { label: liquid ? 'ml' : tr("grams"), grams: 1 }];
  const [si, setSi] = useState(0);
  const [qty, setQty] = useState<number | undefined>(servings[0].grams === 1 ? 100 : 1);
  // Countable foods (eggs, fruit, slices): log in pieces by default, with a switch to grams.
  const [mode, setMode] = useState<'pcs' | 'g'>(food.piece ? 'pcs' : 'g');
  const [pcs, setPcs] = useState<number | undefined>(1);
  const grams = mode === 'pcs' && food.piece ? (pcs ?? 0) * food.piece : (qty ?? 0) * servings[si].grams;
  const n = scale(food.per100, grams);
  // Suggest an amount that fits this meal's share of the day's calories.
  const budget = mealBudget(state, date, meal);
  const kcal100 = food.per100.kcal ?? 0;
  const sugGrams = kcal100 > 0 ? (budget * 100) / kcal100 : 0;
  // A single food rarely makes up a whole meal: cap at a realistic amount (6 pieces / 400 g); the rest of the
  // meal's calories are left for other foods.
  const sugPcs = food.piece ? Math.min(6, Math.round((sugGrams / food.piece) * 2) / 2) : 0;
  const sugG = Math.min(400, sugGrams >= 100 ? Math.round(sugGrams / 10) * 10 : Math.round(sugGrams / 5) * 5);
  const suggestion = budget < 30 || kcal100 <= 0 ? null
    : mode === 'pcs' && food.piece ? (sugPcs >= 0.5 ? { label: tr('{v0} pcs', { v0: fmt(sugPcs, 1) }), kcal: (sugPcs * food.piece * kcal100) / 100, use: () => setPcs(sugPcs) } : null)
    : sugG >= 5 ? { label: amountText(food.name, sugG), kcal: (sugG * kcal100) / 100, use: () => { setSi(servings.length - 1); setQty(sugG); } } : null;
  const mealName = tr(MEALS.find((m) => m.key === meal)?.label ?? '').toLowerCase();
  const toggleFav = () => mutate((s) => {
    const f = s.foods.find((x) => x.id === food.id);
    if (f) f.favorite = !f.favorite; else s.foods.unshift({ ...food, favorite: true });
  });
  const isFav = !!findFood(state, food.id)?.favorite;

  return (
    <div className="stack">
      <div className="row between">
        <div><strong>{trs(food.name)}</strong>{food.brand && <div className="tiny muted">{trs(food.brand)}</div>}</div>
        <button className="icon-btn" onClick={toggleFav} title={tr("Favorite")}>{trs(isFav ? '★' : '☆')}</button>
      </div>
      {food.piece ? <Seg value={mode} onChange={setMode} options={[{ value: 'pcs', label: tr('pcs') }, { value: 'g', label: tr('grams') }]} /> : null}
      {mode === 'pcs' && food.piece ? (
        <div>
          <NumField label={tr('Pieces')} value={pcs} onChange={setPcs} step={0.5} min={0} />
          <p className="tiny muted" style={{ margin: '4px 0 0' }}>{tr('1 pcs ≈ {v0} g', { v0: fmt(food.piece) })}</p>
        </div>
      ) : <div className="grid2">
        <NumField label={tr("Quantity")} value={qty} onChange={setQty} step={0.25} min={0} />
        <label className="field"><span>{tr("Unit")}</span>
          <select value={si} onChange={(e) => { const i = +e.target.value; setSi(i); setQty(servings[i].grams === 1 ? 100 : 1); }}>
            {servings.map((s, i) => <option key={i} value={i}>{trs(s.grams === 1 ? s.label : `${tr(s.label)} (${amountText(food.name, s.grams, 'metric')})`)}</option>)}
          </select>
        </label>
      </div>}
      <label className="field"><span>{tr("Meal")}</span>
        <select value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>{MEALS.map((m) => <option key={m.key} value={m.key}>{tr(m.label)}</option>)}</select>
      </label>
      {suggestion ? (
        <div className="row small" style={{ gap: 8, padding: '8px 10px', borderRadius: 12, background: 'var(--accent-soft)' }}>
          <span className="grow">{tr('Suggested: {v0} (≈ {v1} kcal) fits your {v2}', { v0: suggestion.label, v1: fmt(suggestion.kcal), v2: mealName })}</span>
          <button type="button" className="btn sm" onClick={suggestion.use}>{tr('Use')}</button>
        </div>
      ) : budget < 30 ? <p className="tiny muted" style={{ margin: 0 }}>{tr('Your {v0} is already full for today. Logging more goes over your plan.', { v0: mealName })}</p> : null}
      <HistNote name={food.name} />
      <NutrientTable n={n} />
      <div className="row">
        <button className="btn" onClick={onBack}>{tr("Back")}</button>
        <button className="btn primary grow" disabled={grams <= 0} onClick={() => onAdd(grams)}>{tr("Add")}{' '}{amountText(food.name, grams)} · {fmt(n.kcal)}{' '}{tr("kcal")}</button>
      </div>
    </div>
  );
}

export function NutrientTable({ n }: { n: Nutrients }) {
  return (
    <div className="card flat" style={{ margin: 0 }}>
      <div className="grid4 small">
        <div><div className="muted tiny">{tr("kcal")}</div><strong>{fmt(n.kcal)}</strong></div>
        <div><div className="muted tiny">{tr("Protein")}</div><strong style={{ color: 'var(--protein)' }}>{fmt(n.protein, 1)} g</strong></div>
        <div><div className="muted tiny">{tr("Carbs")}</div><strong style={{ color: 'var(--carbs)' }}>{fmt(n.carbs, 1)} g</strong></div>
        <div><div className="muted tiny">{tr("Fat")}</div><strong style={{ color: 'var(--fat)' }}>{fmt(n.fat, 1)} g</strong></div>
      </div>
      <details style={{ marginTop: 8 }}>
        <summary className="small muted" style={{ cursor: 'pointer' }}>{tr("All nutrients")}</summary>
        {NUTRIENTS.slice(4).map(({ key, label, unit }) => (
          <div key={key} className="row between small" style={{ padding: '3px 0' }}>
            <span className="muted">{trs(label)}</span><span className="num">{trs(n[key] === undefined ? '–' : `${fmt(n[key], n[key]! < 10 ? 1 : 0)} ${unit}`)}</span>
          </div>
        ))}
      </details>
    </div>
  );
}

function CreateFood({ onCreated }: { onCreated: (f: Food) => void }) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [basis, setBasis] = useState<'100' | 'serving'>('100');
  const [servingLabel, setServingLabel] = useState('1 serving');
  const [servingG, setServingG] = useState<number | undefined>(100);
  const [vals, setVals] = useState<Nutrients>({});
  const set = (k: NutrientKey, v: number | undefined) => setVals((x) => ({ ...x, [k]: v }));
  const valid = name.trim() && vals.kcal !== undefined && (basis === '100' || (servingG ?? 0) > 0);

  const save = () => {
    const factor = basis === '100' ? 1 : 100 / servingG!;
    const per100: Nutrients = {};
    for (const [k, v] of Object.entries(vals)) if (v !== undefined) per100[k as NutrientKey] = v * factor;
    const f: Food = { id: 'c-' + uid(), name: name.trim(), brand: brand.trim() || undefined, per100, source: 'custom',
      servings: servingG && basis === 'serving' ? [{ label: servingLabel, grams: servingG }] : [] };
    mutate((s) => { s.foods.unshift(f); });
    onCreated(f);
  };

  return (
    <div className="stack">
      <div className="grid2">
        <label className="field"><span>{tr("Name *")}</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>{tr("Brand")}</span><input value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
      </div>
      <Seg value={basis} onChange={setBasis} options={[{ value: '100', label: tr("Values per 100 g") }, { value: 'serving', label: tr("Values per serving") }]} />
      {basis === 'serving' && (
        <div className="grid2">
          <label className="field"><span>{tr("Serving name")}</span><input value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} /></label>
          <NumField label={tr("Serving size")} suffix="g" value={servingG} onChange={setServingG} />
        </div>
      )}
      <div className="grid2">
        {NUTRIENTS.slice(0, 4).map(({ key, label, unit }) => <NumField key={key} label={trs(label + (key === 'kcal' ? ' *' : ''))} suffix={unit} value={vals[key]} onChange={(v) => set(key, v)} step={0.1} />)}
      </div>
      <details>
        <summary className="small muted" style={{ cursor: 'pointer' }}>{tr("Fiber, sugar, vitamins & minerals (optional)")}</summary>
        <div className="grid2" style={{ marginTop: 10 }}>
          {NUTRIENTS.slice(4).map(({ key, label, unit }) => <NumField key={key} label={trs(label)} suffix={unit} value={vals[key]} onChange={(v) => set(key, v)} step={0.1} />)}
        </div>
      </details>
      <button className="btn primary block" disabled={!valid} onClick={save}>{tr("Save food")}</button>
    </div>
  );
}

function RecipeBuilder({ onCreated }: { onCreated: (f: Food) => void }) {
  const s = useAppState();
  const [name, setName] = useState('');
  const [portions, setPortions] = useState<number | undefined>(1);
  const [items, setItems] = useState<{ foodId: string; grams: number }[]>([]);
  const [q, setQ] = useState('');
  const matches = useMemo(() => {
    if (!q.trim()) return [];
    const t = q.toLowerCase();
    return allFoods(s).filter((f) => f.source !== 'recipe' && `${f.name} ${trs(f.name)}`.toLowerCase().includes(t)).slice(0, 8);
  }, [s, q]);
  const total = items.reduce((a, i) => a + i.grams, 0);
  const per100 = recipePer100(s, items);
  // "Goes well with": foods often used with the ones chosen so far (recipes, your recipes and your meals).
  const chosen = items.map((i) => i.foodId);
  const pairs = useMemo(() => suggestPairings(s, chosen, { histamine: !!s.settings?.histamine, limit: 12 }), [s, items]); // eslint-disable-line react-hooks/exhaustive-deps
  const missing = useMemo(() => missingRoles(s, chosen), [s, items]); // eslint-disable-line react-hooks/exhaustive-deps
  const addFood = (foodId: string, grams: number) => setItems((x) => [...x, { foodId, grams }]);
  const ROLE: Record<Role, string> = { protein: tr('a protein'), veg: tr('a vegetable'), carb: tr('a carb'), fat: '', other: '' };
  const valid = name.trim() && items.length > 0 && total > 0;

  const save = () => {
    const p = Math.max(1, portions ?? 1);
    const f: Food = { id: 'r-' + uid(), name: name.trim(), per100, source: 'recipe', ingredients: items,
      servings: [{ label: p === 1 ? 'whole recipe' : `1 portion (1/${p})`, grams: total / p }] };
    mutate((st) => { st.foods.unshift(f); });
    onCreated(f);
  };

  return (
    <div className="stack">
      <div className="grid2">
        <label className="field"><span>{tr("Recipe name *")}</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <NumField label={tr("Portions")} value={portions} onChange={setPortions} min={1} />
      </div>
      <div>
        <input placeholder={tr("Add ingredient (search your foods)…")} value={q} onChange={(e) => setQ(e.target.value)} />
        {matches.map((f) => (
          <div key={f.id} className="list-item click" onClick={() => { setItems((x) => [...x, { foodId: f.id, grams: f.servings[0]?.grams ?? 100 }]); setQ(''); }}>
            <span className="grow small">{trs(f.name)}</span><span className="pill">{tr("+ add")}</span>
          </div>
        ))}
      </div>
      {items.map((it, i) => (
        <div key={i} className="row">
          <span className="grow small">{trs(findFood(s, it.foodId)?.name)}</span>
          <input style={{ width: 90 }} type="number" inputMode="decimal" value={it.grams}
            onChange={(e) => setItems((x) => x.map((y, j) => (j === i ? { ...y, grams: +e.target.value } : y)))} />
          <span className="small muted">g</span>
          <button className="icon-btn" onClick={() => setItems((x) => x.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      {pairs.length > 0 && (
        <div>
          <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>{tr('Goes well with')}</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {pairs.slice(0, 8).map((x) => (
              <button key={x.food.id} type="button" className="btn sm fchip" onClick={() => addFood(x.food.id, x.grams)}>+ {trs(x.food.name)}</button>
            ))}
          </div>
          {missing.map((role) => {
            const opts = pairs.filter((x) => x.role === role).slice(0, 3);
            return opts.length ? (
              <p key={role} className="tiny muted" style={{ margin: '8px 0 0' }}>
                {tr('Tip: add {v0}, for example', { v0: ROLE[role] })}{' '}
                {opts.map((x, i) => <span key={x.food.id}>{i ? ', ' : ''}<button type="button" className="btn-link" onClick={() => addFood(x.food.id, x.grams)}>{trs(x.food.name)}</button></span>)}
              </p>
            ) : null;
          })}
        </div>
      )}
      {items.length > 0 && (
        <p className="small muted">{tr("Total")}{' '}{fmt(total)} g · {fmt(scale(per100, total).kcal)}{' '}{tr("kcal · per portion")}{' '}{fmt(scale(per100, total / Math.max(1, portions ?? 1)).kcal)}{' '}{tr("kcal")}</p>
      )}
      <button className="btn primary block" disabled={!valid} onClick={save}>{tr("Save recipe")}</button>
    </div>
  );
}
