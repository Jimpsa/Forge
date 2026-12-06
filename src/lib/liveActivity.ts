// Shows the ongoing workout outside the app: the Dynamic Island and lock screen on iPhone (Live Activity),
// a live notification on Android. Mirrors the active workout whenever it changes; ends with the workout.
import { registerPlugin } from '@capacitor/core';
import { getState, onLocalChange } from './storage';
import { exerciseName, workoutName } from './training';
import { IS_NATIVE } from './app';
import { fmt } from './util';
import { tr, trs } from '../i18n';
import type { AppState } from '../types';

interface Payload {
  workoutName: string; startedAt: number; exercise: string; detail: string;
  restStartedAt?: number; restEndsAt?: number; restLabel: string; workoutLabel: string;
}
interface LiveActivityPlugin {
  update(p: Payload): Promise<void>;
  end(): Promise<void>;
}
const LiveActivity = registerPlugin<LiveActivityPlugin>('LiveActivity');

/** What to show for the current workout, or null when no workout is running. */
export function livePayload(s: AppState): Payload | null {
  const a = s.active;
  if (!a) return null;
  // The exercise being worked on: the first one with a set left to do (else the last one).
  const ex = a.exercises.find((e) => e.sets.some((x) => !x.done)) ?? a.exercises.at(-1);
  let exercise = workoutName(a), detail = '';
  if (ex) {
    exercise = trs(exerciseName(s, ex.exerciseId));
    const work = ex.sets.filter((x) => !x.warmup);
    const next = work.findIndex((x) => !x.done);
    const set = work[next >= 0 ? next : work.length - 1];
    const n = next >= 0 ? next + 1 : work.length;
    detail = set ? tr('Set {v0}/{v1}', { v0: n, v1: work.length }) + ' · ' + (set.weight ? `${fmt(set.weight, 1)} kg × ${set.reps}` : `× ${set.reps}`) : '';
  }
  const resting = a.restEndsAt && a.restEndsAt > Date.now();
  return {
    workoutName: workoutName(a), startedAt: a.startedAt, exercise, detail,
    ...(resting ? { restEndsAt: a.restEndsAt, restStartedAt: a.restEndsAt! - (a.restTotal ?? 60) * 1000 } : {}),
    restLabel: tr('Rest'), workoutLabel: tr('Workout'),
  };
}

let last = 'init'; // forces a first call, which also clears a notification left from an earlier run
function sync() {
  const p = livePayload(getState());
  const key = p ? JSON.stringify(p) : '';
  if (key === last) return;
  last = key;
  (p ? LiveActivity.update(p) : LiveActivity.end()).catch(() => { /* not supported on this phone */ });
}

export function startLiveActivity() {
  if (!IS_NATIVE) return;
  sync();
  onLocalChange(sync);
}
