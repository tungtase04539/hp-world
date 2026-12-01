await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const { createBoardStore } = await import('../../js/nq/board/store.js');
const { listCombos, composeTemplate } = await import('../../js/nq/board/rules.js');
const { BRAND_WATCH } = await import('../../js/brands.js');
const { contentTable, uiPlain } = await import('../../js/shared/ui_text.js');
const { L } = await import('../../js/nq/contract.js');
const templates = contentTable(JSON.parse(fs.readFileSync(new URL('../../content/nq/board_templates.json', import.meta.url))), 'content/nq/board_templates.json');
const wallURL = new URL('../../js/nq/wall/wall.js', import.meta.url);
const wall = fs.existsSync(wallURL) ? await import(wallURL) : null;
const memory = () => {
  const data = new Map();
  return { data, getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
};
const at = Date.parse('2026-11-20T08:00:00+07:00');
const tpl = listCombos(templates)[0];
const sample = (extra = {}) => ({ role: 'alumni', khoa: '1990–1993', kind: 'tpl', tpl, ...extra });

test('NQ20 an alumnus leaves at most one mark per VN day', () => {
  const mem = memory(); let ms = at; const now = () => ms;
  const store = wall ? wall.createWallStore({ storage: mem, now }) : createBoardStore({ storage: mem, key: 'hp3d.nq.wall.v1', now });
  const input = { ...sample(), sig: 'alumni' };
  const r1 = store.post(input);
  assert.equal(r1.ok, true, 'first mark refused');
  ms = Date.parse('2026-11-20T21:00:00+07:00');
  const r2 = store.post(input);
  assert.equal(r2.ok, false, 'second mark same VN day accepted: ' + JSON.stringify(r2));
});

const owned = (name, fn) => test(name, { skip: !wall && 'implementation absent on base' }, fn);
const seed = () => contentTable(JSON.parse(fs.readFileSync(new URL('../../content/nq/wall_seed.json', import.meta.url))), 'content/nq/wall_seed.json');
const make = options => wall.createWallStore({ storage: memory(), now: () => at, ...options });
const drawing = async () => await import('../../js/nq/tex/wall_tex.js');
const sha = ops => createHash('sha256').update(JSON.stringify(ops)).digest('hex');
function context() {
  const ops = [], text = [];
  const measure = s => 9 * [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(s)].length;
  const ctx = new Proxy({ ops, text, measureText: s => ({ width: measure(s) }), fillText(s, x, y, maxW) {
    const fontPx = Number(/([\d.]+)px/.exec(ctx.font)[1]), metrics = ctx.measureText(s);
    text.push({ s, x, y, maxW, font: ctx.font, fontPx, colour: ctx.fillStyle, baseline: ctx.textBaseline, inkTop: y - (metrics.actualBoundingBoxAscent ?? 0), inkBottom: y + (metrics.actualBoundingBoxDescent ?? fontPx) });
    ops.push(['text', s, x, y, maxW]);
  } }, {
    get(target, key) { if (key in target) return target[key]; return (...args) => ops.push([key, ...args]); },
    set(target, key, value) { target[key] = value; ops.push(['set', key, value]); return true; }
  });
  return ctx;
}

owned('NQ20 parseKhoa mirrors the alumni year boundaries in VN time', () => {
  const cases = [
    ['1990–1993', { start: 1990, end: 1993, label: '1990–1993' }],
    ['1990 - 1993', { start: 1990, end: 1993, label: '1990–1993' }],
    ['1920-1922', { start: 1920, end: 1922, label: '1920–1922' }],
    ['1919–1922', null], ['1990–1999', null], ['2024–2027', null], ['1990/93', null], [null, null], [' 1990–1993 ', null], ['1990–1991', null],
  ];
  for (const [s, expected] of cases) assert.deepEqual(wall.parseKhoa(s, { nowMs: at }), expected, String(s));
  const midnight = Date.parse('2026-12-31T17:00:00Z');
  assert.equal(wall.parseKhoa('2024–2027', { nowMs: midnight - 1 }), null);
  assert.equal(wall.parseKhoa('2024–2027', { nowMs: midnight }).end, 2027);
});

owned('NQ20 student and guest cannot post and invalid khoa does not consume quota', () => {
  const mem = memory(), store = make({ storage: mem });
  for (const role of ['student', 'guest', undefined]) assert.equal(store.post(sample({ role })).reason, 'role');
  assert.equal(store.post(sample({ khoa: '1990/93' })).reason, 'khoa');
  assert.equal(store.countToday(), 0); assert.equal(mem.data.size, 0);
  assert.equal(store.post(sample()).ok, true);
});

owned('NQ20 NQ07 refuses phone brand and address without changing storage bytes', () => {
  for (const text of ['Gọi em 0912 345 678 nhé', `Thank you ${BRAND_WATCH[0]}`, 'Nhà em ở số 12 Ngô Quyền']) {
    const mem = memory(), store = make({ storage: mem }), before = JSON.stringify([...mem.data]);
    const result = store.post(sample({ kind: 'free', text, freeSay: true }));
    assert.equal(result.ok, false, text); assert.ok(result.reasons.length);
    assert.equal(JSON.stringify([...mem.data]), before); assert.deepEqual(store.list(), []); assert.equal(store.countToday(), 0);
  }
});

owned('NQ20 school name is restored and strict freeSay is required', () => {
  const text = 'Em nhớ thầy cô trường Ngô Quyền';
  for (const freeSay of [undefined, false, 1, 'true']) {
    const store = make(); assert.equal(store.post(sample({ kind: 'free', text, freeSay })).reason, 'no_free_say'); assert.equal(store.list().length, 0);
  }
  const store = make(); assert.equal(store.post(sample({ kind: 'free', text: text.normalize('NFD'), freeSay: true })).ok, true);
  assert.equal(store.list()[0].text, text);
});

owned('NQ20 invalid templates and empty text are refused before persistence', () => {
  for (const extra of [{ tpl: { o: 'unknown', t: tpl.t, w: tpl.w } }, { kind: 'unknown' }, { kind: 'free', text: '', freeSay: true }]) {
    const mem = memory(), store = make({ storage: mem }); assert.equal(store.post(sample(extra)).ok, false); assert.equal(mem.data.size, 0);
  }
});

owned('NQ20 VN midnight accepts a new mark and reload preserves the daily limit', () => {
  const mem = memory(); let ms = Date.parse('2026-11-20T23:59:59+07:00');
  const store = make({ storage: mem, now: () => ms }); assert.equal(store.post(sample()).ok, true); assert.equal(store.countToday(), 1);
  assert.equal(make({ storage: mem, now: () => ms }).post(sample()).reason, 'daily');
  ms++; assert.equal(store.post(sample()).reason, 'daily');
  ms = Date.parse('2026-11-21T00:00:00+07:00'); assert.equal(store.countToday(), 0); assert.equal(store.post(sample()).ok, true);
  assert.equal(store.list().length, 2);
});

owned('NQ20 whitelist and snapshot copies prevent name or role leakage', () => {
  const mem = memory(), store = make({ storage: mem });
  store.post(sample({ name: 'discard', sig: 'discard', roleSecret: 'discard', tpl: { ...tpl, secret: 'discard' } }));
  const entry = store.list()[0]; assert.deepEqual(Object.keys(entry).sort(), ['at', 'day', 'id', 'kind', 'khoa', 'tpl'].sort()); assert.deepEqual(entry.tpl, tpl);
  entry.khoa = '2000–2003'; entry.tpl.o = 'broken'; assert.equal(store.list()[0].khoa, '1990–1993'); assert.deepEqual(store.list()[0].tpl, tpl);
  assert.doesNotMatch([...mem.data.values()][0], /discard/);
});

owned('NQ20 throwing storage uses bounded memory and never throws', () => {
  for (const storage of [{ getItem() { throw Error('read'); } }, { getItem: () => null, setItem() { throw Error('write'); } }, { getItem: () => '{bad' }, null]) {
    let ms = at; const store = make({ storage, max: 2, now: () => ms });
    for (let i = 0; i < 4; i++) { ms = at + i * 86400000; const r = store.post(sample()); assert.equal(r.ok, true); assert.equal(r.persisted, false); }
    assert.equal(store.list().length, 2); assert.equal(store.countToday(), 1);
  }
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('private'); } });
  try { assert.equal(wall.createWallStore({ now: () => at }).post(sample()).persisted, false); }
  finally { if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor); else delete globalThis.localStorage; }
});

