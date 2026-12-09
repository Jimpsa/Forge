// AI features against a simulated server (no real AI calls): coach chat, workout import from text with AI,
// "What can I make?" with logging, the sign-in requirement and the daily limit message.
// Usage: node tests/e2e/aiui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-female.json', 'utf8'));
const PLATE = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCABAAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDqqKKK+XPoAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//Z';
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
const FAKE = () => {
  window.__aiCalls = [];
  window.__voimoBackend = {
    async getUser() { return localStorage.getItem('fake.out') ? null : { id: 'u1', email: 'me@example.com' }; },
    async sendCode() {}, async verifyCode(e) { return { id: 'u1', email: e }; }, async signOut() {},
    async load() { return null; }, async save() { return 1; }, async deleteAccount() {},
    async ai(body) {
      window.__aiCalls.push(body);
      if (localStorage.getItem('fake.limit')) throw { code: 'limit' };
      if (body.kind === 'chat') return { text: 'Eat 30 g protein at breakfast.', truncated: false };
      if (body.kind === 'meal') return { name: 'Chicken curry with rice', confidence: 'medium', note: 'Typical lunch portion.', items: [
        { name: 'Chicken curry', grams: 200, kcal: 300, protein: 30, carbs: 10, fat: 15, fiber: 2 },
        { name: 'Rice, cooked', grams: 150, kcal: 195, protein: 4, carbs: 42, fat: 0.5, fiber: 0.6 }], used: 3, limit: 15 };
      if (body.kind === 'import') return { days: [{ name: 'Push', exercises: [{ name: 'Bench Press', sets: 4, reps: 6, weight: 80, note: '' }, { name: 'Cable Lateral Raise', sets: 3, reps: 15, weight: null, note: '' }] }], unreadable: '' };
      return { meals: [{ name: 'Spinach feta omelette', minutes: 10, ingredients: [{ name: 'Eggs', grams: 150 }, { name: 'Spinach', grams: 60 }, { name: 'Feta', grams: 40 }], steps: ['Whisk the eggs.', 'Cook with spinach, add feta.'], kcal: 420, protein: 32, uses: ['eggs', 'spinach', 'feta'], missing: ['Chives'] }] };
    },
  };
};
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (extra) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(FAKE);
    await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
      JSON.stringify({ ...seed, entries: [], chat: [], settings: { ...seed.settings, lang: 'en' } }));
    if (extra) await ctx.addInitScript(extra);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
    return p;
  };
  try {
    // Coach chat
    let p = await open();
    await p.locator('.tabs button').nth(3).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Ask', exact: true }).click(); await p.waitForTimeout(300);
    check('chat available (no "coming soon")', (await p.getByText(/Coming soon: ask the coach/).count()) === 0);
    await p.getByPlaceholder('Ask about food, training or your gut…').fill('How much protein at breakfast?');
    await p.getByRole('button', { name: 'Send', exact: true }).click(); await p.waitForTimeout(600);
    check('coach answer shown', (await p.getByText('Eat 30 g protein at breakfast.').count()) >= 1);
    const calls = await p.evaluate(() => window.__aiCalls);
    check('chat sent the user data and question', calls[0]?.kind === 'chat' && JSON.stringify(calls[0].messages).includes('USER DATA') && JSON.stringify(calls[0].messages).includes('How much protein'));
    check('coach sees the weekly goal and challenges', JSON.stringify(calls[0].messages).includes('Weekly goal') && JSON.stringify(calls[0].messages).includes('challenges'));
    // One-tap check-ins under the chat
    check('check-in chips shown', (await p.getByRole('group', { name: 'Quick check-ins' }).getByRole('button').count()) === 4);
    await p.getByRole('button', { name: '📅 Review my week' }).click(); await p.waitForTimeout(600);
    const ci = (await p.evaluate(() => window.__aiCalls)).at(-1);
    check('check-in sends the full question', ci.kind === 'chat' && JSON.stringify(ci.messages).includes('Review my last 7 days'));
    check('check-in answered', (await p.getByText('Eat 30 g protein at breakfast.').count()) >= 2);

    // AI import from text → review screen
    await p.locator('.tabs button').nth(2).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: '📋 Import from text' }).click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] textarea').fill('push day: bench 4 sets of 6 w/ 80, then side raises on cable 3x15ish');
    await p.getByRole('button', { name: '✨ Read text with AI' }).click(); await p.waitForTimeout(600);
    check('AI import reaches the review screen', (await p.getByText('Found 2 exercises').count()) === 1);
    check('AI import kept the weight', (await p.locator('[role=dialog] input[type=number]').evaluateAll((els) => els.map((e) => e.value))).includes('80'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);

    // What can I make? → log
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /What can I make\?/ }).click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] textarea').fill('eggs, spinach, feta');
    await p.getByRole('button', { name: '✨ Suggest meals' }).click(); await p.waitForTimeout(600);
    check('meal suggestion shown', (await p.getByText('Spinach feta omelette').count()) === 1);
    const fridge = (await p.evaluate(() => window.__aiCalls)).at(-1);
    check('fridge request sized to the day', fridge.kind === 'fridge' && fridge.kcalLeft >= 350 && fridge.proteinLeft >= 20 && fridge.lang === 'en');
    await p.getByRole('button', { name: 'Log this meal' }).click(); await p.waitForTimeout(400);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    check('AI meal logged', st.entries.some((e) => e.name === 'Spinach feta omelette' && e.nutrients.kcal === 420 && e.nutrients.protein === 32));

    // Ate out? Describe a lunch → estimate → adjust → log
    if (await p.getByRole('button', { name: 'OK', exact: true }).count()) { await p.getByRole('button', { name: 'OK', exact: true }).click(); await p.waitForTimeout(300); }
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '✨ Estimate with AI', exact: true }).click(); await p.waitForTimeout(300);
    await p.getByLabel('What did you eat?').fill('chicken curry with rice at the office canteen');
    await p.getByLabel('Menu link (optional)').fill('https://example.com/lounas');
    await p.getByRole('button', { name: '✨ Estimate' }).click(); await p.waitForTimeout(500);
    const mc = (await p.evaluate(() => window.__aiCalls)).at(-1);
    check('meal request sent description, link and language', mc.kind === 'meal' && mc.text.includes('chicken curry') && mc.url === 'https://example.com/lounas' && mc.lang === 'en');
    check('estimate shows the total', (await p.getByRole('button', { name: 'Log 495 kcal' }).count()) === 1);
    await p.getByLabel('Rice, cooked, grams').fill('75'); await p.waitForTimeout(200);
    check('changing grams updates the total', (await p.getByRole('button', { name: /^Log 39[78] kcal$/ }).count()) === 1);
    await p.getByRole('button', { name: /^Log 39[78] kcal$/ }).click(); await p.waitForTimeout(400);
    const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    const e2 = st2.entries.find((e) => e.name === 'Chicken curry with rice');
    check('estimated meal logged with adjusted amounts', !!e2 && e2.grams === 275 && Math.round(e2.nutrients.kcal) === 398 && Math.round(e2.nutrients.protein) === 32);

    // Plate photo → estimate (the photo is sent as an image, no text needed)
    if (await p.getByRole('button', { name: 'OK', exact: true }).count()) { await p.getByRole('button', { name: 'OK', exact: true }).click(); await p.waitForTimeout(300); }
    await p.getByRole('button', { name: '+ Add' }).first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: '✨ Estimate with AI', exact: true }).click(); await p.waitForTimeout(300);
    check('estimate needs input first', await p.getByRole('button', { name: '✨ Estimate' }).isDisabled());
    await p.getByLabel('Photo of your plate').setInputFiles({ name: 'plate.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(PLATE, 'base64') }); await p.waitForTimeout(400);
    check('plate thumbnail shown', (await p.getByRole('img', { name: 'Photo of your plate' }).count()) === 1);
    await p.getByRole('button', { name: 'Remove photo' }).click(); await p.waitForTimeout(200);
    check('photo can be removed', (await p.getByRole('img', { name: 'Photo of your plate' }).count()) === 0 && await p.getByRole('button', { name: '✨ Estimate' }).isDisabled());
    await p.getByLabel('Photo of your plate').setInputFiles({ name: 'plate.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(PLATE, 'base64') }); await p.waitForTimeout(400);
    await p.getByRole('button', { name: '✨ Estimate' }).click(); await p.waitForTimeout(700);
    const pc = (await p.evaluate(() => window.__aiCalls)).at(-1);
    check('photo sent as a JPEG image', pc.kind === 'meal' && pc.image?.mediaType === 'image/jpeg' && pc.image.data.length > 100 && !pc.text);
    check('estimates left shown', (await p.getByText(/12 estimates left today/).count()) === 1);
    await p.context().close();

    // Not signed in → friendly message; daily limit → friendly message
    p = await open(() => localStorage.setItem('fake.out', '1'));
    await p.locator('.tabs button').nth(3).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Ask', exact: true }).click(); await p.waitForTimeout(300);
    await p.getByPlaceholder('Ask about food, training or your gut…').fill('hi');
    await p.getByRole('button', { name: 'Send', exact: true }).click(); await p.waitForTimeout(500);
    check('asks to sign in', (await p.getByText(/Sign in to your free Voimo account/).count()) >= 1);
    await p.context().close();
    p = await open(() => localStorage.setItem('fake.limit', '1'));
    await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: /^Recipes/ }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /What can I make\?/ }).click(); await p.waitForTimeout(300);
    await p.locator('[role=dialog] textarea').fill('rice');
    await p.getByRole('button', { name: '✨ Suggest meals' }).click(); await p.waitForTimeout(500);
    check('daily limit message', (await p.getByText(/used today’s AI questions/).count()) === 1);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
