import { useMemo, useState } from 'react';
import { Check, Lock, Gift } from 'lucide-react';
import { mutate, useAppState } from '../lib/storage';
import { useAccount } from '../lib/cloud';
import { RankFrame } from './RankFrame';
import { FRAMES, REWARDS, frameFor, type FrameId } from '../lib/levels';
import { challengesFor, hiddenBadges, levelOf, monthlyMedals, weeklyGoal, wrapped, wrappedSeason, wrappedYear, xpBreakdown } from '../lib/game';
import { fmt, parseDate, today } from '../lib/util';
import { Icon } from './Icon';
import { Sheet } from './ui';
import { settingsOf } from '../lib/settings';
import { shareText } from './Rewards';
import { tr, trs, locale } from '../i18n';

// ---------------- Level frames ----------------

/** The rank emblem around your profile picture: more ornate with your level (an extra for account holders). */
export function LevelFrame({ center, size = 76, level, tier: forced, fx = true }: { center: string; size?: number; level?: number; tier?: FrameId; fx?: boolean }) {
  const s = useAppState();
  const tier = forced ?? frameFor(s.celebrated?.rewardLevel ?? 0);
  return <RankFrame tier={tier} size={size} center={center} level={level} fx={fx} />;
}

function RewardsRoad({ level }: { level: number }) {
  const { user } = useAccount();
  const active = user ? level : 0;
  const levels = [...new Set(REWARDS.map((r) => r.level))];
  return (
    <div style={{ marginTop: 14 }}>
      <h3 style={{ margin: '0 0 6px' }}>{tr('Level rewards')}</h3>
      <p className="tiny muted" style={{ margin: '0 0 8px' }}>{user ? tr('Rewards unlock as you level up. They are an extra for account holders.') : tr('Level rewards are an extra for Voimo account holders. The account is free and optional: XP and levels work without it. Sign in under Profile → Account & backup.')}</p>
      {levels.map((lv) => (
        <div key={lv} className={'road-row' + (active >= lv ? ' on' : '')}>
          <div className="road-frame"><LevelFrame tier={frameFor(lv)} fx={false} size={44} center={String(lv)} /></div>
          <div className="grow small">
            {REWARDS.filter((r) => r.level === lv).map((r) => <div key={r.name}><strong>{tr(r.name)}</strong>{r.later ? <span className="tiny muted"> · {tr('when the AI coach launches')}</span> : null}</div>)}
          </div>
          <span className="tiny muted">{active >= lv ? '✓' : level >= lv ? tr('Sign in') : '🔒'}</span>
        </div>
      ))}
    </div>
  );
}
void FRAMES;

// ---------------- Level & XP ----------------

export function LevelCard({ compact }: { compact?: boolean }) {
  const s = useAppState();
  const xp = useMemo(() => xpBreakdown(s), [s]);
  const L = levelOf(xp.total);
  const [open, setOpen] = useState(false);
  // The sheet sits next to the card, not inside it: clicks in a portal still bubble through React's tree,
  // so a sheet inside the clickable card would reopen itself when you tap ✕ or the backdrop.
  return (
    <>
    <div className={'card level-card' + ((s.celebrated?.rewardLevel ?? 0) >= 40 ? ' foil' : '')} onClick={() => setOpen(true)} style={{ cursor: 'pointer' }}>
      {(s.celebrated?.rewardLevel ?? 0) >= 40 && <span className="foil-stars" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i}>✦</i>)}</span>}
      <div className="row" style={{ gap: 14 }}>
        {frameFor(s.celebrated?.rewardLevel ?? 0) === 'plain'
          ? <div className="lvl-badge"><span className="num">{L.level}</span></div>
          : <LevelFrame size={70} center={(s.profile.name || 'V')[0].toUpperCase()} level={L.level} />}
        <div className="grow">
          <div className="row between"><strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>{tr(L.title)}</strong><span className="small muted num">{fmt(xp.total)} XP</span></div>
          <div className="xpbar"><i style={{ width: `${Math.max(3, L.progress * 100)}%` }} /></div>
          <div className="tiny muted">{L.max ? tr('Max level reached. Legend status ✦') : tr('{v0} XP to level {v1}', { v0: fmt(L.need - L.into), v1: L.level + 1 })}</div>
        </div>
      </div>
      {!compact && <p className="tiny muted" style={{ marginTop: 8 }}>{tr('Every workout, PR, logged day and goal earns XP. Tap to see where yours came from.')}</p>}
    </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Your XP">
        {xp.parts.map((p) => (
          <div key={p.key} className="row between small" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)' }}>
            <span>{tr(p.key)} <span className="muted">× {p.n}</span></span><strong className="num">+{fmt(p.xp)}</strong>
          </div>
        ))}
        <p className="tiny muted" style={{ marginTop: 10 }}>{tr('XP is counted from your history, so nothing is lost if you reinstall.')}</p>
        <RewardsRoad level={L.level} />
      </Sheet>
    </>
  );
}

