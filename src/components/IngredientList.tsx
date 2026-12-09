// An editable list of ingredients: change an amount, swap an ingredient for another food (⇄), remove it (✕),
// or add one. Used for a logged meal's ingredients; amounts are in g (ml for drinks).
import { useState } from 'react';
import { useAppState } from '../lib/storage';
import { findFood } from '../lib/nutrition';
import { searchFoods } from '../lib/foodSearch';
import { unitOf } from '../lib/units';
import { tr, trs } from '../i18n';

export type Item = [foodId: string, grams: number];

export function IngredientList({ items, onChange }: { items: Item[]; onChange: (items: Item[]) => void }) {
  const s = useAppState();
  const [pick, setPick] = useState<{ swap?: number } | null>(null);
  const [q, setQ] = useState('');
  const hits = q.trim() ? searchFoods(s, q, 6).map((x) => x.food).filter((f) => f.source !== 'recipe') : [];
  const choose = (id: string) => {
    if (pick?.swap !== undefined) onChange(items.map((x, i) => (i === pick.swap ? [id, x[1]] : x)));
    else { const f = hits.find((x) => x.id === id); onChange([...items, [id, f?.servings.find((v) => v.grams > 1)?.grams ?? 100]]); }
    setPick(null); setQ('');
  };
  return (
    <div>
      {items.map(([id, g], i) => {
        const name = trs(findFood(s, id)?.name ?? '?');
        return (
          <div key={id + i} className="row" style={{ gap: 6, marginTop: 4 }}>
            <input type="number" inputMode="decimal" min={0} style={{ width: 64, padding: 6 }} aria-label={tr('{v0}, amount', { v0: name })}
              value={Math.round(g)} onChange={(e) => onChange(items.map((y, j) => (j === i ? [y[0], Math.max(0, Number(e.target.value) || 0)] : y)))} />
            <span className="tiny muted" style={{ width: 20 }}>{unitOf(findFood(s, id)?.name ?? '')}</span>
            <button type="button" className="btn-link grow small" style={{ textAlign: 'left' }} aria-label={tr('Swap {v0}', { v0: name })} onClick={() => { setPick({ swap: i }); setQ(''); }}>{name} <span className="muted">⇄</span></button>
            <button type="button" className="icon-btn" style={{ width: 28 }} aria-label={tr('Remove {v0}', { v0: name })} onClick={() => onChange(items.filter((_, j) => j !== i))}>✕</button>
          </div>
        );
      })}
      {pick ? (
        <div className="card flat" style={{ margin: '8px 0 0', padding: 10 }}>
          <div className="small" style={{ marginBottom: 6 }}>{pick.swap !== undefined ? tr('Swap {v0} for…', { v0: trs(findFood(s, items[pick.swap]?.[0] ?? '')?.name ?? '') }) : tr('Add an ingredient')}</div>
          <input autoFocus placeholder={tr('Search foods, e.g. oat drink')} value={q} onChange={(e) => setQ(e.target.value)} />
          {hits.map((f) => <div key={f.id} className="list-item click" onClick={() => choose(f.id)}><span className="grow small">{trs(f.name)}</span></div>)}
          <button type="button" className="btn sm ghost block" style={{ marginTop: 6 }} onClick={() => { setPick(null); setQ(''); }}>{tr('Cancel')}</button>
        </div>
      ) : (
        <button type="button" className="btn sm" style={{ marginTop: 8 }} onClick={() => setPick({})}>{tr('+ Ingredient')}</button>
      )}
    </div>
  );
}
