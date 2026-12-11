// Runs every end-to-end suite against the built app. Usage: npm run test:e2e
// - Serves dist/ on http://localhost:4173 (reuses a server that's already running).
// - Copies the test data to a temp folder and moves its dates up to today, so checks like
//   "logged in the last 14 days" never go stale. seed-proto keeps its dates (that suite needs them).
// - A suite fails if it exits non-zero, prints FAIL, or prints nothing.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SUITES = ['e2e', 'meattest', 'numfield', 'plans', 'visual', 'protoui', 'histui', 'consent', 'bug', 'account', 'nudge', 'coach', 'proto', 'art', 'histai', 'importui', 'recipesui', 'aiui', 'labsui', 'piecesui', 'exercisesui', 'memoryui', 'lowhistui', 'ingredientsui', 'gameui', 'figuresui'];
const only = process.argv.slice(2);

// ---- test data, shifted to today ----
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voimo-e2e-'));
const today = new Date(); today.setHours(12, 0, 0, 0);
for (const f of fs.readdirSync(path.join(HERE, 'seeds'))) {
  let raw = fs.readFileSync(path.join(HERE, 'seeds', f), 'utf8');
  if (f !== 'seed-proto.json') {
    const dates = [...raw.matchAll(/"(20\d\d-\d\d-\d\d)"/g)].map((m) => m[1]).sort();
    const latest = new Date(dates.at(-1) + 'T12:00:00');
    const days = Math.round((today - latest) / 86400000);
    if (days > 0) {
      const shift = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + days); return x.toISOString().slice(0, 10); };
      raw = raw.replace(/"(20\d\d-\d\d-\d\d)/g, (_, d) => '"' + shift(d));
      raw = raw.replace(/"(startedAt|endedAt|at)":(\d{13})/g, (_, k, ms) => `"${k}":${Number(ms) + days * 86400000}`);
    }
  }
  fs.writeFileSync(path.join(dir, f), raw);
}

// ---- server ----
const up = async () => { try { return (await fetch('http://localhost:4173/')).ok; } catch { return false; } };
let server;
if (!(await up())) {
  server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}

// ---- run ----
const results = [];
for (const s of SUITES.filter((x) => !only.length || only.includes(x))) {
  const t = Date.now();
  const r = spawnSync('node', [path.join(HERE, s + '.cjs'), dir], { cwd: ROOT, encoding: 'utf8', timeout: 240000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const ok = r.status === 0 && !/\bFAIL\b/.test(out) && out.trim().length > 0;
  results.push({ s, ok });
  console.log(`${ok ? '✓' : '✗'} ${s.padEnd(10)} ${((Date.now() - t) / 1000).toFixed(1)}s  ${out.trim().split('\n').at(-1)?.slice(0, 100) ?? ''}`);
  if (!ok) console.log(out.split('\n').slice(-15).map((l) => '    ' + l).join('\n'));
}
server?.kill();
fs.rmSync(dir, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} suites failed` : `\nAll ${results.length} suites passed`);
process.exit(failed ? 1 : 0);
