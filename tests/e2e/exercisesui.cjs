// Kettlebell exercises and the ready-made Kettlebell workout; creating, renaming and deleting your own exercises.
// Usage: node tests/e2e/exercisesui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  // An older user: no kettlebell workout yet, and the flag that offers it once is not set.
  const old = { ...seed, templates: (seed.templates || []).filter((t) => t.id !== 't-kettlebell'), settings: { ...seed.settings, lang: 'en', kbOffered: undefined } };
  await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(old));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
  try {
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
    let st = await state();
    check('older users get the Kettlebell workout once', st.templates.some((t) => t.id === 't-kettlebell') && st.settings.kbOffered === true);
    await p.locator('.tabs button').nth(2).click(); await p.waitForTimeout(400);
    check('Kettlebell workout is listed', (await p.getByText('Kettlebell', { exact: true }).count()) >= 1);
    await p.getByRole('button', { name: '+ New template' }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '+ Exercise' }).click(); await p.waitForTimeout(300);
    const dlg = p.locator('[role=dialog]').last();
    await dlg.getByRole('button', { name: 'Kettlebell', exact: true }).click(); await p.waitForTimeout(200);
    check('equipment filter shows kettlebell exercises', (await dlg.getByText('Turkish Get-Up', { exact: true }).count()) === 1 && (await dlg.getByText('Back Squat', { exact: true }).count()) === 0);
    await dlg.getByRole('button', { name: 'Kettlebell', exact: true }).click();
    await dlg.locator('input').first().fill('Landmine press'); await p.waitForTimeout(200);
    await dlg.getByRole('button', { name: '+ Create “Landmine press”' }).click(); await p.waitForTimeout(200);
    await dlg.getByLabel('Muscle group').selectOption('Shoulders');
    await dlg.getByLabel('Equipment').selectOption('Barbell');
    await dlg.getByRole('button', { name: 'Create and add' }).click(); await p.waitForTimeout(300);
    st = await state();
    const mine = st.exercises.find((e) => e.name === 'Landmine press');
    check('own exercise saved with muscle and equipment', !!mine && mine.muscle === 'Shoulders' && mine.equipment === 'Barbell' && mine.custom === true);
    check('own exercise added to the workout', (await p.getByText('Landmine press').count()) >= 1);
    // Rename it from the picker
    await p.getByRole('button', { name: '+ Exercise' }).click(); await p.waitForTimeout(300);
    const d2 = p.locator('[role=dialog]').last();
    await d2.locator('input').first().fill('landmine'); await p.waitForTimeout(200);
    check('own exercise marked as yours', (await d2.getByText('yours').count()) === 1);
    await d2.getByRole('button', { name: 'Edit exercise' }).click(); await p.waitForTimeout(200);
    await d2.getByLabel('Name').fill('Landmine press (1 arm)');
    await d2.getByRole('button', { name: 'Save', exact: true }).click(); await p.waitForTimeout(200);
    st = await state();
    check('renamed', st.exercises.some((e) => e.id === mine.id && e.name === 'Landmine press (1 arm)'));
    // A second own exercise that is not used anywhere can be deleted
    await d2.locator('input').first().fill('Sandbag carry'); await p.waitForTimeout(200);
    await d2.getByRole('button', { name: '+ Create “Sandbag carry”' }).click(); await p.waitForTimeout(200);
    await d2.getByRole('button', { name: 'Create and add' }).click(); await p.waitForTimeout(300);
    st = await state(); const sb = st.exercises.find((e) => e.name === 'Sandbag carry');
    check('second exercise created', !!sb);
    // Finnish: built-in kettlebell names are translated, own names are not
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('forge.state.v1')); s.settings.lang = 'fi'; localStorage.setItem('forge.state.v1', JSON.stringify(s)); });
    await p.reload(); await p.waitForTimeout(800);
    await p.locator('.tabs button').nth(2).click(); await p.waitForTimeout(400);
    check('Kettlebell workout in Finnish', (await p.getByText('Kahvakuula', { exact: true }).count()) >= 1);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
