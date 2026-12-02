const { chromium, devices } = require('playwright');
const SP = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
  p.on('dialog', d => d.accept());
  await p.goto('http://localhost:4173/');
  if (await p.getByRole('button', { name: 'Agree and continue' }).count()) { await p.getByLabel(/16 years/).check(); await p.getByLabel(/accept the/).check(); await p.getByLabel(/explicitly consent/).check(); await p.getByRole('button', { name: 'Agree and continue' }).click(); }
  await p.screenshot({ path: SP + '/01-onboard.png', fullPage: true });
  await p.getByLabel('Name').fill('Jimmy');
  await p.getByRole('button', { name: 'Build muscle' }).click();
  await p.getByRole('button', { name: 'Get started' }).click();
  // Diet: add food
  await p.getByRole('button', { name: /Diet/ }).last().click();
  await p.getByRole('button', { name: '+ Add' }).first().click();
  await p.getByPlaceholder(/Search foods/).fill('oats');
  await p.getByText('Oats, rolled (dry)').click();
  await p.getByRole('button', { name: /^Add / }).click();
  await p.getByRole('button', { name: '+ Add' }).nth(1).click();
  await p.getByPlaceholder(/Search foods/).fill('chicken breast');
  await p.getByText('Chicken breast, cooked').click();
  await p.getByRole('button', { name: /^Add / }).click();
  await p.getByRole('button', { name: '+500 ml' }).click();
  await p.screenshot({ path: SP + '/02-diet.png', fullPage: true });
  await p.getByRole('button', { name: 'Vitamins & minerals' }).click();
  await p.screenshot({ path: SP + '/03-micros.png', fullPage: true });
  // Train: start Push template, complete 2 sets
  await p.getByRole('button', { name: /Train/ }).last().click();
  await p.getByRole('button', { name: 'Start' }).first().click();
  const w = p.locator('.set-row:not(.tiny) input[step="0.5"]');
  await w.nth(0).fill('80'); await w.nth(1).fill('80');
  await p.getByLabel('Complete set').nth(0).click();
  await p.getByLabel('Complete set').nth(1).click();
  await p.waitForTimeout(1200);
  await p.screenshot({ path: SP + '/04-workout.png', fullPage: false });
  await p.getByRole('button', { name: 'Finish' }).click();
  await p.locator('.rpe-grid button', { hasText: /^8$/ }).click();
  await p.getByRole('button', { name: 'Save workout' }).click();
  await p.screenshot({ path: SP + '/05-saved.png' });
  await p.getByRole('button', { name: 'Done' }).click();
  // Log a run
  await p.getByRole('button', { name: /Log run/ }).click();
  await p.getByLabel(/Distance/).fill('5');
  await p.getByLabel(/Avg heart rate/).fill('155');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.screenshot({ path: SP + '/06-train.png', fullPage: true });
  // Progress
  await p.getByRole('button', { name: /Progress/ }).last().click();
  await p.getByRole('button', { name: 'Body', exact: true }).click();
  await p.getByRole('button', { name: /^(Save|Update)$/ }).click();
  await p.getByRole('button', { name: 'Effort' }).click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: SP + '/07-effort.png', fullPage: true });
  await p.getByRole('button', { name: 'Strength' }).click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: SP + '/08-strength.png', fullPage: true });
  await p.getByRole('button', { name: /Today/ }).last().click();
  await p.screenshot({ path: SP + '/09-today.png', fullPage: true });
  // Reload persistence
  await p.reload();
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
  console.log('persisted:', st.entries.length, 'entries,', st.sessions.length, 'sessions, water', JSON.stringify(st.water));
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch(async e => { console.error('FAIL', e.message); process.exit(1); });
