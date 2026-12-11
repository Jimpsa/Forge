// Logging countable foods in pieces (with a switch to grams), editing in pieces, and recipe calories that
// follow the chosen portion size.
// Usage: node tests/e2e/piecesui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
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
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
  try {
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(700);
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] input').first().fill('egg, whole'); await p.waitForTimeout(400);
    await p.locator('[role=dialog]').getByText('Egg, whole', { exact: true }).first().click(); await p.waitForTimeout(300);
    check('pieces is the default for eggs', (await p.getByText('1 pcs ≈ 55 g').count()) === 1);
    const sug = p.getByText(/^Suggested: [\d.]+ pcs \(≈ \d+ kcal\) fits your breakfast$/);
    check('suggests a number of eggs for breakfast', (await sug.count()) === 1);
    const n = Number((await sug.innerText()).match(/Suggested: ([\d.]+)/)[1]);
    await p.getByRole('button', { name: 'Use', exact: true }).click(); await p.waitForTimeout(200);
    check('Use fills in the suggestion', Number(await p.getByLabel('Pieces').inputValue()) === n);
    await p.getByLabel('Pieces').fill('3'); await p.waitForTimeout(200);
    await p.getByRole('button', { name: /^Add 165 g/ }).click(); await p.waitForTimeout(400);
    let st = await state();
    check('3 eggs logged as 165 g', st.entries.length === 1 && st.entries[0].grams === 165);
    // Grams mode still works
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] input').first().fill('banana'); await p.waitForTimeout(400);
    await p.locator('[role=dialog]').getByText('Banana', { exact: true }).first().click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] .seg').getByRole('button', { name: 'grams' }).click(); await p.waitForTimeout(200);
    check('switches to grams', (await p.getByLabel('Quantity').count()) === 1);
    // Edit the eggs: opens in pieces
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.locator('.list-item.click', { hasText: 'Egg, whole' }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: 'Edit amount or meal' }).click(); await p.waitForTimeout(300);
    check('edit shows 3 pieces', (await p.getByLabel('Pieces').inputValue()) === '3');
    await p.getByLabel('Pieces').fill('2'); await p.getByRole('button', { name: 'Save', exact: true }).click(); await p.waitForTimeout(300);
    st = await state();
    check('edited to 2 eggs = 110 g', st.entries[0].grams === 110);
    // Recipe calories follow the portion size
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] input[type=search]').fill('chili'); await p.waitForTimeout(200);
    await p.locator('[role=dialog] .list-item').first().click(); await p.waitForTimeout(300);
    const kcal = async () => (await p.locator('[role=dialog] .card.flat .card.flat .num').first().innerText()).replace(/\D/g, '');
    const one = Number(await kcal());
    await p.getByRole('button', { name: 'Bigger portion' }).click(); await p.waitForTimeout(200);
    const oneHalf = Number(await kcal());
    check('calories follow the portion size', Math.abs(oneHalf - one * 1.5) <= 2);
    check('portion caption updates', (await p.getByText('1½ portions', { exact: true }).count()) === 1);
    check('suggests a portion that fits the meal', (await p.getByText(/^Suggested: \S+ portions? /).count()) === 1);
    await p.getByRole('button', { name: 'Use', exact: true }).click(); await p.waitForTimeout(200);
    check('Use sets the suggested portion', Number(await kcal()) !== oneHalf);
    await p.getByRole('button', { name: 'More portions' }).click(); await p.waitForTimeout(200);
    check('total for the portions cooked', (await p.getByText(/^All 5 portions: /).count()) === 1);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