// ---------------- Weekly goal ----------------

export function WeekGoalCard() {
  const s = useAppState();
  const g = useMemo(() => weeklyGoal(s), [s]);
  const set = (n: number) => mutate((st) => { st.settings = { ...settingsOf(st), weeklyGoal: n }; });
  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>{tr('Weekly goal')}</h2>
        <span className="pill">{g.streak > 0 ? tr('🔥 {v0} wk streak', { v0: g.streak }) : tr('Start a streak')}</span>
      </div>
      <div className="row" style={{ gap: 6, marginTop: 12 }}>
        {g.days.map((d) => (
          <div key={d.date} className={'gday' + (d.trained ? ' on' : '') + (d.today ? ' today' : '') + (d.future ? ' future' : '')}>
            <span>{parseDate(d.date).toLocaleDateString(locale(), { weekday: 'narrow' })}</span>
            {d.trained ? <Check size={14} strokeWidth={3} /> : <i />}
          </div>
        ))}
      </div>
      <div className="row between small" style={{ marginTop: 10 }}>
        <span><strong className="num">{g.done}/{g.goal}</strong> {tr('workouts this week')}{g.hit ? ' ✓' : ''}</span>
        <span className="row" style={{ gap: 4 }}>
          <button className="icon-btn" aria-label={tr('Fewer')} onClick={() => set(Math.max(1, g.goal - 1))}>−</button>
          <button className="icon-btn" aria-label={tr('More')} onClick={() => set(Math.min(7, g.goal + 1))}>+</button>
        </span>
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>{trs(g.hit ? tr('Goal reached. Rest days count too, see you next week.') : g.atRisk ? tr('Not enough days left this week. A new week is a fresh start.') : (g.streak > 0 ? tr('{v0} more to keep your streak. Any day of the week counts.', { v0: g.goal - g.done }) : tr('{v0} more to start a streak. Any day of the week counts.', { v0: g.goal - g.done })))}</p>
    </div>
  );
}

// ---------------- Monthly challenges ----------------

export function ChallengesCard() {
  const s = useAppState();
  const list = useMemo(() => challengesFor(s), [s]);
  const medals = useMemo(() => monthlyMedals(s), [s]);
  const m = today().slice(0, 7);
  const end = new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();
  const left = end - Number(today().slice(8));
  const monthName = parseDate(`${m}-01`).toLocaleDateString(locale(), { month: 'long' });
  return (
    <div className="card">
      <div className="row between"><h2 style={{ margin: 0 }}>{(() => { const t = tr('{v0} challenges', { v0: monthName }); return t[0].toUpperCase() + t.slice(1); })()}</h2><span className="pill">{tr('{v0} days left', { v0: left })}</span></div>
      {list.map((c) => (
        <div key={c.id} className="row" style={{ gap: 12, marginTop: 12 }}>
          <span className={'medal sm' + (c.done ? '' : ' dim')}><Icon name={c.icon} size={18} /></span>
          <div className="grow">
            <div className="row between small"><strong>{tr(c.name, { v0: fmt(c.goal) })}</strong><span className="num muted">{fmt(Math.min(c.value, c.goal), 1)}/{fmt(c.goal)}{c.unit}</span></div>
            <div className="xpbar thin"><i style={{ width: `${Math.min(100, (c.value / c.goal) * 100)}%` }} /></div>
          </div>
        </div>
      ))}
      {medals.length > 0 && <div className="tiny muted" style={{ marginTop: 12 }}>{tr('Medals:')} {medals.map((x) => `${parseDate(`${x.month}-01`).toLocaleDateString(locale(), { month: 'short' })} ${'★'.repeat(x.done)}`).join(' · ')}</div>}
      <p className="tiny muted" style={{ marginTop: 8 }}>{tr('Set a little above what you did last month. +100 XP each.')}</p>
    </div>
  );
}

// ---------------- Hidden badges ----------------

export function SecretBadges() {
  const s = useAppState();
  const list = useMemo(() => hiddenBadges(s), [s]);
  const [sel, setSel] = useState<string | null>(null);
  const found = list.filter((b) => b.done).length;
  const b = list.find((x) => x.id === sel);
  return (
    <div className="card">
      <div className="row between"><h2 style={{ margin: 0 }}>{tr('Secret badges')}</h2><span className="pill">{found} / {list.length}</span></div>
      <div className="badges" style={{ marginTop: 12 }}>
        {list.map((x) => (
          <button key={x.id} type="button" className={'badge' + (x.done ? '' : ' locked')} onClick={() => setSel(x.id)}>
            <span className="medal">{x.done ? <Icon name={x.icon} size={24} /> : <Lock size={20} />}</span>
            <span>{x.done ? tr(x.name) : '???'}</span>
          </button>
        ))}
      </div>
      {b && <p className="small" style={{ marginTop: 10 }}>{b.done ? <><strong>{tr(b.name)}:</strong> {tr(b.desc)} ✓</> : tr('Keep training, this one is a surprise.')}</p>}
    </div>
  );
}

