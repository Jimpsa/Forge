const { chromium } = require('playwright');
const path = require('path');
const SP = process.argv[2];
// Fake host: in-memory db shared across page loads via the test process.
const store = {};
const mock = `
window.claude = { use: async (n) => {
  if (n === 'user') return { id: async () => 'u123' };
  if (n === 'db') return { collection: (p) => ({
    get: async () => { const docs = await window.__dbList(p); return { empty: !docs.length, docs: docs.map(([id, d]) => ({ id, exists: true, data: () => d })) }; },
    doc: (id) => ({ set: (d) => window.__dbSet(p + '/' + id, d), delete: () => window.__dbDel(p + '/' + id) }),
  }) };
  return null;
} };`;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.exposeFunction('__dbList', (p) => Object.entries(store).filter(([k]) => k.startsWith(p + '/')).map(([k, v]) => [k.slice(p.length + 1), v]));
  await ctx.exposeFunction('__dbSet', (k, d) => { store[k] = d; });
  await ctx.exposeFunction('__dbDel', (k) => { delete store[k]; });
  await ctx.addInitScript(mock + ';try{localStorage.clear()}catch(e){}'); // clear local each load -> must come back from "cloud"
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => { errs.push('native dialog used: ' + d.message()); d.dismiss(); });
  await p.goto('file://' + path.resolve('dist-artifact/index.html'));
  if (await p.getByRole('button', { name: 'Agree and continue' }).count()) { await p.getByLabel(/16 years/).check(); await p.getByLabel(/accept the/).check(); await p.getByLabel(/explicitly consent/).check(); await p.getByRole('button', { name: 'Agree and continue' }).click(); }
  await p.getByLabel('Name').fill('Jimmy');
  await p.getByRole('button', { name: 'Get started' }).click();
  await p.getByRole('button', { name: /Diet/ }).last().click();
  await p.getByRole('button', { name: '+ Add' }).first().click();
  console.log('scan tab visible:', await p.getByRole('button', { name: 'Scan' }).count());
  await p.getByPlaceholder(/Search foods/).fill('banana');
  console.log('online search button:', await p.getByRole('button', { name: /Search online/ }).count());
  await p.getByText('Banana').first().click();
  await p.getByRole('button', { name: /^Add / }).click();
  await p.getByRole('button', { name: /Train/ }).last().click();
  await p.getByRole('button', { name: /Log run/ }).click();
  await p.getByLabel(/Distance/).fill('5');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  // test in-app confirm: delete the run then cancel
  await p.locator('.list-item.click').first().click();
  await p.getByRole('button', { name: 'Delete' }).click();
  console.log('in-app confirm shown:', await p.getByRole('alertdialog').count());
  await p.getByRole('button', { name: 'Cancel' }).click();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1500);
  console.log('cloud docs:', Object.keys(store).join(', '));
  await p.reload();
  await p.waitForTimeout(800);
  console.log('after reload:', (await p.locator('body').innerText()).includes('Good') ? 'onboarded' : 'NOT onboarded');
  await p.getByRole('button', { name: /Train/ }).last().click();
  console.log('run restored:', await p.getByText('Running').count() > 0);
  await p.getByRole('button', { name: /Profile/ }).last().click();
  console.log('sync text:', (await p.locator('p.small.muted').filter({ hasText: 'account' }).innerText()).slice(0, 40));
  await p.screenshot({ path: SP + '/art-profile.png' });
  console.log('errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
