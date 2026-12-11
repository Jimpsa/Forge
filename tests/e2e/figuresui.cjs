// Exercise figures: library with thumbnails, the exercise page (animation, muscles, cues, history), the ⓘ button in a workout.
// Usage: node tests/e2e/figuresui.cjs <dir-with-seeds> [screenshot-dir]   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const shots = process.argv[3];
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
const shot = async (p, name) => { if (shots) await p.screenshot({ path: `${shots}/${name}.png` }); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const run = async (lang, calm) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1 });
    const st0 = { ...seed, settings: { ...seed.settings, lang, ...(calm ? { motion: 'reduce' } : {}) } };
    await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(st0));
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
    await p.locator('.tabs button').nth(2).click(); await p.waitForTimeout(400);
    return { ctx, p };
  };
  try {
    // ---- English: library ----
    let { ctx, p } = await run('en');
    await p.getByRole('button', { name: '📖 Exercise library' }).click(); await p.waitForTimeout(900);
    let dlg = p.locator('[role=dialog]').last();
    check('library opens', (await dlg.getByText('Exercise library').count()) >= 1);
    const thumbs = await dlg.locator('.fig-box.thumb svg').count();
    check('thumbnails render', thumbs >= 20);
    await shot(p, 'library');
    await dlg.locator('input').first().fill('back squat'); await p.waitForTimeout(200);
    await dlg.getByText('Back Squat', { exact: true }).click(); await p.waitForTimeout(900);
    const info = p.locator('[role=dialog]').last();
    check('exercise page opens', (await info.getByText('How to').count()) === 1);
    const a = await info.locator('.fig-box svg').first().innerHTML(); await p.waitForTimeout(450);
    const b2 = await info.locator('.fig-box svg').first().innerHTML();
    check('figure animates', a.length > 200 && a !== b2);
    check('orange muscles drawn', /#ff6a1f|#ff3426/i.test(b2));
    check('muscle chips', (await info.locator('.muscle-pill').count()) >= 2);
    check('three cues', (await info.locator('ol.tips li').count()) === 3);
    check('history shown', (await info.getByText('Your history').count()) === 1);
    await shot(p, 'exercise-page');
    await info.getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(300);
    check('closing the page returns to the library', (await p.locator('[role=dialog]').count()) === 1);
    await p.locator('[role=dialog]').last().getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(300);
    // ---- in a workout ----
    await p.getByRole('button', { name: '🏋️ Empty workout' }).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: '+ Exercise' }).click(); await p.waitForTimeout(400);
    dlg = p.locator('[role=dialog]').last();
    check('picker has ⓘ buttons', (await dlg.getByRole('button', { name: 'How to do it' }).count()) >= 20);
    await dlg.locator('input').first().fill('deadlift'); await p.waitForTimeout(200);
    await dlg.getByText('Deadlift', { exact: true }).click(); await p.waitForTimeout(400);
    check('picking still adds the exercise', (await p.locator('.card h2', { hasText: 'Deadlift' }).count()) === 1);
    check('workout shows no figure until asked', (await p.locator('.fig-box').count()) === 0);
    await p.getByRole('button', { name: 'How to do it' }).first().click(); await p.waitForTimeout(800);
    check('ⓘ opens the exercise page', (await p.locator('[role=dialog] .fig-box svg').count()) === 1);
    await shot(p, 'workout-info');
    await p.mouse.click(195, 40); await p.waitForTimeout(300);
    check('tap outside closes it', (await p.locator('[role=dialog]').count()) === 0);
    await shot(p, 'workout');
    await ctx.close();
    // ---- Finnish + calm mode ----
    ({ ctx, p } = await run('fi', true));
    await p.getByRole('button', { name: '📖 Liikepankki' }).click(); await p.waitForTimeout(900);
    dlg = p.locator('[role=dialog]').last();
    await dlg.locator('input').first().fill('kahvakuulaheilautus'); await p.waitForTimeout(200);
    const row = dlg.locator('.list-item').first(); await row.click(); await p.waitForTimeout(900);
    const fin = p.locator('[role=dialog]').last();
    check('Finnish page', (await fin.getByText('Näin teet sen').count()) === 1);
    const c1 = await fin.locator('.fig-box svg').first().innerHTML(); await p.waitForTimeout(450);
    check('calm mode holds a still frame', c1 === await fin.locator('.fig-box svg').first().innerHTML());
    await shot(p, 'exercise-page-fi');
    await ctx.close();
  } catch (e) { console.log('FAIL exception', e.message); process.exitCode = 1; }
  check('no page errors', errs.length === 0); if (errs.length) console.log(errs);
  await b.close();
})();
