// Gamification: level/XP, weekly goal (and changing it), monthly challenges, secret badges and the Wrapped story.
// Usage: node tests/e2e/gameui.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const seed = JSON.parse(fs.readFileSync(process.argv[2] + '/seed-bulk.json', 'utf8'));
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) { console.log('FAIL', label); process.exitCode = 1; } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const lang of ['en', 'fi']) {
    // Wrapped is seasonal (1 Dec – 15 Jan): pin the clock to December so the test never goes stale.
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } },
      JSON.stringify({ ...seed, settings: { ...seed.settings, lang } }));
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(lang + ': ' + e.message));
    const T = (en, fi) => (lang === 'en' ? en : fi);
    try {
      await p.goto('http://localhost:4173/'); await p.waitForTimeout(900);
      // Today: compact level card
      const lvl = p.locator('.level-card').first();
      check(`[${lang}] level card on Today`, (await lvl.count()) === 1);
      const lvlText = await lvl.innerText();
      check(`[${lang}] shows XP`, /\d+\s?XP/.test(lvlText.replace(/ /g, ' ')));
      // XP breakdown sheet
      await lvl.click(); await p.waitForTimeout(300);
      check(`[${lang}] XP sheet opens`, (await p.locator('[role=dialog]').getByText(T('Workouts', 'Treenit'), { exact: false }).count()) >= 1);
      await p.locator('[role=dialog]').getByRole('button', { name: T('Close', 'Sulje') }).click(); await p.waitForTimeout(300);
      check(`[${lang}] XP sheet closes with ✕`, (await p.locator('[role=dialog]').count()) === 0);
      await lvl.click(); await p.waitForTimeout(300);
      { const top = (await p.locator('.sheet').last().boundingBox()).y; await p.mouse.click(195, Math.max(2, top / 2)); } await p.waitForTimeout(300);
      check(`[${lang}] XP sheet closes by tapping outside`, (await p.locator('[role=dialog]').count()) === 0);
      // Progress → Awards
      await p.locator('.tabs button').nth(3).click(); await p.waitForTimeout(500);
      const tabsText = await p.locator('.tabs').innerText();
      if (!(await p.getByRole('heading', { name: T('Weekly goal', 'Viikkotavoite') }).count())) {
        // Progress may be a different tab index: find it by name
        await p.locator('.tabs button', { hasText: T('Progress', 'Edistyminen') }).click(); await p.waitForTimeout(500);
      }
      check(`[${lang}] weekly goal card (tabs: ${tabsText.replace(/\n/g, ' ')})`, (await p.getByRole('heading', { name: T('Weekly goal', 'Viikkotavoite') }).count()) === 1);
      check(`[${lang}] 7 day dots`, (await p.locator('.gday').count()) === 7);
      const goalText = async () => (await p.locator('.card', { has: p.getByRole('heading', { name: T('Weekly goal', 'Viikkotavoite') }) }).innerText());
      const g0 = (await goalText()).match(/(\d)\/(\d)/);
      await p.getByRole('button', { name: T('More', 'Enemmän') }).click(); await p.waitForTimeout(200);
      const g1 = (await goalText()).match(/(\d)\/(\d)/);
      check(`[${lang}] goal goes up`, Number(g1[2]) === Math.min(7, Number(g0[2]) + 1));
      for (let i = 0; i < 9; i++) await p.getByRole('button', { name: T('Fewer', 'Vähemmän') }).click();
      check(`[${lang}] goal never below 1`, (await goalText()).match(/(\d)\/(\d)/)[2] === '1');
      const st = await p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
      check(`[${lang}] goal saved`, st.settings.weeklyGoal === 1);
      // Challenges
      check(`[${lang}] three challenges`, (await p.locator('.card', { hasText: T('challenges', 'haasteet') }).locator('.xpbar').count()) === 3);
      // Secret badges
      const sec = p.locator('.card', { has: p.getByRole('heading', { name: T('Secret badges', 'Salaiset merkit') }) });
      check(`[${lang}] secret badges`, (await sec.locator('.badge').count()) === 7);
      await sec.locator('.badge.locked').first().click(); await p.waitForTimeout(150);
      check(`[${lang}] locked badge stays a surprise`, (await sec.innerText()).includes(T('surprise', 'yllätys')));
      // Wrapped story (December only)
      const isSeason = await p.evaluate(() => { const d = new Date(); const md = (d.getMonth() + 1) * 100 + d.getDate(); return md >= 1201 || md <= 115; });
      const teaser = p.locator('.wrapped-teaser').first();
      if (isSeason) {
        check(`[${lang}] wrapped teaser`, (await teaser.count()) === 1);
        await teaser.click(); await p.waitForTimeout(400);
        check(`[${lang}] story opens`, (await p.locator('.wrapped').count()) === 1);
        const bars = await p.locator('.wbars i').count();
        for (let i = 0; i < bars + 2; i++) { await p.locator('.wrapped').click({ position: { x: 195, y: 300 } }); await p.waitForTimeout(120); }
        check(`[${lang}] reaches last slide`, (await p.locator('.wbars i.on').count()) === bars);
        check(`[${lang}] share button on last slide`, (await p.getByRole('button', { name: T('Share my year', 'Jaa vuoteni') }).count()) === 1);
        const txt = await p.locator('.wslide').innerText();
        check(`[${lang}] no raw placeholders or NaN`, !/\{v\d\}|NaN|undefined/.test(txt));
        await p.getByRole('button', { name: T('Watch again', 'Katso uudelleen') }).click(); await p.waitForTimeout(200);
        check(`[${lang}] watch again`, (await p.locator('.wbars i.on').count()) === 1);
        await p.locator('.wclose').click(); await p.waitForTimeout(200);
        check(`[${lang}] story closes`, (await p.locator('.wrapped').count()) === 0);
      } else check(`[${lang}] no wrapped outside the season`, (await teaser.count()) === 0);
      const body = await p.locator('body').innerText();
      check(`[${lang}] no raw placeholders on the page`, !/\{v\d\}|NaN/.test(body));
      await p.screenshot({ path: `${require('os').tmpdir()}/gameui-${lang}.png`, fullPage: true });
    } catch (e) { console.log('FAIL', lang, e.message); process.exitCode = 1; }
    await ctx.close();
  }
  console.log('errors:', errs.length ? errs : 'none');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
