// Reads a workout written as plain text (e.g. copied from the phone's notes) into workouts.
// Rule-based and offline. Understands the common ways people write workouts:
//   "Bench press 3x8 80kg", "3 x 8-10", "3 sets of 8", "3 sarjaa 8 toistoa", "8/8/8", "@100", "rest 90s",
//   day headings ("Day 1 – Push", "Maanantai:", "Leg day"), bullets and numbering.
// Exercise names are matched in English, Finnish and Swedish, with common abbreviations and a fuzzy fallback.
// Nothing is saved directly: the result goes to a review screen where the user can fix anything.
import type { Exercise } from '../types';

export type Match = 'sure' | 'guess' | 'none';
export interface ImportedExercise {
  raw: string;          // the line as written
  name: string;         // the exercise name as written (cleaned)
  exerciseId?: string;  // matched exercise (sure or guess)
  match: Match;
  sets: number;
  reps: number;
  weight?: number;      // kg
  restSec: number;
  noSets?: boolean;     // the line had no sets/reps: defaults were used
}
export interface ImportedDay { name: string; exercises: ImportedExercise[] }
export interface ImportResult { days: ImportedDay[]; skipped: string[] }

// ---------- names ----------
const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const singular = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export const keyOf = (s: string) => strip(s.toLowerCase()).replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(singular).join(' ');

