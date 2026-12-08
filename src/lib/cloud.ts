// Voimo accounts + cloud sync (optional). The app stays fully usable without an account.
//
// - Sign-in: a 6-digit code sent by email (no passwords, no redirect links, works in the Android app).
// - Storage: Supabase (Postgres, EU region), one row per user, protected by Row Level Security.
//   Schema and functions: supabase/schema.sql. Only the public anon/publishable key is used here.
// - Sync: every local change is uploaded (debounced). Saves carry a revision number; if another
//   device saved in between, we fetch, three-way merge (lib/merge.ts) and save again.
import type { AppState } from '../types';
import { applyCloudState, getState, onLocalChange, setSync } from './storage';
import { mergeStates } from './merge';
import { useSyncExternalStore } from 'react';

export interface CloudUser { id: string; email: string }
export class ConflictError extends Error { conflict = true; constructor() { super('conflict'); } }
const isConflict = (e: unknown) => e instanceof ConflictError || (e as { conflict?: boolean })?.conflict === true;

/** Everything the app needs from a cloud backend. Tests plug in an in-memory fake via window.__voimoBackend. */
export interface Backend {
  getUser(): Promise<CloudUser | null>;
  /** captchaToken: one-time bot-check token, required once captcha is switched on in Supabase. */
  sendCode(email: string, captchaToken?: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<CloudUser>;
  signOut(): Promise<void>;
  load(): Promise<{ data: AppState; rev: number } | null>;
  /** Save if the cloud is still at baseRev (0 = no row yet). Returns the new revision; throws ConflictError otherwise. */
  save(data: AppState, baseRev: number): Promise<number>;
  deleteAccount(): Promise<void>;
  /** AI features (Supabase Edge Function "ai"). Throws { code } on failure. */
  ai?(body: Record<string, unknown>): Promise<Record<string, unknown>>;
}

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function supabaseBackend(url: string, key: string): Backend {
  // Loaded on demand so the app starts just as fast for people without an account.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let clientP: Promise<any> | undefined;
  const client = () => (clientP ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'voimo.auth' } })));
  const user = (u: { id: string; email?: string } | null | undefined): CloudUser | null => (u ? { id: u.id, email: u.email ?? '' } : null);
  const fail = (e: { message?: string } | null) => { if (e) throw new Error(e.message || 'Request failed'); };
  return {
    async getUser() { const c = await client(); const { data } = await c.auth.getSession(); return user(data.session?.user); },
    async sendCode(email, captchaToken) { const c = await client(); const { error } = await c.auth.signInWithOtp({ email, options: { shouldCreateUser: true, captchaToken } }); fail(error); },
    async verifyCode(email, code) {
      const c = await client(); const { data, error } = await c.auth.verifyOtp({ email, token: code, type: 'email' }); fail(error);
      const u = user(data.user); if (!u) throw new Error('Sign-in failed'); return u;
    },
    async signOut() { const c = await client(); await c.auth.signOut({ scope: 'local' }); },
    async load() {
      const c = await client(); const { data, error } = await c.from('user_state').select('data, rev').maybeSingle(); fail(error);
      return data ? { data: data.data as AppState, rev: Number(data.rev) } : null;
    },
    async save(data, baseRev) {
      const c = await client(); const { data: rev, error } = await c.rpc('save_state', { p_data: data, p_base_rev: baseRev });
      if (error && /conflict/i.test(error.message)) throw new ConflictError();
      fail(error); return Number(rev);
    },
    async deleteAccount() { const c = await client(); const { error } = await c.rpc('delete_my_account'); fail(error); await c.auth.signOut({ scope: 'local' }); },
    async ai(body) {
      const c = await client();
      const { data, error } = await c.functions.invoke('ai', { body });
      if (error) {
        let code = 'server';
        try { code = (await error.context?.json())?.error ?? code; } catch { /* not JSON: network or server error */ }
        if (/fetch|network|Failed to send/i.test(String(error.message))) code = 'offline';
        throw { code };
      }
      return data as Record<string, unknown>;
    },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const injected = () => (typeof window !== 'undefined' ? (window as any).__voimoBackend as Backend | undefined : undefined);
let backend: Backend | null | undefined;
export const getBackend = (): Backend | null => (backend ??= injected() ?? (URL_ && KEY_ ? supabaseBackend(URL_, KEY_) : null));
/** Accounts are available in this build (Supabase configured, or a test backend injected). */
export const cloudAvailable = () => !!getBackend();
/** The AI features are switched on in this build (server deployed: VITE_AI_BACKEND=1), or a test backend provides them. */
export const aiAvailable = () => !!getBackend()?.ai && (import.meta.env.VITE_AI_BACKEND === '1' || !!injected()?.ai);
/** Calls an AI feature for the signed-in user. Throws { code }: not_signed_in, limit, busy, refused, unreadable, offline, server… */
export async function callAi<T = Record<string, unknown>>(kind: 'chat' | 'import' | 'fridge' | 'meal', payload: Record<string, unknown>): Promise<T> {
  const b = getBackend();
  if (!b?.ai || !aiAvailable()) throw { code: 'unavailable' };
  if (!account.user) throw { code: 'not_signed_in' };
  return (await b.ai({ kind, ...payload })) as T;
}

// ---------------- Account state for the UI ----------------

let account: { user: CloudUser | null; ready: boolean } = { user: null, ready: false };
const subs = new Set<() => void>();
const setAccount = (a: Partial<typeof account>) => { account = { ...account, ...a }; subs.forEach((f) => f()); };
export const currentUser = () => account.user;
export const useAccount = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => account);

