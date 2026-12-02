import { describe, expect, it } from 'vitest';
import { mergeStates } from '../../src/lib/merge';
import type { AppState, FoodEntry } from '../../src/types';

const entry = (id: string, grams = 100): FoodEntry => ({ id, date: '2026-11-30', meal: 'lunch', foodId: 'f', name: 'Rice', grams, nutrients: { kcal: grams } });
const st = (over: Partial<AppState> = {}): AppState => ({
  version: 1, onboarded: true,
  profile: { name: 'A', sex: 'male', birthYear: 1990, heightCm: 180, weightKg: 80, activity: 'moderate', goal: 'maintain', rateKgPerWeek: 0.5, proteinPerKg: 2, fatPct: 27, trainingDayKcal: 200, waterGoalMl: 3000 },
  foods: [], entries: [], water: {}, exercises: [], templates: [], sessions: [], body: [],
  ...over,
});

describe('mergeStates', () => {
  it('keeps food logged on both devices', () => {
    const base = st({ entries: [entry('a')] });
    const local = st({ entries: [entry('a'), entry('b')] });
    const remote = st({ entries: [entry('a'), entry('c')] });
    expect(mergeStates(base, local, remote).entries.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('applies a deletion made on one device', () => {
    const base = st({ entries: [entry('a'), entry('b')] });
    expect(mergeStates(base, st({ entries: [entry('a')] }), base).entries.map((e) => e.id)).toEqual(['a']);
    expect(mergeStates(base, base, st({ entries: [entry('b')] })).entries.map((e) => e.id)).toEqual(['b']);
  });

  it('takes an edit made on the other device', () => {
    const base = st({ entries: [entry('a', 100)] });
    const remote = st({ entries: [entry('a', 250)] });
    expect(mergeStates(base, base, remote).entries[0].grams).toBe(250);
  });

  it('prefers this device when both edited the same item', () => {
    const base = st({ entries: [entry('a', 100)] });
    expect(mergeStates(base, st({ entries: [entry('a', 150)] }), st({ entries: [entry('a', 250)] })).entries[0].grams).toBe(150);
  });

  it('keeps an item edited remotely even if deleted locally (no data loss)', () => {
    const base = st({ entries: [entry('a', 100)] });
    expect(mergeStates(base, st({ entries: [] }), st({ entries: [entry('a', 250)] })).entries[0].grams).toBe(250);
  });

  it('merges profile changes field-wise at the top level', () => {
    const base = st();
    const remote = st({ profile: { ...base.profile, weightKg: 78 } });
    expect(mergeStates(base, base, remote).profile.weightKg).toBe(78);
    const local = st({ profile: { ...base.profile, weightKg: 79 } });
    expect(mergeStates(base, local, remote).profile.weightKg).toBe(79);
  });

  it('merges water per day and weigh-ins per date', () => {
    const base = st({ water: { '2026-11-29': 1000 }, body: [{ date: '2026-11-29', weightKg: 80 }] });
    const local = st({ water: { '2026-11-29': 1000, '2026-11-30': 500 }, body: [{ date: '2026-11-29', weightKg: 80 }, { date: '2026-11-30', weightKg: 79.8 }] });
    const remote = st({ water: { '2026-11-29': 1500 }, body: [{ date: '2026-11-29', weightKg: 80 }] });
    const m = mergeStates(base, local, remote);
    expect(m.water).toEqual({ '2026-11-29': 1500, '2026-11-30': 500 });
    expect(m.body.map((b) => b.date)).toEqual(['2026-11-29', '2026-11-30']);
  });

  it('first sign-in with no shared history unions both sides', () => {
    const local = st({ entries: [entry('a')], sessions: [] });
    const remote = st({ entries: [entry('b')], onboarded: true });
    const m = mergeStates(undefined, { ...local, onboarded: false }, remote);
    expect(m.entries.map((e) => e.id).sort()).toEqual(['a', 'b']);
    expect(m.onboarded).toBe(true);
  });

  it('keeps optional sections that only one side has', () => {
    const base = st();
    const remote = st({ periodStarts: ['2026-11-01'], gut: [{ date: '2026-11-30', bloating: 1, pain: 0, reflux: 0 }] });
    const m = mergeStates(base, base, remote);
    expect(m.periodStarts).toEqual(['2026-11-01']);
    expect(m.gut?.length).toBe(1);
  });
});
