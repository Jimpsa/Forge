// Thorough UI audit: every tab, sub-view, sheet and button-opened dialog, in several languages, themes,
// screen sizes and data sets. Flags JS errors, horizontal overflow, clipped buttons, broken values
// (NaN, undefined, {v0}), untranslated strings, and saves screenshots for manual review.
// node audit.cjs <seedDir> <outDir> <configName> <lang> <mode> <width> <height> <seedFile|new>
const { chromium } = require('playwright');
const fs = require('fs');
const [seedDir, outDir, cfg, lang, mode, W, H, seedFile] = process.argv.slice(2);
const fi = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/i18n/fi.json'), 'utf8'));
const sv = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/i18n/sv.json'), 'utf8'));
const dict = lang === 'fi' ? fi : lang === 'sv' ? sv : null;
const out = `${outDir}/${cfg}`; fs.mkdirSync(out, { recursive: true });
const issues = []; const seen = new Set();
const issue = (where, kind, detail) => { const k = kind + '|' + detail; if (seen.has(k)) return; seen.add(k); issues.push({ where, kind, detail }); };
const DANGER = /^(English|Suomi|Svenska|Auto)$|withdraw|peru suostumus|återkalla|delete|poista|reset|nollaa|clear|tyhjennä|sign out|log out|kirjaudu ulos|ta bort|radera|logga ut|återställ|remove|finish|lopeta|avsluta|discard|hylkää|cancel workout|end|import backup|restore|palauta|erase|export|vie|backup|varmuus|share|jaa|dela|copy|kopioi|start workout|aloita treeni|google|apple|send|lähetä|skicka|scan|skannaa|camera|kamera|photo|kuva|bild|install|asenna|notif/i;

