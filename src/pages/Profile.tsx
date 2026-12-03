import { trs } from '../i18n';
import { useRef, useState } from 'react';
import type { Profile as P } from '../types';
import { defaultState, exportJson, mutate, replaceState, useAppState, useSyncStatus } from '../lib/storage';
import { IS_ARTIFACT } from '../lib/env';
import { AppInfoCard } from '../components/AppInfo';
import { SettingsCard } from '../components/SettingsCard';
import { LegalCard } from '../components/Legal';
import { ACTIVITY_FACTORS, bmr, dailyTargets, tdee } from '../lib/nutrition';
import { fmt, today } from '../lib/util';
import { Group, NumField, Seg, Stat } from '../components/ui';
import { Cloud, Database, Palette, Ruler, ShieldCheck, Smartphone } from 'lucide-react';
import { AccountCard } from '../components/Account';
import { consumeOpenAccount } from '../components/BackupNudge';
import { LegalSheet } from '../components/Legal';
import { cloudAvailable, useAccount } from '../lib/cloud';
import { askConfirm, notify } from '../components/confirm';
import { tr } from '../i18n';

export function ProfileForm({ onboarding }: { onboarding?: boolean }) {
  const s = useAppState();
  const [p, setP] = useState<P>(s.profile);
  const set = <K extends keyof P>(k: K, v: P[K]) => setP((x) => ({ ...x, [k]: v }));
  const rest = dailyTargets(p, false), train = dailyTargets(p, true);
  const [saved, setSaved] = useState(false);

  const save = () => {
    mutate((st) => {
      st.profile = p;
      st.onboarded = true;
      if (!st.body.length) st.body.push({ date: today(), weightKg: p.weightKg });
    });
    setSaved(true); setTimeout(() => setSaved(false), 1500);
  };

  return (
    <>
      <div className="card stack">
        <h2>{tr("About you")}</h2>
        <label className="field"><span>{tr("Name")}</span><input value={p.name} onChange={(e) => set('name', e.target.value)} /></label>
        <Seg value={p.sex} onChange={(v) => set('sex', v)} options={[{ value: 'male', label: tr("Male") }, { value: 'female', label: tr("Female") }]} />
        <div className="grid3">
          <NumField required label={tr("Birth year")} value={p.birthYear} onChange={(v) => set('birthYear', v ?? 1990)} />
          <NumField required label={tr("Height")} suffix="cm" value={p.heightCm} onChange={(v) => set('heightCm', v ?? 0)} />
          <NumField required label={tr("Weight")} suffix="kg" value={p.weightKg} onChange={(v) => set('weightKg', v ?? 0)} step={0.1} />
        </div>
        {p.sex === 'female' && (
          <div className="stack" style={{ padding: 12, borderRadius: 12, background: 'var(--surface-2)' }}>
            <label className="row small" style={{ gap: 8 }}>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!p.cycle?.track} onChange={(e) => set('cycle', { contraception: 'none', typicalLength: 28, ...p.cycle, track: e.target.checked })} />
              {tr("Track my menstrual cycle (adjusts training advice to symptoms)")}
            </label>
            {p.cycle?.track && (
              <div className="grid2">
                <label className="field"><span>{tr("Contraception")}</span>
                  <select value={p.cycle.contraception} onChange={(e) => set('cycle', { ...p.cycle!, contraception: e.target.value as 'none' | 'hormonal' })}>
                    <option value="none">{tr("None / copper IUD")}</option>
                    <option value="hormonal">{tr("Hormonal (pill, implant, hormonal IUD…)")}</option>
                  </select>
                </label>
                <NumField required label={tr("Typical cycle length")} suffix="days" value={p.cycle.typicalLength} onChange={(v) => set('cycle', { ...p.cycle!, typicalLength: v ?? 28 })} />
              </div>
            )}
            <p className="tiny muted">{tr("Private to you. Cycle data is only used for your own training advice.")}</p>
          </div>
        )}
        <label className="field"><span>{tr("Daily activity outside of training")}</span>
          <select value={p.activity} onChange={(e) => set('activity', e.target.value as P['activity'])}>
            {Object.entries(ACTIVITY_FACTORS).map(([k, v]) => <option key={k} value={k}>{tr(v.label)}</option>)}
          </select>
        </label>
      </div>

      <div className="card stack">
        <h2>{tr("Goal")}</h2>
        <Seg value={p.goal} onChange={(v) => set('goal', v)} options={[{ value: 'cut', label: tr("Lose fat") }, { value: 'maintain', label: tr("Maintain") }, { value: 'bulk', label: tr("Build muscle") }]} />
        {p.goal !== 'maintain' && (
          <label className="field"><span>{tr("Rate:")}{' '}{p.rateKgPerWeek}{' '}{tr("kg / week")}</span>
            <input type="range" min={0.1} max={1} step={0.05} value={p.rateKgPerWeek} onChange={(e) => set('rateKgPerWeek', +e.target.value)} style={{ padding: 0 }} />
          </label>
        )}
        <details>
          <summary className="small muted" style={{ cursor: 'pointer' }}>{tr("Advanced targets")}</summary>
          <div className="grid2" style={{ marginTop: 10 }}>
            <NumField required label={tr("Protein")} suffix="g per kg" value={p.proteinPerKg} onChange={(v) => set('proteinPerKg', v ?? 2)} step={0.1} />
            <NumField required label={tr("Fat")} suffix="% of kcal" value={p.fatPct} onChange={(v) => set('fatPct', v ?? 27)} />
            <NumField required label={tr("Extra on training days")} suffix="kcal" value={p.trainingDayKcal} onChange={(v) => set('trainingDayKcal', v ?? 0)} step={50} />
            <NumField required label={tr("Water goal")} suffix="ml" value={p.waterGoalMl} onChange={(v) => set('waterGoalMl', v ?? 3000)} step={250} />
            <NumField label={tr("Max heart rate")} suffix="bpm" value={p.maxHr} onChange={(v) => set('maxHr', v)} />
            <NumField label={tr("Fixed calorie target")} suffix="kcal, optional" value={p.kcalOverride} onChange={(v) => set('kcalOverride', v)} step={50} />
          </div>
        </details>
      </div>

      <div className="card">
        <h2>{tr("Your daily targets")}</h2>
        <div className="grid2">
          <div className="stat"><div className="l">{tr("Rest day")}</div><div className="v">{fmt(rest.kcal)}{' '}{tr("kcal")}</div><div className="tiny muted">P {rest.protein} · C {rest.carbs} · F {rest.fat} g</div></div>
          <div className="stat"><div className="l">{tr("Training day")}</div><div className="v">{fmt(train.kcal)}{' '}{tr("kcal")}</div><div className="tiny muted">P {train.protein} · C {train.carbs} · F {train.fat} g</div></div>
        </div>
        {p.maintenanceKcal ? (
          <p className="tiny muted" style={{ marginTop: 8 }}>{tr("Using your")}{' '}<strong>{tr("measured maintenance")}</strong>{' '}{tr("of")}{' '}{fmt(p.maintenanceKcal)}{' '}{tr("kcal (from your intake + weight trend; formula says")}{' '}{fmt(tdee(p))}).{' '}
            <button className="btn sm ghost" onClick={() => set('maintenanceKcal', undefined)}>{tr("Use formula instead")}</button></p>
        ) : (
          <p className="tiny muted" style={{ marginTop: 8 }}>{tr("BMR")}{' '}{fmt(bmr(p))}{' '}{tr("kcal (Mifflin–St Jeor) · maintenance ≈")}{' '}{fmt(tdee(p))}{' '}{tr("kcal. Formulas are ±10% for most people — after 2–4 weeks of logging and weigh-ins, the Coach tab measures your real maintenance.")}</p>
        )}
        <button className="btn primary block" style={{ marginTop: 12 }} onClick={save}>{trs(onboarding ? tr("Get started") : saved ? tr("Saved ✓") : tr("Save profile"))}</button>
      </div>
    </>
  );
}

