const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await p.goto('http://localhost:4173/');
  if (await p.getByRole('button', { name: 'Agree and continue' }).count()) { await p.getByLabel(/16 years/).check(); await p.getByLabel(/accept the/).check(); await p.getByLabel(/explicitly consent/).check(); await p.getByRole('button', { name: 'Agree and continue' }).click(); }
  const w = p.getByLabel(/^Weight/);
  // Reproduce issue #1: clear the field, then type a new weight.
  await w.click(); await w.press('Control+a'); await w.press('Backspace'); await w.pressSequentially('75');
  console.log('after clear + type 75:', JSON.stringify(await w.inputValue()));
  await w.press('Control+a'); await w.press('Backspace'); await w.pressSequentially('75,5');
  console.log('decimal comma:', JSON.stringify(await w.inputValue()));
  // Clearing a required field and leaving it restores the last valid value instead of 0.
  const h = p.getByLabel(/^Height/); await h.click(); await h.press('Control+a'); await h.press('Backspace'); await p.getByLabel(/^Name/).click();
  console.log('height after clear + blur:', JSON.stringify(await h.inputValue()));
  await p.getByRole('button', { name: 'Get started' }).click();
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).profile);
  console.log('saved weight:', st.weightKg, '| saved height:', st.heightCm);
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
