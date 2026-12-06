import { describe, expect, it, vi } from 'vitest';
vi.mock('@capacitor/core', () => ({ registerPlugin: () => ({}), Capacitor: { isNativePlatform: () => false, getPlatform: () => 'web' } }));
import { livePayload } from '../../src/lib/liveActivity';
import { defaultState } from '../../src/lib/storage';

const base = () => {
  const s = defaultState();
  s.active = { name: 'Push', startedAt: 1000, cardio: [], restSec: 120, exercises: [
    { exerciseId: 'x-bench-press', sets: [{ reps: 6, weight: 80, done: true }, { reps: 6, weight: 80, done: false }, { reps: 6, weight: 80, done: false }] },
    { exerciseId: 'x-overhead-press', sets: [{ reps: 8, weight: 40, done: false }] },
  ] };
  return s;
};

describe('livePayload', () => {
  it('is empty without a workout', () => { expect(livePayload(defaultState())).toBeNull(); });
  it('shows the next set of the current exercise', () => {
    expect(livePayload(base())).toMatchObject({ workoutName: 'Push', exercise: 'Bench Press', detail: 'Set 2/3 · 80 kg × 6', startedAt: 1000 });
  });
  it('moves on when an exercise is done and adds the rest timer', () => {
    const s = base(); s.active!.exercises[0].sets.forEach((x) => { x.done = true; });
    const end = Date.now() + 90000; s.active!.restEndsAt = end; s.active!.restTotal = 120;
    const p = livePayload(s)!;
    expect(p.exercise).toBe('Overhead Press');
    expect(p.detail).toBe('Set 1/1 · 40 kg × 8');
    expect(p.restEndsAt).toBe(end); expect(p.restStartedAt).toBe(end - 120000);
  });
  it('skips warm-ups in the set count', () => {
    const s = base(); s.active!.exercises[0].sets.unshift({ reps: 10, weight: 40, done: true, warmup: true });
    expect(livePayload(s)!.detail).toBe('Set 2/3 · 80 kg × 6');
  });
});