// ---------------- Sync engine ----------------

const K = { base: 'voimo.sync.base', rev: 'voimo.sync.rev', user: 'voimo.sync.user', dirty: 'voimo.sync.dirty' };
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
const baseFor = (uid: string): { base?: AppState; rev: number } => {
  if (ls.get(K.user) !== uid) return { rev: 0 };
  try { return { base: JSON.parse(ls.get(K.base) ?? 'null') ?? undefined, rev: Number(ls.get(K.rev) ?? 0) }; } catch { return { rev: 0 }; }
};
const setBase = (uid: string, s: AppState, rev: number) => { ls.set(K.user, uid); ls.set(K.base, JSON.stringify(s)); ls.set(K.rev, String(rev)); };
const clearBase = () => { for (const k of Object.values(K)) ls.del(k); };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

let busy: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastPull = 0;
const offline = () => setSync('error', 'Offline — changes are saved on this device and will sync when you’re back online.');

/** Fetch the cloud copy, merge with this device, and upload the result if anything changed. */
async function syncNow(): Promise<void> {
  const b = getBackend(); const u = account.user;
  if (!b || !u) return;
  if (busy) { await busy; return; }
  busy = (async () => {
    setSync(account.ready ? 'saving' : 'loading');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const remote = await b.load();
        const { base } = baseFor(u.id);
        const local = getState();
        let next: AppState; let baseRev: number;
        if (!remote) { next = local; baseRev = 0; }
        else {
          next = mergeStates(base, local, remote.data);
          baseRev = remote.rev;
          if (same(next, remote.data)) { setBase(u.id, remote.data, remote.rev); if (!same(next, local)) applyCloudState(next); ls.del(K.dirty); break; }
        }
        if (!remote && !local.onboarded) break; // brand-new account and nothing to upload yet
        const newRev = await b.save(next, baseRev);
        setBase(u.id, next, newRev);
        if (!same(next, getState())) applyCloudState(next);
        ls.del(K.dirty);
        break;
      } catch (e) {
        if (isConflict(e)) continue; // someone saved in between: load, merge, try again
        offline(); return;
      }
    }
    lastPull = Date.now();
    setSync('cloud');
  })();
  try { await busy; } finally { busy = null; }
}

function schedule(ms = 1500) { clearTimeout(timer); timer = setTimeout(() => { void syncNow(); }, ms); }

let started = false;
/** Call once at startup. Restores the signed-in session and keeps this device in sync. */
export async function startCloud() {
  if (started || !getBackend()) { setAccount({ ready: true }); return; }
  started = true;
  onLocalChange(() => { if (account.user) { ls.set(K.dirty, '1'); schedule(); } });
  addEventListener('online', () => schedule(200));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastPull > 30000) schedule(200); });
  try {
    const user = await getBackend()!.getUser();
    setAccount({ user, ready: true });
    if (user) await syncNow();
  } catch { setAccount({ ready: true }); }
}

export async function sendCode(email: string, captchaToken?: string) { await getBackend()!.sendCode(email.trim().toLowerCase(), captchaToken); }

/** Finish sign-in. On a new device, the account's data is merged with whatever is on this phone. */
export async function verifyCode(email: string, code: string) {
  const user = await getBackend()!.verifyCode(email.trim().toLowerCase(), code.replace(/\s/g, ''));
  setAccount({ user });
  await syncNow();
  return user;
}

/** Sign out on this device. Data stays on the phone; the cloud copy stays in the account. */
export async function signOut() {
  await syncNow().catch(() => undefined);
  await getBackend()!.signOut();
  clearBase(); setAccount({ user: null }); setSync('local');
}

/** Permanently delete the account and its cloud copy. Data on this phone is kept. */
export async function deleteAccount() {
  await getBackend()!.deleteAccount();
  clearBase(); setAccount({ user: null }); setSync('local');
}

export const syncNowManually = () => syncNow();
