import { ArrowUpRight, Settings as Gear } from 'lucide-react';
import { useAppState } from '../lib/storage';
import { workoutName, exerciseName, loadRatio, sessionKcal, sessionKind, weeklySummaries } from '../lib/training';
import { dailyTargets, entriesFor, isTrainingDay, totalsFor } from '../lib/nutrition';
import { fmt, fmtDuration, today } from '../lib/util';
import { MEALS } from '../types';
import { WaterCard } from './Diet';
import { requestOpenBuilder, startWorkout } from './Train';
import { ReadinessCard } from '../components/Readiness';
import { CycleCard } from '../components/Cycle';
import { RecapCard, RingsCard, StreakCard } from '../components/Rewards';
import { LevelCard, WrappedCard } from '../components/Game';
import { programInfo } from '../lib/program';
import { PrepCard } from '../components/Prep';
import { BackupNudge } from '../components/BackupNudge';
import type { Tab } from '../App';
import { tr, trs, locale } from '../i18n';

const MEAL_HOUR: Record<string, number> = { breakfast: 8, lunch: 12, dinner: 18, snacks: 21 };
const hhmm = (ms: number) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });

function Tile({ title, sub, value, goal, chip, down, onClick }: { title: string; sub: string; value: string; goal?: string; chip?: string; down?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="tile" onClick={onClick}>
      <div><div className="t-title">{tr(title)}</div><div className="t-sub">{tr(sub)}</div></div>
      <div>
        <div className="t-val num">{value}{chip && <span className={'chip' + (down ? ' down' : '')}>{chip}</span>}</div>
        {goal && <div className="t-goal">{goal}</div>}
      </div>
    </button>
  );
}

