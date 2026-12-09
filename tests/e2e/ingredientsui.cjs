// Editing a recipe's ingredients (remove milk from the oats, swap, back to the original), drinks in ml,
// and the cups setting.
// Usage: node tests/e2e/ingredientsui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
    JSON.stringify({ ...seed, entries: [], recipeTweaks: undefined, settings: { ...seed.settings, lang: 'en' } }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
  const kcal = async () => Number((await p.locator('[role=dialog] .card.flat .card.flat .num').first().innerText()).replace(/\D/g, ''));
  try {
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    const open = async () => { await p.locator('[role=dialog] input[type=search]').fill('overnight'); await p.waitForTimeout(200); await p.locator('[role=dialog] .recipe-row').first().click(); await p.waitForTimeout(300); };
    await open();
    check('milk shown in ml', (await p.getByLabel('Milk, 1.5% fat, amount').count()) === 1 && (await p.locator('[role=dialog] .tiny.muted', { hasText: /^ml$/ }).count()) >= 1);
    const before = await kcal();
    await p.getByRole('button', { name: 'Remove Milk, 1.5% fat' }).click(); await p.waitForTimeout(250);
    const after = await kcal();
    check('removing milk lowers the calories', after < before);
    check('marked as your version', (await p.getByText('Your version', { exact: true }).count()) >= 1);
    let st = await state();
    check('your version is saved', Array.isArray(st.recipeTweaks?.['overnight-oats']) && st.recipeTweaks['overnight-oats'].length === 5);
    await p.getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(300);
    await open();
    check('still without milk when opened again', (await p.getByRole('button', { name: 'Remove Milk, 1.5% fat' }).count()) === 0);
    // swap the yogurt for oat drink
    await p.getByRole('button', { name: 'Swap Greek yogurt, plain, 0%' }).click(); await p.waitForTimeout(200);
    await p.getByPlaceholder('Search foods, e.g. oat drink').fill('oat drink'); await p.waitForTimeout(250);
    await p.locator('[role=dialog] .list-item', { hasText: 'Oat drink' }).first().click(); await p.waitForTimeout(250);
    check('swapped to oat drink', (await p.getByRole('button', { name: 'Remove Oat drink, fortified' }).count()) === 1);
    // log it: the logged food uses your version
    await p.getByRole('button', { name: /^Log / }).click(); await p.waitForTimeout(400);
    st = await state();
    const food = st.foods.find((f) => f.id === 'r-overnight-oats');
    check('logged with your ingredients', !!food && !food.ingredients.some((x) => /milk/i.test(x.foodId)) && st.entries.length === 1);
    if (await p.getByRole('button', { name: 'OK', exact: true }).count()) await p.getByRole('button', { name: 'OK', exact: true }).click();
    // back to the original
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    await open();
    await p.getByRole('button', { name: 'Original recipe' }).click(); await p.waitForTimeout(250);
    check('original recipe restored', (await p.getByRole('button', { name: 'Remove Milk, 1.5% fat' }).count()) === 1 && (await kcal()) === before);
    await p.getByRole('button', { name: 'Close' }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    // A logged meal: edit its ingredients from the food log
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] input[type=search]').fill('apple cinnamon'); await p.waitForTimeout(200);
    await p.locator('[role=dialog] .recipe-row').first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^Log / }).click(); await p.waitForTimeout(400);
    if (await p.getByRole('button', { name: 'OK', exact: true }).count()) await p.getByRole('button', { name: 'OK', exact: true }).click();
    await p.locator('.list-item.click', { hasText: 'Apple cinnamon porridge' }).first().click(); await p.waitForTimeout(300);
    const kBefore = (await state()).entries.find((x) => x.name === 'Apple cinnamon porridge').nutrients.kcal;
    await p.getByRole('button', { name: '✎ Edit ingredients' }).click(); await p.waitForTimeout(200);
    await p.getByRole('button', { name: 'Remove Milk, 1.5% fat' }).click(); await p.waitForTimeout(200);
    await p.getByRole('button', { name: 'Save ingredients' }).click(); await p.waitForTimeout(300);
    st = await state();
    const pe = st.entries.find((x) => x.name === 'Apple cinnamon porridge');
    check('logged meal edited: fewer calories, no milk', pe.nutrients.kcal < kBefore && pe.foodId.startsWith('rv-') && !st.foods.find((f) => f.id === pe.foodId).ingredients.some((x) => /milk/.test(x.foodId)));
    check('shown without milk in the food log', (await p.locator('[role=dialog] li', { hasText: 'Milk, 1.5% fat' }).count()) === 0);
    check('also saved for next time', Array.isArray(st.recipeTweaks?.['apple-cinnamon-porridge']) && !st.recipeTweaks['apple-cinnamon-porridge'].some(([id]) => /milk/.test(id)));
    await p.getByRole('button', { name: 'Close' }).first().click(); await p.waitForTimeout(300);

    // drinks are logged in ml
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] input').first().fill('orange juice'); await p.waitForTimeout(400);
    await p.locator('[role=dialog] .list-item', { hasText: 'Orange juice' }).first().click(); await p.waitForTimeout(300);
    check('drink logged in ml', (await p.getByRole('button', { name: /^Add \d+ ml/ }).count()) === 1);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    // cups setting
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('forge.state.v1')); s.settings.units = 'cups'; localStorage.setItem('forge.state.v1', JSON.stringify(s)); });
    await p.reload(); await p.waitForTimeout(800);
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] input').first().fill('milk, 1.5'); await p.waitForTimeout(400);
    await p.locator('[role=dialog] .list-item', { hasText: 'Milk, 1.5% fat' }).first().click(); await p.waitForTimeout(300);
    check('cups setting logs milk in cups', (await p.getByRole('button', { name: /^Add 1 cup/ }).count()) === 1);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
