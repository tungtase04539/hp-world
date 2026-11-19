// tests/landing_tri_an.test.mjs — pins the "Tri ân 20/11" landing edition (LANDING1; design/landing_tri_an/RECIPE.md).
// Season switch (js/ui3/tri_an_season.js), ceremony strip (js/landing_tri_an.js), stylesheet scope
// (css/ui3/landing_tri_an.css), copy in js/brand.js, wiring in index.html, and the same behaviour on the RELEASE
// (packed) text produced by tools/build_pages.mjs releaseText.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { releaseText, checkContent, compileRules, globToRegExp, selectFiles, denyReason } from '../tools/build_pages.mjs';

const FILES = { module: 'js/landing_tri_an.js', season: 'js/ui3/tri_an_season.js', css: 'css/ui3/landing_tri_an.css' };
const read = p => fs.readFileSync(p, 'utf8');
const source = await import(pathToFileURL(FILES.module).href);
const { TRI_AN_SCHEDULE, TRI_AN_TRAILER_SRC, TRI_AN_SKYLINE, TRI_AN_SYMBOLS, triAnEventState, trailerSource, paintTriAnHero } = source;
const VN = 7 * 3600000, at = text => Date.parse(text + ':00.000Z') - VN;   // "2026-11-20T07:30" in Vietnam time
const brand = read('js/brand.js'), html = read('index.html');
let packer = true; try { releaseText('x.js', 'let a=1'); } catch { packer = false; }
const needsPacker = { skip: packer ? false : 'esbuild missing (cd tools/qa && npm ci)' };

function season(code, search, nowMs) {
  const root = { classes: new Set(), dataset: {}, classList: { add(name) { root.classes.add(name); }, toggle(name, on) { if (on) root.classes.add(name); else root.classes.delete(name); } } };
  const window = {};
  const RealDate = Date, FakeDate = class extends RealDate { static now() { return nowMs; } };
  vm.runInNewContext(code, { window, document: { documentElement: root }, location: { search }, URLSearchParams, Date: FakeDate, Object, Number });
  return { on: root.classes.has('tri-an'), touched: root.classes.size > 0 || Object.keys(root.dataset).length > 0, api: window.hp3dTriAn };
}
function seasonCases(code) {
  const on = (search, t) => season(code, search, at(t)).on;
  assert.equal(on('', '2026-11-18T23:59'), false);
  assert.equal(on('', '2026-11-19T00:00'), true);
  assert.equal(on('', '2026-11-20T12:00'), true);
  assert.equal(on('', '2026-11-21T23:59'), true);
  assert.equal(on('', '2026-11-22T00:00'), false);
  assert.equal(on('?tri-an=1', '2027-03-01T10:00'), true, '?tri-an=1 forces on');
  assert.equal(on('?tri-an=1', '2026-11-10T10:00'), true);
  assert.equal(on('?tri-an=0', '2026-11-20T10:00'), false, '?tri-an=0 forces off');
  assert.equal(on('?lang=en&tri-an=0', '2026-11-19T00:00'), false);
  assert.equal(on('?tri-an=yes', '2026-11-20T10:00'), true, 'an invalid value falls back to the date rule');
  assert.equal(on('?tri-an=yes', '2027-03-01T10:00'), false);
  assert.equal(on('?tri-an=1&tri-an=0', '2027-03-01T10:00'), false, 'a repeated parameter is ignored');
  const preview = season(code, '?nq2011date=2026-11-20T07:35', at('2027-03-01T10:00'));
  assert.equal(preview.on, true, 'the game preview clock moves the page clock');
  assert.equal(preview.api.now(), at('2026-11-20T07:35'));
  assert.equal(on('?nq2011date=nonsense', '2027-03-01T10:00'), false);
  const off = season(code, '', at('2027-03-01T10:00'));
  assert.equal(off.touched, false, 'nothing is written on <html> outside the season');
  assert.equal(off.api.on, false); assert.equal(off.api.why, 'date');
  assert.equal(season(code, '?tri-an=0', at('2026-11-20T10:00')).api.why, 'query');
}

// ---- strings exactly as js/brand.js builds them (the two ta* statements are top-level one-liners)
const strings = { vi: {}, en: {} };
for (const m of brand.matchAll(/^Object\.assign\(strings\.(vi|en),(\{.*\})\);$/gm)) Object.assign(strings[m[1]], new Function('return ' + m[2])());
const taKeys = lang => Object.keys(strings[lang]).filter(k => /^ta[A-Z]/.test(k));

