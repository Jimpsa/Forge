// Three-way merge of app state for cloud sync.
//
// `base` is the state both devices last agreed on (what was last synced), `local` is this
// device, `remote` is what the cloud has now. For every piece of data:
//   - changed on one side only  -> take that side (including deletions)
//   - changed on both sides     -> keep this device's version (no silent loss of local edits)
// Lists are merged item by item (by id or date), so logging food on two phones keeps both.
import type { AppState } from '../types';

type Json = unknown;
const same = (a: Json, b: Json) => JSON.stringify(a) === JSON.stringify(b);

/** How each list is keyed. Anything not listed here is merged as a whole value. */
const KEYED: Record<string, (x: never) => string> = {
  foods: (x: { id: string }) => x.id,
  entries: (x: { id: string }) => x.id,
  exercises: (x: { id: string }) => x.id,
  templates: (x: { id: string }) => x.id,
  sessions: (x: { id: string }) => x.id,
  body: (x: { date: string }) => x.date,
  gut: (x: { date: string }) => x.date,
  chat: (x: { at: number; role: string }) => `${x.at}:${x.role}`,
  periodStarts: (x: string) => x,
  shopping: (x: { id: string }) => x.id,
};
const RECORDS = new Set(['water']);

function mergeValue(b: Json, l: Json, r: Json): Json {
  if (same(l, b)) return r;
  if (same(r, b)) return l;
  return l === undefined ? r : l; // both changed: prefer local, but never lose data to a local "missing"
}

function mergeKeyed<T>(b: T[] | undefined, l: T[] | undefined, r: T[] | undefined, key: (x: T) => string): T[] | undefined {
  if (l === undefined && r === undefined) return undefined;
  const mb = new Map((b ?? []).map((x) => [key(x), x]));
  const ml = new Map((l ?? []).map((x) => [key(x), x]));
  const mr = new Map((r ?? []).map((x) => [key(x), x]));
  const order = [...ml.keys(), ...[...mr.keys()].filter((k) => !ml.has(k))];
  const out: T[] = [];
  for (const k of order) {
    const v = mergeValue(mb.get(k), ml.get(k), mr.get(k)) as T | undefined;
    if (v !== undefined) out.push(v);
  }
  return out;
}

function mergeRecord(b: Record<string, Json> | undefined, l: Record<string, Json> | undefined, r: Record<string, Json> | undefined) {
  if (l === undefined && r === undefined) return undefined;
  const out: Record<string, Json> = {};
  for (const k of new Set([...Object.keys(l ?? {}), ...Object.keys(r ?? {})])) {
    const v = mergeValue(b?.[k], l?.[k], r?.[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/** Merge three versions of the state. Pass base = undefined when the two have never synced. */
export function mergeStates(base: AppState | undefined, local: AppState, remote: AppState): AppState {
  const b = (base ?? {}) as unknown as Record<string, Json>;
  const l = local as unknown as Record<string, Json>;
  const r = remote as unknown as Record<string, Json>;
  const out: Record<string, Json> = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    let v: Json;
    if (KEYED[k]) v = mergeKeyed(b[k] as never[], l[k] as never[], r[k] as never[], KEYED[k]);
    else if (RECORDS.has(k)) v = mergeRecord(b[k] as never, l[k] as never, r[k] as never);
    else v = mergeValue(b[k], l[k], r[k]);
    if (v !== undefined) out[k] = v;
  }
  // Never let a merge turn a set-up account back into the welcome screen.
  if (local.onboarded || remote.onboarded) out.onboarded = true;
  return out as unknown as AppState;
}
