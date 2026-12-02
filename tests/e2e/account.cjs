// Accounts + cloud sync, end to end, against an in-memory fake of the cloud (no Supabase needed).
// Two browser contexts act as two phones signing in to the same account.
// Usage: node tests/e2e/account.cjs <dir-with-seeds>   (app served at http://localhost:4173)
const { chromium } = require('playwright');
const fs = require('fs');
const DIR = process.argv[2];
const seed = JSON.parse(fs.readFileSync(DIR + '/seed-hist.json', 'utf8'));

// ---- fake cloud (lives in this Node process, shared by both "phones") ----
const users = new Map(); // email -> { data, rev }
const codes = new Map();
const server = {
  sendCode: (email) => { codes.set(email, '123456'); return true; },
  verify: (email, code) => codes.get(email) === code,
  load: (email) => users.get(email) ?? null,
  save: (email, data, baseRev) => {
    const cur = users.get(email);
    if (cur && cur.rev !== baseRev) return 'conflict';
    const rev = (cur?.rev ?? 0) + 1; users.set(email, { data, rev }); return rev;
  },
  delete: (email) => { users.delete(email); return true; },
};

const FAKE = () => {
  const s = (op, ...a) => window.__srv(op, a);
  const me = () => localStorage.getItem('fake.session');
  window.__voimoBackend = {
    async getUser() { const e = me(); return e ? { id: 'u-' + e, email: e } : null; },
    async sendCode(email) { await s('sendCode', email); },
    async verifyCode(email, code) { if (!(await s('verify', email, code))) throw new Error('Token has expired or is invalid'); localStorage.setItem('fake.session', email); return { id: 'u-' + email, email }; },
    async signOut() { localStorage.removeItem('fake.session'); },
    async load() { return s('load', me()); },
    async save(data, baseRev) { const r = await s('save', me(), data, baseRev); if (r === 'conflict') throw Object.assign(new Error('conflict'), { conflict: true }); return r; },
    async deleteAccount() { await s('delete', me()); localStorage.removeItem('fake.session'); },
  };
};

const fail = (msg) => { console.log('FAIL', msg); process.exitCode = 1; };
const check = (label, ok) => { console.log(label + ':', ok); if (!ok) fail(label); };

(async () => {
  const b = await chromium.launch();
  const phone = async (state) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.exposeFunction('__srv', (op, a) => server[op](...a));
    await ctx.addInitScript(FAKE);
    await ctx.addInitScript((x) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('forge.state.v1', x); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(state));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(500);
    return { p, ctx, errs };
  };
  const openAccount = async (p) => {
    await p.locator('.tabs button').last().click(); await p.waitForTimeout(300);
    const g = p.locator('details.group').first();
    if (!(await g.evaluate((d) => d.open))) await g.locator('summary').click();
    await p.waitForTimeout(200);
    return g;
  };
  const signIn = async (p, email) => {
    const g = await openAccount(p);
    await g.locator('input[type=email]').fill(email);
    await g.locator('input[type=checkbox]').check();
    await g.getByRole('button', { name: 'Send sign-in code' }).click();
    await g.locator('input[autocomplete=one-time-code]').fill('000000');
    await g.getByRole('button', { name: 'Sign in' }).click(); await p.waitForTimeout(300);
    check('wrong code shows friendly error', (await g.innerText()).includes('That code is wrong or has expired'));
    await g.locator('input[autocomplete=one-time-code]').fill('123456');
    await g.getByRole('button', { name: 'Sign in' }).click(); await p.waitForTimeout(800);
    await p.locator('[role=alertdialog]').getByRole('button', { name: 'OK' }).click({ timeout: 2000 }).catch(() => {});
    await p.waitForTimeout(200);
    return g;
  };
  const email = 'test@example.com';
  try {
    // Phone A: has data, signs in -> uploads it
    const A = await phone({ ...seed, settings: { ...seed.settings, lang: 'en' } });
    const gA = await signIn(A.p, email);
    check('A shows signed in', (await gA.innerText()).includes(email));
    const up = users.get(email);
    check('A uploaded its data', !!up && up.data.entries.length === seed.entries.length);

    // Phone B: different data, signs in -> merged both ways
    const bEntry = { id: 'phone-b-1', date: seed.entries[0].date, meal: 'snacks', foodId: 'x', name: 'Banana', grams: 120, nutrients: { kcal: 107 } };
    const B = await phone({ ...seed, entries: [bEntry], sessions: [], body: [], settings: { ...seed.settings, lang: 'en' } });
    await signIn(B.p, email);
    const bState = await B.p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    check('B now has A’s data plus its own', bState.entries.length === seed.entries.length + 1 && bState.entries.some((e) => e.id === 'phone-b-1'));
    check('cloud has the merged data', users.get(email).data.entries.length === seed.entries.length + 1);

    // Phone A: sync now -> receives B's entry
    const gA2 = await openAccount(A.p);
    await gA2.getByRole('button', { name: 'Sync now' }).click(); await A.p.waitForTimeout(800);
    const aState = await A.p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    check('A received B’s entry', aState.entries.some((e) => e.id === 'phone-b-1'));

    // A deletes an entry; B syncs and the deletion carries over (no resurrection)
    await A.p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('forge.state.v1'));
      s.entries = s.entries.filter((e) => e.id !== 'phone-b-1');
      localStorage.setItem('forge.state.v1', JSON.stringify(s));
    });
    await A.p.reload(); await A.p.waitForTimeout(1200);
    const gA3 = await openAccount(A.p);
    await gA3.getByRole('button', { name: 'Sync now' }).click(); await A.p.waitForTimeout(800);
    const gB = await openAccount(B.p);
    await gB.getByRole('button', { name: 'Sync now' }).click(); await B.p.waitForTimeout(800);
    const bState2 = await B.p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    check('deletion synced to B', !bState2.entries.some((e) => e.id === 'phone-b-1'));

    // Delete account on B: cloud copy gone, local data kept
    const gB2 = await openAccount(B.p);
    await gB2.getByRole('button', { name: 'Delete account' }).click(); await B.p.waitForTimeout(300);
    await B.p.locator('[role=alertdialog]').getByRole('button', { name: 'Delete account' }).click();
    await B.p.waitForTimeout(800);
    await B.p.locator('[role=alertdialog]').getByRole('button', { name: 'OK' }).click({ timeout: 2000 }).catch(() => {});
    check('account deleted in cloud', !users.has(email));
    const bState3 = await B.p.evaluate(() => JSON.parse(localStorage.getItem('forge.state.v1')));
    check('local data kept after deleting account', bState3.entries.length > 0);
    const gB3 = await openAccount(B.p); const txt = await gB3.innerText(); if (!txt.includes('Send sign-in code')) console.log('B view text:', txt.slice(0, 300));
    check('B back to signed-out view', txt.includes('Send sign-in code'));

    const errs = [...A.errs, ...B.errs];
    console.log('errors:', errs.length ? errs : 'none');
    if (errs.length) process.exitCode = 1;
  } catch (e) { fail(e.message.split('\n')[0]); }
  await b.close();
})();
