const { chromium } = require('playwright');
const fs = require('fs');
const SP = process.argv[2];
const seed = JSON.parse(fs.readFileSync(SP + '/seed-cut.json', 'utf8'));
// make "today" partially logged + water so rings show progress
const d = new Date(); const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
seed.entries.push(...seed.entries.filter((e) => e.date === seed.entries[seed.entries.length - 1].date).slice(0, 4).map((e, i) => ({ ...e, id: 'x' + i, date: t })));
seed.water[t] = 1750;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  const p = await ctx.newPage(); await p.addInitScript(() => setInterval(() => document.querySelectorAll("details.group, details.more").forEach((d) => { if (!d.dataset.auto) { d.open = true; d.dataset.auto = "1"; } }), 150));
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500);
  await p.screenshot({ path: SP + '/v1-today.png', fullPage: true });
  await p.getByRole('button', { name: /Progress/ }).last().click(); await p.waitForTimeout(1500);
  await p.screenshot({ path: SP + '/v2-awards.png', fullPage: true });
  // workout with a PR
  await p.getByRole('button', { name: /Train/ }).last().click();
  await p.locator('.list-item', { hasText: 'Push' }).getByRole('button', { name: 'Start' }).click();
  await p.waitForTimeout(300);
  const w = p.locator('.set-row:not(.tiny) input').first(); await w.fill('95');
  await p.getByLabel('Complete set').first().click(); await p.waitForTimeout(250);
  await p.screenshot({ path: SP + '/v3-set.png' });
  await p.getByRole('button', { name: 'Finish' }).click();
  await p.getByRole('button', { name: 'Save workout' }).click(); await p.waitForTimeout(1300);
  await p.screenshot({ path: SP + '/v4-summary.png' });
  await p.getByRole('button', { name: 'Done' }).click();
  await p.getByRole('button', { name: /Profile/ }).last().click(); await p.waitForTimeout(300);
  await p.getByText('Look & feel').first().scrollIntoViewIfNeeded();
  await p.screenshot({ path: SP + '/v5-settings.png' });
  await p.getByRole('button', { name: 'Light', exact: true }).click();
  await p.getByRole('button', { name: /Today/ }).last().click(); await p.waitForTimeout(1200);
  await p.screenshot({ path: SP + '/v6-light.png' });
  const toasts = await p.locator('.toast').count();
  console.log('errors:', errs.length ? errs : 'none', '| toast visible:', toasts);
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