// ---- a minimal DOM for mountTriAn (ids used by the module, five time cells, theme-color metas)
function fakeLanding({ lang = 'vi', theme = 'day' } = {}) {
  const el = (id, extra = {}) => ({ id, dataset: {}, textContent: '', hidden: false, attrs: {}, style: { setProperty() {} },
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, addEventListener() {}, removeEventListener() {},
    querySelector() { return null; }, closest() { return null; }, getBoundingClientRect: () => ({ width: 390, height: 760, top: 0 }), ...extra });
  const cells = TRI_AN_SCHEDULE.sessions.map(() => { const note = el(''); return el('', { note, querySelector: s => (s === '.ta-sr' ? note : null) }); });
  const ids = { triAnState: el('triAnState'), triAnStateText: el('triAnStateText'), triAnStateLive: el('triAnStateLive'),
    triAnTimes: el('triAnTimes', { children: cells }), triAnTrailer: el('triAnTrailer', { hidden: true, querySelector: () => el('frame') }),
    triAnTrailerPlay: el('triAnTrailerPlay'), triAnArt: el('triAnArt', { getContext: () => null }), triAnPoster: el('triAnPoster', { getContext: () => null }) };
  const hero = el('hero', { querySelector: s => (s === '.brand-copy' ? el('copy') : s === '.ta-art' ? el('art', { classList: { toggle() {} } }) : null) });
  ids.welcome = el('welcome', { querySelector: s => (s === '.brand-hero' ? hero : null) });
  const metas = [{ content: '#FFF6E6' }, { content: '#0E1B2A' }];
  const root = { lang, dataset: { theme }, classList: { contains: n => n === 'tri-an' } };
  const document = { documentElement: root, hidden: false, getElementById: id => ids[id] || null,
    querySelectorAll: s => (s.includes('theme-color') ? metas : []), addEventListener() {}, removeEventListener() {} };
  return { document, window: { addEventListener() {}, removeEventListener() {} }, ids, metas, cells };
}
async function withLanding(mod, options, fn) {
  const dom = fakeLanding(options), saved = { document: globalThis.document, window: globalThis.window };
  globalThis.document = dom.document; globalThis.window = dom.window;
  try { return await fn(dom, mod); } finally { globalThis.document = saved.document; globalThis.window = saved.window; }
}
const STRIP = [
  ['2026-11-19T15:00', 'tomorrow', 'Ngày mai'],
  ['2026-11-20T06:40', 'today', 'Hôm nay · lượt đầu lúc 07:30'],
  ['2026-11-20T07:24', 'gather', 'Sắp chào cờ · lượt 07:30'],
  ['2026-11-20T07:41', 'live', 'Đang diễn ra · Văn nghệ'],
  ['2026-11-20T08:48', 'next', 'Lượt kế tiếp lúc 12:00 · còn 3 giờ 12 phút'],
  ['2026-11-20T11:55', 'gather', 'Sắp chào cờ · lượt 12:00'],
  ['2026-11-20T21:30', 'done', 'Lễ đã kết thúc — trường vẫn mở cửa'],
  ['2026-11-21T00:00', 'done', 'Lễ đã kết thúc — trường vẫn mở cửa'],
  ['2026-11-21T23:59', 'done', 'Lễ đã kết thúc — trường vẫn mở cửa'],
];
async function stripCases(mod) {
  for (const [time, kind, label] of STRIP) {
    await withLanding(mod, {}, (dom, m) => {
      const dispose = m.mountTriAn({ strings, getLang: () => 'vi', now: () => at(time) });
      try {
        assert.equal(dom.ids.triAnState.dataset.kind, kind, time);
        assert.equal(dom.ids.triAnStateText.textContent, label, time);
        assert.equal(dom.ids.triAnTimes.attrs['aria-label'], 'Giờ bắt đầu các lượt lễ');
        assert.equal(dom.metas[0].content, '#2C3A7C', 'browser chrome takes the cloth colour');
        assert.equal(dom.ids.triAnTrailer.hidden, true, 'trailer stays hidden while TRI_AN_TRAILER_SRC is empty');
      } finally { dispose(); }
      assert.equal(dom.metas[0].content, '#FFF6E6', 'dispose restores theme-color');
    });
  }
  await withLanding(mod, { lang: 'en' }, (dom, m) => {
    const dispose = m.mountTriAn({ strings, getLang: () => 'en', now: () => at('2026-11-20T08:48') });
    try {
      assert.equal(dom.ids.triAnStateText.textContent, 'Next session at 12:00 · in 3 h 12 min');
      assert.equal(dom.ids.triAnStateLive.textContent, 'Next session at 12:00', 'screen readers get the stage, not the countdown');
      assert.deepEqual(dom.cells.map(c => c.dataset.mark), ['done', 'next', 'future', 'future', 'future']);
      assert.deepEqual(dom.cells.map(c => c.note.textContent), [' · finished', ' · next', '', '', '']);
    } finally { dispose(); }
  });
  await withLanding(mod, {}, (dom, m) => {
    const dispose = m.mountTriAn({ strings, getLang: () => 'vi', now: () => at('2026-11-20T12:00'), trailerSrc: 'assets/brand/trailer/x.mp4' });
    try { assert.equal(dom.ids.triAnTrailer.hidden, false, 'a configured trailer unhides the slot'); } finally { dispose(); }
  });
  await withLanding(mod, {}, (dom, m) => {
    dom.document.documentElement.classList.contains = () => false;
    m.mountTriAn({ strings, getLang: () => 'vi' })();
    assert.equal(dom.ids.triAnState.dataset.kind, undefined, 'outside the season the module does nothing even if loaded');
  });
}

