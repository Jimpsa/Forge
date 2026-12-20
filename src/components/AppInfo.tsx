import { VoimoLogo } from './Brand';
import { trs } from '../i18n';
import { useRef, useState } from 'react';
import { mutate, useAppState } from '../lib/storage';
import { labsOn } from '../lib/settings';
import { notify } from './confirm';
import { APP_BUILD, APP_VERSION, IS_NATIVE, OTA, PLATFORM, RELEASES_URL } from '../lib/app';
import { applyUpdateNow, checkForUpdate, useUpdateState } from '../lib/updates';
import { BugReport } from './BugReport';
import { tr } from '../i18n';

export function AppInfoCard() {
  const u = useUpdateState();
  const [bug, setBug] = useState(false);
  const labs = labsOn(useAppState());
  // Tap the version line 7 times to switch the early features (Gut, Reset) on or off.
  const taps = useRef<number[]>([]);
  const tapVersion = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length < 7) return;
    taps.current = [];
    mutate((st) => { st.settings = { ...st.settings, labs: !labs } as typeof st.settings; });
    notify(labs ? tr('Early features are off.') : tr('Early features are on: Gut and Reset are in the Coach tab.'));
  };
  const status =
    u.status === 'checking' ? 'Checking…' : u.status === 'latest' ? 'You have the latest version ✓' : u.status === 'downloading' ? `Downloading ${u.version}…`
      : u.status === 'ready' ? `Version ${u.version} is ready` : u.status === 'native-required' ? `Version ${u.version} needs a new app install` : u.status === 'error' ? `Couldn’t check: ${u.message}` : '';
  return (
    <div className="card">
      <h2>{tr("App")}</h2>
      <div className="row" style={{ gap: 12, marginBottom: 6 }}><VoimoLogo size={36} /></div>
      <p className="small muted" onClick={tapVersion} style={{ userSelect: 'none' }}>{tr("Voimo")}{' '}{trs(APP_VERSION)}{' '}{tr("· build")}{' '}{APP_BUILD} · {trs(PLATFORM)}{labs ? ' · labs' : ''}</p>
      {IS_NATIVE && !OTA && <p className="small muted" style={{ marginTop: 10 }}>{tr("Updates come through the App Store.")}</p>}
      {OTA && (
        <div className="row" style={{ marginTop: 10 }}>
          <span className="small grow">{trs(status)}</span>
          {u.status === 'native-required' ? <a className="btn sm primary" href={RELEASES_URL} target="_blank" rel="noreferrer">{tr("Download")}</a> : u.status === 'ready'
            ? <button className="btn sm primary" onClick={applyUpdateNow}>{tr("Restart & update")}</button>
            : <button className="btn sm" disabled={u.status === 'checking' || u.status === 'downloading'} onClick={() => checkForUpdate()}>{tr("Check for updates")}</button>}
        </div>
      )}
      <button className="btn block" style={{ marginTop: 10 }} onClick={() => setBug(true)}>{tr("🐞 Report a bug")}</button>
      <BugReport open={bug} onClose={() => setBug(false)} />
    </div>
  );
}

export function UpdateBanner() {
  const u = useUpdateState();
  if (u.status === 'native-required') return (
    <div className="card flat row small" style={{ borderColor: 'var(--warn)' }}>
      <span className="grow">{tr("Version")}{' '}{trs(u.version)}{' '}{tr("needs a new app install (your data is kept).")}</span>
      <a className="btn sm primary" href={RELEASES_URL} target="_blank" rel="noreferrer">{tr("Download")}</a>
    </div>
  );
  if (u.status !== 'ready') return null;
  return (
    <div className="card flat row small" style={{ borderColor: 'var(--accent)' }}>
      <span className="grow">{tr("✨ Update")}{' '}{trs(u.version)}{' '}{tr("ready")}{trs(u.notes ? ` — ${u.notes}` : '')}{tr(". It installs next time you open the app.")}</span>
      <button className="btn sm primary" onClick={applyUpdateNow}>{tr("Restart now")}</button>
    </div>
  );
}
