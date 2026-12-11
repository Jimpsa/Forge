// Animated stick figures for the built-in exercises (exported by design/exercise-figures/3d/export-app.cjs).
// Each figure is a small gzip file in public/figures, loaded only when it is shown.
import { gunzipSync, strFromU8 } from 'fflate';
import { BUILTIN_EXERCISES } from '../data/exercises';

export type Figure = { vb: string; muscles: string[]; frames: string[] };
const V = 1; // bump when the figure files change (the service worker caches by URL)
const url = (f: string) => `${import.meta.env.BASE_URL}figures/${f}?v=${V}`;

async function load<T>(file: string): Promise<T> {
  const res = await fetch(url(file));
  if (!res.ok) throw new Error(`figure ${file}: ${res.status}`);
  const b = new Uint8Array(await res.arrayBuffer());
  // a server may already have unzipped it (Content-Encoding); gzip starts with 1f 8b
  return JSON.parse(b[0] === 0x1f && b[1] === 0x8b ? strFromU8(gunzipSync(b)) : strFromU8(b));
}

const figs = new Map<string, Promise<Figure | null>>();
export const loadFigure = (id: string) => {
  if (!figs.has(id)) figs.set(id, load<Figure>(`${id}.fig`).catch(() => { figs.delete(id); return null; }));
  return figs.get(id)!;
};

let thumbs: Promise<Record<string, [string, string]>> | null = null;
export const loadThumbs = () => (thumbs ??= load<Record<string, [string, string]>>('thumbs.fig').catch(() => { thumbs = null; return {} as Record<string, [string, string]>; }));

/** Built-in exercises have a figure; your own exercises don't. */
const BUILTIN = new Set(BUILTIN_EXERCISES.map((e) => e.id));
export const hasFigure = (id: string) => BUILTIN.has(id);

export const MUSCLE_NAMES: Record<string, string> = {
  abs: 'Abs', adductors: 'Adductors', back: 'Lats & upper back', biceps: 'Biceps', calves: 'Calves', chest: 'Chest',
  forearms: 'Forearms & grip', glutes: 'Glutes', hams: 'Hamstrings', lowback: 'Lower back', obliques: 'Obliques',
  quads: 'Quads', reardelts: 'Rear delts', shoulders: 'Shoulders', traps: 'Traps', triceps: 'Triceps',
};