owned('NQ20 hydration discards tampered marks and derives day from timestamp', () => {
  const mem = memory(); mem.setItem('hp3d.nq.wall.v1', JSON.stringify({ version: 1, entries: [
    { id: 'safe', kind: 'tpl', tpl, khoa: '1990 - 1993', at, day: 'fake', name: 'discard' },
    { id: 'unsafe', kind: 'free', text: `Thank you ${BRAND_WATCH[0]}`, khoa: '1990–1993', at },
    { id: 'future', kind: 'tpl', tpl, khoa: '2025–2028', at },
  ] }));
  const store = make({ storage: mem }); assert.equal(store.list().length, 1); assert.equal(store.list()[0].day, '2026-11-20'); assert.equal(store.post(sample()).reason, 'daily');
  const oversized = memory();
  oversized.setItem('hp3d.nq.wall.v1', JSON.stringify({ version: 1, entries: [
    ...Array.from({ length: 5 }, (_, i) => ({ id: 'old-' + i, kind: 'tpl', tpl, khoa: '1990–1993', at: at + i * 86400000 })),
    { id: 'broken-template', kind: 'tpl', tpl: null, khoa: '1990–1993', at },
  ] }));
  const bounded = make({ storage: oversized, max: 2, now: () => at + 10 * 86400000 });
  assert.deepEqual(bounded.list().map(e => e.id), ['old-4', 'old-3'], 'malformed row must not bypass retention');
  assert.equal(bounded.post(sample()).persisted, true, 'one malformed row must not poison otherwise valid storage');
});

