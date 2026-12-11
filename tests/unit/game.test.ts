import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { challengesFor, hiddenBadges, levelCost, levelOf, prEvents, weeklyGoal, wrapped, wrappedSeason, wrappedYear, xpBreakdown, XP } from '../../src/lib/game';
import type { AppState, Session } from '../../src/types';

const st = (over: Partial<AppState> = {}): AppState => ({
  version: 1, onboarded: true,
  profile: { name: 'A', sex: 'male', birthYear: 1990, heightCm: 180, weightKg: 80, activity: 'moderate', goal: 'maintain', rateKgPerWeek: 0.5, proteinPerKg: 2, fatPct: 27, trainingDayKcal: 200, waterGoalMl: 3000 },
  foods: [], entries: [], water: {}, exercises: [], templates: [], sessions: [], body: [],
  ...over,
} as AppState);
let n = 0;
const sess = (date: string, weight = 100, reps = 5, ex = 'x-back-squat', hour = 18, sets = 3): Session => ({
  id: 's' + n++, date, name: 'W', startedAt: new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).getTime(), durationMin: 60, rpe: 7, cardio: [],
  exercises: [{ exerciseId: ex, sets: Array.from({ length: sets }, () => ({ reps, weight, done: true })) }],
});

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-09T12:00:00')); }); // a Wednesday
afterEach(() => vi.useRealTimers());

describe('levels', () => {
  it('starts at level 1 with no XP and climbs with XP', () => {
    expect(levelOf(0)).toMatchObject({ level: 1, into: 0, title: 'Rookie' });
    expect(levelOf(levelCost(1)).level).toBe(2);
    expect(levelOf(levelCost(1) - 1).level).toBe(1);
    expect(levelOf(1e6).level).toBeGreaterThan(30);
    expect(levelOf(1e6).title).toBe('Legend');
  });
  it('costs grow with level', () => { for (let i = 1; i < 40; i++) expect(levelCost(i + 1)).toBeGreaterThan(levelCost(i)); });
});

describe('XP', () => {
  it('is zero for a new user and never NaN', () => {
    const x = xpBreakdown(st());
    expect(x.total).toBe(0);
    x.parts.forEach((p) => expect(Number.isFinite(p.xp)).toBe(true));
  });
  it('counts workouts and PRs', () => {
    const s = st({ sessions: [sess('2026-12-01', 100), sess('2026-12-03', 105), sess('2026-12-05', 102.5)] });
    expect(prEvents(s)).toHaveLength(1);
    const x = xpBreakdown(s);
    expect(x.parts.find((p) => p.key === 'Workouts')!.xp).toBe(3 * XP.workout);
    expect(x.parts.find((p) => p.key === 'Personal records')!.xp).toBe(XP.pr);
  });
});

describe('weekly goal', () => {
  it('counts distinct training days this week (Mon–Sun) and the week streak', () => {
    const s = st({ sessions: [
      sess('2026-12-07'), sess('2026-12-07'), sess('2026-12-08'), // this week: 2 days (two sessions on Monday count once)
      sess('2026-11-30'), sess('2026-12-02'), sess('2026-12-04'), // last week: 3
      sess('2026-11-23'), sess('2026-11-25'), sess('2026-11-27'), // week before: 3
      sess('2026-11-16'), // 1: streak stops here
    ] });
    const g = weeklyGoal(s);
    expect(g.goal).toBe(3);
    expect(g.done).toBe(2);
    expect(g.hit).toBe(false);
    expect(g.streak).toBe(2); // the unfinished current week doesn't break it
    expect(g.days).toHaveLength(7);
    expect(g.days[0].date).toBe('2026-12-07');
    expect(g.daysLeft).toBe(4); // Thu–Sun
    expect(g.atRisk).toBe(false);
  });
  it('respects a custom goal and counts the current week once reached', () => {
    const s = st({ settings: { weeklyGoal: 2 } as AppState['settings'], sessions: [sess('2026-12-07'), sess('2026-12-08')] });
    expect(weeklyGoal(s)).toMatchObject({ goal: 2, hit: true, streak: 1 });
  });
  it('flags a week that can no longer be reached', () => {
    vi.setSystemTime(new Date('2026-12-13T12:00:00')); // Sunday
    expect(weeklyGoal(st({ sessions: [] })).atRisk).toBe(true);
    expect(weeklyGoal(st({ sessions: [sess('2026-12-11'), sess('2026-12-12')] })).atRisk).toBe(false); // today's session still possible
  });
});

