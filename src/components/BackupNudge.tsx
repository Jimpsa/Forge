import { CloudUpload } from 'lucide-react';
import { mutate, useAppState } from '../lib/storage';
import { cloudAvailable, useAccount } from '../lib/cloud';
import { IS_ARTIFACT } from '../lib/env';
import { addDays, today } from '../lib/util';
import { tr } from '../i18n';

const MIN_DAYS = 3, SNOOZE_DAYS = 7, MAX_DISMISS = 3;

/** Ask once to open the account section when the user next visits Profile. */
export const requestOpenAccount = () => { try { sessionStorage.setItem('voimo.openAccount', '1'); } catch { /* ignore */ } };
export const consumeOpenAccount = () => { try { const v = sessionStorage.getItem('voimo.openAccount') === '1'; sessionStorage.removeItem('voimo.openAccount'); return v; } catch { return false; } };

/** Today: gentle "back up your progress" card. Shown only when it's useful and not too often. */
export function BackupNudge({ onBackup }: { onBackup: () => void }) {
  const s = useAppState();
  const { user, ready } = useAccount();
  if (IS_ARTIFACT || !cloudAvailable() || !ready || user) return null;
  const days = new Set([...s.entries.map((e) => e.date), ...s.sessions.map((x) => x.date)]).size;
  const n = s.nudges ?? {};
  if (days < MIN_DAYS || (n.backupDismissed ?? 0) >= MAX_DISMISS || (n.backupSnoozeUntil && n.backupSnoozeUntil > today())) return null;
  return (
    <div className="card" style={{ borderColor: 'color-mix(in srgb, var(--accent) 35%, transparent)' }}>
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="group-ico" style={{ marginTop: 2 }}><CloudUpload /></span>
        <div className="grow">
          <strong>{tr('Back up your progress')}</strong>
          <p className="small muted" style={{ marginTop: 2 }}>{tr('You’ve logged {v0} days. Create a free account so you never lose them, and use Voimo on other phones too.', { v0: days })}</p>
        </div>
      </div>
      <div className="grid2" style={{ marginTop: 12 }}>
        <button className="btn primary" onClick={() => { requestOpenAccount(); onBackup(); }}>{tr('Back up')}</button>
        <button className="btn ghost" onClick={() => mutate((st) => { st.nudges = { ...st.nudges, backupSnoozeUntil: addDays(today(), SNOOZE_DAYS), backupDismissed: (st.nudges?.backupDismissed ?? 0) + 1 }; })}>{tr('Not now')}</button>
      </div>
    </div>
  );
}