owned('NQ20 groupByKhoa orders exact membership by year and newest before seeds', () => {
  const entries = [{ id: 'old', khoa: '1990–1993', at: 1 }, { id: 'new', khoa: '1990 - 1993', at: 2 }, { id: 'recent', khoa: '2020–2023', at: 3 }];
  const seeds = [{ id: 's1', khoa: '1950–1953' }, { id: 's2', khoa: '1990–1993' }];
  const before = JSON.stringify([entries, seeds]); const panels = wall.groupByKhoa(entries, seeds);
  assert.deepEqual(panels.map(p => p.khoa), ['1950–1953', '1990–1993', '2020–2023']);
  assert.deepEqual(panels.map(p => p.marks.map(m => m.id)), [['s1'], ['new', 'old', 's2'], ['recent']]);
  assert.equal(JSON.stringify([entries, seeds]), before);
});

owned('NQ20 seed has thirty bilingual generic marks across eight decades', () => {
  const data = seed(); assert.equal(data.marks.length, 30); assert.equal(new Set(data.marks.map(m => m.id)).size, 30);
  const cohorts = new Set(data.marks.map(m => m.khoa)); assert.ok(cohorts.size >= 8);
  assert.ok([...cohorts].some(k => k.startsWith('195'))); assert.ok([...cohorts].some(k => k.startsWith('202')));
  const visit = node => { if (!node || typeof node !== 'object') return; if ('vi' in node) { assert.ok(node.vi && node.en); const keys = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort(); assert.deepEqual(keys(node.vi), keys(node.en)); } else for (const value of Object.values(node)) visit(value); };
  visit(data); assert.equal(data.signature.vi, 'Một cựu học sinh khóa {khoa}');
});

