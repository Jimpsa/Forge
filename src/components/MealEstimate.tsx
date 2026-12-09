// Add food → "Estimate a meal with AI": describe what you ate at a lunch restaurant (or paste the restaurant's
// menu link), get the meal split into parts with grams and nutrition, adjust, and log it.
import { useEffect, useRef, useState } from 'react';
import { photoForAi } from '../lib/image';
import { callAi } from '../lib/cloud';
import { errorText } from '../lib/ai';
import { logEstimate, resize, totals, type MealEstimate as Estimate } from '../lib/mealEstimate';
import { mutate } from '../lib/storage';
import { fmt } from '../lib/util';
import { lang, tr, trs } from '../i18n';
import { MEALS, type Meal } from '../types';
import { Seg } from './ui';
import { notify } from './confirm';
import { haptic, sound } from '../lib/fx';

export function MealEstimate({ date, meal, setMeal, onDone, onBack }: { date: string; meal: Meal; setMeal: (m: Meal) => void; onDone: () => void; onBack: () => void }) {
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [est, setEst] = useState<Estimate | null>(null);
  const [orig, setOrig] = useState<Estimate | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const photo = useRef<HTMLInputElement>(null);
  // Thumbnail of the plate photo (revoked when replaced or closed)
  useEffect(() => { if (!file) { setPreview(''); return; } const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u); }, [file]);

  const ask = async () => {
    setErr(''); setBusy(true);
    try {
      const r = await callAi<Estimate & { used?: number; limit?: number }>('meal', { text: text.trim(), ...(url.trim() ? { url: url.trim() } : {}), ...(file ? { image: await photoForAi(file) } : {}), lang: lang() });
      if (!r?.items?.length) throw { code: 'unreadable' };
      if (typeof r.used === 'number' && typeof r.limit === 'number') setLeft(Math.max(0, r.limit - r.used));
      setEst(r); setOrig(r);
    } catch (e) { setErr(tr(errorText((e as { code?: string })?.code))); }
    finally { setBusy(false); }
  };

  if (!est) return (
    <div className="stack">
      <p className="small">{tr('Snap your plate, or describe what you ate, for example at a lunch restaurant. Add the restaurant’s menu link if you have it. The AI estimates the portion and its nutrition.')}</p>
      <input ref={photo} type="file" accept="image/*" capture="environment" hidden aria-label={tr('Photo of your plate')} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setFile(f); }} />
      {file ? (
        <div className="row" style={{ gap: 10 }}>
          {preview && <img src={preview} alt={tr('Photo of your plate')} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12 }} />}
          <span className="grow small">{tr('Plate photo added. Add a few words too if something is hidden, like the sauce or the drink.')}</span>
          <button className="icon-btn" aria-label={tr('Remove photo')} onClick={() => setFile(null)}>✕</button>
        </div>
      ) : <button className="btn block" onClick={() => photo.current?.click()}>{tr('📷 Photo of your plate')}</button>}
      <textarea rows={3} aria-label={tr('What did you eat?')} placeholder={tr('e.g. Chicken curry with rice, a plate of salad bar with feta and dressing, one slice of rye bread')} value={text} onChange={(e) => setText(e.target.value)} />
      <input type="url" inputMode="url" aria-label={tr('Menu link (optional)')} placeholder={tr('Menu link (optional), e.g. the lunch list page')} value={url} onChange={(e) => setUrl(e.target.value)} />
      <button className="btn primary block" disabled={busy || (!text.trim() && !url.trim() && !file)} onClick={ask}>{tr('✨ Estimate')}</button>
      {busy && <p className="tiny muted">{tr('Estimating… this takes a few seconds.')}</p>}
      {err && <p className="tiny" style={{ color: 'var(--danger)' }}>{err}</p>}
      <button className="btn block ghost" onClick={onBack}>{tr('Back')}</button>
    </div>
  );

  return <EstimateReview est={est} orig={orig!} setEst={setEst} date={date} meal={meal} setMeal={setMeal} onDone={onDone}
    onRetry={() => setEst(null)} footnote={tr('These are AI estimates. Restaurant portions vary, so check them if you track closely.') + (left !== null ? ' ' + tr('{v0} estimates left today.', { v0: left }) : '')} />;
}

/** The estimate before logging: total, each part with adjustable grams, the meal, and Log. Shared by the AI and the free version. */
export function EstimateReview({ est, orig, setEst, date, meal, setMeal, onDone, onRetry, footnote, unknown = [] }: {
  est: Estimate; orig: Estimate; setEst: (e: Estimate) => void; date: string; meal: Meal; setMeal: (m: Meal) => void;
  onDone: () => void; onRetry: () => void; footnote: string; unknown?: string[];
}) {
  const t = totals(est.items);
  const setGrams = (i: number, g: number) => setEst({ ...est, items: est.items.map((x, j) => (j === i ? resize(orig.items[j], g) : x)) });
  const conf = { low: tr('rough estimate'), medium: tr('fair estimate'), high: tr('good estimate') }[est.confidence] ?? '';
  return (
    <div className="stack">
      <label className="field"><span>{tr('Name')}</span><input value={est.name} onChange={(e) => setEst({ ...est, name: e.target.value })} /></label>
      <div className="grid4 num" style={{ textAlign: 'center' }}>
        <div className="card flat" style={{ margin: 0, padding: 8 }}><strong>{fmt(t.kcal)}</strong><div className="tiny muted">kcal</div></div>
        <div className="card flat" style={{ margin: 0, padding: 8 }}><strong>{fmt(t.protein)} g</strong><div className="tiny muted">{tr('Protein')}</div></div>
        <div className="card flat" style={{ margin: 0, padding: 8 }}><strong>{fmt(t.carbs)} g</strong><div className="tiny muted">{tr('Carbs')}</div></div>
        <div className="card flat" style={{ margin: 0, padding: 8 }}><strong>{fmt(t.fat)} g</strong><div className="tiny muted">{tr('Fat')}</div></div>
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>{conf}{est.note ? ` · ${est.note}` : ''}</p>
      {unknown.length > 0 && <p className="tiny" style={{ margin: 0, color: 'var(--danger)' }}>{tr('Not recognised: {v0}. Add it separately from search.', { v0: unknown.join(', ') })}</p>}
      <div>
        <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>{tr('Adjust the amounts if needed')}</div>
        {est.items.map((x, i) => (
          <div key={i} className="list-item" style={{ gap: 8 }}>
            <span className="grow small">{x.name}<div className="tiny muted num">{fmt(x.kcal)} kcal · P {fmt(x.protein, 1)}</div></span>
            <input type="number" inputMode="decimal" min={0} style={{ width: 76 }} aria-label={tr('{v0}, grams', { v0: x.name })}
              value={Math.round(x.grams)} onChange={(e) => setGrams(i, Math.max(0, Number(e.target.value) || 0))} />
            <span className="tiny muted">g</span>
          </div>
        ))}
      </div>
      <Seg value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.key, label: trs(m.label) }))} />
      <button className="btn primary block" disabled={!est.items.some((x) => x.grams > 0)} onClick={() => {
        mutate((st) => logEstimate(st, est, meal, date)); haptic('tick'); sound('tick');
        notify(tr('Logged {v0} to {v1}.', { v0: est.name, v1: tr(MEALS.find((x) => x.key === meal)!.label).toLowerCase() }));
        onDone();
      }}>{tr('Log {v0} kcal', { v0: fmt(t.kcal) })}</button>
      <p className="tiny muted">{footnote}</p>
      <button className="btn block ghost" onClick={onRetry}>{tr('Try again')}</button>
    </div>
  );
}
