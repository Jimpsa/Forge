// Training → "Import from text": paste a workout from your notes, check what was understood, save it.
import { useEffect, useRef, useState } from 'react';
import { Sheet } from './ui';
import { notify } from './confirm';
import { ExercisePicker } from '../pages/Train';
import { mutate, useAppState } from '../lib/storage';
import { allExercises, exerciseName } from '../lib/training';
import { fromAi, importWorkout, type ImportedDay, type ImportResult } from '../lib/importWorkout';
import { aiAvailable, callAi } from '../lib/cloud';
import { errorText } from '../lib/ai';
import { photoForAi } from '../lib/image';
import { SCHEDULE } from '../data/programs';
import { today, uid } from '../lib/util';
import { tr, trs } from '../i18n';
import fi from '../i18n/fi.json';
import sv from '../i18n/sv.json';
import type { Template } from '../types';

const EXAMPLE = `Day 1 – Upper
Bench press 4x6 80kg
Barbell row 3x8
Overhead press 3x10

Day 2 – Lower
Squat 4x6
Romanian deadlift 3x8
Calf raises 3x15`;

type Row = ImportedDay['exercises'][number] & { key: string };
type Day = { name: string; rows: Row[] };

export function ImportWorkoutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useAppState();
  const [text, setText] = useState('');
  const [days, setDays] = useState<Day[] | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [asProgram, setAsProgram] = useState(false);
  const [picking, setPicking] = useState<{ d: number; r: number } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  // Switching between the text and the review list: close the keyboard and start from the top,
  // otherwise the list opens where the text box was scrolled to and its first part is hidden.
  const step = days === null ? 'text' : 'review';
  useEffect(() => {
    if (!open) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    const sheet = top.current?.closest('.sheet') as HTMLElement | null;
    requestAnimationFrame(() => { sheet?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 }); });
  }, [step, open]);

  const close = () => { setDays(null); setSkipped([]); setPicking(null); onClose(); };
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const photo = useRef<HTMLInputElement>(null);
  const DICTS = [fi as Record<string, string>, sv as Record<string, string>];
  const show = (res: ImportResult) => {
    setDays(res.days.map((d, i) => ({ name: d.name || (res.days.length > 1 ? tr('Workout {v0}', { v0: i + 1 }) : tr('Imported workout')), rows: d.exercises.map((e) => ({ ...e, key: uid() })) })));
    setSkipped(res.skipped);
    setAsProgram(res.days.length > 1 && !s.program);
  };
  const read = () => show(importWorkout(text, allExercises(s), DICTS));
  // Premium: the AI reads a photo (notes, screenshot, whiteboard, handwriting) or messy text.
  const readWithAi = async (file?: File) => {
    setAiErr(''); setAiBusy(true);
    try {
      const payload = file ? { image: await photoForAi(file) } : { text };
      const r = await callAi<Parameters<typeof fromAi>[0]>('import', payload);
      show(fromAi(r, allExercises(s), DICTS));
    } catch (e) { setAiErr(tr(errorText((e as { code?: string })?.code))); }
    finally { setAiBusy(false); }
  };
  const upd = (d: number, f: (x: Day) => void) => setDays((all) => all && all.map((x, i) => { if (i !== d) return x; const c = structuredClone(x); f(c); return c; }));
  const setRow = (d: number, r: number, patch: Partial<Row>) => upd(d, (x) => { Object.assign(x.rows[r], patch); });

  const total = days?.reduce((a, d) => a + d.rows.length, 0) ?? 0;
  const unsure = days?.reduce((a, d) => a + d.rows.filter((r) => r.match !== 'sure' || r.noSets).length, 0) ?? 0;

  const save = () => {
    if (!days) return;
    mutate((st) => {
      const newTemplates: Template[] = [];
      for (const d of days.filter((x) => x.rows.length)) {
        const exercises = d.rows.map((r) => {
          let id = r.exerciseId;
          if (!id || r.match === 'none') {
            // Not in the exercise list: add it as the user's own exercise, named as they wrote it.
            const existing = st.exercises.find((e) => e.name.toLowerCase() === r.name.toLowerCase());
            id = existing?.id ?? 'cx-' + uid();
            if (!existing) st.exercises.push({ id, name: r.name, muscle: 'Full body', equipment: 'Other', custom: true });
          }
          return { exerciseId: id, sets: r.sets, reps: r.reps, restSec: r.restSec, ...(r.weight ? { weight: r.weight } : {}) };
        });
        newTemplates.push({ id: 't-' + uid(), name: d.name.trim() || tr('Imported workout'), exercises, custom: true });
      }
      st.templates.push(...newTemplates);
      if (asProgram && newTemplates.length > 1) {
        const n = newTemplates.length;
        const weekdays = SCHEDULE[n] ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].slice(0, n);
        st.program = { id: 'p-' + uid(), name: 'My imported program', summary: `${n} workouts, imported from text`, createdAt: today(), inputs: null, templateIds: newTemplates.map((t) => t.id), weekdays, notes: [], weekly: {} };
      }
    });
    const n = days.filter((x) => x.rows.length).length;
    close();
    notify(n === 1 ? tr('Workout saved. You’ll find it under Templates.') : tr('{v0} workouts saved. You’ll find them under Templates.', { v0: n }));
  };

  if (!open) return null;
  return (
    <>
      <Sheet open={!picking} onClose={close} title={tr('Import from text')}>
        <div ref={top} />
        {!days ? (
          <div className="stack">
            <p className="small">{tr('Paste a workout from your notes. Write one exercise per line with sets and reps, like “Bench press 3x8 80kg”. A line like “Day 1” or “Push:” starts a new workout.')}</p>
            <textarea rows={11} value={text} placeholder={EXAMPLE} onChange={(e) => setText(e.target.value)} style={{ fontFamily: 'inherit', lineHeight: 1.4 }} />
            <button className="btn primary block" disabled={!text.trim() || aiBusy} onClick={read}>{tr('Read workout')}</button>
            {aiAvailable() && (
              <div className="card flat stack" style={{ margin: 0, padding: 12 }}>
                <div className="small"><strong>{tr('✨ AI reader')}</strong> <span className="pill accent">{tr('Premium')}</span></div>
                <p className="tiny muted" style={{ margin: 0 }}>{tr('Take a photo of a workout (a notebook, a screenshot, a whiteboard, even handwriting), or let the AI read messy text.')}</p>
                <div className="grid2">
                  <button className="btn" disabled={aiBusy} onClick={() => photo.current?.click()}>{tr('📷 From a photo')}</button>
                  <button className="btn" disabled={aiBusy || !text.trim()} onClick={() => readWithAi()}>{tr('✨ Read text with AI')}</button>
                </div>
                <input ref={photo} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readWithAi(f); }} />
                {aiBusy && <p className="tiny muted" style={{ margin: 0 }}>{tr('Reading… this takes a few seconds.')}</p>}
                {aiErr && <p className="tiny" style={{ color: 'var(--danger)', margin: 0 }}>{aiErr}</p>}
              </div>
            )}
            <p className="tiny muted">{tr('Nothing is saved yet: you can check and fix everything on the next screen.')}</p>
          </div>
        ) : total === 0 ? (
          <div className="stack">
            <p className="small">{tr('No exercises found. Make sure each line has an exercise and its sets and reps, like “Squat 4x6”.')}</p>
            <button className="btn block" onClick={() => setDays(null)}>{tr('Back to text')}</button>
          </div>
        ) : (
          <div className="stack">
            <p className="small">{unsure ? tr('Found {v0} exercises. Check the ones marked in yellow.', { v0: total }) : tr('Found {v0} exercises. Check that everything looks right.', { v0: total })}</p>
            {days.map((d, di) => (
              <div key={di} className="card flat" style={{ padding: 12 }}>
                <label className="field"><span>{tr('Workout name')}</span><input value={d.name} onChange={(e) => upd(di, (x) => { x.name = e.target.value; })} /></label>
                <div className="row tiny muted" style={{ marginTop: 8 }}><span className="grow">{tr('Exercise')}</span><span style={{ width: 48 }}>{tr('Sets')}</span><span style={{ width: 48 }}>{tr('Reps')}</span><span style={{ width: 56 }}>{tr('kg')}</span><span style={{ width: 28 }} /></div>
                {d.rows.map((r, ri) => {
                  const warn = r.match !== 'sure' || r.noSets;
                  return (
                    <div key={r.key} style={{ marginTop: 6, padding: warn ? '6px 8px' : 0, borderRadius: 10, border: warn ? '1px solid var(--warn)' : undefined }}>
                      <div className="row" style={{ gap: 6 }}>
                        <button type="button" className="btn-link grow small" style={{ textAlign: 'left' }} onClick={() => setPicking({ d: di, r: ri })}>
                          {r.match === 'none' ? r.name : trs(exerciseName(s, r.exerciseId!))} <span className="muted">✎</span>
                        </button>
                        <input aria-label={tr('Sets')} style={{ width: 48, padding: 6 }} type="number" min={1} value={r.sets} onChange={(e) => setRow(di, ri, { sets: Math.max(1, +e.target.value), noSets: false })} />
                        <input aria-label={tr('Reps')} style={{ width: 48, padding: 6 }} type="number" min={1} value={r.reps} onChange={(e) => setRow(di, ri, { reps: Math.max(1, +e.target.value), noSets: false })} />
                        <input aria-label={tr('kg')} style={{ width: 56, padding: 6 }} type="number" step={2.5} value={r.weight ?? ''} placeholder="–" onChange={(e) => setRow(di, ri, { weight: e.target.value ? +e.target.value : undefined })} />
                        <button className="icon-btn" style={{ width: 28 }} aria-label={tr('Remove')} onClick={() => upd(di, (x) => { x.rows.splice(ri, 1); })}>✕</button>
                      </div>
                      {warn && (
                        <div className="tiny" style={{ color: 'var(--warn)', marginTop: 4 }}>
                          {r.match === 'none' ? tr('Not in the exercise list: it will be added as your own exercise. Tap the name to pick one instead.')
                            : r.match === 'guess' && !r.noSets ? tr('Best guess for “{v0}”. Tap the name to change it.', { v0: r.name })
                            : tr('No sets or reps found for “{v0}”: check them.', { v0: r.name })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
            {skipped.length > 0 && (
              <details className="small">
                <summary className="muted">{tr('Lines that were skipped ({v0})', { v0: skipped.length })}</summary>
                <ul className="tiny muted" style={{ paddingLeft: 18, marginTop: 4 }}>{skipped.map((l, i) => <li key={i}>{l}</li>)}</ul>
              </details>
            )}
            {days.length > 1 && (
              <label className="row small" style={{ gap: 10, alignItems: 'flex-start' }}>
                <input type="checkbox" style={{ width: 'auto', marginTop: 3 }} checked={asProgram} onChange={(e) => setAsProgram(e.target.checked)} />
                <span>{tr('Use these as my training program (Voimo suggests them in order)')}{s.program ? <span className="muted">{' '}{tr('This replaces your current program.')}</span> : null}</span>
              </label>
            )}
            <div className="grid2 sheet-actions">
              <button className="btn" onClick={() => setDays(null)}>{tr('Back to text')}</button>
              <button className="btn primary" onClick={save}>{days.length > 1 ? tr('Save {v0} workouts', { v0: days.length }) : tr('Save workout')}</button>
            </div>
          </div>
        )}
      </Sheet>
      <ExercisePicker open={!!picking} onClose={() => setPicking(null)} onPick={(id) => { if (picking) setRow(picking.d, picking.r, { exerciseId: id, match: 'sure' }); setPicking(null); }} />
    </>
  );
}
