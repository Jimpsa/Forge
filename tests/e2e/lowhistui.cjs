// Low-histamine recipes: the library filter, a week plan with no leftovers, and recipes opening at the
// portion that fits the meal.
// Usage: node tests/e2e/lowhistui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
    JSON.stringify({ ...seed, entries: [], recipePlan: undefined, settings: { ...seed.settings, lang: 'en', histamine: true } }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    const rows = () => p.locator('[role=dialog] .recipe-row').count();
    const all = await rows();
    await p.getByRole('button', { name: 'Low histamine' }).click(); await p.waitForTimeout(200);
    const lh = await rows();
    check('low-histamine filter narrows the list', lh > 20 && lh < all);
    check('no tomato dishes in it', (await p.locator('[role=dialog] .recipe-row', { hasText: 'Chana masala' }).count()) === 0);
    // A recipe opens at the portion that fits the meal (no "Use" suggestion needed)
    await p.locator('[role=dialog] .recipe-row', { hasText: 'Thai-style coconut chicken' }).click(); await p.waitForTimeout(300);
    check('low-histamine badge shown', (await p.locator('[role=dialog] .pill', { hasText: 'Low histamine' }).count()) === 1);
    check('opens at the suggested portion', (await p.getByText(/^Suggested: /).count()) === 0);
    await p.getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(300);
    // Week plan: low histamine is on by default in histamine-aware mode; no leftovers
    await p.locator('[role=dialog] .seg').first().getByRole('button', { name: 'Week plan' }).click(); await p.waitForTimeout(200);
    check('low-histamine plan is on by default', await p.getByLabel(/Low histamine/).isChecked());
    await p.getByRole('button', { name: 'Plan my week' }).click(); await p.waitForTimeout(400);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    check('plan saved as low histamine', st.recipePlan.lowHistamine === true);
    check('no leftovers in a low-histamine week', st.recipePlan.days.every((d) => d.meals.every((m) => !m.leftover)));
    check('no Leftovers labels shown', (await p.getByText('Leftovers', { exact: true }).count()) === 0);

    // Own recipe: "Goes well with" suggestions after the first ingredient (histamine-aware: no tomato)
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] .seg').getByRole('button', { name: 'Recipe' }).click(); await p.waitForTimeout(200);
    check('no suggestions before an ingredient', (await p.getByText('Goes well with').count()) === 0);
    await p.getByPlaceholder('Add ingredient (search your foods)…').fill('chicken breast'); await p.waitForTimeout(200);
    await p.locator('[role=dialog] .list-item', { hasText: 'Chicken breast, cooked' }).first().click(); await p.waitForTimeout(200);
    check('suggestions appear', (await p.getByText('Goes well with').count()) === 1);
    const chips = await p.locator('[role=dialog] .fchip').allInnerTexts();
    check('no high-histamine suggestions', !chips.some((c) => /tomato|spinach|cheese/i.test(c)));
    const before = await p.locator('[role=dialog] input[type=number]').count();
    await p.locator('[role=dialog] .fchip').first().click(); await p.waitForTimeout(200);
    check('tapping a suggestion adds it with an amount', (await p.locator('[role=dialog] input[type=number]').count()) === before + 1);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
