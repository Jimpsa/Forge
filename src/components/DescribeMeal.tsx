// Add food → "Describe a meal": write what you ate ("kanakeitto, 2 ruisleipää ja lasi maitoa") or paste a
// lunch restaurant's menu and pick your dish. Free and offline (no AI): Finnish lunch dishes and the food
// database. When AI is on, "Estimate with AI" is offered for what this can't read.
import { useState } from 'react';
import { describeMeal, looksLikeMenu, readMenu } from '../lib/describeMeal';
import { totals, type MealEstimate as Estimate } from '../lib/mealEstimate';
import { getState } from '../lib/storage';
import { fmt } from '../lib/util';
import { lang, tr } from '../i18n';
import type { Meal } from '../types';
import { EstimateReview } from './MealEstimate';

export function DescribeMeal({ date, meal, setMeal, onDone, onBack, onAi }: {
  date: string; meal: Meal; setMeal: (m: Meal) => void; onDone: () => void; onBack: () => void; onAi?: () => void;
}) {
  const [text, setText] = useState('');
  const [menu, setMenu] = useState<{ line: string; est: Estimate | null }[] | null>(null);
  const [est, setEst] = useState<Estimate | null>(null);
  const [orig, setOrig] = useState<Estimate | null>(null);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const L = lang() as 'fi' | 'en' | 'sv';

  const read = () => {
    setErr('');
    if (looksLikeMenu(text)) {
      const lines = readMenu(getState(), text, L);
      if (lines.some((l) => l.est)) { setMenu(lines); return; }
    }
    const r = describeMeal(getState(), text, L);
    if (!r.items.length) { setErr(tr('Couldn’t recognise the foods. Try simpler words, e.g. “chicken, rice, salad”.')); return; }
    setUnknown(r.unknown); setEst(r); setOrig(r);
  };
  const pick = (e: Estimate) => { setUnknown([]); setEst(e); setOrig(e); };

  if (est && orig) return (
    <EstimateReview est={est} orig={orig} setEst={setEst} date={date} meal={meal} setMeal={setMeal} onDone={onDone} unknown={unknown}
      onRetry={() => { setEst(null); setOrig(null); }}
      footnote={tr('Estimated from typical Finnish lunch portions. Adjust the grams to match your plate.')} />
  );

  if (menu) return (
    <div className="stack">
      <p className="small">{tr('Which dish did you have?')}</p>
      {menu.map((m, i) => (
        <button key={i} type="button" className="list-item click" style={{ textAlign: 'left', width: '100%', background: 'none', border: 0, opacity: m.est ? 1 : 0.5 }}
          disabled={!m.est} onClick={() => m.est && pick(m.est)}>
          <span className="grow small">{m.line}</span>
          <span className="tiny muted num">{m.est ? `≈ ${fmt(totals(m.est.items).kcal)} kcal` : tr('not recognised')}</span>
        </button>
      ))}
      <button className="btn block ghost" onClick={() => setMenu(null)}>{tr('Back')}</button>
    </div>
  );

  return (
    <div className="stack">
      <p className="small">{tr('Write what you ate, or paste a lunch restaurant’s menu and pick your dish. Works without AI.')}</p>
      <textarea rows={4} aria-label={tr('What did you eat?')} placeholder={tr('e.g. chicken soup, 2 slices of rye bread and a glass of milk')} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn primary block" disabled={!text.trim()} onClick={read}>{tr('Count calories')}</button>
      {err && <p className="tiny" style={{ color: 'var(--danger)' }}>{err}</p>}
      {onAi && <button className="btn block" onClick={onAi}>{tr('✨ Estimate with AI instead')}</button>}
      <p className="tiny muted">{tr('Tip: tap the microphone on your keyboard to say it instead of typing.')}</p>
      <button className="btn block ghost" onClick={onBack}>{tr('Back')}</button>
    </div>
  );
}
