// Builds the static website for voimoapp.com into site/dist.
// Pages in English (/) and Finnish (/fi/): home, features, pricing, roadmap, about (text in site/content.mjs);
// legal pages from docs/legal in en/fi/sv. Fonts: Instrument Sans + Instrument Serif (Google Fonts, served from this site).
// Usage: node site/build.mjs   — then copy site/dist to the voimo-site repository (GitHub Pages).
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
const FONTS = [['instrument-sans', [400, 500, 600, 700], ['normal']], ['instrument-serif', [400], ['normal', 'italic']]];
for (const [name, weights, styles] of FONTS) for (const w of weights) for (const st of styles)
  fs.copyFileSync(path.join(ROOT, 'node_modules/@fontsource', name, 'files', `${name}-latin-${w}-${st}.woff2`), path.join(OUT, 'assets', `${name}-${w}-${st}.woff2`));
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
@font-face{font-family:Sans;font-weight:400;font-display:swap;src:url(/assets/instrument-sans-400-normal.woff2) format('woff2')}
@font-face{font-family:Sans;font-weight:500;font-display:swap;src:url(/assets/instrument-sans-500-normal.woff2) format('woff2')}
@font-face{font-family:Sans;font-weight:600;font-display:swap;src:url(/assets/instrument-sans-600-normal.woff2) format('woff2')}
@font-face{font-family:Sans;font-weight:700;font-display:swap;src:url(/assets/instrument-sans-700-normal.woff2) format('woff2')}
@font-face{font-family:Serif;font-weight:400;font-style:normal;font-display:swap;src:url(/assets/instrument-serif-400-normal.woff2) format('woff2')}
@font-face{font-family:Serif;font-weight:400;font-style:italic;font-display:swap;src:url(/assets/instrument-serif-400-italic.woff2) format('woff2')}
:root{--page:#ece4dc;--bg:#f8f3ee;--card:#fffcf9;--ink:#1d1517;--muted:#6e615c;--line:rgba(29,21,23,.11);--accent:#d9531a;--peach:#ffe3d1;--peach2:#fff1e7}
*{box-sizing:border-box}html{scroll-behavior:smooth;background:var(--page)}
body{margin:0;background:var(--page);color:var(--ink);font-family:Sans,system-ui,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased;padding:18px}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px;border-radius:6px}
a{color:var(--accent)}
.frame{max-width:1240px;margin:0 auto;background:var(--bg);border-radius:30px;overflow:hidden}
.wrap{max-width:1120px;margin:0 auto;padding:0 40px}
h1,h2,h3{font-family:Sans,sans-serif;font-weight:700;letter-spacing:-.035em;line-height:1}
h1 em,h2 em{font-family:Serif,serif;font-weight:400;font-style:italic;letter-spacing:-.01em;color:var(--accent)}
nav{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:24px 0}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font-weight:700;font-size:22px;letter-spacing:-.02em}
.brand svg{width:32px;height:32px}
.menu{display:flex;gap:34px}.menu a{color:var(--ink);opacity:.72;text-decoration:none;font-weight:500;font-size:15px}.menu a.on,.menu a:hover{opacity:1}
.navr{display:flex;align-items:center;gap:16px}
.langs a{color:var(--muted);text-decoration:none;font-weight:600;font-size:13px;margin-left:10px}.langs a.on{color:var(--ink)}
.pill{display:inline-block;border:1.5px solid var(--ink);color:var(--ink);text-decoration:none;border-radius:99px;padding:9px 18px;font-weight:600;font-size:15px}
.btn{display:inline-block;background:var(--ink);color:#fff;text-decoration:none;font-weight:600;border-radius:99px;padding:14px 26px;font-size:16px}
.btn.light{background:none;color:var(--ink);border:1.5px solid var(--ink)}
@media(max-width:900px){nav{flex-wrap:wrap}.menu{order:3;width:100%;gap:22px;overflow-x:auto}.navr .pill{display:none}}
/* home hero */
.hero{position:relative;padding:34px 0 0}
.hero h1{font-size:clamp(54px,8.6vw,112px);margin:0;max-width:720px}
.hero h1 em{display:block;font-size:1.1em;line-height:.95}
.panel{position:relative;margin:34px 24px 24px;background:var(--peach);border-radius:24px;padding:44px 48px;min-height:330px;overflow:hidden}
.panel p{font-size:19px;line-height:1.5;max-width:500px;margin:0}
.panel .btn{margin-top:26px}
.stores{display:flex;align-items:center;gap:12px;margin-top:34px;font-size:14px;color:var(--ink)}
.stores span.chip{border:1.5px solid var(--ink);border-radius:99px;padding:6px 14px;font-weight:600}
.swoosh{position:absolute;right:-20px;bottom:-10px;width:820px;color:#e7b89a;pointer-events:none}
.heroPhone{position:absolute;right:90px;top:70px;z-index:2}
.phone{position:relative;width:290px;aspect-ratio:9/19.5;border-radius:50px;background:linear-gradient(145deg,#4b4347,#161216);padding:10px;box-shadow:0 50px 90px -34px rgba(60,30,15,.55),inset 0 0 0 2px rgba(255,255,255,.12)}
.phone img{width:100%;height:100%;object-fit:cover;object-position:top;border-radius:41px;display:block}
.phone::after{content:"";position:absolute;top:21px;left:50%;transform:translateX(-50%);width:88px;height:26px;border-radius:20px;background:#000}
@media(max-width:980px){.heroPhone{position:static;display:flex;justify-content:center;margin:30px 0 0}.panel{margin:30px 12px 12px;padding:32px 26px}.swoosh{display:none}}
/* sections */
section.sec{padding:70px 0}
.sec h2{font-size:clamp(34px,4.6vw,56px);margin:0 0 14px}
.lead{color:var(--muted);font-size:19px;max-width:640px;margin:0}
.center{text-align:center}.center .lead{margin:0 auto}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:34px}
@media(max-width:900px){.grid3{grid-template-columns:1fr 1fr}}@media(max-width:600px){.grid3{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:26px}
.card .ico{font-size:24px}.card h3{font-size:21px;margin:12px 0 8px;letter-spacing:-.02em}.card p{color:var(--muted);margin:0}
.shots{display:flex;gap:22px;justify-content:center;align-items:flex-end;padding:50px 0 0;overflow:hidden}
.shots .phone{width:210px;flex:none}.shots .phone.big{width:250px}
@media(max-width:800px){.shots .phone:nth-child(1),.shots .phone:nth-child(5){display:none}.shots .phone{width:150px}.shots .phone.big{width:180px}}
.soft{background:var(--peach2);border-radius:26px;margin:0 24px;padding:60px 0}
/* page headers */
.ph{padding:50px 0 20px}.ph h1{font-size:clamp(44px,7vw,88px);margin:0;max-width:900px}
.ph .lead{margin-top:18px}
/* features */
.frow{display:grid;grid-template-columns:1fr 320px;gap:70px;align-items:center;padding:56px 0;border-top:1px solid var(--line)}
.frow.flip{grid-template-columns:320px 1fr}.frow.flip .fshot{order:-1}
.ftext h2{font-size:clamp(30px,3.6vw,44px);margin:0 0 10px}.fintro{color:var(--muted);font-size:19px;margin:0 0 16px}
.ftext ul,.plan ul,.fsec ul{margin:0;padding-left:20px}.ftext li,.plan li,.fsec li{margin:8px 0}
.fshot{display:flex;justify-content:center;position:relative}
.fshot::before{content:"";position:absolute;inset:6% -6%;border-radius:40px;background:var(--peach)}
.fshot .phone{width:270px}
.fwide{margin:20px 0 60px}.fwide h2{font-size:32px;margin:0 0 8px}.fwide>p{color:var(--muted);margin:0 0 10px}
@media(max-width:860px){.frow,.frow.flip{grid-template-columns:1fr;gap:34px}.frow.flip .fshot{order:0}.fshot .phone{width:230px}}
.tagsoon{display:inline-block;font-size:12px;font-weight:700;color:var(--accent);border:1px solid rgba(217,83,26,.4);border-radius:99px;padding:1px 8px;margin-left:6px;vertical-align:1px}
/* pricing */
.plans{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:20px}@media(max-width:760px){.plans{grid-template-columns:1fr}}
.plan h2{font-size:24px;margin:0}.plan .price{font:700 56px Sans;letter-spacing:-.04em;margin:14px 0 0}.plan .per{color:var(--muted);margin:2px 0 18px}
.plan.prem{background:var(--peach);border-color:transparent}
.small{color:var(--muted);margin:18px 0 0}
.faq{max-width:780px;padding:60px 0 70px}.faq h2{font-size:40px}
.faq details{border-top:1px solid var(--line);padding:18px 0}.faq details:last-child{border-bottom:1px solid var(--line)}
.faq summary{font-weight:600;font-size:18px;cursor:pointer;list-style:none}.faq summary::after{content:"+";float:right;font-size:22px;line-height:1}
.faq details[open] summary::after{content:"–"}.faq p{color:var(--muted);margin:10px 0 0}
/* roadmap */
.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:20px}@media(max-width:980px){.cols{grid-template-columns:1fr 1fr}}@media(max-width:560px){.cols{grid-template-columns:1fr}}
.col h2{font-size:22px;margin:0;display:flex;align-items:center;gap:9px;letter-spacing:-.02em}.col .when{color:var(--muted);font-size:14px;margin:6px 0 12px}
.col ul{list-style:none;margin:0;padding:0}.col li{padding:10px 0;border-top:1px solid var(--line)}
.col.now{background:var(--peach)}
.dot{width:10px;height:10px;border-radius:50%;display:inline-block;flex:none}.d0{background:#2f9e5b}.d1{background:var(--accent)}.d2{background:#e8a53a}.d3{background:#a99c96}
/* about + legal */
.about{max-width:780px;padding-bottom:70px}.about p{font-size:19px}.about h2{font-size:34px;margin:44px 0 12px}.about li{margin:8px 0}
.doc{max-width:780px;margin:0 auto;padding:20px 40px 70px}
.doc h1{font-size:clamp(36px,5vw,52px)}.doc h2{font-size:26px;margin-top:36px}.doc h3{font-size:20px}.doc li{margin:6px 0}
.doclangs{margin:6px 0 10px}.doclangs a{margin-right:14px;font-weight:600}
footer{border-top:1px solid var(--line);padding:34px 0 40px;color:var(--muted);font-size:14px;margin-top:30px}
footer .links a{color:var(--ink);opacity:.75;margin-right:18px;text-decoration:none}footer .links a:hover{opacity:1}
@media(max-width:600px){body{padding:8px}.frame{border-radius:22px}.wrap,.doc{padding:0 20px}.soft{margin:0 8px}}
`;
const page = ({ lang, title, desc, body, canonical, og }) => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${canonical}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${canonical}"><meta property="og:image" content="${SITE}/assets/${og}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ece4dc"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/instrument-sans-700-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/assets/instrument-serif-400-italic.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style></head><body><div class="frame">${body}</div></body></html>`;
const write = (rel, html) => { const f = path.join(OUT, rel, 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };

// Labels shared with the legal pages.
const T = {
  en: { links: ['Privacy policy', 'Terms of use', 'Health & safety'], contact: 'Contact', legalLang: 'en' },
  fi: { links: ['Tietosuojaseloste', 'Käyttöehdot', 'Terveys ja turvallisuus'], contact: 'Yhteystiedot', legalLang: 'fi' },
};
const P = (lang, slug = '') => `${lang === 'fi' ? '/fi' : ''}/${slug ? slug + '/' : ''}`;
const PAGES = ['features', 'pricing', 'roadmap', 'about'];
const notify = (lang) => `mailto:${EMAIL}?subject=${encodeURIComponent(lang === 'fi' ? 'Ilmoita Voimon julkaisusta' : 'Notify me when Voimo launches')}`;
// `slug` = the page shown (null on pages that exist in one language only: the language links go home).
const nav = (lang, slug = null) => `<div class="wrap"><nav><a class="brand" href="${P(lang)}">${badge}<span>Voimo</span></a>
  <div class="menu">${PAGES.map((p) => `<a href="${P(lang, p)}" class="${slug === p ? 'on' : ''}">${NAV[lang][p]}</a>`).join('')}</div>
  <div class="navr"><div class="langs"><a href="${P('en', slug ?? '')}" class="${lang === 'en' ? 'on' : ''}">EN</a><a href="${P('fi', slug ?? '')}" class="${lang === 'fi' ? 'on' : ''}">FI</a></div>
  <a class="pill" href="${notify(lang)}">${HOME[lang].getApp}</a></div></nav></div>`;
const legalBase = (l) => (l === 'en' ? '' : '/' + l);
const footer = (t, l) => { const L = l === 'fi' ? 'fi' : 'en'; return `<footer><div class="wrap"><div class="links">${PAGES.map((p) => `<a href="${P(L, p)}">${NAV[L][p]}</a>`).join('')}</div>
  <div class="links" style="margin-top:10px"><a href="${legalBase(l)}/privacy/">${t.links[0]}</a><a href="${legalBase(l)}/terms/">${t.links[1]}</a><a href="${legalBase(l)}/health/">${t.links[2]}</a></div>
  <p>${t.contact}: <a href="mailto:${EMAIL}">${EMAIL}</a> · © ${YEAR} Voimo · Jimmy Anders Holmi, Helsinki</p></div></footer>`; };
const phone = (lang, shot, alt, eager = false, cls = '') => `<div class="phone ${cls}"><img src="/assets/screen-${lang}-${shot}.jpg" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}" width="520" height="1125"></div>`;
const swoosh = '<svg class="swoosh" viewBox="0 0 820 300" fill="none" aria-hidden="true"><path d="M0 250 C 170 140, 250 300, 400 210 S 650 70, 820 150" stroke="currentColor" stroke-width="28" stroke-linecap="round" opacity=".55"/></svg>';

for (const lang of ['en', 'fi']) {
  const t = T[lang], H = HOME[lang];
  const shots = ['4-coach', '1-today', '2-workout', '3-diet', '7-recipe'];
  const ALT = {
    en: { '4-coach': 'Voimo coach screen with advice from your progress', '1-today': 'Voimo Today screen with the next workout, calories and protein', '2-workout': 'Logging a workout in Voimo with weight suggestions', '3-diet': 'Voimo food log with calories and macros', '7-recipe': 'A Voimo recipe with portions and calories' },
    fi: { '4-coach': 'Voimon valmentaja-näkymä: neuvot kehityksesi pohjalta', '1-today': 'Voimon Tänään-näkymä: seuraava treeni, kalorit ja proteiini', '2-workout': 'Treenin kirjaus Voimossa painoehdotuksineen', '3-diet': 'Voimon ruokapäiväkirja: kalorit ja makrot', '7-recipe': 'Voimon resepti annoksineen ja kaloreineen' },
  }[lang];
  const body = `${nav(lang, '')}
  <main><section class="hero"><div class="wrap"><h1>${H.h1a}<em>${H.h1b}</em></h1></div>
    <div class="heroPhone">${phone(lang, '1-today', ALT['1-today'], true)}</div>
    <div class="panel">${swoosh}<p>${H.tag} ${lang === 'fi' ? 'Suomalaiset kauppojen tuotteet, fiksut painoehdotukset ja valmentaja, joka oppii kehityksestäsi.' : 'Finnish store products, smart weight suggestions and a coach that learns from your progress.'}</p>
      <a class="btn" href="${notify(lang)}">${H.cta}</a>
      <div class="stores"><span>${H.stores}</span><span class="chip">iPhone</span><span class="chip">Android</span></div></div></section>
  <section class="sec center"><div class="wrap"><h2>${H.twoH.replace(/(\S+)$/, '<em>$1</em>')}</h2><p class="lead">${H.twoP}</p>
    <div class="grid3" style="text-align:left">${H.highlights.map(([i, h, x]) => `<div class="card"><div class="ico">${i}</div><h3>${h}</h3><p>${x}</p></div>`).join('')}</div>
    <p style="margin-top:30px"><a class="btn light" href="${P(lang, 'features')}">${H.more}</a></p></div></section>
  <section class="soft center"><div class="wrap"><h2 class="sec" style="padding:0;margin:0 0 14px;font-size:clamp(34px,4.6vw,56px)">${H.privH.replace(/(\S+)$/, '<em>$1</em>')}</h2><p class="lead">${H.privP}</p>
    <div class="shots">${shots.map((x, i) => phone(lang, x, ALT[x], false, i === 2 ? 'big' : '')).join('')}</div></div></section>
  <section class="sec center"><div class="wrap"><h2>${H.nextH.replace(/(\S+)$/, '<em>$1</em>')}</h2><p class="lead">${H.nextP}</p><p style="margin-top:26px"><a class="btn" href="${P(lang, 'roadmap')}">${H.nextCta}</a></p></div></section></main>${footer(t, lang)}`;
  write(lang === 'en' ? '' : 'fi', page({ lang, title: H.title, desc: H.desc, body, canonical: P(lang), og: `og-${lang}.jpg` }));

  // Features
  const F = FEATURES[lang];
  const list = (items) => `<ul>${items.map((it) => Array.isArray(it) ? `<li>${it[0]}<span class="tagsoon">${F.soonLabel}</span></li>` : `<li>${it}</li>`).join('')}</ul>`;
  write(P(lang, 'features').slice(1), page({ lang, title: F.title, desc: F.lead, canonical: P(lang, 'features'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'features')}<main class="wrap"><section class="ph"><h1>${F.h1}</h1><p class="lead">${F.lead}</p></section>
    ${F.sections.map(([h, intro, items], i) => { const shot = F.shots[i];
      return shot ? `<div class="frow${i % 2 ? ' flip' : ''}"><div class="ftext"><h2>${h}</h2><p class="fintro">${intro}</p>${list(items)}</div>
        <div class="fshot">${phone(lang, shot, h.replace(/^\S+\s/, '') + ' — Voimo')}</div></div>`
        : `<div class="card fwide"><h2>${h}</h2><p>${intro}</p>${list(items)}</div>`; }).join('')}</main>${footer(t, lang)}` }));

  // Pricing
  const R = PRICING[lang];
  const plan = (x, cls) => `<div class="card plan ${cls}"><h2>${x.name}</h2><p class="price">${x.price}</p><p class="per">${x.per}${x.year ? `<br>${x.year}` : ''}</p><ul>${x.items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`;
  write(P(lang, 'pricing').slice(1), page({ lang, title: R.title, desc: R.lead, canonical: P(lang, 'pricing'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'pricing')}<main class="wrap"><section class="ph"><h1>${R.h1}</h1><p class="lead">${R.lead}</p></section>
    <div class="plans">${plan(R.free, '')}${plan(R.prem, 'prem')}</div>
    <p class="small">${R.trial} ${R.founding}<br><strong style="color:var(--ink)">${R.note}</strong></p>
    <section class="faq"><h2>${R.faqH}</h2>${R.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section></main>${footer(t, lang)}` }));

  // Roadmap
  const M = ROADMAP[lang];
  write(P(lang, 'roadmap').slice(1), page({ lang, title: M.title, desc: M.lead, canonical: P(lang, 'roadmap'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'roadmap')}<main class="wrap"><section class="ph"><h1>${M.h1}</h1><p class="lead">${M.lead}</p></section>
    <div class="cols">${M.cols.map(([h, when, items], i) => `<div class="card col${i === 1 ? ' now' : ''}"><h2><span class="dot d${i}"></span>${h}</h2><p class="when">${when}</p><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>
    <section class="sec center"><h2>${M.askH.replace(/(\S+)$/, '<em>$1</em>')}</h2><p class="lead">${M.askP}</p><p style="margin-top:26px"><a class="btn" href="mailto:${EMAIL}?subject=${encodeURIComponent(M.askSubject)}">${M.askCta}</a></p></section></main>${footer(t, lang)}` }));

  // About
  const A = ABOUT[lang];
  write(P(lang, 'about').slice(1), page({ lang, title: A.title, desc: A.paras[0], canonical: P(lang, 'about'), og: `og-${lang}.jpg`,
    body: `${nav(lang, 'about')}<main class="wrap about"><section class="ph"><h1>${A.h1}</h1></section>${A.paras.map((x) => `<p>${x}</p>`).join('')}
    <h2>${A.promiseH}</h2><ul>${A.promise.map((x) => `<li>${x}</li>`).join('')}</ul>
    <h2>${A.contactH}</h2><p>${A.contactP} <a href="mailto:${EMAIL}">${EMAIL}</a></p></main>${footer(t, lang)}` }));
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
