const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage(); await p.addInitScript(() => setInterval(() => document.querySelectorAll("details.group, details.more").forEach((d) => { if (!d.dataset.auto) { d.open = true; d.dataset.auto = "1"; } }), 150));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4173/');
  if (await p.getByRole('button', { name: 'Agree and continue' }).count()) { await p.getByLabel(/16 years/).check(); await p.getByLabel(/accept the/).check(); await p.getByLabel(/explicitly consent/).check(); await p.getByRole('button', { name: 'Agree and continue' }).click(); }
  await p.getByLabel('Name').fill('T'); await p.getByRole('button', { name: 'Get started' }).click();
  await p.getByRole('button', { name: /Profile/ }).last().click();
  console.log('version line:', await p.getByText(/^Voimo .* build/).innerText());
  await p.evaluate(() => { setTimeout(() => { throw new Error('test explosion'); }, 0); });
  await p.waitForTimeout(100);
  await p.getByRole('button', { name: /Report a bug/ }).click();
  await p.getByPlaceholder(/Tapped/).fill('Rest timer did not start');
  await p.getByText('Preview report').click();
  const pre = await p.locator('pre').innerText();
  console.log(pre.split('\n').filter(l => /App:|Screen:|test explosion/.test(l)).join('\n'));
  const href = await p.getByRole('link', { name: 'Open as GitHub issue' }).getAttribute('href');
  console.log('issue link ok:', href.startsWith('https://github.com/jimpsa/Forge/issues/new?labels=bug&title=Bug%3A%20Rest%20timer'));
  console.log('page errors (expected 1 test error):', errs.length);
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