// ------------------------------------------------------------------------------------------------- tests
test('season: on from 19/11/2026 00:00 to 21/11/2026 24:00 Vietnam time, off outside, query overrides both ways', () => {
  seasonCases(read(FILES.season));
});
test('schedule mirrors content/nq/ceremony.json', () => {
  const table = JSON.parse(read('content/nq/ceremony.json'));
  assert.equal(table.utcOffsetMin, 420);
  assert.equal(table.ceremonyDay, String(TRI_AN_SCHEDULE.month).padStart(2, '0') + '-' + String(TRI_AN_SCHEDULE.day).padStart(2, '0'));
  assert.deepEqual(table.sessions.map(s => s.start), [...TRI_AN_SCHEDULE.sessions]);
  assert.equal(table.gatherLeadMin, TRI_AN_SCHEDULE.gatherLeadMin); assert.equal(table.durationMin, TRI_AN_SCHEDULE.durationMin);
  assert.deepEqual(table.phases.filter(p => p.fromMin >= 0).map(p => [p.id, p.fromMin, p.toMin]), TRI_AN_SCHEDULE.phases.map(p => [...p]));
  for (const t of html.matchAll(/<time datetime="2026-11-20T([0-9]{2}:[0-9]{2})\+07:00">([0-9]{2}:[0-9]{2})<\/time>/g)) assert.equal(t[1], t[2]);
  assert.deepEqual([...html.matchAll(/<time datetime="2026-11-20T([0-9]{2}:[0-9]{2})\+07:00">/g)].map(m => m[1]), [...TRI_AN_SCHEDULE.sessions]);
});
test('ceremony strip follows the day (pure state)', () => {
  const kind = t => triAnEventState(at(t)).kind;
  assert.equal(kind('2026-11-17T12:00'), 'before');
  assert.equal(kind('2026-11-19T00:00'), 'tomorrow'); assert.equal(kind('2026-11-19T23:59'), 'tomorrow');
  assert.equal(kind('2026-11-20T00:00'), 'today'); assert.equal(kind('2026-11-20T07:19'), 'today');
  assert.equal(kind('2026-11-20T07:20'), 'gather'); assert.equal(kind('2026-11-20T07:29'), 'gather');
  assert.equal(kind('2026-11-20T07:30'), 'live'); assert.equal(kind('2026-11-20T07:49'), 'live');
  assert.equal(kind('2026-11-20T07:50'), 'next'); assert.equal(kind('2026-11-20T21:19'), 'live');
  assert.equal(kind('2026-11-20T21:20'), 'done'); assert.equal(kind('2026-11-21T09:00'), 'done');
  assert.equal(triAnEventState(NaN).kind, 'before');
  const live = triAnEventState(at('2026-11-20T12:09'));
  assert.deepEqual([live.session, live.phase, live.marks.join()], [1, 'show', 'done,live,future,future,future']);
  const next = triAnEventState(at('2026-11-20T08:48'));
  assert.deepEqual([next.kind, next.session, next.minutes, next.marks.join()], ['next', 1, 192, 'done,next,future,future,future']);
  assert.equal(triAnEventState(at('2026-11-20T21:30')).marks.join(), 'done,done,done,done,done');
});
test('ceremony strip text at the documented times (mounted on a minimal DOM), 21/11 says the ceremony has ended', async () => {
  await stripCases(source);
});
test('copy: every ta* key exists in vi and en, non-empty, same {slots}; every data-brand ta* key in index.html is defined', () => {
  assert.deepEqual(taKeys('vi').sort(), taKeys('en').sort());
  assert.ok(taKeys('vi').length >= 40);
  for (const key of taKeys('vi')) {
    assert.ok(strings.vi[key].trim() && strings.en[key].trim(), key);
    const slots = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
    assert.equal(slots(strings.vi[key]), slots(strings.en[key]), key);
  }
  for (const [, key] of html.matchAll(/data-brand="(ta[A-Z]\w*)"/g)) assert.ok(key in strings.vi, key);
  assert.equal(strings.vi.taPlay, 'Về thăm trường'); assert.equal(strings.en.taPlay, 'Visit the school');
  assert.equal(strings.vi.taStroll, 'Dạo phố Hải Phòng'); assert.equal(strings.vi.taDone, 'Lễ đã kết thúc — trường vẫn mở cửa');
  for (const key of ['taKicker', 'taTitle', 'taPlay', 'taStroll', 'taDone']) assert.notEqual(strings.vi[key], strings.vi[key].toUpperCase(), 'no all-caps copy');
});
test('the stylesheet is inert without html.tri-an; colours live only here; the module stays light', () => {
  const css = read(FILES.css).replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(?:media|keyframes)[^{]*\{/g, '}');   // look inside at-rules too
  for (const [, selector] of css.matchAll(/(?:^|})\s*([^{}@]+)\{/g)) {
    if (/^(?:\d+%|from|to)(?:\s*,\s*(?:\d+%|from|to))*$/.test(selector.trim())) continue;        // keyframe steps
    for (const part of selector.split(/,(?![^()]*\))/)) assert.match(part.trim(), /^html(?::not\(\.tri-an\)|\.tri-an)/, part.trim());
  }
  assert.match(read(FILES.css), /^html:not\(\.tri-an\) \.ta-only\{display:none!important\}$/m);
  assert.doesNotMatch(read(FILES.css), /data-ta-hero|url\(/, 'direction B dropped; no images');
  assert.match(read(FILES.css), /prefers-reduced-motion:reduce/);
  for (const file of ['css/brand.css', 'css/ui3/landing.css', 'css/ui3/outgame.css']) assert.doesNotMatch(read(file), /ta-only|tri-an/, file);
  const mod = read(FILES.module);
  assert.doesNotMatch(mod, /^\s*import\b/m, 'no static imports: nothing from the game loads on the landing');
  assert.doesNotMatch(mod, /\bimport\(|fetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|getContext\(['"]webgl|three/);
  assert.doesNotMatch(mod, /fillText\(|strokeText\(|<text[\s>]/, 'lettering stays HTML');
  assert.doesNotMatch(mod + read(FILES.season) + read(FILES.css), /iPhone|iPad/);
  const code = mod.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /brandPlay|brandAge|data-enter|\.onclick\s*=/, 'the module never rewires the entry button or the birth-year dialog');
  assert.match(mod, /Math\.min\(window\.devicePixelRatio \|\| 1, 2, Math\.sqrt\(budget/, 'canvas pixels are capped');
});
test('index.html: season switch before the stylesheets, no inline additions, entry button and age dialog unchanged', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  const theme = head.indexOf('<script src="js/ui3/theme.js"></script>'), sw = head.indexOf('<script src="js/ui3/tri_an_season.js"></script>');
  assert.ok(theme >= 0 && sw > theme, 'season script right after theme.js');
  assert.ok(sw < head.indexOf('<link rel="stylesheet"'), 'season class is set before any stylesheet (no flash)');
  assert.ok(sw < head.indexOf('<!-- A13:'), 'and before the hero preload decides');
  assert.equal((html.match(/js\/ui3\/tri_an_season\.js/g) || []).length, 1);
  assert.equal((html.match(/css\/ui3\/landing_tri_an\.css/g) || []).length, 1);
  assert.doesNotMatch(html, /landing_tri_an\.js/, 'the module is never referenced statically');
  assert.equal((html.match(/<script>/g) || []).length, 4, 'no new inline script (A13 preload + 2 hero pickers + previews)');
  assert.doesNotMatch(html, /<style|\sstyle="/, 'no inline styles');
  assert.match(html, /<button class="u3-button u3-button-primary u3-button-hero brand-play" id="brandPlay" type="button"><svg aria-hidden="true" width="22" height="22"><use href="assets\/ui3\/icons.svg#u3-play-entry"><\/use><\/svg><span id="brandPlayLabel" data-brand="play">Vào phố<\/span><span class="ta-only" data-brand="taPlay">Về thăm trường<\/span><\/button>/);
  assert.match(html, /<dialog id="brandAge" aria-labelledby="brandAgeTitle">/);
  assert.match(html, /<input id="brandYear" type="number" min="1900" max="2026"/);
  for (const [tag] of html.matchAll(/<button[^>]*\bdata-enter\b[^>]*>/g)) assert.match(tag, /type="button"/);
  assert.equal((html.match(/\bdata-enter\b/g) || []).length, 3, 'nav button + "Dạo phố Hải Phòng" + medal button');
  const TOP = new Set(['ta-art', 'ta-kicker', 'ta-title', 'ta-rule', 'ta-lead', 'ta-stroll', 'ta-event', 'ta-symbols', 'ta-campus', 'ta-trailer', 'ta-city']);
  const tops = [...html.matchAll(/\sclass="([^"]*)"/g)].map(m => m[1].split(/\s+/)).filter(c => c.some(x => TOP.has(x)));
  assert.equal(tops.length, TOP.size, 'every seasonal block present once');
  for (const c of tops) assert.ok(c.includes('ta-only'), c.join(' ') + ' must be hidden outside the season');
  assert.equal((html.match(/\bta-only\b/g) || []).length, TOP.size + 1, 'plus the seasonal label inside #brandPlay');
  assert.match(html, /<section class="ta-trailer ta-only" id="triAnTrailer"[^>]*\shidden>/);
});
test('js/brand.js: entry wiring untouched, tribute module imported only in season and its failure is swallowed', () => {
  assert.match(brand, /\$\('brandPlay'\)\.onclick=playEntry;\ndocument\.querySelectorAll\('\[data-enter\]'\)\.forEach\(b=>b\.onclick=playEntry\);/);
  assert.match(brand, /function playEntry\(\)\{\n  primeAudio\(\);/);
  assert.match(brand, /\$\('brandAgeForm'\)\.onsubmit=e=>\{e\.preventDefault\(\);const year=Number\(\$\('brandYear'\)\.value\);if\(!checkBirthYear\(year\)\)/);
  const mount = "if(document.documentElement.classList.contains('tri-an'))import('./landing_tri_an.js').then(m=>m.mountTriAn({strings,getLang:()=>lang})).catch(()=>{});";
  assert.equal(brand.split(mount).length, 2, 'one guarded dynamic import with .catch');
  assert.ok(brand.indexOf(mount) > brand.indexOf("$('brandPlay').onclick=playEntry;"), 'the button works before the module is even requested');
  assert.ok(brand.indexOf(mount) > brand.indexOf('\ntranslate();\n'));
  assert.doesNotMatch(brand, /import[^(\n]*landing_tri_an/, 'no static import');
  assert.doesNotMatch(brand, /Bấm Vào phố|Choose Enter the city|Tap Enter the city/, 'recovery copy names the visible button');
  assert.match(brand, /const again=strings\[lang==='en'\?'en':'vi'\]\[document\.documentElement\.classList\.contains\('tri-an'\)\?'taPlay':'play'\];/);
});
test('trailer: one constant, empty now; a configured file must be same-origin and shipped by the manifest', () => {
  assert.equal(TRI_AN_TRAILER_SRC, '', 'set TRI_AN_TRAILER_SRC when the 3:4 video lands (see the top of js/landing_tri_an.js)');
  assert.equal(trailerSource('assets/brand/trailer/tri_an_3x4.mp4'), 'assets/brand/trailer/tri_an_3x4.mp4');
  for (const bad of ['', 'https://x.test/a.mp4', '//x.test/a.mp4', '/assets/a.mp4', '../a.mp4', 'a.mov', 'javascript:a.mp4']) assert.equal(trailerSource(bad), '', bad);
  if (TRI_AN_TRAILER_SRC) {
    const manifest = JSON.parse(read('tools/pages_manifest.json'));
    assert.ok(fs.existsSync(TRI_AN_TRAILER_SRC), TRI_AN_TRAILER_SRC);
    assert.ok(manifest.include.some(r => globToRegExp(r.glob).test(TRI_AN_TRAILER_SRC) && r.why), 'add an include with a why');
  }
});
// ---- LANDING2: symbols of the city (skyline in the hero canvas + six vignettes), artwork in assets/brand/tri-an/
const ART = 'assets/brand/tri-an/';
const SKY_FILES = ['stacked', 'wide'].flatMap(kind => ['day', 'night'].map(theme => TRI_AN_SKYLINE[kind][theme][0]));
const SYM_FILES = ['nhahat', 'cau', 'cang', 'lechan', 'nhaken', 'phuong'].map(name => 'sym-' + name + '.webp');
function recordingContext() {
  const calls = [], gradient = { addColorStop() {} }, state = {};
  const ctx = new Proxy(state, { get: (t, k) => (k in t ? t[k] : /^create/.test(String(k)) ? () => gradient : (...args) => { calls.push([k, ...args]); }), set: (t, k, v) => { t[k] = v; return true; } });
  return { ctx, calls };
}
test('symbols: ten WebP files exist, ship through the manifest, stay inside the weight budget, and SOURCES.md records each one', () => {
  const manifest = JSON.parse(read('tools/pages_manifest.json')), sources = read(ART + 'SOURCES.md'), rules = compileRules(manifest);
  // raster images ship ONLY when an include names the exact file (a wide glob is refused by the build)
  const picked = selectFiles([...SKY_FILES, ...SYM_FILES].map(f => ART + f), rules);
  assert.deepEqual(picked.refused, []); assert.equal(picked.files.length, 10);
  assert.ok(denyReason(ART + 'SOURCES.md', rules), 'the provenance note itself is not published');
  assert.equal(TRI_AN_SKYLINE.dir, ART);
  assert.deepEqual(fs.readdirSync(ART).filter(f => f.endsWith('.webp')).sort(), [...SKY_FILES, ...SYM_FILES].sort(), 'no stray artwork');
  const size = f => fs.statSync(ART + f).size;
  for (const f of [...SKY_FILES, ...SYM_FILES]) {
    assert.ok(manifest.include.some(r => r.glob === ART + f && /SOURCES\.md/.test(r.why)), f + ' has its own manifest include with a why');
    assert.equal(denyReason(ART + f, rules), null, f);
    assert.equal(fs.readFileSync(ART + f).subarray(8, 12).toString('latin1'), 'WEBP', f);
    assert.ok(sources.includes('`' + f + '`'), f + ' has a provenance entry');
  }
  const ledger = new Map(JSON.parse(read('docs/brand/ui3-out-art.json')).assets.map(a => [a.file, a]));
  for (const f of [...SKY_FILES, ...SYM_FILES]) { const entry = ledger.get(ART + f); assert.ok(entry && entry.model === 'gpt-image-2.5-sunburst' && entry.prompt, f + ' is in the landing art ledger'); assert.equal(entry.bytes, size(f)); assert.ok(sources.includes(entry.sha256), f + ' hash matches SOURCES.md'); }
  assert.match(sources, /gpt-image-2\.5-sunburst/); assert.ok((sources.match(/^Câu lệnh/gm) || []).length >= 10, 'every file carries its exact prompt');
  for (const f of SKY_FILES) assert.ok(size(f) <= 120000, f + ' ' + size(f));
  for (const f of SYM_FILES) assert.ok(size(f) <= 25000, f + ' ' + size(f));
  const phone = Math.max(size(TRI_AN_SKYLINE.stacked.day[0]), size(TRI_AN_SKYLINE.stacked.night[0])) + SYM_FILES.reduce((sum, f) => sum + size(f), 0);
  assert.ok(phone <= 350000, 'phone: one skyline + six vignettes = ' + phone);
  for (const kind of ['stacked', 'wide']) for (const theme of ['day', 'night']) {
    const [, ground, water] = TRI_AN_SKYLINE[kind][theme];
    assert.ok(ground > .7 && ground < .9, 'quay line'); assert.match(water, /^#[0-9A-F]{6}$/);
  }
});
// The row is an empty hidden slot in index.html; mountTriAn builds it. Minimal DOM: createElement + the slot.
async function symbolCases(mod) {
  for (const lang of ['vi', 'en']) await withLanding(mod, { lang }, (dom, m) => {
    const made = [], node = tag => { const n = { tag, children: [], listeners: {}, hidden: false, append(...kids) { n.children.push(...kids); }, addEventListener(type, fn) { n.listeners[type] = fn; }, removeEventListener() {} }; made.push(n); return n; };
    const list = node('ul'), title = { textContent: '' }, slot = { hidden: true, querySelector: sel => (sel === 'ul' ? list : null) };
    dom.ids.triAnSymbols = slot; dom.ids.triAnSymbolsTitle = title; dom.document.createElement = node;
    const dispose = m.mountTriAn({ strings, getLang: () => dom.document.documentElement.lang, now: () => at('2026-11-20T12:00') });
    try {
      assert.equal(slot.hidden, false, 'the row shows once it is built');
      assert.equal(title.textContent, m.TRI_AN_SYMBOLS.title[lang]);
      assert.equal(list.children.length, 6);
      list.children.forEach((row, i) => {
        const [img, caption] = row.children;
        assert.deepEqual([img.tag, img.src, img.width, img.height, img.alt, img.loading, img.decoding], ['img', ART + SYM_FILES[i], 120, 120, '', 'lazy', 'async']);
        assert.deepEqual([caption.tag, caption.textContent], ['strong', m.TRI_AN_SYMBOLS.items[i][lang]]);
        img.listeners.error(); assert.equal(img.hidden, true, 'a failed vignette is hidden, its caption stays');
      });
    } finally { dispose(); }
  });
  await withLanding(mod, {}, (dom, m) => {
    const slot = { hidden: true, querySelector: () => null };
    dom.ids.triAnSymbols = slot; dom.ids.triAnSymbolsTitle = { textContent: '' };
    dom.document.documentElement.classList.contains = () => false;
    m.mountTriAn({ strings, getLang: () => 'vi' })();
    assert.equal(slot.hidden, true, 'outside the season nothing is built');
  });
}
test('symbols: the vignette row is an empty hidden slot filled by the seasonal module; captions vi/en keep the landmark names', async () => {
  assert.equal((html.match(/<section class="ta-symbols ta-only" id="triAnSymbols" aria-labelledby="triAnSymbolsTitle" hidden><h2 id="triAnSymbolsTitle"><\/h2><ul class="ta-symbol-row"><\/ul><\/section>/g) || []).length, 1);
  assert.ok(html.indexOf('id="triAnEvent"') < html.indexOf('id="triAnSymbols"') && html.indexOf('id="triAnSymbols"') < html.indexOf('<section class="ta-campus ta-only"'), 'after the ceremony strip, before the campus cards');
  for (const file of ['index.html', 'js/brand.js', 'js/ui3/tri_an_season.js', FILES.css, 'css/brand.css', 'css/ui3/landing.css', 'css/ui3/outgame.css']) assert.ok(!read(file).includes('brand/tri-an'), file + ': nothing outside the seasonal module names the artwork');
  assert.deepEqual(TRI_AN_SYMBOLS.items.map(item => item.file), SYM_FILES);
  for (const item of [TRI_AN_SYMBOLS.title, ...TRI_AN_SYMBOLS.items]) { assert.ok(item.vi.trim() && item.en.trim()); assert.notEqual(item.vi, item.vi.toUpperCase()); }
  assert.equal(TRI_AN_SYMBOLS.title.vi, 'Thành phố Hoa Phượng Đỏ');
  assert.deepEqual(TRI_AN_SYMBOLS.items.map(item => item.vi), ['Nhà hát lớn', 'Cầu Hoàng Văn Thụ', 'Cảng và cần cẩu', 'Tượng đài Nữ tướng Lê Chân', 'Nhà Kèn', 'Hoa phượng']);
  for (const i of [1, 3, 4]) assert.match(TRI_AN_SYMBOLS.items[i].en, /Hoàng Văn Thụ|Lê Chân|Nhà Kèn/, 'landmark names are kept in English');
  assert.match(read(FILES.css), /html\.tri-an #welcome \.ta-symbol-row img\[hidden\]\{display:none\}/);
  assert.match(read(FILES.css), /html\.tri-an #welcome \.ta-symbols\[hidden\]\{display:none\}/);
  assert.match(read(FILES.module), /sky\.img\.onerror = \(\) => \{ sky\.ok = false; \};/, 'a failed skyline leaves the canvas hero as it was');
  await symbolCases(source);
});
function skylineCases(paintTriAnHero) {
  const plain = recordingContext(); paintTriAnHero(plain.ctx, 390, 776, { artH: 240 });
  assert.equal(plain.calls.filter(c => c[0] === 'drawImage').length, 0, 'no image, no skyline: the canvas hero is unchanged');
  for (const [w, h, artH, top, file, base] of [[390, 776, 240, 648, 'stacked', 54], [820, 930, 350, 740, 'stacked', 62], [1440, 826, 0, 0, 'wide', 62], [1920, 880, 0, 0, 'wide', 62]]) {
    const [, ground, water] = TRI_AN_SKYLINE[file].day, img = { naturalWidth: 1640, naturalHeight: 290 }, rec = recordingContext();
    paintTriAnHero(rec.ctx, w, h, { artH, sky: { img, ground, water, top } });
    const draws = rec.calls.filter(c => c[0] === 'drawImage');
    assert.equal(draws.length, 1, w + ' one skyline');
    const [, drawn, x, y, dw, dh] = draws[0];
    assert.equal(drawn, img);
    assert.ok(Math.abs(y + dh * ground - (h - base)) < .01, w + ' quay line sits above the ceremony card overlap');
    assert.ok(y >= (artH ? top : h - 292), w + ' skyline starts below the copy: ' + y);
    assert.ok(Math.abs(x + dw / 2 - w / 2) < .01, w + ' centred');
    assert.ok(artH ? dw >= w : dw <= 1560, w + ' width');
  }
  const tight = recordingContext(); paintTriAnHero(tight.ctx, 390, 776, { artH: 240, sky: { img: { naturalWidth: 1640, naturalHeight: 290 }, ground: .8, water: '#063261', top: 716 } });
  assert.equal(tight.calls.filter(c => c[0] === 'drawImage').length, 0, 'no room under the copy: skip rather than squeeze');
}
test('symbols: the skyline is painted only when an image is supplied, on the bottom edge and never over the copy', () => {
  skylineCases(paintTriAnHero);
});
test('release build ships the three files (manifest globs) and they pass the content gates', needsPacker, () => {
  const manifest = JSON.parse(read('tools/pages_manifest.json')), rules = compileRules(manifest);
  for (const file of [...Object.values(FILES), 'js/brand.js', 'index.html']) {
    assert.ok(manifest.include.some(r => globToRegExp(r.glob).test(file)), file + ' is in a manifest include');
    const src = read(file);
    assert.deepEqual(checkContent(file, releaseText(file, src).check, rules, src).errors, [], file);
  }
});
test('PACKED output behaves like the source: season switch, strip state machine, stylesheet scope', needsPacker, async () => {
  const packedSeason = releaseText(FILES.season, read(FILES.season)).out;
  assert.ok(packedSeason.length < read(FILES.season).length);
  new vm.Script(packedSeason);   // parses as a classic script
  seasonCases(packedSeason);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'landing1-'));
  try {
    const file = path.join(dir, 'landing_tri_an.mjs');
    fs.writeFileSync(file, releaseText(FILES.module, read(FILES.module)).out);
    const packed = await import(pathToFileURL(file).href);
    assert.deepEqual(Object.keys(packed).sort(), Object.keys(source).sort());
    for (const [time, kind] of STRIP) assert.equal(packed.triAnEventState(at(time)).kind, kind, time);
    assert.equal(packed.TRI_AN_TRAILER_SRC, '');
    await stripCases(packed);
    skylineCases(packed.paintTriAnHero);
    await symbolCases(packed);
    assert.deepEqual(packed.TRI_AN_SYMBOLS, TRI_AN_SYMBOLS);
    assert.deepEqual(packed.TRI_AN_SKYLINE, TRI_AN_SKYLINE);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const packedCss = releaseText(FILES.css, read(FILES.css)).out;
  assert.match(packedCss, /html:not\(\.tri-an\) \.ta-only\{display:none!important\}/);
  assert.doesNotMatch(packedCss, /\/\*/);
  const packedHtml = releaseText('index.html', html).out;
  assert.ok(packedHtml.indexOf('js/ui3/tri_an_season.js') < packedHtml.indexOf('<link rel="stylesheet"'));
  const packedBrand = releaseText('js/brand.js', brand).out;
  assert.match(packedBrand, /classList\.contains\("tri-an"\)\)import\("\.\/landing_tri_an\.js"\)\.then\(\w+=>\w+\.mountTriAn\(\{strings,getLang:\(\)=>lang\}\)\)\.catch\(\(\)=>\{\}\)/);
});
