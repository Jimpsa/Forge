// Gamification built on what keeps people training (Duolingo, Strava, Apple Fitness, Hevy):
// XP + levels for every healthy action, a forgiving weekly training goal with a week streak,
// monthly challenges that reset (fresh start effect), surprise badges and a yearly "Wrapped".
import type { AppState, Session } from '../types';
import { allExercises, e1rm, exerciseHistory, sessionVolume, workingSets } from './training';
import { dailyTargets, entriesFor, sum } from './nutrition';
import { loggingStreak, newlyEarned } from './achievements';
import { MAX_LEVEL } from './levels';
import { addDays, parseDate, toDateKey, today, weekStart } from './util';

// ---------------- XP & levels ----------------

export const XP = { workout: 50, pr: 25, dayLogged: 10, proteinDay: 10, waterDay: 5, perfectDay: 30, badge: 40, challenge: 100, weekGoal: 60 } as const;

/** Every PR (a new best estimated 1RM on an exercise after the first session), oldest first. */
export function prEvents(s: AppState) {
  const out: { date: string; exerciseId: string; e1rm: number }[] = [];
  for (const ex of new Set(s.sessions.flatMap((x) => x.exercises.map((e) => e.exerciseId)))) {
    let best = 0;
    for (const h of exerciseHistory(s, ex)) { if (best > 0 && h.e1rm > best) out.push({ date: h.date, exerciseId: ex, e1rm: h.e1rm }); best = Math.max(best, h.e1rm); }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** XP is derived from history (never stored), so it can't drift and syncs for free. */
export function xpBreakdown(s: AppState) {
  const days = [...new Set(s.entries.map((e) => e.date))];
  const protein = days.filter((d) => (sum(entriesFor(s, d).map((e) => e.nutrients)).protein ?? 0) >= dailyTargets(s.profile, false).protein * 0.9).length;
  const water = Object.values(s.water).filter((ml) => ml >= s.profile.waterGoalMl).length;
  const prs = prEvents(s).length, badgesN = newlyEarned(s).all.length, weeks = weeksHit(s), ch = challengesDone(s), perfect = s.celebrated?.perfectDays?.length ?? 0;
  const parts = [
    { key: 'Workouts', n: s.sessions.length, xp: s.sessions.length * XP.workout },
    { key: 'Personal records', n: prs, xp: prs * XP.pr },
    { key: 'Days logged', n: days.length, xp: days.length * XP.dayLogged },
    { key: 'Protein goal days', n: protein, xp: protein * XP.proteinDay },
    { key: 'Water goal days', n: water, xp: water * XP.waterDay },
    { key: 'Perfect days', n: perfect, xp: perfect * XP.perfectDay },
    { key: 'Badges', n: badgesN, xp: badgesN * XP.badge },
    { key: 'Weekly goals hit', n: weeks, xp: weeks * XP.weekGoal },
    { key: 'Monthly challenges', n: ch, xp: ch * XP.challenge },
  ];
  return { parts, total: parts.reduce((a, p) => a + p.xp, 0) };
}

/** XP needed to go from level n to n+1: early levels come fast (quick wins). For an active user (~450 XP a week)
 *  level 10 takes about 2 months, level 20 about 7, level 30 about 1.3 years and level 40 is a 2–3 year goal. */
export const levelCost = (n: number) => Math.round(150 + 50 * (n - 1) ** 1.1);
export const TITLES = ['Rookie', 'Regular', 'Grinder', 'Athlete', 'Iron', 'Steel', 'Titan', 'Legend'];
export function levelOf(xp: number) {
  let lvl = 1, rest = xp;
  while (lvl < MAX_LEVEL && rest >= levelCost(lvl)) { rest -= levelCost(lvl); lvl++; }
  const max = lvl >= MAX_LEVEL;
  return { level: lvl, into: max ? levelCost(lvl) : rest, need: levelCost(lvl), progress: max ? 1 : rest / levelCost(lvl), max, title: TITLES[Math.min(TITLES.length - 1, Math.floor((lvl - 1) / 5))] };
}

// ---------------- Weekly training goal (forgiving: weeks, not days) ----------------

export const weekGoal = (s: AppState) => s.settings?.weeklyGoal ?? 3;
const trainedDays = (s: AppState, ws: string) => new Set(s.sessions.filter((x) => x.date >= ws && x.date < addDays(ws, 7)).map((x) => x.date)).size;

function weeksHit(s: AppState) {
  if (!s.sessions.length) return 0;
  const first = weekStart([...s.sessions].sort((a, b) => a.date.localeCompare(b.date))[0].date);
  let n = 0;
  for (let ws = first; ws <= weekStart(today()); ws = addDays(ws, 7)) if (trainedDays(s, ws) >= weekGoal(s)) n++;
  return n;
}

/** This week's days vs the goal, plus how many weeks in a row the goal was hit (this week counts once it's done, and doesn't break it while in progress). */
export function weeklyGoal(s: AppState) {
  const goal = weekGoal(s), ws = weekStart(today());
  const done = trainedDays(s, ws);
  let streak = done >= goal ? 1 : 0;
  for (let w = addDays(ws, -7); trainedDays(s, w) >= goal; w = addDays(w, -7)) streak++;
  const daysLeft = 7 - Math.round((parseDate(today()).getTime() - parseDate(ws).getTime()) / 864e5) - 1;
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(ws, i); return { date: d, trained: s.sessions.some((x) => x.date === d), today: d === today(), future: d > today() }; });
  return { goal, done, streak, hit: done >= goal, daysLeft, days, atRisk: done < goal && goal - done > daysLeft + 1 - (s.sessions.some((x) => x.date === today()) ? 1 : 0) };
}

