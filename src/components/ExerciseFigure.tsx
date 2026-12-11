import { useEffect, useState } from 'react';
import { useAppState } from '../lib/storage';
import { exerciseHistory, exerciseName } from '../lib/training';
import { hasFigure, loadFigure, loadThumbs, MUSCLE_NAMES, type Figure } from '../lib/figures';
import { reducedMotion } from '../lib/fx';
import { EXERCISE_TIPS } from '../data/exerciseTips';
import { BUILTIN_EXERCISES } from '../data/exercises';
import { tr, trs } from '../i18n';
import { fmt, prettyDate } from '../lib/util';
import { Sheet } from './ui';

const DEFS = '<defs><filter id="vfglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
const FPS = 10;
const STILL = 18; // the frame used when motion is off (mid-rep, like the thumbnails)

/** The animated figure for one exercise. Plays at 10 fps; holds a still frame in calm mode. */
export function FigureView({ id, size = 260 }: { id: string; size?: number }) {
  const [fig, setFig] = useState<Figure | null | undefined>(undefined);
  const [i, setI] = useState(STILL);
  useEffect(() => { let live = true; setFig(undefined); loadFigure(id).then((f) => live && setFig(f)); return () => { live = false; }; }, [id]);
  useEffect(() => {
    if (!fig || reducedMotion()) return;
    const t0 = performance.now();
    let raf = 0, last = -1;
    const tick = (now: number) => {
      const k = Math.floor(((now - t0) / 1000) * FPS) % fig.frames.length;
      if (k !== last) { last = k; setI(k); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fig]);
  if (fig === null) return null;
  return (
    <div className="fig-box" style={{ width: size, height: size }} role="img" aria-label={tr('Exercise animation')}>
      {fig && <svg viewBox={fig.vb} width={size} height={size} dangerouslySetInnerHTML={{ __html: DEFS + fig.frames[Math.min(i, fig.frames.length - 1)] }} />}
    </div>
  );
}

/** Small still figure for lists. Renders an empty box until the thumbnails have loaded. */
export function FigureThumb({ id, size = 44 }: { id: string; size?: number }) {
  const [t, setT] = useState<[string, string] | undefined>();
  useEffect(() => { let live = true; if (hasFigure(id)) loadThumbs().then((all) => live && setT(all[id])); return () => { live = false; }; }, [id]);
  if (!hasFigure(id)) return <div className="fig-box thumb" style={{ width: size, height: size }} aria-hidden="true" />;
  return (
    <div className="fig-box thumb" style={{ width: size, height: size }} aria-hidden="true">
      {t && <svg viewBox={t[0]} width={size} height={size} dangerouslySetInnerHTML={{ __html: DEFS + t[1] }} />}
    </div>
  );
}

/** The exercise page: animation, worked muscles, form cues and your history. */
export function ExerciseInfo({ exerciseId, onClose }: { exerciseId: string | null; onClose: () => void }) {
  const s = useAppState();
  const [muscles, setMuscles] = useState<string[]>([]);
  useEffect(() => { setMuscles([]); if (exerciseId && hasFigure(exerciseId)) loadFigure(exerciseId).then((f) => setMuscles(f?.muscles ?? [])); }, [exerciseId]);
  if (!exerciseId) return null;
  const name = exerciseName(s, exerciseId);
  const builtin = BUILTIN_EXERCISES.find((e) => e.id === exerciseId);
  const tips = builtin && EXERCISE_TIPS[builtin.name];
  const hist = exerciseHistory(s, exerciseId);
  const best = hist.length ? Math.max(...hist.map((h) => h.e1rm)) : 0;
  return (
    <Sheet open onClose={onClose} title={trs(name)}>
      <div className="stack">
        {hasFigure(exerciseId) && <div className="row" style={{ justifyContent: 'center' }}><FigureView id={exerciseId} size={240} /></div>}
        {muscles.length > 0 && (
          <div className="row wrap" style={{ gap: 6 }} aria-label={tr('Muscles worked')}>
            {muscles.map((m) => <span key={m} className="pill muscle-pill">{trs(MUSCLE_NAMES[m] ?? m)}</span>)}
          </div>
        )}
        {tips && (
          <div>
            <h3>{tr('How to')}</h3>
            <ol className="tips">{tips.map((t) => <li key={t} className="small">{trs(t)}</li>)}</ol>
          </div>
        )}
        <div>
          <h3>{tr('Your history')}</h3>
          {hist.length === 0
            ? <p className="small muted">{tr('You haven’t logged this exercise yet.')}</p>
            : <>
                {best > 0 && <p className="small">{tr('Best estimated 1RM: {v0} kg', { v0: fmt(best, 1) })}</p>}
                {hist.slice(-5).reverse().map((h) => (
                  <div key={h.sessionId} className="list-item">
                    <span className="grow small">{prettyDate(h.date)}</span>
                    <span className="tiny muted num">{trs(h.sets.map((x) => `${fmt(x.weight, 1)}×${x.reps}`).join(', '))}</span>
                  </div>
                ))}
              </>}
        </div>
      </div>
    </Sheet>
  );
}