owned('NQ20 140 code point Vietnamese mark wraps losslessly on grapheme boundaries', async () => {
  const { drawWall } = await drawing();
  const phrase = 'Em nhớ mái trường và lời thầy cô dạy. ';
  const text = (phrase.repeat(4)).slice(0, 140).trim();
  assert.equal([...text].length, 140);
  const store = make(); assert.equal(store.post(sample({ kind: 'free', text: text.normalize('NFD'), freeSay: true })).ok, true);
  const ctx = context(); drawWall(ctx, { w: 2048, h: 1024, panels: wall.groupByKhoa(store.list(), []), lang: 'vi', tier: 3 });
  const lines = ctx.text.filter(row => row.font.includes('400 ')); assert.ok(lines.length > 1 && lines.length <= 4);
  assert.equal(lines.map(row => row.s).join(' '), text.normalize('NFC'));
  for (const row of lines) { assert.ok(ctx.measureText(row.s).width <= row.maxW); assert.doesNotMatch(row.s, /^[\u0300-\u036f]/u); }
});

owned('NQ20 stored brands never reach canvas and templates draw composed text', async () => {
  const { drawWall } = await drawing(); const ctx = context();
  const bad = { id: 'bad', kind: 'free', text: `Thank you ${BRAND_WATCH[0]}`, khoa: '1990–1993', at };
  const malformed = { id: 'malformed', kind: 'tpl', tpl: null, khoa: '1990–1993', at: at + 2 };
  const good = { id: 'good', kind: 'tpl', tpl, khoa: '1990–1993', at: at + 1 };
  drawWall(ctx, { w: 2048, h: 1024, panels: wall.groupByKhoa([bad, good, malformed], []), lang: 'vi', tier: 3 });
  assert.ok(ctx.text.every(row => !row.s.includes(BRAND_WATCH[0])));
  assert.equal(ctx.text.filter(row => row.font.includes('400 ')).map(row => row.s).join(' '), composeTemplate(templates, tpl, 'vi'));
});

owned('NQ20FUFU registered template fragments preserve every moderated bilingual composition', async () => {
  const { drawWall } = await drawing();
  for (const lang of ['vi', 'en']) for (const tpl of listCombos(templates)) {
    const ctx = context();
    drawWall(ctx, { w: 2048, h: 1024, tier: 3, lang, panels: [{ khoa: '1990–1993', marks: [{ kind: 'tpl', tpl }] }] });
    assert.equal(ctx.text.filter(row => row.font.startsWith('400 ')).map(row => row.s).join(' '), composeTemplate(templates, tpl, lang));
  }
});

owned('NQ20 drawing caps panels marks and ellipsis and has a stable operation hash', async t => {
  const { drawWall, WALL_TEX } = await drawing(); assert.deepEqual(WALL_TEX, { 3: [2048, 1024], 2: [2048, 1024], 1: [1024, 512], 0: [512, 256] });
  const panels = wall.groupByKhoa([], seed().marks);
  const draw = input => { const ctx = context(); drawWall(ctx, { w: 2048, h: 1024, panels: input, lang: 'vi', tier: 3 }); return ctx; };
  const a = draw(panels), b = draw(panels); assert.equal(sha(a.ops), sha(b.ops));
  t.diagnostic('NQ20_OP_SHA256 ' + sha(a.ops));
  const crowded = Array.from({ length: 9 }, (_, index) => ({ khoa: (1950 + index * 5) + '–' + (1953 + index * 5), marks: Array.from({ length: 6 }, () => ({ kind: 'tpl', tpl })) }));
  const capped = draw(crowded);
  assert.equal(capped.text.filter(row => row.font.includes('500 ')).length, 8, 'one shared class-year signature per panel');
  assert.equal(capped.text.filter(row => row.font.includes('600 ')).length, 9, 'title plus eight panel headings');
  const changed = structuredClone(panels); changed[0].marks.unshift({ kind: 'free', text: 'Em nhớ thầy cô.', khoa: changed[0].khoa, at }); assert.notEqual(sha(a.ops), sha(draw(changed).ops));
  const ctx = context(); drawWall(ctx, { w: 512, h: 256, panels: wall.groupByKhoa([{ kind: 'free', text: 'Em nhớ mái trường. '.repeat(7).trim(), khoa: '1990–1993', at }], []), lang: 'vi', tier: 0 });
  const lines = ctx.text.filter(row => row.font.includes('400 ')); assert.equal(lines.length, 4); assert.ok(lines.at(-1).s.endsWith('…')); for (const row of lines) assert.ok(ctx.measureText(row.s).width <= row.maxW);
});

