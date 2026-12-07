// Builds the static website for voimoapp.com into site/dist.
// Pages in English (/) and Finnish (/fi/): home, features, pricing, roadmap, about (text in site/content.mjs);
// legal pages from docs/legal in en/fi/sv.
// Usage: node site/build.mjs   — then deploy site/dist (Cloudflare Pages).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAV, HOME, FEATURES, PRICING, ROADMAP, ABOUT } from './content.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'dist');
const SITE = 'https://voimoapp.com';
const EMAIL = 'hello.voimo@gmail.com';
const YEAR = new Date().getFullYear();

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(path.join(HERE, 'assets'), path.join(OUT, 'assets'), { recursive: true });
for (const f of ['bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2', 'figtree/files/figtree-latin-400-normal.woff2', 'figtree/files/figtree-latin-600-normal.woff2', 'figtree/files/figtree-latin-700-normal.woff2'])
  fs.copyFileSync(path.join(ROOT, 'node_modules/@fontsource', f), path.join(OUT, 'assets', path.basename(f)));
const badge = fs.readFileSync(path.join(HERE, 'assets/voimo-badge.svg'), 'utf8').replace(/<!--[\s\S]*?-->/, '');

// ---------- tiny Markdown → HTML (headings, lists, bold/italic, paragraphs) ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|\W)\*(?!\s)(.+?)\*(?=\W|$)/g, '$1<em>$2</em>')
  .replace(/\b([\w.+-]+@[\w-]+\.[\w.]+)\b/g, '<a href="mailto:$1">$1</a>').replace(/\b(www\.[\w.-]+\.\w+)\b/g, '<a href="https://$1" rel="noopener">$1</a>');