/** Common short forms and gym slang → exercise name (English names of the built-in exercises). */
const ALIASES: Record<string, string> = {
  // English
  bp: 'Bench Press', bench: 'Bench Press', 'flat bench': 'Bench Press', 'barbell bench': 'Bench Press',
  'incline bench': 'Incline Bench Press', 'incline press': 'Incline Bench Press',
  'db bench': 'Dumbbell Bench Press', 'db bench press': 'Dumbbell Bench Press', 'db press': 'Dumbbell Bench Press',
  'incline db press': 'Incline Dumbbell Press', 'incline db': 'Incline Dumbbell Press', 'incline dumbbell bench': 'Incline Dumbbell Press',
  ohp: 'Overhead Press', 'military press': 'Overhead Press', 'shoulder press': 'Overhead Press', press: 'Overhead Press', 'strict press': 'Overhead Press',
  'db shoulder press': 'Dumbbell Shoulder Press', 'seated db press': 'Dumbbell Shoulder Press', 'arnold press': 'Dumbbell Shoulder Press',
  'lateral raise': 'Lateral Raise', 'lat raise': 'Lateral Raise', 'side raise': 'Lateral Raise', 'side lateral': 'Lateral Raise', laterals: 'Lateral Raise',
  'rear delt': 'Rear Delt Fly', 'reverse fly': 'Rear Delt Fly', 'rear delt raise': 'Rear Delt Fly',
  'cable fly': 'Cable Fly', 'cable flye': 'Cable Fly', 'chest fly': 'Cable Fly', 'pec fly': 'Cable Fly', flye: 'Cable Fly',
  pushup: 'Push-Up', 'push up': 'Push-Up', 'press up': 'Push-Up', dip: 'Dips',
  dl: 'Deadlift', deadlift: 'Deadlift', 'conventional deadlift': 'Deadlift', 'trap bar': 'Trap Bar Deadlift', 'hex bar deadlift': 'Trap Bar Deadlift',
  rdl: 'Romanian Deadlift', sldl: 'Romanian Deadlift', 'stiff leg deadlift': 'Romanian Deadlift', 'db rdl': 'Dumbbell Romanian Deadlift',
  sumo: 'Sumo Deadlift',
  row: 'Barbell Row', 'bb row': 'Barbell Row', 'bent over row': 'Barbell Row', 'pendlay row': 'Barbell Row',
  'db row': 'Dumbbell Row', 'one arm row': 'Dumbbell Row', 'single arm row': 'Dumbbell Row',
  'cable row': 'Seated Cable Row', 'seated row': 'Seated Cable Row', 'low row': 'Seated Cable Row',
  pullup: 'Pull-Up', 'pull up': 'Pull-Up', 'wide grip pull up': 'Pull-Up', chinup: 'Chin-Up', 'chin up': 'Chin-Up', chin: 'Chin-Up',
  pulldown: 'Lat Pulldown', 'lat pull down': 'Lat Pulldown', 'lat pulldown': 'Lat Pulldown', lat: 'Lat Pulldown',
  shrug: 'Shrug', 'face pull': 'Face Pull',
  curl: 'Barbell Curl', 'bicep curl': 'Barbell Curl', 'biceps curl': 'Barbell Curl', 'bb curl': 'Barbell Curl', 'ez curl': 'Barbell Curl',
  'db curl': 'Dumbbell Curl', 'hammer curl': 'Hammer Curl', hammer: 'Hammer Curl',
  pushdown: 'Triceps Pushdown', 'tricep pushdown': 'Triceps Pushdown', 'rope pushdown': 'Triceps Pushdown', 'tricep extension': 'Overhead Triceps Extension',
  skullcrusher: 'Skull Crusher', 'skull crusher': 'Skull Crusher', 'overhead extension': 'Overhead Triceps Extension',
  squat: 'Back Squat', sq: 'Back Squat', 'back squat': 'Back Squat', 'high bar squat': 'Back Squat', 'low bar squat': 'Back Squat',
  'front squat': 'Front Squat', 'goblet squat': 'Goblet Squat', bss: 'Bulgarian Split Squat', bulgarian: 'Bulgarian Split Squat', 'bulgarian split squat': 'Bulgarian Split Squat',
  lunge: 'Walking Lunge', 'walking lunge': 'Walking Lunge', 'reverse lunge': 'Reverse Lunge', 'split squat': 'Split Squat', 'step up': 'Step-Up',
  'leg press': 'Leg Press', 'leg extension': 'Leg Extension', 'leg ext': 'Leg Extension', 'quad extension': 'Leg Extension',
  'leg curl': 'Leg Curl', 'hamstring curl': 'Leg Curl', 'lying leg curl': 'Leg Curl', 'seated leg curl': 'Leg Curl',
  'calf raise': 'Calf Raise', calve: 'Calf Raise', calf: 'Calf Raise', 'standing calf raise': 'Calf Raise', 'seated calf raise': 'Calf Raise',
  'hip thrust': 'Hip Thrust', 'glute bridge': 'Glute Bridge', 'good morning': 'Good Morning', 'back extension': '45° Back Extension', hyperextension: '45° Back Extension',
  'leg raise': 'Hanging Leg Raise', 'hanging leg raise': 'Hanging Leg Raise', crunch: 'Cable Crunch', 'cable crunch': 'Cable Crunch',
  plank: 'Plank (reps = seconds)', 'ab wheel': 'Ab Wheel Rollout', rollout: 'Ab Wheel Rollout', 'dead bug': 'Dead Bug',
  'kb swing': 'Kettlebell Swing', swing: 'Kettlebell Swing', 'kettlebell swing': 'Kettlebell Swing', 'farmer walk': 'Farmer’s Walk', 'farmer carry': 'Farmer’s Walk', 'farmers walk': 'Farmer’s Walk',
  'power clean': 'Power Clean', clean: 'Power Clean', 'abduction': 'Hip Abduction Machine', 'hip abduction': 'Hip Abduction Machine', kickback: 'Cable Kickback',
  // Finnish (gym slang; the full names come from the app's translations)
  penkki: 'Bench Press', penkkari: 'Bench Press', vinopenkki: 'Incline Bench Press', kyykky: 'Back Squat', takakyykky: 'Back Squat', etukyykky: 'Front Squat',
  mave: 'Deadlift', maastaveto: 'Deadlift', 'suorin jaloin maastaveto': 'Romanian Deadlift', leuka: 'Pull-Up', leuat: 'Pull-Up', leuanveto: 'Pull-Up',
  pysty: 'Overhead Press', pystypunnerrus: 'Overhead Press', soutu: 'Barbell Row', kulmasoutu: 'Barbell Row', alatalja: 'Seated Cable Row', ylatalja: 'Lat Pulldown',
  hauis: 'Barbell Curl', hauiskaanto: 'Barbell Curl', ojentaja: 'Triceps Pushdown', ojentajat: 'Triceps Pushdown', punnerru: 'Push-Up', punnerrus: 'Push-Up', dippi: 'Dips', dipit: 'Dips',
  vipunosto: 'Lateral Raise', vipunostot: 'Lateral Raise', askelkyykky: 'Walking Lunge', 'reiden ojennus': 'Leg Extension',
  'reiden koukistus': 'Leg Curl', pohje: 'Calf Raise', pohkeet: 'Calf Raise', lantionnosto: 'Hip Thrust', lankku: 'Plank (reps = seconds)', jalkaprassi: 'Leg Press',
  // Swedish
  bankpress: 'Bench Press', knaboj: 'Back Squat', marklyft: 'Deadlift', chins: 'Pull-Up', militarpress: 'Overhead Press', rodd: 'Barbell Row', 'bicepscurl': 'Barbell Curl',
};

