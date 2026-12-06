import { describe, expect, it } from 'vitest';
import { importWorkout, parseLine } from '../../src/lib/importWorkout';
import { BUILTIN_EXERCISES } from '../../src/data/exercises';
import fi from '../../src/i18n/fi.json';
import sv from '../../src/i18n/sv.json';

const run = (text: string) => importWorkout(text, BUILTIN_EXERCISES, [fi as Record<string, string>, sv as Record<string, string>]);
const nameOf = (id?: string) => BUILTIN_EXERCISES.find((e) => e.id === id)?.name;
const summary = (text: string) => run(text).days.map((d) => ({ day: d.name, ex: d.exercises.map((e) => `${nameOf(e.exerciseId) ?? '?' + e.name} ${e.sets}x${e.reps}${e.weight ? ' ' + e.weight + 'kg' : ''} ${e.match}`) }));

describe('parseLine', () => {
  it('reads the usual formats', () => {
    expect(parseLine('Bench press 3x8 80kg')).toMatchObject({ name: 'Bench press', sets: 3, reps: 8, weight: 80 });
    expect(parseLine('Squat 4 x 6-8 @ 100')).toMatchObject({ name: 'Squat', sets: 4, reps: 6, weight: 100 });
    expect(parseLine('Lat pulldown 3 sets of 10-12 reps')).toMatchObject({ name: 'Lat pulldown', sets: 3, reps: 10 });
    expect(parseLine('Penkkipunnerrus 3 sarjaa 8 toistoa')).toMatchObject({ name: 'Penkkipunnerrus', sets: 3, reps: 8 });
    expect(parseLine('Deadlift 5/5/5 140kg')).toMatchObject({ name: 'Deadlift', sets: 3, reps: 5, weight: 140 });
    expect(parseLine('Pull-ups 3x max')).toMatchObject({ name: 'Pull-ups', sets: 3, reps: 10 });
    expect(parseLine('Plank 3x60s')).toMatchObject({ name: 'Plank', sets: 3, reps: 60 });
    expect(parseLine('RDL - 3×10, rest 90s')).toMatchObject({ name: 'RDL', sets: 3, reps: 10, restSec: 90 });
    expect(parseLine('Leg press 3x12 lepo 2 min')).toMatchObject({ sets: 3, reps: 12, restSec: 120 });
    expect(parseLine('Curl 8 reps x 3 sets')).toMatchObject({ name: 'Curl', sets: 3, reps: 8 });
  });
});

describe('importWorkout', () => {
  it('splits days and matches English names and abbreviations', () => {
    const r = summary(`Day 1 - Push
1. Bench press 4x6 80kg
2. OHP 3x8
3. Incline DB press 3x10
- Lateral raises 3x15
- Tricep pushdown 3x12

Day 2 - Pull:
Deadlift 3x5
Pull ups 4x8
BB row 3x8
Face pulls 3x15
Hammer curls 3x12`);
    expect(r).toEqual([
      { day: 'Day 1 - Push', ex: ['Bench Press 4x6 80kg sure', 'Overhead Press 3x8 sure', 'Incline Dumbbell Press 3x10 sure', 'Lateral Raise 3x15 sure', 'Triceps Pushdown 3x12 sure'] },
      { day: 'Day 2 - Pull', ex: ['Deadlift 3x5 sure', 'Pull-Up 4x8 sure', 'Barbell Row 3x8 sure', 'Face Pull 3x15 sure', 'Hammer Curl 3x12 sure'] },
    ]);
  });

  it('reads Finnish notes', () => {
    const r = summary(`Maanantai:
Penkki 3x8 70kg
Kyykky 4x6
Mave 3x5
Leuat 3x max
Vipunostot 3x15`);
    expect(r[0].day).toBe('Maanantai');
    expect(r[0].ex).toEqual(['Bench Press 3x8 70kg sure', 'Back Squat 4x6 sure', 'Deadlift 3x5 sure', 'Pull-Up 3x10 sure', 'Lateral Raise 3x15 sure']);
  });

  it('handles short headings, typos and unknown exercises', () => {
    const r = run(`Legs
Back squat 4x6
Romainan deadlift 3x8
Bulgarian split squats 3x10
Sissy squat machine 3x15
Calf raises 4x12`);
    expect(r.days).toHaveLength(1);
    expect(r.days[0].name).toBe('Legs');
    const ex = r.days[0].exercises;
    expect(nameOf(ex[0].exerciseId)).toBe('Back Squat');
    expect(nameOf(ex[1].exerciseId)).toBe('Romanian Deadlift'); // typo
    expect(nameOf(ex[2].exerciseId)).toBe('Bulgarian Split Squat');
    expect(ex[3].match).not.toBe('sure'); // not in the list: user decides
    expect(nameOf(ex[4].exerciseId)).toBe('Calf Raise');
  });

  it('puts exercises without a heading in one workout and skips noise', () => {
    const r = run(`My gym plan!!
Bench 5x5
Rows 5x5
Squats 5x5
remember to stretch after 10 min`);
    expect(r.days).toHaveLength(1);
    expect(r.days[0].exercises.map((e) => nameOf(e.exerciseId))).toEqual(['Bench Press', 'Barbell Row', 'Back Squat']);
  });
});