function md(text) {
  const out = []; let list = null; let para = [];
  const flushP = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const flushL = () => { if (list) { out.push(`<${list.t}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.t}>`); list = null; } };
  for (const line of text.split('\n')) {
    const h = /^(#{1,3})\s+(.*)/.exec(line), ul = /^\s*[-*]\s+(.*)/.exec(line), ol = /^\s*\d+\.\s+(.*)/.exec(line);
    if (h) { flushP(); flushL(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); }
    else if (ul || ol) { flushP(); const t = ul ? 'ul' : 'ol'; if (!list || list.t !== t) { flushL(); list = { t, items: [] }; } list.items.push((ul || ol)[1]); }
    else if (!line.trim()) { flushP(); flushL(); }
    else if (list && /^\s{2,}\S/.test(line)) list.items[list.items.length - 1] += ' ' + line.trim();
    else { flushL(); para.push(line.trim()); }
  }
  flushP(); flushL();
  return out.join('\n');
}

// ---------- shared page shell ----------
const css = `
:focus-visible{outline:3px solid #ffb547;outline-offset:3px;border-radius:6px}
@font-face{font-family:Brico;font-weight:800;font-display:swap;src:url(/assets/bricolage-grotesque-latin-800-normal.woff2) format('woff2')}
@font-face{font-family:Fig;font-weight:400;font-display:swap;src:url(/assets/figtree-latin-400-normal.woff2) format('woff2')}
@font-face{font-family:Fig;font-weight:600;font-display:swap;src:url(/assets/figtree-latin-600-normal.woff2) format('woff2')}
@font-face{font-family:Fig;font-weight:700;font-display:swap;src:url(/assets/figtree-latin-700-normal.woff2) format('woff2')}
:root{--bg:#121014;--surface:#1c181b;--line:rgba(244,236,232,.09);--text:#f4ece8;--muted:#a39590;--accent:#ff7a3d;--accent2:#ffb547}
*{box-sizing:border-box}html{scroll-behavior:smooth;background:var(--bg)}
body{margin:0;background:radial-gradient(90% 60% at 50% -10%,rgba(255,122,61,.18),transparent 65%),var(--bg);color:var(--text);font-family:Fig,system-ui,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:var(--accent2)}
.wrap{max-width:1080px;margin:0 auto;padding:0 22px}
nav{display:flex;align-items:center;justify-content:space-between;padding:18px 0}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--text);font:800 24px Brico;letter-spacing:-.02em}
.brand svg{width:36px;height:36px}
.langs a{color:var(--muted);text-decoration:none;font-weight:600;font-size:14px;margin-left:14px}
.langs a.on{color:var(--text)}
h1,h2,h3{font-family:Brico,sans-serif;letter-spacing:-.02em;line-height:1.1}
.hero{text-align:center;padding:56px 0 24px}
.hero .mark{width:120px;height:120px;margin:0 auto 18px;filter:drop-shadow(0 18px 40px rgba(255,122,61,.35))}
.hero h1{font-size:clamp(44px,8vw,84px);margin:0}
.tag{font-size:clamp(20px,3vw,28px);font-weight:700;color:#e8dcd6;margin:14px 0 6px}
.sub{color:var(--muted);font-size:18px;max-width:620px;margin:0 auto}
.soon{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:28px 0 0}
.pill{border:1px solid rgba(255,145,71,.35);background:rgba(255,122,61,.12);color:var(--accent2);border-radius:99px;padding:10px 18px;font-weight:700}
.btn{display:inline-block;background:var(--accent);color:#1a0f0a;text-decoration:none;font-weight:700;border-radius:99px;padding:12px 22px;margin-top:22px}
.phones{display:flex;gap:18px;justify-content:center;align-items:flex-end;padding:48px 0 20px;overflow:hidden}
.phone{width:220px;flex:none;border-radius:36px;padding:8px;background:#2a2327;box-shadow:0 40px 80px -30px #000,0 0 0 1px rgba(255,255,255,.06)}
.phone img{width:100%;display:block;border-radius:29px}
.phone.big{width:250px}
@media(max-width:760px){.phone:nth-child(1),.phone:nth-child(5){display:none}.phone{width:150px}.phone.big{width:180px}}
.features{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:40px 0}
@media(max-width:860px){.features{grid-template-columns:1fr 1fr}}@media(max-width:560px){.features{grid-template-columns:1fr}}
.card{background:rgba(28,24,27,.8);border:1px solid var(--line);border-radius:22px;padding:22px}
.card .ico{font-size:26px}.card h3{font-size:20px;margin:10px 0 6px}.card p{color:var(--muted);margin:0}
.private{text-align:center;padding:30px 0 50px}.private h2{font-size:clamp(28px,4vw,40px);margin:0 0 10px}.private p{color:var(--muted);max-width:640px;margin:0 auto}
footer{border-top:1px solid var(--line);padding:28px 0 40px;color:var(--muted);font-size:14px}
footer .links a{color:var(--muted);margin-right:16px}
.doc{max-width:760px;margin:0 auto;padding:10px 22px 60px}
.doc h1{font-size:clamp(32px,5vw,44px)}.doc h2{font-size:24px;margin-top:34px}.doc h3{font-size:19px}
.doc p,.doc li{color:#e3d8d3}.doc li{margin:6px 0}
.doclangs{margin:6px 0 10px}.doclangs a{margin-right:14px;font-weight:600}
.right{display:flex;align-items:center;gap:22px}
.menu{display:flex;gap:20px;align-items:center}
.menu a{color:var(--muted);text-decoration:none;font-weight:600;font-size:15px}.menu a.on,.menu a:hover{color:var(--text)}
@media(max-width:760px){nav{flex-wrap:wrap;row-gap:10px}.right{display:contents}.langs{order:2}.menu{order:3;width:100%;gap:16px;overflow-x:auto;padding-bottom:4px}}
.page-h{text-align:center;padding:44px 0 8px}.page-h h1{font-size:clamp(36px,6vw,58px);margin:0}
.lead{color:var(--muted);font-size:19px;max-width:680px;margin:14px auto 0}
.band{text-align:center;padding:36px 0}.band h2{font-size:clamp(26px,4vw,38px);margin:0 0 10px}.band p{color:var(--muted);max-width:660px;margin:0 auto}
.btn.ghost{background:none;color:var(--text);border:1px solid var(--line);margin-left:8px}
.fsecs{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:30px 0 50px}@media(max-width:760px){.fsecs{grid-template-columns:1fr}}
.fsec h2{font-size:24px;margin:0 0 4px}.fsec>p{color:var(--muted);margin:0 0 10px}
.fsec ul,.plan ul{margin:0;padding-left:20px}.fsec li,.plan li{margin:7px 0;color:#e3d8d3}
.frows{padding:20px 0 50px}
.frow{display:grid;grid-template-columns:1fr 300px;gap:56px;align-items:center;padding:44px 0;border-bottom:1px solid var(--line)}
.frow.flip{grid-template-columns:300px 1fr}.frow.flip .fshot{order:-1}
.ftext h2{font-size:clamp(26px,3.4vw,36px);margin:0 0 6px}.fintro{color:var(--muted);font-size:18px;margin:0 0 14px}
.ftext ul{margin:0;padding-left:20px}.ftext li{margin:8px 0;color:#e3d8d3}
.fshot{position:relative;display:flex;justify-content:center}
.fshot::before{content:"";position:absolute;inset:8% -10%;background:radial-gradient(closest-side,rgba(255,122,61,.28),transparent);filter:blur(10px);z-index:-1}
.fshot .phone{width:260px}
.fwide{margin-top:40px}
@media(max-width:760px){.frow,.frow.flip{grid-template-columns:1fr;gap:26px;padding:34px 0}.frow.flip .fshot{order:0}.fshot .phone{width:220px}}
.tagsoon{display:inline-block;font-size:12px;font-weight:700;color:var(--accent2);border:1px solid rgba(255,181,71,.4);border-radius:99px;padding:1px 8px;margin-left:6px;vertical-align:1px}
.plans{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:30px 0 10px;max-width:900px;margin:0 auto}@media(max-width:700px){.plans{grid-template-columns:1fr}}
.plan h2{font-size:22px;margin:0}.plan .price{font:800 46px Brico;margin:10px 0 0;color:var(--text)}.plan .per{color:var(--muted);margin:0 0 16px}
.plan.prem{border-color:rgba(255,122,61,.55);background:linear-gradient(160deg,rgba(255,122,61,.16),rgba(28,24,27,.85) 55%)}
.small{color:var(--muted);text-align:center;margin:10px auto 0;max-width:720px}
.faq{max-width:760px;margin:0 auto;padding:30px 0 50px}.faq h2{font-size:28px}
.faq details{border:1px solid var(--line);border-radius:16px;padding:14px 18px;margin:10px 0;background:rgba(28,24,27,.6)}
.faq summary{font-weight:700;cursor:pointer}.faq p{color:var(--muted);margin:10px 0 0}
.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;padding:30px 0 20px}@media(max-width:980px){.cols{grid-template-columns:1fr 1fr}}@media(max-width:560px){.cols{grid-template-columns:1fr}}
.col h2{font-size:21px;margin:0;display:flex;align-items:center;gap:8px}.col .when{color:var(--muted);font-size:14px;margin:4px 0 12px}
.col ul{list-style:none;margin:0;padding:0}.col li{padding:9px 0;border-top:1px solid var(--line);color:#e3d8d3}
.dot{width:10px;height:10px;border-radius:50%;display:inline-block;flex:none}
.d0{background:#5bd68a}.d1{background:var(--accent)}.d2{background:var(--accent2)}.d3{background:var(--muted)}
.about{max-width:760px;margin:0 auto;padding:10px 22px 50px}.about p{color:#e3d8d3;font-size:18px}
.about ul{padding-left:20px}.about li{margin:7px 0;color:#e3d8d3}
`;
const page = ({ lang, title, desc, body, canonical, og }) => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${canonical}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${canonical}"><meta property="og:image" content="${SITE}/assets/${og}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#121014"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<style>${css}</style></head><body>${body}</body></html>`;
const write = (rel, html) => { const f = path.join(OUT, rel, 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };

// ---------- home pages ----------
const T = {
  en: {
    title: 'Voimo — Training & Nutrition', desc: 'Strength training, food tracking and coaching in one simple but smart app.',
    tag: 'Training, nutrition and coaching in one simple but smart app.',
    soon: ['Coming soon to Google Play', 'App Store later'], cta: 'Get notified at launch',
    features: [['🏋️', 'Train smarter', 'Log workouts fast. Weight suggestions tell you when to add weight and when to hold back.'],
      ['🥗', 'Eat with a plan', 'Calories, macros, vitamins and Nordic foods. Meal plans that follow your training days.'],
      ['🧭', 'A coach that adapts', 'Clear advice from your real progress. An AI chat for your questions is coming soon.'],
      ['🌙', 'Listens to your body', 'Daily readiness check, optional cycle-aware advice and gut-health tools.'],
      ['🔥', 'Stay motivated', 'Streaks, badges, strength levels and weekly recaps.'],
      ['🇫🇮', 'Made in Finland', 'In English, Finnish and Swedish. Built around Nordic food and everyday life.']],
    privH: 'Private by design', privP: 'Voimo works fully without an account — your data stays on your phone. An optional free account backs it up on servers in the EU. No ads, and we never sell your data.',
    links: ['Privacy policy', 'Terms of use', 'Health & safety'], contact: 'Contact', legalLang: 'en',
  },
  fi: {
    title: 'Voimo — Treeni & ravinto', desc: 'Voimaharjoittelu, ruokapäiväkirja ja valmennus yhdessä yksinkertaisessa mutta fiksussa sovelluksessa.',
    tag: 'Treeni, ravinto ja valmennus yhdessä yksinkertaisessa mutta fiksussa sovelluksessa.',
    soon: ['Tulossa pian Google Playhin', 'App Store myöhemmin'], cta: 'Ilmoita minulle julkaisusta',
    features: [['🏋️', 'Treenaa fiksummin', 'Kirjaa treenit nopeasti. Painoehdotukset kertovat, milloin nostaa ja milloin pitää maltti.'],
      ['🥗', 'Syö suunnitelmallisesti', 'Kalorit, makrot, vitamiinit ja suomalaiset ruoat. Ateriasuunnitelmat treenipäiviesi mukaan.'],
      ['🧭', 'Mukautuva valmentaja', 'Selkeät neuvot todellisen kehityksesi pohjalta. Tekoälychat kysymyksillesi on tulossa pian.'],
      ['🌙', 'Kuuntelee kehoasi', 'Päivittäinen valmiuskysely, halutessasi kuukautiskierron huomiointi ja suoliston hyvinvoinnin työkalut.'],
      ['🔥', 'Pysy motivoituneena', 'Putket, merkit, voimatasot ja viikkoyhteenvedot.'],
      ['🇫🇮', 'Suomalainen', 'Suomeksi, ruotsiksi ja englanniksi. Tehty pohjoismaiseen ruokaan ja arkeen.']],
    privH: 'Yksityisyys edellä', privP: 'Voimo toimii täysin ilman tiliä – tietosi pysyvät puhelimessasi. Vapaaehtoinen ilmainen tili varmuuskopioi ne EU:ssa sijaitseville palvelimille. Ei mainoksia, eikä tietojasi myydä.',
    links: ['Tietosuojaseloste', 'Käyttöehdot', 'Terveys ja turvallisuus'], contact: 'Yhteystiedot', legalLang: 'fi',
  },
};
const P = (lang, slug = '') => `${lang === 'fi' ? '/fi' : ''}/${slug ? slug + '/' : ''}`;
const PAGES = ['features', 'pricing', 'roadmap', 'about'];
// `slug` = the page shown (null on pages that exist in one language only: the language links go home).
const nav = (lang, slug = null) => `<nav class="wrap"><a class="brand" href="${P(lang)}">${badge}<span>Voimo</span></a>
  <div class="right"><div class="menu">${PAGES.map((p) => `<a href="${P(lang, p)}" class="${slug === p ? 'on' : ''}">${NAV[lang][p]}</a>`).join('')}</div>
  <div class="langs"><a href="${P('en', slug ?? '')}" class="${lang === 'en' ? 'on' : ''}">EN</a><a href="${P('fi', slug ?? '')}" class="${lang === 'fi' ? 'on' : ''}">FI</a></div></div></nav>`;
const legalBase = (l) => (l === 'en' ? '' : '/' + l);
const footer = (t, l) => `<footer><div class="wrap"><div class="links">${PAGES.map((p) => `<a href="${P(l === 'fi' ? 'fi' : 'en', p)}">${NAV[l === 'fi' ? 'fi' : 'en'][p]}</a>`).join('')}</div>
  <div class="links" style="margin-top:8px"><a href="${legalBase(l)}/privacy/">${t.links[0]}</a><a href="${legalBase(l)}/terms/">${t.links[1]}</a><a href="${legalBase(l)}/health/">${t.links[2]}</a></div>
  <p>${t.contact}: <a href="mailto:${EMAIL}">${EMAIL}</a> · © ${YEAR} Voimo · Jimmy Anders Holmi, Helsinki</p></div></footer>`;
for (const [lang, t] of Object.entries(T)) {
  const H = HOME[lang];
  const shots = ['4-coach', '1-today', '2-workout', '3-diet', '5-progress'];
  const ALT = {
    en: { '4-coach': 'Voimo coach screen with advice from your progress', '1-today': 'Voimo Today screen with the next workout, calories and protein', '2-workout': 'Logging a workout in Voimo with weight suggestions', '3-diet': 'Voimo food log with calories and macros', '5-progress': 'Voimo progress screen with strength levels and streaks' },
    fi: { '4-coach': 'Voimon valmentaja-näkymä: neuvot kehityksesi pohjalta', '1-today': 'Voimon Tänään-näkymä: seuraava treeni, kalorit ja proteiini', '2-workout': 'Treenin kirjaus Voimossa painoehdotuksineen', '3-diet': 'Voimon ruokapäiväkirja: kalorit ja makrot', '5-progress': 'Voimon kehitysnäkymä: voimatasot ja treeniputket' },
  }[lang];
  const notify = `mailto:${EMAIL}?subject=${encodeURIComponent(lang === 'fi' ? 'Ilmoita Voimon julkaisusta' : 'Notify me when Voimo launches')}`;
  const body = `${nav(lang, '')}
  <main><section class="hero wrap"><div class="mark">${badge}</div><h1>Voimo</h1><p class="tag">${H.tag}</p>
    <div class="soon">${H.soon.map((x) => `<span class="pill">${x}</span>`).join('')}</div>
    <a class="btn" href="${notify}">${H.cta}</a><a class="btn ghost" href="${P(lang, 'features')}">${H.more}</a></section>
  <section class="phones wrap">${shots.map((x, i) => `<div class="phone${i === 2 ? ' big' : ''}"><img src="/assets/screen-${lang}-${x}.jpg" alt="${ALT[x]}" loading="${i === 2 ? 'eager' : 'lazy'}" width="520"></div>`).join('')}</section>
  <section class="band wrap"><h2>${H.twoH}</h2><p>${H.twoP}</p></section>
  <section class="features wrap">${H.highlights.map(([i, h, x]) => `<div class="card"><div class="ico">${i}</div><h3>${h}</h3><p>${x}</p></div>`).join('')}</section>
  <section class="private wrap"><h2>${H.privH}</h2><p>${H.privP}</p></section>
  <section class="band wrap"><h2>${H.nextH}</h2><p>${H.nextP}</p><a class="btn" href="${P(lang, 'roadmap')}">${H.nextCta}</a></section></main>${footer(t, t.legalLang)}`;
  write(lang === 'en' ? '' : 'fi', page({ lang, title: H.title, desc: H.desc, body, canonical: P(lang), og: `og-${lang}.jpg` }));

  // Features
  const F = FEATURES[lang];
  write(P(lang, 'features').slice(1), page({ lang, title: F.title, desc: F.lead, canonical: P(lang, 'features'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'features')}<main class="wrap"><section class="page-h"><h1>${F.h1}</h1><p class="lead">${F.lead}</p></section>
    <section class="frows">${F.sections.map(([h, intro, items], i) => { const shot = F.shots[i];
      const list = `<ul>${items.map((it) => Array.isArray(it) ? `<li>${it[0]}<span class="tagsoon">${F.soonLabel}</span></li>` : `<li>${it}</li>`).join('')}</ul>`;
      return shot ? `<div class="frow${i % 2 ? ' flip' : ''}"><div class="ftext"><h2>${h}</h2><p class="fintro">${intro}</p>${list}</div>
        <div class="fshot"><div class="phone"><img src="/assets/screen-${lang}-${shot}.jpg" alt="${h.replace(/^\S+\s/, '')} — Voimo" loading="lazy" width="520"></div></div></div>`
        : `<div class="card fsec fwide"><h2>${h}</h2><p>${intro}</p>${list}</div>`; }).join('')}</section></main>${footer(t, t.legalLang)}` }));

  // Pricing
  const R = PRICING[lang];
  const plan = (x, cls) => `<div class="card plan ${cls}"><h2>${x.name}</h2><p class="price">${x.price}</p><p class="per">${x.per}${x.year ? `<br>${x.year}` : ''}</p><ul>${x.items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`;
  write(P(lang, 'pricing').slice(1), page({ lang, title: R.title, desc: R.lead, canonical: P(lang, 'pricing'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'pricing')}<main class="wrap"><section class="page-h"><h1>${R.h1}</h1><p class="lead">${R.lead}</p></section>
    <section class="plans">${plan(R.free, '')}${plan(R.prem, 'prem')}</section>
    <p class="small">${R.trial} ${R.founding}</p><p class="small"><strong>${R.note}</strong></p>
    <section class="faq"><h2>${R.faqH}</h2>${R.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section></main>${footer(t, t.legalLang)}` }));

  // Roadmap
  const M = ROADMAP[lang];
  write(P(lang, 'roadmap').slice(1), page({ lang, title: M.title, desc: M.lead, canonical: P(lang, 'roadmap'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'roadmap')}<main class="wrap"><section class="page-h"><h1>${M.h1}</h1><p class="lead">${M.lead}</p></section>
    <section class="cols">${M.cols.map(([h, when, items], i) => `<div class="card col"><h2><span class="dot d${i}"></span>${h}</h2><p class="when">${when}</p><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</section>
    <section class="band"><h2>${M.askH}</h2><p>${M.askP}</p><a class="btn" href="mailto:${EMAIL}?subject=${encodeURIComponent(M.askSubject)}">${M.askCta}</a></section></main>${footer(t, t.legalLang)}` }));

  // About
  const A = ABOUT[lang];
  write(P(lang, 'about').slice(1), page({ lang, title: A.title, desc: A.paras[0], canonical: P(lang, 'about'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'about')}<main class="about"><section class="page-h" style="text-align:left"><h1>${A.h1}</h1></section>${A.paras.map((x) => `<p>${x}</p>`).join('')}
    <h2>${A.promiseH}</h2><ul>${A.promise.map((x) => `<li>${x}</li>`).join('')}</ul>
    <h2>${A.contactH}</h2><p>${A.contactP} <a href="mailto:${EMAIL}">${EMAIL}</a></p></main>${footer(t, t.legalLang)}` }));
}

// ---------- legal pages (en, fi, sv) ----------
const DOCS = { privacy: 'privacy-policy', terms: 'terms-of-use', health: 'health-notice' };
const LNAME = { en: 'English', fi: 'Suomi', sv: 'Svenska' };
for (const l of ['en', 'fi', 'sv']) for (const [slug, file] of Object.entries(DOCS)) {
  const src = fs.readFileSync(path.join(ROOT, 'docs/legal', file + (l === 'en' ? '' : '.' + l) + '.md'), 'utf8');
  const title = (/^#\s+(.*)/m.exec(src) || [, 'Voimo'])[1];
  const t = T[l === 'sv' ? 'en' : l];
  const body = `${nav(l === 'fi' ? 'fi' : 'en')}
  <main class="doc"><div class="doclangs">${['en', 'fi', 'sv'].map((x) => `<a href="${legalBase(x)}/${slug}/">${LNAME[x]}</a>`).join('')}</div>${md(src)}</main>${footer(t, l === 'sv' ? 'en' : l)}`;
  write(`${l === 'en' ? '' : l + '/'}${slug}`, page({ lang: l, title, desc: title, body, canonical: `${legalBase(l)}/${slug}/`, og: `og-${l === 'fi' ? 'fi' : 'en'}.jpg` }));
}

// ---------- account deletion page (required by Google Play) ----------
const DEL = {
  en: { title: 'Delete your Voimo account', html: `<h1>Delete your Voimo account</h1>
<p>A Voimo account is optional. It stores your email address and a backup of your app data (training, food, body and other logs) in the EU.</p>
<h2>Delete it in the app</h2>
<ol><li>Open Voimo and go to <strong>Profile</strong>.</li><li>Open <strong>Account &amp; backup</strong>.</li><li>Tap <strong>Delete account</strong> and confirm.</li></ol>
<p>This permanently deletes your account, your email address and your cloud backup right away. Data stored on your phone stays there until you delete it (Profile → Your data → Delete all data) or uninstall the app.</p>
<h2>Can’t use the app?</h2>
<p>Email <a href="mailto:hello.voimo@gmail.com?subject=Delete%20my%20Voimo%20account">hello.voimo@gmail.com</a> from the address you signed in with and ask us to delete your account. We delete the account and all its data within 30 days and confirm by email.</p>
<h2>What is kept</h2>
<p>Nothing from your account is kept after deletion, except copies in our hosting provider’s short-term system backups, which expire automatically on the provider’s own schedule. See the <a href="/privacy/">privacy policy</a> for details.</p>` },
  fi: { title: 'Poista Voimo-tilisi', html: `<h1>Poista Voimo-tilisi</h1>
<p>Voimo-tili on vapaaehtoinen. Siihen tallennetaan sähköpostiosoitteesi ja varmuuskopio sovelluksen tiedoista (treenit, ruoka, keho ja muut kirjaukset) EU:ssa.</p>
<h2>Poista tili sovelluksessa</h2>
<ol><li>Avaa Voimo ja siirry <strong>Profiiliin</strong>.</li><li>Avaa <strong>Tili ja varmuuskopio</strong>.</li><li>Napauta <strong>Poista tili</strong> ja vahvista.</li></ol>
<p>Tili, sähköpostiosoitteesi ja pilvivarmuuskopio poistetaan pysyvästi heti. Puhelimeen tallennetut tiedot säilyvät, kunnes poistat ne (Profiili → Tietosi → Poista kaikki tiedot) tai poistat sovelluksen.</p>
<h2>Etkö pääse sovellukseen?</h2>
<p>Lähetä sähköpostia osoitteeseen <a href="mailto:hello.voimo@gmail.com?subject=Poista%20Voimo-tilini">hello.voimo@gmail.com</a> siitä osoitteesta, jolla kirjauduit, ja pyydä tilin poistoa. Poistamme tilin ja kaikki sen tiedot 30 päivän kuluessa ja vahvistamme poiston sähköpostilla.</p>
<h2>Mitä säilytetään</h2>
<p>Tilistäsi ei säilytetä mitään poiston jälkeen, lukuun ottamatta palveluntarjoajamme lyhytaikaisia järjestelmävarmuuskopioita, jotka vanhenevat automaattisesti palveluntarjoajan oman aikataulun mukaan. Lisätietoja <a href="/fi/privacy/">tietosuojaselosteessa</a>.</p>` },
};
for (const [l, d] of Object.entries(DEL)) {
  const base = l === 'en' ? '' : '/fi';
  write(`${l === 'en' ? '' : 'fi/'}delete-account`, page({ lang: l, title: d.title, desc: d.title, canonical: `${base}/delete-account/`, og: `og-${l}.jpg`,
    body: `${nav(l)}<main class="doc">${d.html}</main>${footer(T[l], l)}` }));
}

// 404 + robots
fs.writeFileSync(path.join(OUT, '404.html'), page({ lang: 'en', title: 'Voimo', desc: 'Page not found', canonical: '/', og: 'og-en.jpg', body: `${nav('en')}<main class="hero wrap"><h1>404</h1><p class="sub">This page doesn’t exist. <a href="/">Go to the home page</a>.</p></main>` }));
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
const urls = ['/', '/fi/', ...PAGES.flatMap((p) => [`/${p}/`, `/fi/${p}/`]), '/delete-account/', '/fi/delete-account/', ...['', '/fi', '/sv'].flatMap((b) => Object.keys(DOCS).map((s) => `${b}/${s}/`))];
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('')}</urlset>\n`);
console.log('built', urls.length, 'pages into', path.relative(ROOT, OUT));