interface Entry { key: string; id: string; len: number }
function buildIndex(exercises: Exercise[], translations: Record<string, string>[]) {
  const byName = new Map(exercises.map((e) => [e.name.toLowerCase(), e.id]));
  const entries: Entry[] = [];
  const add = (text: string, id: string) => { const key = keyOf(text); if (key) entries.push({ key, id, len: key.length }); };
  for (const e of exercises) {
    add(e.name, e.id);
    for (const t of translations) if (t[e.name]) add(t[e.name], e.id);
  }
  for (const [alias, name] of Object.entries(ALIASES)) {
    const id = byName.get(name.toLowerCase());
    if (id) add(alias, id);
  }
  return entries;
}

function bigrams(s: string) { const t = ` ${s} `; const out: string[] = []; for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2)); return out; }
function dice(a: string, b: string) {
  if (a === b) return 1;
  const A = bigrams(a), B = bigrams(b); const m = new Map<string, number>();
  for (const x of A) m.set(x, (m.get(x) ?? 0) + 1);
  let hit = 0; for (const x of B) { const c = m.get(x) ?? 0; if (c > 0) { hit++; m.set(x, c - 1); } }
  return (2 * hit) / (A.length + B.length);
}

export function matchExercise(name: string, entries: Entry[]): { id?: string; match: Match } {
  const k = keyOf(name);
  if (!k) return { match: 'none' };
  const exact = entries.find((e) => e.key === k);
  if (exact) return { id: exact.id, match: 'sure' };
  // Fuzzy first (typos, word order): a near-identical spelling beats a shorter name found inside.
  let best: Entry | undefined; let score = 0;
  for (const e of entries) { const d = dice(k, e.key); if (d > score) { score = d; best = e; } }
  if (best && score >= 0.82) return { id: best.id, match: 'sure' };
  // A known name inside a longer one ("barbell bench press paused" → Bench Press). Longest wins.
  const padded = ` ${k} `;
  const inside = entries.filter((e) => e.len >= 3 && padded.includes(` ${e.key} `)).sort((a, b) => b.len - a.len)[0];
  if (inside && inside.len >= k.length * 0.45) return { id: inside.id, match: 'sure' };
  if (inside) return { id: inside.id, match: 'guess' };
  if (best && score >= 0.55) return { id: best.id, match: 'guess' };
  return { match: 'none' };
}

// ---------- lines ----------
const NUM = '(\\d+(?:[.,]\\d+)?)';
const WEEKDAYS = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b|^(maanantai|tiistai|keskiviikko|torstai|perjantai|lauantai|sunnuntai|ma|ti|ke|to|pe|la|su)\b|^(mandag|måndag|tisdag|onsdag|torsdag|fredag|lördag|söndag)\b/i;
const DAYWORD = /^(day|päivä|paiva|pv|dag|workout|session|treeni|pass|week ?\d+ day)\s*\d+/i;
const restDefault = (reps: number) => (reps <= 6 ? 180 : reps >= 12 ? 60 : 90);
const num = (s: string) => Number(s.replace(',', '.'));

