const { chromium } = require('playwright');
const fs = require('fs');
const SP = process.argv[2]; const seedName = process.argv[3] || 'seed-hist.json';
const seed = JSON.parse(fs.readFileSync(SP + '/' + seedName, 'utf8'));
(async () => {
  const b = await chromium.launch();
  for (const lang of ['fi', 'sv']) {
    const s = { ...seed, settings: { ...seed.settings, lang } };
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(s));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(500);
    const grab = async (label) => { await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true))); await p.waitForTimeout(80); return '\n### ' + label + '\n' + (await p.locator('body').innerText()); };
    let text = '';
    const ntabs = await p.locator('.tabs button').count();
    for (let i = 0; i < ntabs; i++) {
      await p.locator('.tabs button').nth(i).click(); await p.waitForTimeout(250);
      const tabName = (await p.locator('.tabs button').nth(i).innerText()).replace(/\n/g, ' ');
      text += await grab(tabName);
      // segmented controls inside main (sub-views)
      const segs = await p.locator('main .seg').count();
      for (let k = 0; k < Math.min(segs, 6); k++) {
        if (/Svenska/.test(await p.locator('main .seg').nth(k).innerText())) continue;
        const n = await p.locator('main .seg').nth(k).locator('button').count();
        for (let j = 0; j < n; j++) {
          try { await p.locator('main .seg').nth(k).locator('button').nth(j).click({ timeout: 800 }); await p.waitForTimeout(200); text += await grab(tabName + ' seg' + k + '.' + j); } catch {}
        }
      }
    }
    fs.writeFileSync(`${SP}/${lang}-crawl.txt`, text);
    console.log(lang, 'chars', text.length, 'errors:', errs.length ? errs.slice(0, 3) : 'none');
    await ctx.close();
  }
  await b.close();
})();
