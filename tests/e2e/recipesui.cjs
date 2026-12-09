// Diet → Recipes: browse, filter, open a recipe, scale portions, log it; Finnish names and steps.
// Usage: node tests/e2e/recipesui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
const SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (lang) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
      JSON.stringify({ ...seed, entries: [], foods: [], settings: { ...seed.settings, lang } }));
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(600);
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(400);
    return p;
  };
  try {
    let p = await open('en');
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(400);
    const items = p.locator('[role=dialog] .list-item');
    const all = await items.count();
    check('library lists recipes', all >= 30);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/rec-list-en.png' });
    await p.getByRole('button', { name: 'Vegan', exact: true }).click(); await p.waitForTimeout(200);
    const vegan = await items.count();
    check('vegan filter narrows the list', vegan > 0 && vegan < all);
    await p.getByRole('button', { name: 'Vegan', exact: true }).click();
    await p.getByRole('button', { name: 'Snacks', exact: true }).click(); await p.waitForTimeout(200);
    check('snacks only', (await items.count()) >= 6 && (await items.count()) < all);
    await p.getByRole('button', { name: 'All', exact: true }).click();
    await p.locator('[role=dialog] input[type=search]').fill('chili'); await p.waitForTimeout(200);
    check('search finds the chili', (await items.count()) === 1);
    await items.first().click(); await p.waitForTimeout(400);
    check('detail shows the method', (await p.getByText('Brown the mince in a large pot.').count()) === 1);
    // Scale the ingredient list to 8 portions: 500 g mince becomes 1000 g.
    for (let i = 0; i < 4; i++) await p.getByRole('button', { name: 'More portions' }).click();
    check('ingredients scale', (await p.locator('[role=dialog] input[type=number]').evaluateAll((els) => els.map((e) => e.value))).includes('1000'));
    if (SHOTS) { await p.screenshot({ path: SHOTS + '/rec-detail-en.png' }); }
    await p.getByRole('button', { name: 'Bigger portion' }).click();
    await p.getByRole('button', { name: 'Dinner', exact: true }).click();
    if (SHOTS) { await p.locator('.sheet').evaluate((el) => { el.scrollTop = el.scrollHeight; }); await p.waitForTimeout(200); await p.screenshot({ path: SHOTS + '/rec-log-en.png' }); }
    await p.getByRole('button', { name: /^Log 1.5 portions/ }).click(); await p.waitForTimeout(500);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    const e = st.entries.at(-1);
    check('logged to dinner with 1.5 portions', e && e.meal === 'dinner' && e.foodId === 'r-beef-chili' && e.grams > 900);
    check('recipe saved under my foods', st.foods.some((f) => f.id === 'r-beef-chili' && f.source === 'recipe'));

    // Shopping list from a recipe, then a week plan and its shopping list.
    await p.getByRole('button', { name: 'OK', exact: true }).click(); await p.waitForTimeout(200);
    // Tapping the logged food shows the recipe; editing is a separate button.
    await p.locator('.list-item.click', { hasText: 'Lean beef chili' }).click(); await p.waitForTimeout(300);
    check('logged recipe shows its method', (await p.getByText('Brown the mince in a large pot.').count()) === 1);
    check('ingredients for the logged amount (1.5 portions: about 188 g beef)', (await p.getByText(/^18[789] g$/).count()) >= 1);
    await p.getByRole('button', { name: 'Edit amount or meal' }).click(); await p.waitForTimeout(300);
    check('edit opens from the button', (await p.getByRole('button', { name: 'Save', exact: true }).count()) === 1);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^Recipes/ }).first().click(); await p.waitForTimeout(400);
    await p.locator('[role=dialog] input[type=search]').fill('teriyaki'); await p.waitForTimeout(200);
    await p.locator('[role=dialog] .list-item').first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '🛒 Add to shopping list' }).click(); await p.waitForTimeout(300);
    let shop = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).shopping);
    check('recipe ingredients on the shopping list', shop && shop.some((i) => i.foodId === 'b-chicken-breast-cooked' && Math.round(i.grams) === 300));
    await p.getByRole('button', { name: 'OK', exact: true }).click(); await p.waitForTimeout(200);
    await p.getByRole('button', { name: 'Back', exact: true }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: 'Week plan', exact: true }).click(); await p.waitForTimeout(200);
    await p.getByRole('button', { name: 'Plan my week' }).click(); await p.waitForTimeout(400);
    const plan = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).recipePlan);
    check('week plan: 7 days with 4 meals', plan && plan.days.length === 7 && plan.days.every((d) => d.meals.length === 4));
    check('today shown first', (await p.locator('[role=dialog] .card.flat strong').first().innerText()).startsWith('Today'));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/rec-plan-en.png' });
    await p.getByRole('button', { name: 'Vegan', exact: true }).click(); await p.waitForTimeout(300);
    const veg = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).recipePlan);
    check('vegan plan', veg.diet === 'vegan' && veg.days.every((d) => d.meals.every((m) => !/chicken|salmon|beef|tuna|cod|pork|turkey|shrimp|meatball|mackerel|egg|skyr|quark|yogurt|cottage|whey|choc/i.test(m.recipeId))));
    await p.getByRole('button', { name: '🛒 Add the week to my shopping list' }).click(); await p.waitForTimeout(400);
    shop = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).shopping);
    check('week added to the shopping list', shop.length > 10);
    const first = p.locator('[role=dialog] input[type=checkbox]').first();
    await first.check(); await p.waitForTimeout(200);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/rec-shop-en.png' });
    await p.getByRole('button', { name: 'Remove ticked items' }).click(); await p.waitForTimeout(200);
    const after = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')).shopping);
    check('ticked items removed', after.length === shop.length - 1 && after.every((i) => !i.done));
    await p.context().close();

    p = await open('fi');
    await p.getByRole('button', { name: /^Reseptit/ }).click(); await p.waitForTimeout(400);
    check('Finnish recipe names', (await p.getByText('Lohikeitto', { exact: true }).count()) === 1);
    await p.getByText('Lohikeitto', { exact: true }).click(); await p.waitForTimeout(400);
    check('Finnish steps', (await p.getByText('Sekoita joukkoon reilusti tilliä.').count()) === 1);
    check('Finnish ingredient names', (await p.getByText(/Lohi, raaka/).count()) >= 1);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/rec-detail-fi.png' });
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