owned('NQ20FUFU tier 3 mark font retains at least 95 percent of the full design size', async () => {
  const { drawWall, WALL_TEX } = await drawing(), [w, h] = WALL_TEX[3], ctx = context();
  drawWall(ctx, { w, h, panels: wall.groupByKhoa([], seed().marks), lang: 'vi', tier: 3 });
  const marks = ctx.text.filter(row => row.font.startsWith('400 '));
  assert.ok(marks.length >= 30);
  for (const mark of marks) assert.ok(mark.fontPx >= .0155 * h * .95, 'mark font too small: ' + mark.fontPx);
});

owned('NQ20FUFU shared signatures are at least 0.8 mark font with accessible contrast', async () => {
  const { drawWall, WALL_TEX } = await drawing();
  const luma = hex => {
    const rgb = hex.slice(1).match(/../g).map(c => parseInt(c, 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  };
  for (const tier of [0, 1, 2, 3]) for (const lang of ['vi', 'en']) {
    const [w, h] = WALL_TEX[tier], ctx = context(), panels = wall.groupByKhoa([], seed().marks);
    drawWall(ctx, { w, h, panels, lang, tier });
    const signatures = ctx.text.filter(row => row.font.startsWith('500 ')), marks = ctx.text.filter(row => row.font.startsWith('400 '));
    assert.equal(signatures.length, panels.length, 'repeat the common attribution only once');
    for (const signature of signatures) {
      assert.ok(signature.fontPx + 1e-8 >= .8 * marks[0].fontPx, 'signature is too small');
      for (const fill of ['#393127', '#342e28', '#493c30']) assert.ok((luma(signature.colour) + .05) / (luma(fill) + .05) >= 4.5, 'signature contrast against panel/grain');
    }
  }
});

owned('NQ20FUFU invalid or overflowing marks do not repeat or detach the panel signature', async () => {
  const { drawWall } = await drawing(), ctx = context();
  const good = { kind: 'free', text: 'Em nhớ thầy cô.', khoa: '1990–1993' };
  const bad = { ...good, text: `Thank you ${BRAND_WATCH[0]}` };
  drawWall(ctx, { w: 2048, h: 1024, tier: 3, panels: [
    { khoa: '1990–1993', marks: [bad, good, bad, good, good, good, good, bad] },
    { khoa: '2000–2003', marks: [bad] },
    { khoa: '2010–2013', marks: [{ kind: 'free', text: 12 }, { kind: 'tpl', tpl: { ...tpl, o: 'invalid' } }] },
    { khoa: '2020–2023', marks: [] },
  ] });
  const marks = ctx.text.filter(row => row.font.startsWith('400 ')), signatures = ctx.text.filter(row => row.font.startsWith('500 '));
  assert.equal(marks.length, 4); assert.equal(signatures.length, 1);
  const last = marks.at(-1), signature = signatures[0];
  assert.equal(signature.x, last.x); assert.ok(signature.y > last.y + last.fontPx);
  assert.ok(signature.y - last.y - last.fontPx <= .5 * last.fontPx);
});

for (const lengths of [[1, 1, 1, 1], [4, 4, 4, 4], [1, 4, 1, 4]]) {
  owned('NQ20FU signature clearance and panel bounds for ' + lengths.join('/') + ' lines at every tier', async t => {
    const { drawWall, WALL_TEX } = await drawing();
    const long = 'Em nhớ mái trường và lời thầy cô dạy. '.repeat(4).slice(0, 140).trim();
    for (const tier of [0, 1, 2, 3]) {
      const [w, h] = WALL_TEX[tier], ctx = context();
      // Model tall Vietnamese accents (Metal measured 0.334 em above top).
      // Font-relative widths keep the one/four-line cases identical at all tiers.
      ctx.measureText = s => {
        const px = Number(/([\d.]+)px/.exec(ctx.font)[1]);
        return { width: [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(s)].length * px, actualBoundingBoxAscent: ctx.font.startsWith('400 ') ? .35 * px : 0, actualBoundingBoxDescent: 1.03 * px };
      };
      const panels = Array.from({ length: 8 }, (_, i) => ({ khoa: (1950 + i * 5) + '–' + (1953 + i * 5), marks: lengths.map(n => ({ kind: 'free', text: n === 1 ? 'Ấm.' : long })) }));
      drawWall(ctx, { w, h, panels, lang: 'vi', tier });
      const rects = ctx.ops.filter(op => op[0] === 'strokeRect').map(([, x, y, width, height]) => ({ x, y, width, height }));
      assert.equal(rects.length, 8);
      let minGap = Infinity;
      for (const rect of rects) {
        const rows = ctx.text.filter(row => row.x >= rect.x && row.x < rect.x + rect.width && row.y >= rect.y && row.y < rect.y + rect.height);
        const signatures = rows.filter(row => row.font.startsWith('500 '));
        assert.equal(signatures.length, 1, 'T' + tier + ': a shared signature under the last mark');
        for (const row of rows) {
          assert.equal(row.baseline, 'top');
          assert.ok(row.y + row.fontPx <= rect.y + rect.height + 1e-8, 'text bottom inside panel');
          const width = [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(row.s)].length * row.fontPx;
          assert.ok(row.x + Math.min(width, row.maxW) <= rect.x + rect.width + 1e-8, 'text right inside panel');
          assert.ok(row.inkTop >= rect.y && row.inkBottom <= rect.y + rect.height + 1e-8, 'accent ink inside panel');
        }
        const marks = rows.filter(row => row.font.startsWith('400 '));
        assert.equal(marks.length, lengths.reduce((sum, n) => sum + n, 0), 'all four marks and every expected line fit');
        const slotH = marks[lengths[0]].y - marks[0].y;
        let previous, offset = 0;
        for (const [i, length] of lengths.entries()) {
          const lines = marks.slice(offset, offset + length); offset += length;
          assert.equal(lines.length, lengths[i], 'T' + tier + ': own line count');
          const last = lines.at(-1);
          for (let j = 1; j < lines.length; j++) assert.ok(lines[j].inkTop + 1e-8 >= lines[j - 1].inkBottom, 'Vietnamese accent ink clears the preceding line');
          if (length === 4) {
            const occupied = (last.y + last.fontPx - lines[0].y) / slotH;
            assert.ok(occupied >= .80 && occupied <= .90, 'four-line mark uses about 85 percent of its slot');
          }
          if (previous) {
            const gap = lines[0].y - (previous.y + previous.fontPx);
            minGap = Math.min(minGap, gap / lines[0].fontPx);
            assert.ok(gap + 1e-8 >= .3 * lines[0].fontPx, 'T' + tier + ': minimum mark-to-next-mark gap');
            assert.ok(lines[0].inkTop - previous.inkBottom + 1e-8 >= .3 * lines[0].fontPx, 'T' + tier + ': minimum clearance includes tall Vietnamese accents');
          }
          previous = last;
        }
        const signature = signatures[0], ownGap = signature.y - (previous.y + previous.fontPx);
        assert.ok(ownGap >= -1e-8 && ownGap <= .5 * previous.fontPx, 'shared signature directly below the last visible mark');
        assert.ok(signature.inkTop >= previous.inkBottom, 'signature ink below the last visible mark');
      }
      t.diagnostic('NQ20FUFU_CLEARANCE ' + JSON.stringify({ tier, lengths, panels: rects.length, signatures: 8, minGapInMarkFonts: minGap }));
    }
  });
}

owned('NQ20 real Three wall stays within budget and disposes every resource once', async t => {
  const THREE = await import('../../lib/three.module.js'); const { measure } = await import('../../js/nq/kit.js');
  for (const tier of [0, 1, 2, 3]) {
    const view = wall.mountWall({ THREE, tier, at: { x: 2, y: 3, z: 4, yaw: 90 }, panels: wall.groupByKhoa([], seed().marks), lang: 'vi' });
    const stats = measure(view.group); assert.equal(stats.calls, 2); assert.ok(stats.triangles <= 200); assert.deepEqual(view.group.position.toArray(), [2, 3, 4]); assert.ok(Math.abs(view.group.rotation.y - Math.PI / 2) < 1e-10);
    t.diagnostic('NQ20_BUDGET ' + JSON.stringify({ tier, ...stats }));
    const resources = new Map(); view.group.traverse(o => { for (const r of [o.geometry, o.material, o.material?.map].filter(Boolean)) if (!resources.has(r)) { resources.set(r, 0); r.addEventListener('dispose', () => resources.set(r, resources.get(r) + 1)); } });
    const texture = [...resources.keys()].find(r => r.isTexture), version = texture.version;
    view.update([]); assert.ok(texture.version > version); assert.deepEqual(measure(view.group), stats);
    const parent = new THREE.Group(); parent.add(view.group); view.dispose(); view.dispose(); assert.equal(parent.children.length, 0); assert.equal(view.group.children.length, 0); assert.ok([...resources.values()].every(n => n === 1));
  }
});

function fakeDoc() {
  const nodes = [], listeners = new Set(); let doc;
  class Node {
    constructor(tag) { this.tagName = tag; this.children = []; this.style = {}; this.value = ''; this.hidden = false; nodes.push(this); }
    append(...children) { for (const child of children) { child.parentNode = this; this.children.push(child); } }
    replaceChildren(...children) { for (const child of this.children) child.parentNode = null; this.children = []; this.append(...children); }
    setAttribute(key, value) { this[key] = value; }
    addEventListener(type, fn) { listeners.add({ node: this, type, fn }); }
    removeEventListener(type, fn) { for (const l of listeners) if (l.node === this && l.type === type && l.fn === fn) listeners.delete(l); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(n => n !== this); this.parentNode = null; }
    focus() { doc.activeElement = this; }
    fire(type, extra = {}) { for (const l of [...listeners]) if (l.node === this && l.type === type) l.fn({ target: this, preventDefault() {}, stopPropagation() {}, ...extra }); }
    set innerHTML(_) { throw Error('unsafe DOM sink'); }
  }
  doc = new Node('document'); doc.body = new Node('body'); doc.documentElement = { lang: 'vi' };
  doc.createElement = tag => new Node(tag);
  return { doc, nodes, listeners, named: name => nodes.filter(n => n.name === name).at(-1), tag: tag => nodes.filter(n => n.tagName === tag).at(-1) };
}
async function uiHost(extra = {}) {
  const host = fakeDoc(), { createWallUI } = await import('../../js/nq/wall/ui.js'); const events = [], store = make();
  const ui = createWallUI({ ...host, L, content: seed(), templates, store, getRole: () => ({ role: 'alumni', khoa: '1990–1993' }), canFreeSay: () => false, emit: e => events.push(e), now: () => at, ...extra });
  return { ...host, ui, events, store };
}

owned('NQ20 UI alumni template sends exactly one event and disposes listeners', async () => {
  const h = await uiHost(); assert.equal(h.ui.open(), true); assert.equal(h.ui.isOpen(), true); assert.equal(h.ui.open(), false); assert.equal(h.tag('textarea'), undefined);
  h.tag('form').fire('submit'); h.tag('form').fire('submit'); assert.equal(h.events.length, 1); assert.deepEqual(h.events[0], { type: 'board_post', surface: 'wall', khoa: '1990–1993', kind: 'tpl' });
  h.ui.dispose(); h.ui.dispose(); assert.equal(h.listeners.size, 0); assert.equal(h.doc.body.children.length, 0); assert.equal(h.ui.isOpen(), false); assert.equal(h.ui.open(), false);
});

owned('NQ20 UI non alumni is read only with a notice', async () => {
  for (const role of ['student', 'guest']) { const h = await uiHost({ getRole: () => ({ role }), canFreeSay: () => true }); h.ui.open(); assert.equal(h.tag('form'), undefined); assert.equal(h.tag('textarea'), undefined); assert.ok(h.nodes.some(n => n.textContent === seed().ui.alumniOnly.vi)); h.ui.close(); assert.equal(h.listeners.size, 0); h.ui.dispose(); }
});

owned('NQ20 UI submit rechecks role and freeSay and swallows sync failures', async () => {
  let allowed = true, identity = { role: 'alumni', khoa: '1990–1993' }, synced = 0;
  const h = await uiHost({ getRole: () => identity, canFreeSay: () => allowed, sync: async () => { synced++; throw Error('offline'); } }); h.ui.open();
  h.named('kind').value = 'free'; h.named('kind').fire('change'); h.named('text').value = 'Em nhớ thầy cô trường Ngô Quyền';
  allowed = false; h.tag('form').fire('submit'); assert.equal(h.store.list().length, 0);
  allowed = true; identity = { ...identity, role: 'student' }; h.tag('form').fire('submit'); assert.equal(h.store.list().length, 0);
  // NQBOARD3 item 4: revocation removes the old form; regain alumni consent through fresh controls.
  identity = { ...identity, role: 'alumni' }; h.ui.refresh(); h.named('kind').value = 'free'; h.named('text').value = 'Em nhớ thầy cô trường Ngô Quyền'; h.tag('form').fire('submit'); await Promise.resolve(); await Promise.resolve(); assert.equal(h.store.list().length, 1); assert.equal(h.events.length, 1); assert.equal(synced, 1);
  h.ui.dispose(); assert.equal(h.listeners.size, 0);
});

owned('NQ20 UI closes with Escape restores focus and can reopen without leaks', async () => {
  const h = await uiHost(); const previous = h.doc.createElement('button'); previous.focus();
  h.ui.open(); h.doc.fire('keydown', { key: 'Escape' }); assert.equal(h.ui.isOpen(), false); assert.equal(h.doc.activeElement, previous); assert.equal(h.listeners.size, 0);
  h.ui.open(); h.ui.close(); h.ui.dispose(); assert.equal(h.listeners.size, 0);
});

test('NQ20 wall signature sits under its own mark and rows never overlap', async () => {
  const wall = await import('../../js/nq/wall/wall.js'); const { drawWall } = await drawing();
  const at = Date.now(), long = 'Em nhớ mái trường và các thầy cô năm xưa, chúc cả lớp luôn khỏe';
  const marks = [1, 2, 3, 4, 5].map(i => ({ id: 'm' + i, kind: 'free', text: i === 2 ? 'Ngắn thôi.' : long + ' ' + 'a'.repeat(i), khoa: '1990–1993', at: at + i }));
  const ctx = context(); drawWall(ctx, { w: 2048, h: 1024, panels: wall.groupByKhoa(marks, []), lang: 'vi', tier: 3 });
  const rows = ctx.text.filter(r => r.x < 200 && r.y > 150).sort((a, b) => a.y - b.y);
  assert.ok(rows.length > 4);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].y - rows[i - 1].y >= 11, `overlap at row ${i}`);
  assert.ok(rows.at(-1).y + 12 <= 1024 * .115 + 1024 * .41);
});
