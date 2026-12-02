const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const SP = process.argv[2];
const seed = fs.readFileSync(SP + '/seed-proto.json', 'utf8');
let lastPrompt = null;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.exposeFunction('__prompt', (p) => { lastPrompt = p; });
  await ctx.addInitScript(`
    try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', ${JSON.stringify(seed)}); sessionStorage.setItem('seeded','1'); } } catch (e) {}
    const store = {};
    window.claude = { use: async (n) => {
      if (n === 'user') return { id: async () => 'u1' };
      if (n === 'db') return { collection: (p) => ({ get: async () => ({ empty: true, docs: [] }), doc: (id) => ({ set: async (d) => { store[id] = d; }, delete: async () => {} }) }) };
      if (n === 'sample') return async (input, opts) => {
        window.__prompt(JSON.stringify(input));
        const answer = "Your trend is flat, so you're at maintenance (~2,590 kcal).\\n\\n**Do this first:**\\n- Swap the 10% mince for 5% (−120 kcal)\\n- Halve the peanut butter (−90 kcal)\\n- Walk 30 min after dinner (−105 kcal)\\n\\nOn the bloating: it lines up with your **dairy days**. Try lactose-free milk for 2 weeks.";
        let t = ''; for (const w of answer.split(' ')) { t += (t ? ' ' : '') + w; opts.onText({ text: t, delta: w }); await new Promise(r => setTimeout(r, 5)); }
        return { text: answer, truncated: false };
      };
      return null;
    } };`);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('native dialog'); d.dismiss(); });
  await p.goto('file://' + path.resolve('dist-artifact/index.html'));
  await p.getByRole('button', { name: /Coach/ }).last().click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: SP + '/r1-reset.png', fullPage: true });
  // decide cheese test -> reaction, then start egg yolks
  await p.getByRole('button', { name: /Reacted/ }).click();
  await p.locator('.list-item', { hasText: 'Raw egg yolks' }).getByRole('button', { name: 'Start' }).click();
  console.log('too-soon confirm shown:', await p.getByRole('alertdialog').count());
  if (await p.getByRole('alertdialog').count()) await p.getByRole('button', { name: 'Start anyway' }).click();
  await p.waitForTimeout(200);
  console.log('now testing:', await p.locator('.card', { hasText: 'Now testing' }).locator('h2').innerText());
  await p.screenshot({ path: SP + '/r2-reset.png', fullPage: true });
  // switch to cooked route
  await p.getByRole('button', { name: 'Switch to cooked' }).click();
  console.log('cooked label:', await p.locator('.card', { hasText: 'Now testing' }).locator('h2').innerText());
  // gut check-in with skin
  await p.getByRole('button', { name: 'Check in' }).click();
  console.log('skin picker:', await p.getByText('Skin / eczema').count());
  await p.getByRole('button', { name: 'Insights' }).click();
  console.log('insights quality:', await p.locator('.card', { hasText: 'Food quality' }).count());
  await p.getByRole('button', { name: 'Ask', exact: true }).click();
  await p.getByPlaceholder(/Ask about food/).fill('What can I eat for dinner?');
  await p.getByRole('button', { name: 'Send' }).click();
  await p.waitForTimeout(800);
  const pr = JSON.parse(lastPrompt);
  console.log('AI sees protocol:', pr[0].content.includes('GUT RESET PROTOCOL'), '| route:', pr[0].content.match(/(raw-food route|cooked\/pasteurised[^)]*route[^.]*)/)?.[0]);
  console.log('errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