export function Today({ go }: { go: (t: Tab) => void }) {
  const s = useAppState();
  const t = today();
  const todays = s.sessions.filter((x) => x.date === t);
  const [week, prevWeek] = weeklySummaries(s, 2);
  const ratio = loadRatio(s);
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const burned = todays.reduce((a, x) => a + sessionKcal(x, s.profile.weightKg), 0);
  const training = isTrainingDay(s, t);
  const tgt = dailyTargets(s.profile, training);
  const eaten = totalsFor(s, t);
  const kcalLeft = Math.round(tgt.kcal - (eaten.kcal ?? 0));
  const prot = Math.round(eaten.protein ?? 0);
  // With a program: its next day. Otherwise: the template used least recently.
  const next = programInfo(s)?.next ?? [...s.templates].sort((a, b) => {
    const last = (n: string) => Math.max(0, ...s.sessions.filter((x) => x.name === n).map((x) => x.startedAt));
    return last(a.name) - last(b.name);
  })[0];
  const name = s.profile.name?.trim();
  // New users: no program and no workouts yet. Don't pick a workout for them; let them choose.
  const fresh = !programInfo(s) && s.sessions.length === 0 && !s.active;

  const headline = fresh ? tr('Welcome! Let’s set up your training.')
    : s.active ? tr('Your workout is waiting')
    : todays.length ? tr('Strong work today. Time to refuel.')
    : training ? tr('Ready for today’s session?')
    : tr('Rest day. Eat well and recover.');

  // Timeline: meal slots in order, workouts slotted in by start time.
  const entries = entriesFor(s, t);
  const items = [
    ...MEALS.map((m) => {
      const list = entries.filter((e) => e.meal === m.key);
      const kcal = list.reduce((a, e) => a + (e.nutrients.kcal ?? 0), 0);
      return { key: m.key, hour: MEAL_HOUR[m.key], done: list.length > 0, title: tr(m.label), sub: list.slice(0, 2).map((e) => trs(e.name).split(',')[0]).join(', ') + (list.length > 2 ? ' …' : ''), right: list.length ? `${fmt(kcal)} kcal` : '+', go: 'diet' as Tab };
    }),
    ...todays.map((x) => ({ key: x.id, hour: new Date(x.startedAt).getHours() + new Date(x.startedAt).getMinutes() / 60, done: true, title: workoutName(x), sub: `${tr(sessionKind(x))} · ${fmtDuration(x.durationMin)} · ≈ ${fmt(sessionKcal(x, s.profile.weightKg))} kcal`, right: hhmm(x.startedAt), go: 'train' as Tab })),
  ].sort((a, b) => a.hour - b.hour);

  const sessDelta = prevWeek && prevWeek.sessions ? week.sessions - prevWeek.sessions : 0;

  return (
    <div>
      <div className="hello">
        <div className="avatar" aria-hidden="true">{(name || 'F')[0].toUpperCase()}</div>
        <div className="grow"><div className="hi">{tr(greet)}</div><div className="name">{name || 'Voimo'}</div></div>
        <button className="orb" style={{ color: 'var(--muted)' }} onClick={() => go('profile')} aria-label={tr('Profile')}><Gear /></button>
      </div>
      <h1 className="headline">{headline}</h1>
      <p className="muted small" style={{ margin: '-8px 0 16px', textTransform: 'capitalize' }}>{new Date().toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' })}</p>

      <div className="hero">
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="tiny" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>
            {fresh ? tr('Get started') : s.active ? tr('Workout in progress') : todays.length ? tr('Done today') : tr(training ? 'Today’s workout' : 'Next workout')}
          </div>
          <button className="orb" onClick={() => go('train')} aria-label={tr('Open ›')}><ArrowUpRight /></button>
        </div>
        {fresh ? (
          <>
            <div className="big">{tr('Choose how you want to train')}</div>
            <div className="small muted">{tr('Build a program for your goal, schedule and equipment, or pick one of the ready-made workouts.')}</div>
            <div className="grid2" style={{ marginTop: 14 }}>
              <button className="btn primary" onClick={() => { requestOpenBuilder(); go('train'); }}>{tr('Build my program')}</button>
              <button className="btn" onClick={() => go('train')}>{tr('Ready-made workouts')}</button>
            </div>
          </>
        ) : s.active ? (
          <>
            <div className="big">{workoutName(s.active)}</div>
            <button className="btn primary block" style={{ marginTop: 12 }} onClick={() => go('train')}>{tr('Continue')}</button>
          </>
        ) : todays.length ? (
          <>
            <div className="big">{todays.map((x) => workoutName(x)).join(' + ')}</div>
            <div className="small muted">{fmtDuration(todays.reduce((a, x) => a + x.durationMin, 0))} · ≈ {fmt(burned)}{' '}{tr('kcal burned in training')}</div>
            <button className="btn block" style={{ marginTop: 12 }} onClick={() => go('train')}>{tr('Other workout')}</button>
          </>
        ) : (
          <>
            <div className="big">{next ? workoutName(next, next.name.split(' · ')[0]) : tr('Free workout')}</div>
            {next && <div className="small muted">{next.exercises.slice(0, 4).map((e) => trs(exerciseName(s, e.exerciseId))).join(' · ')}{next.exercises.length > 4 ? ' …' : ''}</div>}
            <div className="grid2" style={{ marginTop: 14 }}>
              {next && <button className="btn primary" onClick={() => { startWorkout(next); go('train'); }}>{tr('Start')}</button>}
              <button className="btn" onClick={() => go('train')}>{tr('Other workout')}</button>
            </div>
          </>
        )}
      </div>

      <div className="tiles">
        <Tile title="Calories" sub={kcalLeft >= 0 ? 'left today' : 'over today'} value={fmt(Math.abs(kcalLeft))} goal={tr('Goal is {v0} kcal', { v0: fmt(tgt.kcal) })} onClick={() => go('diet')} />
        <Tile title="Protein" sub="eaten today" value={`${prot} g`} goal={tr('Goal is {v0} g', { v0: fmt(tgt.protein) })} chip={prot >= tgt.protein * 0.9 ? '✓' : undefined} onClick={() => go('diet')} />
        <Tile title="Water" sub="today" value={`${fmt((s.water[t] ?? 0) / 1000, 1)} L`} goal={tr('Goal is {v0} L', { v0: fmt(s.profile.waterGoalMl / 1000, 1) })} chip={(s.water[t] ?? 0) >= s.profile.waterGoalMl ? '✓' : undefined} onClick={() => go('diet')} />
        <Tile title="This week" sub="sessions" value={String(week.sessions)} chip={sessDelta ? (sessDelta > 0 ? '+' : '') + sessDelta : undefined} down={sessDelta < 0} goal={week.sessions ? tr('avg effort {v0}/10', { v0: fmt(week.avgRpe, 1) }) : trs(ratio.status)} onClick={() => go('progress')} />
      </div>

      {!todays.length && !fresh && <ReadinessCard compact />}

      <div className="card">
        <div className="row between" style={{ marginBottom: 4 }}><h2 style={{ margin: 0 }}>{tr('Your day')}</h2><button className="orb" style={{ color: 'var(--muted)' }} onClick={() => go('diet')} aria-label={tr('Log food ›')}><ArrowUpRight /></button></div>
        <div className="timeline">
          {items.map((x) => (
            <div key={x.key} className={'tl-item' + (x.done ? ' done' : '')} onClick={() => go(x.go)} style={{ cursor: 'pointer' }}>
              <div className="grow"><div className="tl-t">{x.title}</div><div className="tl-s">{x.sub}</div></div>
              <div className="tl-r num">{x.right}</div>
            </div>
          ))}
        </div>
      </div>

      <BackupNudge onBackup={() => go('profile')} />
      <PrepCard />
      <WrappedCard />
      <LevelCard compact />

      <details className="more">
        <summary>{tr('More for today')}<span className="tiny muted">{tr('Rings, streak, weekly recap, water')}</span></summary>
        <div style={{ marginTop: 12 }}>
          <RingsCard onOpen={() => go('diet')} />
          <RecapCard dismissible />
          <StreakCard />
          <CycleCard />
          <WaterCard date={t} />
        </div>
      </details>
    </div>
  );
}
