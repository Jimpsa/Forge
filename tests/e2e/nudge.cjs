// Backup prompt on Today: when it shows, "Not now" snooze, "Back up" opens the account section.
// Usage: node tests/e2e/nudge.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-hist.json', 'utf8'));
const FAKE = () => { window.__voimoBackend = {
  async getUser() { const e = localStorage.getItem('fake.session'); return e ? { id: 'u', email: e } : null; },
  async sendCode() {}, async verifyCode(e) { return { id: 'u', email: e }; }, async signOut() {},
  async load() { return null; }, async save() { return 1; }, async deleteAccount() {},
}; };
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
const TITLE = 'Back up your progress';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (state, extra) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(FAKE);
    await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify({ ...state, settings: { ...state.settings, lang: 'en' } }));
    if (extra) await ctx.addInitScript(extra);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(700);
    return p;
  };
  try {
    let p = await open(seed);
    check('shown after 3+ logged days', (await p.getByText(TITLE).count()) === 1);
    await p.getByRole('button', { name: 'Not now' }).click(); await p.waitForTimeout(300);
    check('hidden after Not now', (await p.getByText(TITLE).count()) === 0);
    await p.reload(); await p.waitForTimeout(700);
    check('still hidden after restart', (await p.getByText(TITLE).count()) === 0);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).nudges);
    check('snooze saved (7 days, count 1)', st && st.backupDismissed === 1 && !!st.backupSnoozeUntil);

    p = await open(seed);
    await p.getByRole('button', { name: 'Back up', exact: true }).click(); await p.waitForTimeout(500);
    check('Back up opens Profile with the account section open', (await p.locator('details.group').first().evaluate((d) => d.open)) && (await p.locator('input[type=email]').count()) === 1);

    p = await open(seed, () => localStorage.setItem('fake.session', 'me@example.com'));
    check('not shown when signed in', (await p.getByText(TITLE).count()) === 0);

    const few = { ...seed, entries: seed.entries.filter((e) => e.date === seed.entries[0].date), sessions: [] };
    p = await open(few);
    check('not shown with fewer than 3 days', (await p.getByText(TITLE).count()) === 0);

    p = await open({ ...seed, nudges: { backupDismissed: 3 } });
    check('stops after 3 dismissals', (await p.getByText(TITLE).count()) === 0);
  } catch (e) { console.log('FAIL', e.message.split('\n')[0]); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) process.exitCode = 1;
  await b.close();
})();