(async () => {
  const b = await chromium.launch();
  const base = seedFile === 'new' ? null : JSON.parse(fs.readFileSync(`${seedDir}/${seedFile}`, 'utf8'));
  const state = base ? JSON.stringify({ ...base, settings: { ...(base.settings || {}), lang, mode } }) : null;
  const newCtx = async () => {
    const ctx = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, colorScheme: mode === 'light' ? 'light' : 'dark' });
    await ctx.addInitScript(([x, l]) => {
      if (sessionStorage.getItem('seeded')) return;
      if (x) localStorage.setItem('forge.state.v1', x); else localStorage.clear();
      sessionStorage.setItem('seeded', '1');
      Object.defineProperty(navigator, 'languages', { get: () => [l === 'en' ? 'en-GB' : l === 'fi' ? 'fi-FI' : 'sv-FI'] });
    }, [state, lang]);
    ctx.setDefaultTimeout(2500);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => issue(p.__where || 'load', 'pageerror', e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR|Failed to load resource/.test(m.text())) issue(p.__where || 'load', 'console', m.text().slice(0, 200)); });
    p.on('dialog', (d) => d.dismiss().catch(() => {}));
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(900);
    return { ctx, p };
  };
  let shot = 0;
  const check = async (p, where) => {
    p.__where = where; const T0 = Date.now(); if (process.env.DBG) console.log('check', where);
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true))).catch(() => {});
    await p.waitForTimeout(120);
    const r = await p.evaluate(({ W }) => {
      const res = { overflow: [], clipped: [], text: '', nodes: [] };
      const inScroller = (el) => { for (let e = el.parentElement; e; e = e.parentElement) { const s = getComputedStyle(e); if (/(auto|scroll|hidden)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) return true; } return false; };
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
        if ((b.right > W + 1.5 || b.left < -1.5) && !inScroller(el) && cs.position !== 'fixed') res.overflow.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} "${(el.innerText || '').slice(0, 40).replace(/\n/g, ' ')}" right=${Math.round(b.right)}`);
        if ((el.tagName === 'BUTTON' || el.classList.contains('pill')) && el.scrollWidth > el.clientWidth + 2 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') res.clipped.push(`"${(el.innerText || '').slice(0, 50).replace(/\n/g, ' ')}" ${el.scrollWidth}>${el.clientWidth}`);
      }
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = n.textContent.trim(); if (!t) continue;
        const pe = n.parentElement; if (!pe || pe.closest('script,style,svg,textarea,input,select option')) continue;
        const cs = getComputedStyle(pe); if (cs.display === 'none' || cs.visibility === 'hidden' || !pe.getClientRects().length) continue;
        res.nodes.push(t);
      }
      res.text = document.body.innerText;
      return res;
    }, { W: +W });
    for (const o of r.overflow.slice(0, 6)) issue(where, 'overflow', o);
    for (const c of r.clipped.slice(0, 6)) issue(where, 'clipped', c);
    for (const m of r.text.match(/[^\n]*(NaN|undefined|\{v\d\}|\[object|Infinity)[^\n]*/g) ?? []) issue(where, 'badvalue', m.slice(0, 120));
    if (dict) for (const t of r.nodes) {
      if (t.length < 3 || /^[\d\s.,:%/+\-–×·kgcalmlhLPCF()]+$/.test(t)) continue;
      if (dict[t] && dict[t] !== t) issue(where, 'untranslated', t.slice(0, 100));
      else if (/\b(the|your|with|and|you|this|of|for|to)\b/i.test(t) && /^[A-Za-z]/.test(t) && !/[äöåÄÖÅ]/.test(t) && t.split(' ').length >= 3) issue(where, 'english?', t.slice(0, 100));
    }
    if (process.env.DBG) console.log('  analysed', Date.now() - T0, 'ms');
    shot++;
    await p.screenshot({ path: `${out}/${String(shot).padStart(3, '0')}-${where.replace(/[^\w.-]+/g, '_').slice(0, 60)}.png`, fullPage: true }).catch(() => {});
  };
  const closeAll = async (p) => {
    // close the top sheet the way a person does: tap ✕ (or the backdrop), and flag sheets that don't close
    const n0 = await p.locator('[role=dialog]').count(); if (!n0) return;
    const closeBtn = p.locator('[role=dialog]').last().getByRole('button', { name: /^(Close|Sulje|Stäng)$/ }).first();
    if (await closeBtn.count()) { await closeBtn.click({ timeout: 800 }).catch(() => {}); await p.waitForTimeout(250); if ((await p.locator('[role=dialog]').count()) >= n0) issue(p.__where, 'wontclose', 'tapping ✕ did not close the sheet'); }
    else { await p.mouse.click(5, 5); await p.waitForTimeout(250); }
    for (let i = 0; i < 4 && (await p.locator('[role=dialog]').count()); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  };

  // ---- onboarding (fresh install) ----
  if (!base) {
    const { ctx, p } = await newCtx();
    await check(p, 'onboarding-0');
    for (let step = 1; step < 14; step++) {
      const btns = p.locator('button:visible');
      const names = await btns.allInnerTexts();
      const nextI = names.findIndex((t) => /^(next|continue|seuraava|jatka|nästa|fortsätt|get started|aloita|kom igång|done|valmis|klar|let.?s go|skip|ohita|hoppa över|finish|start)/i.test(t.trim()));
      // fill visible empty inputs with something sensible
      for (const inp of await p.locator('input:visible').all()) { const v = await inp.inputValue().catch(() => 'x'); const t = await inp.getAttribute('type'); if (!v && t !== 'checkbox' && t !== 'radio' && t !== 'file') await inp.fill(t === 'number' ? '80' : 'Test').catch(() => {}); }
      if (nextI < 0) { // pick the first option-like button to progress
        const opt = names.findIndex((t) => t.trim().length > 0 && t.trim().length < 40);
        if (opt < 0) break; await btns.nth(opt).click().catch(() => {});
      } else await btns.nth(nextI).click().catch(() => {});
      await p.waitForTimeout(350);
      await check(p, 'onboarding-' + step);
      if (await p.locator('.tabs').count()) break;
    }
    await ctx.close();
  }

  // ---- every tab: sub-views, and every non-destructive button that opens something ----
  const probe = await newCtx();
  const ntabs = await probe.p.locator('.tabs button').count();
  await probe.ctx.close();
  for (let ti = 0; ti < ntabs; ti++) {
    let { ctx, p } = await newCtx();
    if (!(await p.locator('.tabs button').count())) { issue('tabs', 'missing', 'no tab bar'); await ctx.close(); break; }
    await p.locator('.tabs button').nth(ti).click(); await p.waitForTimeout(400);
    const tab = 'tab' + ti + '-' + (await p.locator('.tabs button').nth(ti).getAttribute('aria-label') || (await p.locator('.tabs button').nth(ti).innerText()) || ti).toString().replace(/\s+/g, '');
    await check(p, tab);
    // sub-views via segmented controls at the top of the page
    const views = []; const doneLabels = new Set();
    const segCount = await p.locator('main .seg').count();
    if (segCount) { const n = await p.locator('main .seg').first().locator('button').count(); for (let j = 0; j < n; j++) views.push(j); }
    if (!views.length) views.push(-1);
    if (process.env.DBG) console.log('views', views, 'main buttons', await p.locator('main button:visible').count());
    for (const vj of views) {
      if (vj >= 0) { try { await p.locator('main .seg').first().locator('button').nth(vj).click({ timeout: 1500 }); await p.waitForTimeout(300); } catch { continue; } }
      const where = tab + (vj >= 0 ? '.v' + vj : '');
      if (vj > 0) await check(p, where);
      // buttons inside main (each label once per tab)
      const total = await p.locator('main button:visible').count();
      for (let bi = 0; bi < Math.min(total, 45); bi++) {
        const btn = p.locator('main button:visible').nth(bi);
        const label = ((await btn.innerText({ timeout: 500 }).catch(() => '')) || (await btn.getAttribute('aria-label', { timeout: 500 }).catch(() => '')) || '').trim().replace(/\s+/g, ' ');
        if (!label || DANGER.test(label) || doneLabels.has(label)) continue;
        doneLabels.add(label);
        if (process.env.DBG) console.log('  btn', bi, label.slice(0, 40));
        const before = await p.locator('[role=dialog]').count();
        try { await btn.click({ timeout: 600 }); } catch { continue; }
        await p.waitForTimeout(280);
        if ((await p.locator('[role=dialog]').count()) > before) {
          await check(p, `${where}>${label.slice(0, 30)}`);
          const ss = p.locator('[role=dialog] .seg').first();
          if (await ss.count()) { const n = await ss.locator('button').count(); for (let j = 1; j < n; j++) { try { await ss.locator('button').nth(j).click({ timeout: 600 }); await p.waitForTimeout(220); await check(p, `${where}>${label.slice(0, 20)}.s${j}`); } catch {} } }
          await closeAll(p);
        }
        if (await p.locator('.wrapped').count()) { await check(p, `${where}>wrapped`); await p.locator('.wclose').click().catch(() => {}); }
        if ((await p.locator('.tabs button').nth(ti).getAttribute('aria-current')) !== 'page') {
          await p.locator('.tabs button').nth(ti).click().catch(() => {}); await p.waitForTimeout(200);
          if (vj >= 0) await p.locator('main .seg').first().locator('button').nth(vj).click({ timeout: 600 }).catch(() => {});
          await p.waitForTimeout(150);
        }
      }
    }
    await ctx.close();
  }
  fs.writeFileSync(`${out}/issues.json`, JSON.stringify(issues, null, 1));
  const by = {}; for (const i of issues) by[i.kind] = (by[i.kind] ?? 0) + 1;
  console.log(cfg, 'screens:', shot, 'issues:', JSON.stringify(by));
  await b.close();
})().catch((e) => { console.log(cfg, 'CRASH', e.message); process.exit(1); });
