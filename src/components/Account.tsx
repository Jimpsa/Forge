import { useEffect, useState } from 'react';
import { deleteAccount, sendCode, signOut, syncNowManually, useAccount, verifyCode } from '../lib/cloud';
import { mutate, useAppState, useSyncStatus } from '../lib/storage';
import { today } from '../lib/util';
import { askConfirm, notify } from './confirm';
import { tr, trs } from '../i18n';
import { useCaptcha } from './Captcha';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Turn backend errors into short, friendly messages. */
function friendly(e: unknown) {
  const m = String((e as Error)?.message ?? e ?? '').toLowerCase();
  if (/expired|invalid|otp|token/.test(m)) return tr('That code is wrong or has expired. Check it, or send a new code.');
  if (/captcha/.test(m)) return tr('The security check failed. Please try again.');
  if (/rate|too many|security purposes|seconds/.test(m)) return tr('Too many attempts. Please wait a minute and try again.');
  if (/fetch|network|failed to|timeout|offline/.test(m)) return tr('No connection. Check your internet and try again.');
  return tr('Something went wrong. Please try again.');
}

/** Profile → Account & backup. Optional: the app works fully without signing in. */
export function AccountCard({ onDoc }: { onDoc?: () => void }) {
  const { user, ready } = useAccount();
  const sync = useSyncStatus();
  const s = useAppState();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [agree, setAgree] = useState(!!s.consent?.cloud);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const captcha = useCaptcha();
  // After signing out or deleting the account, start the sign-in form from the beginning.
  useEffect(() => { if (!user) { setStep('email'); setCode(''); } }, [user]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(friendly(e)); } finally { setBusy(false); }
  };

  if (!ready) return <div className="card"><p className="small muted">{tr('Checking your account…')}</p></div>;

  if (user) {
    const status = sync.status === 'saving' || sync.status === 'loading' ? tr('Syncing…') : sync.status === 'error' ? trs(sync.message) : tr('Backed up ✓');
    return (
      <div className="card">
        <p className="small muted">{tr('Signed in as')}</p>
        <p style={{ fontWeight: 700, margin: '2px 0 8px', wordBreak: 'break-all' }}>{user.email}</p>
        <p className="small">{status}</p>
        <p className="tiny muted" style={{ marginTop: 6 }}>{tr('Your data is stored on this phone and backed up privately to your account on servers in the EU. Sign in on another phone to get the same data there.')}</p>
        <div className="grid2" style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy} onClick={() => run(syncNowManually)}>{tr('Sync now')}</button>
          <button className="btn" disabled={busy} onClick={() => run(async () => { await signOut(); notify(tr('Signed out. Your data stays on this phone.')); })}>{tr('Sign out')}</button>
        </div>
        <button className="btn danger block ghost" style={{ marginTop: 8 }} disabled={busy} onClick={async () => {
          if (await askConfirm(tr('Delete your Voimo account and its cloud backup permanently? Data on this phone is kept.'), tr('Delete account'))) {
            await run(async () => { await deleteAccount(); notify(tr('Your account and cloud backup were deleted.')); });
          }
        }}>{tr('Delete account')}</button>
        {err && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</p>}
      </div>
    );
  }

  return (
    <div className="card">
      <p className="small">{tr('Create a free account to back up your data and use Voimo on more than one phone. Optional — everything works without it.')}</p>
      {step === 'email' ? (
        <div className="stack" style={{ marginTop: 12 }}>
          <label className="field"><span>{tr('Email')}</span>
            <input type="email" inputMode="email" autoComplete="email" placeholder={tr('you@example.com')} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="row small" style={{ gap: 10, alignItems: 'flex-start' }}>
            <input type="checkbox" style={{ width: 'auto', marginTop: 3 }} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>{tr('I agree that my Voimo data, including health data, is backed up to my account on servers in the EU, as described in the')}{' '}
              {onDoc ? <button type="button" className="btn-link" onClick={onDoc}>{tr('Privacy policy')}</button> : tr('Privacy policy')}.</span>
          </label>
          <button className="btn primary block" disabled={busy || !agree || !EMAIL.test(email.trim()) || !captcha.ready} onClick={() => run(async () => {
            try { await sendCode(email, captcha.token); } finally { captcha.reset(); }
            mutate((st) => { if (st.consent) st.consent.cloud = today(); });
            setStep('code'); setCode('');
          })}>{busy ? tr('Sending…') : tr('Send sign-in code')}</button>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 12 }}>
          <p className="small">{tr('We sent a 6-digit code to {v0}. It may take a minute — check spam too.', { v0: email.trim() })}</p>
          <label className="field"><span>{tr('Code')}</span>
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
              style={{ fontSize: '1.3rem', letterSpacing: '.3em', textAlign: 'center' }} />
          </label>
          <button className="btn primary block" disabled={busy || code.length < 6} onClick={() => run(async () => {
            await verifyCode(email, code);
            notify(tr('Signed in. Your data is now backed up.'));
          })}>{busy ? tr('Signing in…') : tr('Sign in')}</button>
          <div className="grid2">
            <button className="btn sm" disabled={busy || !captcha.ready} onClick={() => run(async () => { try { await sendCode(email, captcha.token); } finally { captcha.reset(); } })}>{tr('Send a new code')}</button>
            <button className="btn sm ghost" disabled={busy} onClick={() => { setStep('email'); setErr(''); }}>{tr('Use another email')}</button>
          </div>
        </div>
      )}
      <div style={{ marginTop: 8 }}>{captcha.view}</div>
      {err && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</p>}
    </div>
  );
}
