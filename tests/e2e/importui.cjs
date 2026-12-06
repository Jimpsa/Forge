// Training → Import from text: paste, review (fix a guess), save as a program, start with the imported weight.
// Usage: node tests/e2e/importui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
const TEXT = `Day 1 - Upper
Bench press 4x6 80kg
OHP 3x8
Sissy squat machine 3x12

Day 2 - Lower:
Squat 4x6 @ 100
Romainan deadlift 3x8
Face pulls`;
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
    JSON.stringify({ ...seed, sessions: [], program: undefined, active: undefined, settings: { ...seed.settings, lang: 'en' } }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(700);
    await p.getByRole('button', { name: 'Ready-made workouts' }).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: '📋 Import from text' }).click(); await p.waitForTimeout(300);
    const read = p.getByRole('button', { name: 'Read workout' });
    check('read disabled while empty', await read.isDisabled());
    await p.locator('[role=dialog] textarea').fill(TEXT);
    // Scroll the sheet down first (as when typing on a phone), then read: the review must start at the top.
    await p.locator('.sheet').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await read.click(); await p.waitForTimeout(400);
    check('review opens at the top', (await p.locator('.sheet').evaluate((el) => el.scrollTop)) === 0);
    check('found 6 exercises', (await p.getByText('Found 6 exercises').count()) === 1);
    const names = await p.locator('[role=dialog] input').evaluateAll((els) => els.filter((e) => !e.type || e.type === 'text').map((e) => e.value));
    check('day names kept', names.join('|') === 'Day 1 - Upper|Day 2 - Lower');
    const flagged = p.getByText(/Best guess for “Sissy squat machine”|Not in the exercise list/);
    check('unknown exercise flagged', (await flagged.count()) === 1);
    check('missing sets flagged', (await p.getByText('No sets or reps found for “Face pulls”').count()) === 1);
    check('typo matched', (await p.getByRole('button', { name: /Romanian Deadlift/ }).count()) === 1);
    // Fix the unknown one by picking an exercise from the list.
    await flagged.locator('xpath=..').locator('button.btn-link').click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] input').first().fill('leg extension'); await p.waitForTimeout(200);
    await p.locator('[role=dialog]').getByText('Leg Extension', { exact: true }).first().click(); await p.waitForTimeout(300);
    check('picked exercise replaces the unknown one', (await flagged.count()) === 0 && (await p.getByRole('button', { name: /Leg Extension/ }).count()) === 1);
    check('program option on by default', await p.getByRole('checkbox', { name: /Use these as my training program/ }).isChecked());
    await p.getByRole('button', { name: 'Save 2 workouts' }).click(); await p.waitForTimeout(400);
    check('saved message', (await p.getByText('2 workouts saved').count()) === 1);
    await p.getByRole('button', { name: /OK|Got it/ }).first().click().catch(() => {});
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    const upper = st.templates.find((t) => t.name === 'Day 1 - Upper');
    check('templates saved', !!upper && st.templates.some((t) => t.name === 'Day 2 - Lower'));
    check('sets/reps/weight saved', upper && upper.exercises[0].sets === 4 && upper.exercises[0].reps === 6 && upper.exercises[0].weight === 80);
    check('program set with 2 weekdays', st.program && st.program.templateIds.length === 2 && st.program.weekdays.join(',') === 'Mon,Thu');
    // Start the first workout from Today: first-time bench uses the plan's 80 kg.
    await p.locator('.tabs button').first().click(); await p.waitForTimeout(400);
    await p.locator('.hero .btn.primary').click(); await p.waitForTimeout(500);
    const active = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).active);
    check('started the imported workout', active && active.name === 'Day 1 - Upper');
    check('first-time weight from the plan', active && active.exercises[0].sets[0].weight === 80);
    // In Finnish, the user's own names stay as written; Voimo's own workouts are translated.
    await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('forge.state.v1')); st.active = undefined; st.settings.lang = 'fi';
      st.templates.push({ id: 't-mine', name: 'Legs', custom: true, exercises: [{ exerciseId: 'x-leg-press', sets: 1, reps: 20, restSec: 90 }] });
      localStorage.setItem('forge.state.v1', JSON.stringify(st)); });
    await p.reload(); await p.waitForTimeout(700);
    await p.locator('.tabs button').nth(2).click(); await p.waitForTimeout(500);
    const list = await p.locator('.list-item .grow > div:first-child').allInnerTexts();
    check('own names kept in Finnish', list.includes('Legs') && list.includes('Day 1 - Upper'));
    check('built-in workout translated', list.includes('Jalat'));
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