interface Parsed { name: string; sets?: number; reps?: number; weight?: number; restSec?: number; timeReps?: boolean }
export function parseLine(line: string): Parsed {
  let t = ` ${line} `;
  const out: Parsed = { name: '' };
  const take = (re: RegExp, f: (m: RegExpMatchArray) => void) => { const m = t.match(re); if (m) { f(m); t = t.replace(m[0], ' '); return true; } return false; };
  // rest: "rest 90s", "lepo 2 min", "vila 60 s", "(2 min rest)"
  take(new RegExp(`(?:rest|lepo|palautus|vila|pause|tauko)\\s*[:=]?\\s*${NUM}\\s*(min|minutes|minuuttia|m|s|sec|secs|seconds|sek|sekuntia)?\\b`, 'i'), (m) => {
    const v = num(m[1]); const u = (m[2] || '').toLowerCase(); out.restSec = Math.round(u.startsWith('m') || (!u && v <= 5) ? v * 60 : v);
  }) || take(new RegExp(`${NUM}\\s*(min|s|sec|sek)\\s*(?:rest|lepo|palautus|vila)\\b`, 'i'), (m) => { const v = num(m[1]); out.restSec = Math.round(m[2].toLowerCase().startsWith('m') ? v * 60 : v); });
  // weight: "80kg", "80 kg", "@ 100", "100 lbs"
  take(new RegExp(`${NUM}\\s*(kg|kgs|kilo|kiloa|kilos)\\b`, 'i'), (m) => { out.weight = num(m[1]); })
    || take(new RegExp(`${NUM}\\s*(lb|lbs|pounds)\\b`, 'i'), (m) => { out.weight = Math.round(num(m[1]) * 0.4536 * 2) / 2; })
    || take(new RegExp(`@\\s*${NUM}`), (m) => { out.weight = num(m[1]); });
  // sets × reps
  const setsReps =
    take(/(\d+)\s*[x×*]\s*(max|amrap|failure|fail|maks|maksimi|ff)\b/i, (m) => { out.sets = +m[1]; out.reps = 10; })
    || take(/(\d+)\s*[x×*]\s*(\d+)\s*(s|sec|secs|seconds|sek|sekuntia)\b/i, (m) => { out.sets = +m[1]; out.reps = +m[2]; out.timeReps = true; })
    || take(/(\d+)\s*[x×*]\s*(\d+)(?:\s*[-–]\s*(\d+))?/i, (m) => { out.sets = +m[1]; out.reps = +m[2]; })
    || take(/(\d+)\s*(?:sets?|sarja[a-z]*|set|sett?|serie[a-z]*)\s*(?:of|x|×|,|:|á|a)?\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:reps?|toisto[a-z]*|rep[a-z]*|times|krt|kertaa|repetitioner)?/i, (m) => { out.sets = +m[1]; out.reps = +m[2]; })
    || take(/(\d+)(?:\s*[-–]\s*\d+)?\s*(?:reps?|toisto[a-z]*)\s*[x×]\s*(\d+)\s*(?:sets?|sarja[a-z]*)/i, (m) => { out.reps = +m[1]; out.sets = +m[2]; })
    || take(/\b(\d{1,2})(?:\s*\/\s*\d{1,2}){1,9}\b/, (m) => { out.sets = m[0].split('/').length; out.reps = +m[1]; })
    || take(/\b(\d{1,2})(?:\s*,\s*\d{1,2}){2,9}\b/, (m) => { out.sets = m[0].split(',').length; out.reps = +m[1]; });
  if (!setsReps) take(/(\d+)\s*(?:reps?|toisto[a-z]*)\b/i, (m) => { out.reps = +m[1]; });
  out.name = t.replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[@:;=|]+/g, ' ').replace(/\s[-–—]\s/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[-–—,.]+|[-–—,.]+$/g, '').trim();
  return out;
}