describe('monthly challenges', () => {
  it('has sensible minimums for new users', () => {
    const c = challengesFor(st());
    expect(c.map((x) => x.goal)).toEqual([8, 10, 21]);
    expect(c.every((x) => !x.done && x.value === 0)).toBe(true);
    expect(c[0].id).toBe('2026-12:workouts');
  });
  it('scales from the previous month (not the month before, in any time zone)', () => {
    const nov = Array.from({ length: 20 }, (_, i) => sess(`2026-11-${String(i + 1).padStart(2, '0')}`));
    const oct = Array.from({ length: 5 }, (_, i) => sess(`2026-10-${String(i + 1).padStart(2, '0')}`));
    const c = challengesFor(st({ sessions: [...nov, ...oct] }));
    expect(c[0].goal).toBe(22);
  });
  it('marks completed challenges', () => {
    const dec = Array.from({ length: 8 }, (_, i) => sess(`2026-12-0${i + 1}`, 140, 5));
    const c = challengesFor(st({ sessions: dec }));
    expect(c[0].done).toBe(true);
    expect(c[1].value).toBeCloseTo(16.8, 1); // 8 × 3 × 5 × 140 kg
    expect(c[1].done).toBe(true);
  });
});

describe('hidden badges', () => {
  it('none for a new user', () => expect(hiddenBadges(st()).some((b) => b.done)).toBe(false));
  it('night owl, comeback, weekend warrior', () => {
    const s = st({ sessions: [sess('2026-11-01', 100, 5, 'x-back-squat', 23), sess('2026-11-20'), sess('2026-11-21'), sess('2026-11-22')] });
    const h = Object.fromEntries(hiddenBadges(s).map((b) => [b.id, b.done]));
    expect(h['h-night']).toBe(true);
    expect(h['h-comeback']).toBe(true);
    expect(h['h-weekend']).toBe(true); // Sat 21 + Sun 22 Nov 2026
    expect(h['h-volume']).toBe(false);
  });
});

describe('wrapped', () => {
  it('is empty without data', () => expect(wrapped(st()).hasData).toBe(false));
  it('summarises the year', () => {
    const s = st({
      sessions: [sess('2026-03-02', 100), sess('2026-03-09', 110), sess('2025-12-01', 200)],
      entries: [{ id: 'e1', date: '2026-05-01', meal: 'lunch', foodId: 'f1', name: 'Oats', grams: 80, nutrients: { kcal: 300 } }, { id: 'e2', date: '2026-05-02', meal: 'lunch', foodId: 'f1', name: 'Oats', grams: 80, nutrients: { kcal: 300 } }],
    });
    const w = wrapped(s, 2026);
    expect(w.workouts).toBe(2);
    expect(w.tonnes).toBeCloseTo(3.15, 2);
    expect(w.hours).toBe(2);
    expect(w.longestStreak).toBe(2);
    expect(w.topFood?.name).toBe('Oats');
    expect(w.topExercise?.name).toBe('Back Squat');
    expect(w.favDay).toBe(1); // Mondays
  });
  it('season runs 1 Dec – 15 Jan', () => {
    expect(wrappedSeason('2026-12-01')).toBe(true);
    expect(wrappedSeason('2027-01-15')).toBe(true);
    expect(wrappedSeason('2027-01-16')).toBe(false);
    expect(wrappedSeason('2026-11-30')).toBe(false);
    expect(wrappedYear('2027-01-10')).toBe(2026);
    expect(wrappedYear('2026-12-10')).toBe(2026);
  });
});

describe('level rewards', () => {
  it('levels stop at 40 and take dedication', async () => {
    const { levelOf, levelCost } = await import('../../src/lib/game');
    expect(levelOf(1e9)).toMatchObject({ level: 40, max: true, progress: 1, title: 'Legend' });
    let xp = 0; for (let n = 1; n < 40; n++) xp += levelCost(n);
    expect(xp / 450).toBeGreaterThan(100); // an active user (~450 XP a week) needs 2+ years
    expect(levelOf(xp - 1).level).toBe(39);
  });
  it('frames and freezes follow the reward level', async () => {
    const { frameFor, bonusFreezes, bonusAi } = await import('../../src/lib/levels');
    expect(frameFor(0)).toBe('plain');
    expect([1, 5, 10, 15, 20, 25, 30, 39, 40].map(frameFor)).toEqual(['plain', 'bronze', 'silver', 'gold', 'steel', 'titanium', 'ember', 'ember', 'foil']);
    expect([0, 9, 10, 25, 35, 40].map((l) => bonusFreezes(l))).toEqual([0, 0, 1, 2, 3, 3]);
    expect(bonusAi(40)).toBe(20);
  });
  it('extra freezes only count with a reward level (an account)', () => {
    const days = Array.from({ length: 20 }, (_, i) => `2026-11-${String(i + 10).padStart(2, '0')}`).filter((d) => !['2026-11-14', '2026-11-18', '2026-11-22'].includes(d));
    const entries = days.map((d, i) => ({ id: 'e' + i, date: d, meal: 'lunch' as const, foodId: 'f', name: 'x', grams: 1, nutrients: {} }));
    vi.setSystemTime(new Date('2026-11-29T12:00:00'));
    const base = st({ entries });
    return import('../../src/lib/achievements').then(({ loggingStreak }) => {
      expect(loggingStreak(base).count).toBeLessThan(15); // 3 missed days, only 2 freezes
      expect(loggingStreak({ ...base, celebrated: { rewardLevel: 10 } }).count).toBe(17);
    });
  });
});
