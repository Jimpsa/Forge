// Food search remembers what you have eaten (it comes first, marked "↺ N×"), and the recipe list keeps its
// search, filters and the recipe you just looked at when you close a recipe.
// Usage: node tests/e2e/memoryui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
    JSON.stringify({ ...seed, entries: [], foods: [], settings: { ...seed.settings, lang: 'en' } }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    const dlg = p.locator('[role=dialog]');
    await dlg.locator('input').first().fill('rice'); await p.waitForTimeout(400);
    const names = await dlg.locator('.list-item .grow > div:first-child').allInnerTexts();
    const pick = names.at(-1).replace(/\s*↺.*$/, '').trim();
    check('several rice foods found', names.length >= 2);
    // Log the last one in the list twice, then search again: it should move to the top.
    for (let i = 0; i < 2; i++) {
      await dlg.locator('.list-item', { hasText: pick }).first().click(); await p.waitForTimeout(250);
      await p.getByRole('button', { name: /^Add \d+ g/ }).click(); await p.waitForTimeout(350);
      if (i === 0) { await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300); await dlg.locator('input').first().fill('rice'); await p.waitForTimeout(400); }
    }
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await dlg.locator('input').first().fill('rice'); await p.waitForTimeout(400);
    const first = (await dlg.locator('.list-item .grow > div:first-child').first().innerText());
    check('food you eat comes first', first.startsWith(pick));
    check('marked with how often you had it', /↺ 2×/.test(first));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);

    // Recipes keep their state
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: 'Vegetarian' }).click(); await p.waitForTimeout(150);
    await p.locator('[role=dialog] input[type=search]').fill('oat'); await p.waitForTimeout(250);
    const row = p.locator('[role=dialog] .recipe-row').first();
    const recipeName = (await row.locator('.grow > div').first().innerText()).trim();
    await row.click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(400);
    check('search kept after closing a recipe', (await p.locator('[role=dialog] input[type=search]').inputValue()) === 'oat');
    check('filter kept after closing a recipe', (await p.getByRole('button', { name: 'Vegetarian' }).getAttribute('aria-pressed')) === 'true');
    check('the recipe you looked at is marked', (await p.locator('[role=dialog] .recipe-row.picked').innerText()).includes(recipeName));

    // Describe a meal without AI, then paste a lunch menu and pick a dish
    await p.getByRole('button', { name: 'Close' }).first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '✍️ Describe a meal' }).click(); await p.waitForTimeout(200);
    check('AI button hidden when AI is off', (await p.getByRole('button', { name: '✨ Estimate with AI instead' }).count()) === 0);
    await p.getByLabel('What did you eat?').fill('chicken soup, 2 slices of rye bread and a glass of milk');
    await p.getByRole('button', { name: 'Count calories' }).click(); await p.waitForTimeout(300);
    check('soup, bread and milk recognised', (await p.locator('[role=dialog] .list-item', { hasText: 'Chicken soup' }).count()) === 1 && (await p.locator('[role=dialog] .list-item', { hasText: 'Rye bread' }).count()) === 1 && (await p.locator('[role=dialog] .list-item', { hasText: 'Skimmed milk' }).count()) === 1);
    const logBtn = p.getByRole('button', { name: /^Log \d+ kcal$/ });
    const kcal = Number((await logBtn.innerText()).match(/\d+/)[0]);
    check('total adds up (210 + 161 + 70)', kcal === 441);
    await logBtn.click(); await p.waitForTimeout(400);
    let st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    check('described meal logged', st.entries.some((e) => e.grams === 620 && Math.round(e.nutrients.kcal) === 441));
    if (await p.getByRole('button', { name: 'OK', exact: true }).count()) await p.getByRole('button', { name: 'OK', exact: true }).click();
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '✍️ Describe a meal' }).click(); await p.waitForTimeout(200);
    await p.getByLabel('What did you eat?').fill('Monday\nBroileria kookoscurrykastikkeessa, jasmiiniriisiä (L, G) 12,50 €\nLohikeittoa ja ruisleipää L, G 11,90 €\nPinaattilettuja ja puolukkasurvosta VE 10,90 €');
    await p.getByRole('button', { name: 'Count calories' }).click(); await p.waitForTimeout(300);
    check('menu shown as dishes to pick', (await p.getByText('Which dish did you have?').count()) === 1 && (await p.getByText('Lohikeittoa ja ruisleipää').count()) === 1);
    await p.getByText('Lohikeittoa ja ruisleipää').click(); await p.waitForTimeout(300);
    check('picked dish goes to review', (await p.getByRole('button', { name: /^Log \d+ kcal$/ }).count()) === 1 && (await p.locator('[role=dialog] .list-item', { hasText: 'Salmon soup' }).count()) === 1);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
