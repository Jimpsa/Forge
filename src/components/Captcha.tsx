// Bot check for sign-in (Cloudflare Turnstile). Stops scripts from mass-creating accounts or
// spamming sign-in emails. Usually invisible: people only see a checkbox if Cloudflare is unsure.
// Off unless VITE_TURNSTILE_SITE_KEY is set (the site key is public; the secret lives in Supabase).
import { useCallback, useEffect, useRef, useState } from 'react';
import { tr } from '../i18n';

/* eslint-disable @typescript-eslint/no-explicit-any */
const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? '';
// Tests plug in a fake backend that needs no bot check.
export const captchaEnabled = () => !!SITE_KEY && !(window as any).__voimoBackend;

let scriptP: Promise<any> | undefined;
function loadTurnstile(): Promise<any> {
  scriptP ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => ((window as any).turnstile ? resolve((window as any).turnstile) : reject(new Error('turnstile missing')));
    s.onerror = () => { scriptP = undefined; reject(new Error('load failed')); };
    document.head.appendChild(s);
  });
  return scriptP;
}

/** Renders the (usually invisible) check and hands out a fresh single-use token for each request. */
export function useCaptcha() {
  const enabled = captchaEnabled();
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let gone = false;
    loadTurnstile().then((ts) => {
      if (gone || !box.current) return;
      widget.current = ts.render(box.current, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        theme: 'auto',
        callback: (t: string) => { setToken(t); setFailed(false); },
        'expired-callback': () => setToken(''),
        'error-callback': () => { setToken(''); setFailed(true); },
      });
    }).catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      const ts = (window as any).turnstile;
      if (ts && widget.current) { try { ts.remove(widget.current); } catch { /* already gone */ } }
      widget.current = null;
    };
  }, [enabled]);

  /** Tokens work once: call after every request that used one. */
  const reset = useCallback(() => {
    setToken('');
    const ts = (window as any).turnstile;
    if (ts && widget.current) ts.reset(widget.current);
  }, []);

  const view = enabled ? (
    <div>
      <div ref={box} />
      {failed ? <p className="tiny" style={{ color: 'var(--danger)', marginTop: 4 }}>{tr('The security check could not load. Check your internet and try again.')}</p>
        : !token ? <p className="tiny muted" style={{ marginTop: 4 }}>{tr('Running a quick security check…')}</p> : null}
    </div>
  ) : null;

  return { view, ready: !enabled || !!token, token: enabled ? token : undefined, reset };
}