export function Profile() {
  const s = useAppState();
  const file = useRef<HTMLInputElement>(null);
  const sync = useSyncStatus();
  const account = useAccount();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [openAccount] = useState(consumeOpenAccount);
  const importFile = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      if (data.version !== 1 || !data.profile) throw new Error('bad file');
      if (await askConfirm(tr("Replace all current data with this backup?"), tr("Replace"))) replaceState(data);
    } catch { notify(tr("That file is not a valid Voimo backup.")); }
  };
  return (
    <div>
      <div className="hello" style={{ margin: '8px 0 20px' }}>
        <div className="avatar" aria-hidden="true">{(s.profile.name?.trim() || 'F')[0].toUpperCase()}</div>
        <div className="grow"><div className="name">{s.profile.name?.trim() || tr("Profile")}</div><div className="hi">{fmt(s.profile.weightKg, 1)} kg · {tr(s.profile.goal === 'cut' ? 'Lose fat' : s.profile.goal === 'bulk' ? 'Build muscle' : 'Maintain')}</div></div>
      </div>
      {!IS_ARTIFACT && cloudAvailable() && (
        <Group icon={<Cloud />} defaultOpen={openAccount} title="Account & backup" hint={account.user ? account.user.email : 'Back up your data and use Voimo on more phones'} solo>
          <AccountCard onDoc={() => setPrivacyOpen(true)} />
        </Group>
      )}
      <LegalSheet doc={privacyOpen ? 'privacy' : null} onClose={() => setPrivacyOpen(false)} />
      <Group icon={<Ruler />} title="Body & goals" hint="Height, weight, activity, goal and daily targets"><ProfileForm /></Group>
      <Group icon={<Database />} title="Your data" hint="Backup, import and delete" solo>
      <div className="card">
        <h2>{tr("Your data")}</h2>
        <div className="grid3" style={{ marginBottom: 12 }}>
          <Stat v={s.entries.length} l="food entries" />
          <Stat v={s.sessions.length} l="workouts" />
          <Stat v={s.body.length} l="weigh-ins" />
        </div>
        <p className="small muted">
          {trs(account.user ? tr("Saved on this phone and backed up to your Voimo account.")
            : IS_ARTIFACT && (sync.status === 'cloud' || sync.status === 'saving') ? tr("☁️ {v0} to your account, privately — only you can see it, on any device where you open this page.", { v0: sync.status === 'saving' ? 'Saving…' : 'Saved' })
            : sync.status === 'error' ? `⚠️ ${sync.message}` : tr("Your data is stored on this device only. Export a backup regularly, or to move to another phone."))}
        </p>
        <div className="grid2" style={{ marginTop: 10 }}>
          {!IS_ARTIFACT && <button className="btn" onClick={exportJson}>{tr("⬇ Export backup")}</button>}
          <button className="btn" onClick={() => file.current?.click()}>{tr("⬆ Import backup")}</button>
        </div>
        <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        <button className="btn danger block ghost" style={{ marginTop: 10 }} onClick={async () => (await askConfirm(tr("Delete ALL your data? This cannot be undone."), tr("Delete everything"))) && replaceState(defaultState())}>{tr("Delete all data")}</button>
      </div>
      </Group>
      <Group icon={<Palette />} title="Look & feel" hint="Language, theme, motion and sound" solo><SettingsCard /></Group>
      <Group icon={<ShieldCheck />} title="Privacy & legal" hint="Privacy policy, terms and consent" solo><LegalCard /></Group>
      <Group icon={<Smartphone />} title="App" hint="Version, updates and bug reports" solo><AppInfoCard /></Group>
    </div>
  );
}
