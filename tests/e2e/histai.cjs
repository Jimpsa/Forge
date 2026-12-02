const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const SP = process.argv[2];
const seed = fs.readFileSync(SP + '/seed-hist.json', 'utf8');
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
  const p = await ctx.newPage(); await p.addInitScript(() => setInterval(() => document.querySelectorAll("details.group, details.more").forEach((d) => { if (!d.dataset.auto) { d.open = true; d.dataset.auto = "1"; } }), 150));
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('native dialog'); d.dismiss(); });
  await p.goto('file://' + path.resolve('dist-artifact/index.html'));
  await p.getByRole('button', { name: /Coach/ }).last().click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: SP + '/c1-insights.png', fullPage: true });
  await p.getByRole('button', { name: 'Use it for my targets' }).click();
  await p.getByRole('button', { name: 'Ask', exact: true }).click();
  await p.screenshot({ path: SP + '/c2-ask-empty.png' });
  await p.getByPlaceholder(/Ask about food/).fill('Why am I not losing weight? And I get bloated a lot.');
  await p.getByRole('button', { name: 'Send' }).click();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: SP + '/c3-ask.png', fullPage: true });
  await p.getByRole('button', { name: 'Gut', exact: true }).click();
  await p.getByRole('button', { name: 'Moderate' }).first().click();
  await p.getByRole('button', { name: /Save check-in|Update check-in/ }).click();
  await p.waitForTimeout(200);
  await p.screenshot({ path: SP + '/c4-gut.png', fullPage: true });
  await p.getByRole('button', { name: /Profile/ }).last().click();
  console.log('profile maint text:', (await p.getByText(/measured maintenance/).first().innerText()).slice(0, 90));
  const pr = JSON.parse(lastPrompt); const c = pr[0].content;
  console.log('KB in prompt (mode on):', c.includes('HISTAMINE KNOWLEDGE BASE'), '| bucket line:', /Histamine-aware mode ON/.test(c), '| evidence-label rule:', c.includes('never present functional-medicine ideas as settled'));
  console.log('errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
