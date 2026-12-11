// Export the stick figures for the app. Serve this folder (python3 -m http.server 8765), then:
//   node design/exercise-figures/3d/export-app.cjs
// Writes public/figures/<exercise id>.fig (gzip JSON {vb, muscles, frames}) and thumbs.fig ({id: [vb, frame]}).
const { chromium } = require('playwright'); const fs = require('fs'); const zlib = require('zlib'); const path = require('path');
const FRAMES = 36, THUMB = 18;
const src = fs.readFileSync(path.join(__dirname, '../../../src/data/exercises.ts'), 'utf8');
const names = [...src.matchAll(/^\s*E\('((?:[^'\\]|\\.)+)'/gm)].map((m) => m[1].replace(/\\'/g, "'"));
const id = (name) => 'x-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
const out = path.join(__dirname, '../../../public/figures');
(async () => {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage(); const thumbs = {};
  for (const name of names) {
    await p.goto(`http://localhost:8765/stick2d.html?ex=${encodeURIComponent(name)}&still=1&theme=app`);
    await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
    const d = await p.evaluate((k) => window.exportFrames(k), FRAMES);
    fs.writeFileSync(`${out}/${id(name)}.fig`, zlib.gzipSync(JSON.stringify(d), { level: 9 }));
    thumbs[id(name)] = [d.vb, d.frames[THUMB]];
  }
  fs.writeFileSync(`${out}/thumbs.fig`, zlib.gzipSync(JSON.stringify(thumbs), { level: 9 }));
  await b.close(); console.log(names.length, 'exercises');
})();