// ---------------- Monthly challenges ----------------

export interface Challenge { id: string; month: string; icon: string; name: string; desc: string; value: number; goal: number; unit: string; done: boolean }

const monthEnd = (m: string) => { const [y, mo] = m.split('-').map(Number); return `${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, '0')}`; };

/** Three challenges a month, scaled to the person: a little above what they did last month (achievable but a stretch). */
export function challengesFor(s: AppState, month = today().slice(0, 7)): Challenge[] {
  const start = `${month}-01`, end = monthEnd(month);
  const inMonth = (d: string) => d >= start && d <= end;
  const prev = (() => { const d = parseDate(start); d.setMonth(d.getMonth() - 1); return toDateKey(d).slice(0, 7); })();
  const pStart = `${prev}-01`, pEnd = monthEnd(prev);
  const sess = (a: string, b: string) => s.sessions.filter((x) => x.date >= a && x.date <= b);
  const lastWorkouts = sess(pStart, pEnd).length;
  const lastTonnes = sess(pStart, pEnd).reduce((a, x) => a + sessionVolume(x), 0) / 1000;
  const workoutsGoal = Math.max(8, Math.min(24, Math.round(lastWorkouts * 1.1)));
  const tonnesGoal = Math.max(10, Math.round((lastTonnes * 1.1) / 5) * 5);
  const logged = new Set(s.entries.filter((e) => inMonth(e.date)).map((e) => e.date)).size;
  const days = Number(end.slice(8));
  const tonnes = sess(start, end).reduce((a, x) => a + sessionVolume(x), 0) / 1000;
  const C = (id: string, icon: string, name: string, desc: string, value: number, goal: number, unit = ''): Challenge => ({ id: `${month}:${id}`, month, icon, name, desc, value, goal, unit, done: value >= goal });
  return [
    C('workouts', 'dumbbell', '{v0} workouts', 'Train {v0} times this month', sess(start, end).length, workoutsGoal),
    C('tonnes', 'weight', 'Move {v0} tonnes', 'Total weight lifted this month', Math.round(tonnes * 10) / 10, tonnesGoal, ' t'),
    C('logged', 'utensils', 'Log {v0} days', 'Log your food on {v0} days this month', logged, Math.round(days * 0.67)),
  ];
}

function challengesDone(s: AppState) {
  const months = new Set([...s.sessions.map((x) => x.date.slice(0, 7)), ...s.entries.map((e) => e.date.slice(0, 7))]);
  return [...months].reduce((a, m) => a + challengesFor(s, m).filter((c) => c.done).length, 0);
}

/** Months where all three challenges were completed: the monthly medal collection. */
export function monthlyMedals(s: AppState) {
  const months = [...new Set([...s.sessions.map((x) => x.date.slice(0, 7)), ...s.entries.map((e) => e.date.slice(0, 7))])].sort();
  return months.map((m) => ({ month: m, done: challengesFor(s, m).filter((c) => c.done).length })).filter((x) => x.done > 0);
}

// ---------------- Hidden badges (surprise = variable reward) ----------------

