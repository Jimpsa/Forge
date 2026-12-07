// Early features: Gut and Reset are hidden by default and appear after tapping the version line 7 times.
// Also: the fiber bar on the Diet tab uses the Nordic target.
// Usage: node tests/e2e/labsui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
    JSON.stringify({ ...seed, protocol: undefined, settings: { ...seed.settings, lang: 'en', labs: false } }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(700);
    await p.locator('.tabs button').nth(3).click(); await p.waitForTimeout(300);
    const tabs = async () => (await p.locator('.seg button').allInnerTexts()).map((x) => x.trim());
    check('Gut and Reset hidden', !(await tabs()).includes('Gut') && !(await tabs()).includes('Reset'));
    await p.locator('.tabs button').nth(5).click(); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    const version = p.getByText(/^Voimo .* · build/);
    for (let i = 0; i < 7; i++) await version.click();
    await p.waitForTimeout(300);
    check('switched on message', (await p.getByText(/Early features are on/).count()) === 1);
    await p.getByRole('button', { name: 'OK', exact: true }).click();
    await p.locator('.tabs button').nth(3).click(); await p.waitForTimeout(300);
    check('Gut and Reset shown after 7 taps', (await tabs()).includes('Gut') && (await tabs()).includes('Reset'));
    // Fiber on the Diet tab: female → 25 g
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(400);
    check('fiber bar with the Nordic target', (await p.getByText(/^Fiber$/).count()) >= 1 && (await p.getByText(/\/ 25 g$/).count()) >= 1);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