/** Turns the AI reader's answer (from a photo or messy text) into the same result the text reader gives,
 *  matching each exercise name against the app's exercise list. */
export function fromAi(
  ai: { days: { name: string; exercises: { name: string; sets: number; reps: number; weight: number | null; note?: string }[] }[]; unreadable?: string },
  exercises: Exercise[], translations: Record<string, string>[] = [],
): ImportResult {
  const entries = buildIndex(exercises, translations);
  const days = ai.days.map((d) => ({
    name: d.name,
    exercises: d.exercises.filter((e) => e.name.trim()).map((e) => {
      const m = matchExercise(e.name, entries);
      const reps = Math.min(Math.max(Math.round(e.reps) || 10, 1), 300);
      return { raw: e.name + (e.note ? ` (${e.note})` : ''), name: e.name, exerciseId: m.id, match: m.match, sets: Math.min(Math.max(Math.round(e.sets) || 3, 1), 12), reps, weight: e.weight ?? undefined, restSec: restDefault(reps) };
    }),
  })).filter((d) => d.exercises.length);
  return { days, skipped: ai.unreadable ? [ai.unreadable] : [] };
}

const BULLET =/^\s*(?:[-*•–·>]+|\d{1,2}[.)]|[a-hA-H][.)])\s*/;

/** Parse pasted text into workouts. `exercises` = all exercises (built-in + custom); `translations` = fi/sv dictionaries. */
export function importWorkout(text: string, exercises: Exercise[], translations: Record<string, string>[] = []): ImportResult {
  const entries = buildIndex(exercises, translations);
  const days: ImportedDay[] = []; const skipped: string[] = [];
  let day: ImportedDay | undefined;
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\t/g, ' ').trim()).filter((l) => l && !/^[-=_*#~.]{3,}$/.test(l));
  for (const rawLine of lines) {
    const line = rawLine.replace(/^#+\s*/, '').replace(BULLET, '').trim();
    if (!line) continue;
    const p = parseLine(line);
    const hasNumbers = p.sets !== undefined || p.reps !== undefined;
    const looksLikeHeader = /:\s*$/.test(line) || DAYWORD.test(line) || WEEKDAYS.test(line) || /^#/.test(rawLine);
    if (!hasNumbers) {
      const m = looksLikeHeader ? { match: 'none' as Match, id: undefined } : matchExercise(p.name, entries);
      if (m.match === 'sure') {
        // An exercise without sets/reps ("Face pulls"): add it with defaults and ask the user to check.
        if (!day) { day = { name: '', exercises: [] }; days.push(day); }
        day.exercises.push({ raw: rawLine, name: p.name, exerciseId: m.id, match: 'guess', sets: 3, reps: 10, weight: p.weight, restSec: p.restSec ?? 90, noSets: true });
      } else if (looksLikeHeader || (p.name.split(' ').length <= 5 && !/\d/.test(p.name))) {
        day = { name: line.replace(/:\s*$/, '').trim(), exercises: [] }; days.push(day);
      } else skipped.push(rawLine);
      continue;
    }
    if (!p.name || !/[a-zåäö]/i.test(p.name)) { skipped.push(rawLine); continue; }
    const m = matchExercise(p.name, entries);
    if (!day) { day = { name: '', exercises: [] }; days.push(day); }
    const sets = Math.min(Math.max(p.sets ?? 3, 1), 12);
    const reps = Math.min(Math.max(p.reps ?? 10, 1), 300);
    day.exercises.push({ raw: rawLine, name: p.name, exerciseId: m.id, match: m.match, sets, reps, weight: p.weight, restSec: p.restSec ?? restDefault(reps) });
  }
  const kept = days.filter((d) => d.exercises.length > 0);
  // Headings without exercises (e.g. a title line) are not real workouts.
  for (const d of days) if (!d.exercises.length && d.name) skipped.unshift(d.name);
  return { days: kept, skipped: [...new Set(skipped)] };
}