export function hiddenBadges(s: AppState) {
  const hour = (x: Session) => new Date(x.startedAt).getHours();
  const dow = (d: string) => parseDate(d).getDay();
  const name = (id: string) => allExercises(s).find((e) => e.id === id)?.name ?? '';
  const legs = s.sessions.filter((x) => x.exercises.some((e) => /squat|lunge|leg press|kyykky/i.test(name(e.exerciseId)))).length;
  const sorted = [...s.sessions].sort((a, b) => a.date.localeCompare(b.date));
  const comeback = sorted.some((x, i) => i > 0 && (parseDate(x.date).getTime() - parseDate(sorted[i - 1].date).getTime()) / 864e5 >= 14);
  const weekends = new Set(s.sessions.filter((x) => [0, 6].includes(dow(x.date))).map((x) => weekStart(x.date)));
  const bothWeekendDays = [...weekends].some((ws) => s.sessions.some((x) => x.date === addDays(ws, 5)) && s.sessions.some((x) => x.date === addDays(ws, 6)));
  const bigSession = Math.max(0, ...s.sessions.map((x) => x.exercises.reduce((a, e) => a + workingSets(e.sets).length, 0)));
  const prDay = Math.max(0, ...Object.values(prEvents(s).reduce<Record<string, number>>((a, p) => ({ ...a, [p.date]: (a[p.date] ?? 0) + 1 }), {})));
  return [
    { id: 'h-night', icon: 'moon', name: 'Night owl', desc: 'Started a workout after 22:00', done: s.sessions.some((x) => hour(x) >= 22) },
    { id: 'h-legs', icon: 'footprints', name: 'Never skips leg day', desc: '10 workouts with squats or lunges', done: legs >= 10 },
    { id: 'h-comeback', icon: 'rotate', name: 'Comeback', desc: 'Trained again after a 2-week break', done: comeback },
    { id: 'h-weekend', icon: 'calendar', name: 'Weekend warrior', desc: 'Trained on both Saturday and Sunday', done: bothWeekendDays },
    { id: 'h-volume', icon: 'layers', name: 'Volume monster', desc: '25 working sets in one workout', done: bigSession >= 25 },
    { id: 'h-triple', icon: 'trophy', name: 'Hat-trick', desc: '3 personal records in one workout', done: prDay >= 3 },
    { id: 'h-sauna', icon: 'flame', name: 'Sisu', desc: 'Logged food 100 days in a row', done: loggingStreak(s).count >= 100 },
  ];
}

// ---------------- Voimo Wrapped (year in review) ----------------

export function wrapped(s: AppState, year = Number(today().slice(0, 4))) {
  const y = String(year);
  const sess = s.sessions.filter((x) => x.date.startsWith(y));
  const tonnes = sess.reduce((a, x) => a + sessionVolume(x), 0) / 1000;
  const hours = sess.reduce((a, x) => a + (x.durationMin ?? 0), 0) / 60;
  const count: Record<string, number> = {};
  for (const x of sess) for (const e of x.exercises) count[e.exerciseId] = (count[e.exerciseId] ?? 0) + workingSets(e.sets).length;
  const topEx = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  let best: { name: string; text: string; e: number } | undefined;
  for (const x of sess) for (const e of x.exercises) for (const z of workingSets(e.sets)) {
    const v = e1rm(z.weight, z.reps);
    if (!best || v > best.e) best = { name: allExercises(s).find((q) => q.id === e.exerciseId)?.name ?? '', text: `${z.weight} kg × ${z.reps}`, e: v };
  }
  const byDow = Array(7).fill(0); for (const x of sess) byDow[parseDate(x.date).getDay()]++;
  const favDay = sess.length ? byDow.indexOf(Math.max(...byDow)) : -1;
  const ent = s.entries.filter((e) => e.date.startsWith(y));
  const foods: Record<string, { n: number; name: string }> = {};
  for (const e of ent) foods[e.foodId] = { n: (foods[e.foodId]?.n ?? 0) + 1, name: e.name };
  const topFood = Object.values(foods).sort((a, b) => b.n - a.n)[0];
  // longest food-logging run this year
  const days = [...new Set(ent.map((e) => e.date))].sort();
  let longest = 0, run = 0;
  days.forEach((d, i) => { run = i && addDays(days[i - 1], 1) === d ? run + 1 : 1; longest = Math.max(longest, run); });
  const prs = prEvents(s).filter((p) => p.date.startsWith(y)).length;
  const { level, title } = levelOf(xpBreakdown(s).total);
  return { year, workouts: sess.length, tonnes, hours, prs, topExercise: topEx ? { name: allExercises(s).find((e) => e.id === topEx[0])?.name ?? '', sets: topEx[1] } : undefined, best, favDay, daysLogged: days.length, longestStreak: longest, topFood, level, title, hasData: sess.length > 0 || days.length > 0 };
}

/** Wrapped is shown from 1 December to 15 January. */
export const wrappedSeason = (d = today()) => d.slice(5) >= '12-01' || d.slice(5) <= '01-15';
export const wrappedYear = (d = today()) => (d.slice(5) <= '01-15' ? Number(d.slice(0, 4)) - 1 : Number(d.slice(0, 4)));