// ---------------- Voimo Wrapped ----------------

export function WrappedCard() {
  const s = useAppState();
  const [open, setOpen] = useState(false);
  const year = wrappedYear();
  const w = useMemo(() => wrapped(s, year), [s, year]);
  if (!wrappedSeason() || !w.hasData) return null;
  return (
    <>
      <button className="card wrapped-teaser" onClick={() => setOpen(true)}>
        <Gift size={22} /><div className="grow" style={{ textAlign: 'left' }}><strong>{tr('Your {v0} Wrapped', { v0: year })}</strong><div className="tiny">{tr('Your year in Voimo, ready to share')}</div></div><span>›</span>
      </button>
      {open && <WrappedStory w={w} onClose={() => setOpen(false)} />}
    </>
  );
}

function WrappedStory({ w, onClose }: { w: ReturnType<typeof wrapped>; onClose: () => void }) {
  const day = w.favDay >= 0 ? new Date(2024, 0, 7 + w.favDay).toLocaleDateString(locale(), { weekday: 'long' }) : '';
  const slides = [
    { big: String(w.year), title: tr('Your year in Voimo'), sub: tr('Tap to continue') },
    { big: fmt(w.workouts), title: tr('workouts'), sub: tr('{v0} hours of training', { v0: fmt(w.hours, 0) }) },
    { big: `${fmt(w.tonnes, 1)} t`, title: tr('lifted in total'), sub: w.tonnes > 0 ? tr('That is about {v0} moose 🫎', { v0: fmt(w.tonnes / 0.5, 0) }) : '' },
    { big: fmt(w.prs), title: tr('personal records'), sub: w.best ? tr('Best lift: {v0} {v1}', { v0: trs(w.best.name), v1: w.best.text }) : '' },
    ...(w.topExercise ? [{ big: trs(w.topExercise.name), title: tr('your signature lift'), sub: tr('{v0} working sets', { v0: w.topExercise.sets }), small: true }] : []),
    { big: fmt(w.daysLogged), title: tr('days of food logged'), sub: tr('Longest streak: {v0} days', { v0: w.longestStreak }) + (w.topFood ? ' · ' + tr('Most logged: {v0}', { v0: trs(w.topFood.name) }) : '') },
    ...(day ? [{ big: day, title: tr('was your favourite training day'), sub: '', small: true }] : []),
    { big: tr('Level {v0}', { v0: w.level }), title: tr(w.title), sub: tr('See you in {v0} 💪', { v0: w.year + 1 }), small: true },
  ];
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState('');
  const x = slides[i];
  const last = i === slides.length - 1;
  const text = [tr('My {v0} in Voimo', { v0: w.year }), tr('💪 {v0} workouts · {v1} t lifted', { v0: w.workouts, v1: fmt(w.tonnes, 1) }), tr('🏆 {v0} PRs', { v0: w.prs }), tr('📒 {v0} days logged', { v0: w.daysLogged }), tr('Level {v0} · {v1}', { v0: w.level, v1: tr(w.title) })].join('\n');
  return (
    <div className="wrapped" role="dialog" aria-modal="true" onClick={() => !last && setI(i + 1)}>
      <div className="wbars">{slides.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</div>
      <button className="icon-btn wclose" onClick={(e) => { e.stopPropagation(); onClose(); }} aria-label={tr('Close')}>✕</button>
      <div className="wslide" key={i}>
        <div className={'wbig' + (x.small ? ' small' : '')}>{x.big}</div>
        <div className="wtitle">{x.title}</div>
        {x.sub && <div className="wsub">{x.sub}</div>}
      </div>
      {last && (
        <div className="wactions" onClick={(e) => e.stopPropagation()}>
          <button className="btn primary block" onClick={async () => { const r = await shareText(`Voimo ${w.year}`, text); setMsg(r === 'copied' ? tr('Copied — paste it anywhere') : r === 'shared' ? tr('Shared!') : ''); }}>{tr('Share my year')}</button>
          <button className="btn ghost block" onClick={() => setI(0)}>{tr('Watch again')}</button>
          {msg && <p className="tiny" style={{ textAlign: 'center' }}>{msg}</p>}
        </div>
      )}
    </div>
  );
}
