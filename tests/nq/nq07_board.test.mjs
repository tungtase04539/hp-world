import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { filterChat } from '../../js/shared/textfilter.js';
import { CHAT } from '../../js/shared/constants.js';
import { BRAND_WATCH } from '../../js/brands.js';
import { vnDay } from '../../js/shared/v2/clock.js';
import { scanBrandText, lexJavaScript } from '../../tools/ci_brand_grep.mjs';
import { scanJsLiterals } from '../../tools/check_i18n_js.mjs';
import { scanContentPairs } from '../../tools/check_i18n_content.mjs';

const rulesURL = new URL('../../js/nq/board/rules.js', import.meta.url);
const mod = fs.existsSync(rulesURL) ? await import(rulesURL) : null;
const schoolNames = [
  { vi: 'trường THPT Ngô Quyền', en: 'Ngô Quyền High School' },
  { vi: 'THPT Ngô Quyền', en: 'Ngô Quyền High School' },
  { vi: 'trường Ngô Quyền', en: 'Ngô Quyền School' },
  { vi: 'Ngô Quyền', en: 'Ngô Quyền' },
];

test('NQ07 board accepts the school name it honours', () => {
  const check = mod ? t => mod.checkBoardText(t, { freeSay: true, schoolNames }) : t => {
    const r = filterChat(t);
    return { ok: r.action === 'pass', reasons: r.reasons };
  };
  const v = check('Em cảm ơn thầy cô trường Ngô Quyền');
  assert.equal(v.ok, true, 'school name blocked: ' + JSON.stringify(v.reasons));
});

const owned = (name, fn) => test(name, { skip: !mod && 'implementation absent on base' }, fn);
const readContent = name => JSON.parse(fs.readFileSync(new URL(`../../content/nq/${name}.json`, import.meta.url), 'utf8'));
const templates = () => readContent('board_templates');
const seeds = () => readContent('board_seed');
const check = (text, extra = {}) => mod.checkBoardText(text, { freeSay: true, schoolNames, ...extra });
const storeFactory = async () => (await import('../../js/nq/board/store.js')).createBoardStore;
const memoryStorage = () => {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), data };
};
const sample = (id = 'sample') => ({ id, kind: 'free', text: 'Thank you for your patient guidance.', sig: 'student' });

owned('NQ07 free text requires strict freeSay before any filter call', () => {
  let calls = 0;
  const filter = () => { calls++; throw Error('must not run'); };
  for (const freeSay of [undefined, null, false, 0, 1, 'true', {}]) {
    const result = mod.checkBoardText('Thank you.', { freeSay, schoolNames, filter });
    assert.equal(result.ok, false);
    assert.deepEqual(result.reasons, ['no_free_say']);
  }
  assert.equal(calls, 0);
});

owned('NQ07 phone address URL another school and runtime brands are refused', () => {
  const cases = [
    ['Gọi em 0912 345 678 nhé', 'phone'],
    ['Nhà em ở số 12 Ngô Quyền', 'address'],
    ['xem tại abc.com nhé', 'url'],
    ['Em học trường Trần Phú', 'school'],
    [`Thank you ${BRAND_WATCH[0]}`, 'brand'],
    [`Thank you ${BRAND_WATCH.find(s => s.includes(' '))}`, 'brand'],
  ];
  for (const [text, reason] of cases) {
    const result = check(text);
    assert.equal(result.ok, false, text);
    assert.ok(result.reasons.includes(reason), JSON.stringify(result));
  }
});

owned('NQ07 school variants retain exact user spelling after both filters', () => {
  for (const name of schoolNames.flatMap(pair => [pair.vi, pair.en])) {
    for (const spelling of [name, name.toLowerCase(), name.toUpperCase(), name.normalize('NFD').replace(/\p{M}/gu, '')]) {
      const text = `Em cảm ơn thầy cô ${spelling}`;
      const result = check(text);
      assert.equal(result.ok, true, JSON.stringify({ text, result }));
      assert.equal(result.text, text.normalize('NFC'));
      assert.deepEqual(result.reasons, []);
    }
  }
  const text = 'Cảm ơn (trường THPT Ngô Quyền), cảm ơn NGÔ QUYỀN.';
  assert.equal(check(text).text, text);
});

owned('NQ07 names use longest whole words and cannot hide other personal data', () => {
  const seen = [];
  const filter = text => { seen.push(text); return { action: 'pass', text, reasons: [] }; };
  check('Cảm ơn trường THPT Ngô Quyền.', { filter });
  assert.deepEqual(seen, ['Cảm ơn NQSCHOOL.', 'Cảm ơn trường THPT Ngô Quyền.']);
  for (const text of ['Ngô Quyềna', 'xNgô Quyền', 'Ngô Quyền9', 'Ngô Quyền_abc']) {
    seen.length = 0;
    check(text, { filter });
    assert.equal(seen[0], text, text);
  }
  for (const text of ['Nhà em ở số 12 trường Ngô Quyền', 'Em học trường Trần Phú, cảm ơn Ngô Quyền', 'Cảm ơn Ngô Quyền, gọi 0912 345 678']) {
    assert.equal(check(text).ok, false, text);
  }
});

owned('NQ07 reserved sentinel is refused before filtering including case variants', () => {
  let calls = 0;
  for (const token of ['NQSCHOOL', 'nqschool', 'NqSchool', 'xNQSCHOOLx']) {
    const result = check(`Thanks ${token}`, { filter: () => { calls++; } });
    assert.equal(result.ok, false);
    assert.deepEqual(result.reasons, ['token']);
  }
  assert.equal(calls, 0);
});

owned('NQ07 the limit uses NFC code points and never token length', () => {
  assert.equal(mod.BOARD_MAX_CHARS, CHAT.MAX_CHARS);
  assert.equal(mod.BOARD_MAX_CHARS, 140);
  assert.equal(check('a'.repeat(140)).ok, true);
  assert.deepEqual(check('a'.repeat(141)).reasons, ['too_long']);
  const astral = String.fromCodePoint(0x1d11e).repeat(140);
  assert.equal(check(astral).ok, true);
  assert.deepEqual(check(astral + 'a').reasons, ['too_long']);
  assert.equal(check('a\u0301'.repeat(140)).ok, true);
  assert.equal(check('a\u0301'.repeat(140)).text, filterChat('á'.repeat(140)).text);
  assert.deepEqual(check('a\u0301'.repeat(141)).reasons, ['too_long']);
  assert.deepEqual(check('Ngô Quyền '.repeat(15)).reasons, ['too_long']);
});

owned('NQ07 accepted output is filter normalisation with school spelling restored', () => {
  const text = '  Em   cảm ơn thầy cô trường Ngô Quyền  ';
  const result = check(text.normalize('NFD'));
  assert.equal(result.ok, true);
  assert.equal(result.text, 'Em cảm ơn thầy cô trường Ngô Quyền');
});

owned('NQ07 mask flag block and mixed original reasons never pass locally', () => {
  for (const action of ['mask', 'flag', 'block']) {
    let calls = 0;
    const result = check('Thank you.', { filter: text => { calls++; return { action, text, reasons: ['profanity'] }; } });
    assert.equal(result.ok, false, action);
    assert.equal(calls, 2);
  }
  for (const reasons of [['school', 'flag', 'address'], ['school', 'phone'], ['flag', 'hate']]) {
    const result = check('Cảm ơn Ngô Quyền', { filter: text => text.includes('NQSCHOOL')
      ? { action: 'pass', text, reasons: [] } : { action: 'block', text, reasons } });
    assert.equal(result.ok, false, reasons.join(','));
  }
  assert.equal(check('Thank you.', { filter: () => { throw Error('unavailable'); } }).ok, false);
});

owned('NQ07 restoration cannot leak an invented or removed sentinel', () => {
  const result = check('Thank you.', { filter: text => ({ action: 'pass', text: text + ' NQSCHOOL', reasons: [] }) });
  assert.equal(result.ok, false);
  const lost = check('Cảm ơn Ngô Quyền', { filter: text => ({ action: 'pass', text: text.replace('NQSCHOOL', ''), reasons: [] }) });
  assert.equal(lost.ok, false);
});

owned('NQ07 template composition requires exact known IDs and stable order', () => {
  const data = templates(), before = JSON.stringify(data);
  const combos = mod.listCombos(data);
  assert.equal(combos.length, 180);
  assert.deepEqual(combos[0], { o: data.openers[0].id, t: data.targets[0].id, w: data.wishes[0].id });
  assert.deepEqual(mod.listCombos(data), combos);
  for (const key of ['o', 't', 'w']) assert.equal(mod.composeTemplate(data, { ...combos[0], [key]: 'absent' }, 'vi'), null);
  assert.equal(mod.composeTemplate(data, {}, 'en'), null);
  assert.equal(mod.composeTemplate(data, { o: '__proto__', t: 'constructor', w: 'toString' }, 'vi'), null);
  assert.equal(JSON.stringify(data), before);
});

owned('NQ07 all 180 distinct combinations in each language fit and pass the real filter', () => {
  const data = templates();
  assert.deepEqual([data.openers.length, data.targets.length, data.wishes.length], [3, 6, 10]);
  for (const lang of ['vi', 'en']) {
    const lines = mod.listCombos(data).map(ids => mod.composeTemplate(data, ids, lang));
    assert.equal(new Set(lines).size, 180);
    for (const text of lines) {
      assert.ok([...text].length <= 140, text);
      const result = mod.checkBoardText(text, { freeSay: true });
      assert.equal(result.ok, true, JSON.stringify({ text, result }));
    }
  }
});

owned('NQ07 seed has at least forty unique safe authored lines outside the templates', () => {
  const data = templates(), seed = seeds();
  assert.ok(seed.length >= 40);
  assert.equal(new Set(seed.map(row => row.id)).size, seed.length);
  for (const lang of ['vi', 'en']) {
    const fold = text => text.normalize('NFC').toLowerCase();
    const combos = new Set(mod.listCombos(data).map(ids => fold(mod.composeTemplate(data, ids, lang))));
    const unique = new Set();
    for (const row of seed) {
      assert.ok(['student', 'alumni', 'parent'].includes(row.sig));
      const text = row.text[lang];
      assert.equal(text, text.normalize('NFC'));
      assert.ok([...text].length <= 140);
      assert.ok(!unique.has(fold(text)), text);
      assert.ok(!combos.has(fold(text)), text);
      unique.add(fold(text));
      assert.equal(check(text).ok, true, JSON.stringify({ text, result: check(text) }));
    }
  }
});

owned('NQ07 every catalogue string is paired with equal placeholders and no content findings', () => {
  for (const [file, data] of [['board_templates', templates()], ['board_seed', seeds()]]) {
    assert.deepEqual(scanContentPairs(data, { file: `content/nq/${file}.json` }), []);
    const walk = value => {
      if (Array.isArray(value)) return value.forEach(walk);
      if (!value || typeof value !== 'object') return;
      if ('vi' in value || 'en' in value) {
        assert.equal(typeof value.vi, 'string'); assert.equal(typeof value.en, 'string');
        const placeholders = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
        assert.deepEqual(placeholders(value.vi), placeholders(value.en));
      }
      for (const child of Object.values(value)) if (typeof child === 'object') walk(child);
    };
    walk(data);
  }
  assert.deepEqual(Object.keys(templates().signatures).sort(), ['alumni', 'parent', 'student']);
  for (const row of templates().schoolNames) assert.equal(check(`Em cảm ơn thầy cô ${row.vi}`).ok, true);
});

owned('NQ07 latest lines prefer newest store entries then seed and localise stored templates', () => {
  const data = templates(), seed = seeds(), ids = mod.listCombos(data)[0];
  const entries = [{ ...sample('old'), at: 10 }, { id: 'tpl', kind: 'tpl', tpl: ids, sig: 'parent', at: 20 }];
  for (const lang of ['vi', 'en']) {
    assert.deepEqual(mod.latestLines({ entries, seed, templates: data, n: 3, lang }), [
      mod.composeTemplate(data, ids, lang), entries[0].text, seed[0].text[lang],
    ]);
  }
  assert.deepEqual(mod.latestLines({ entries, seed, templates: data, n: 0, lang: 'en' }), []);
  assert.deepEqual(mod.latestLines({ entries: [{ kind: 'tpl', tpl: {} }], seed, templates: data, n: 1, lang: 'vi' }), [seed[0].text.vi]);
  assert.deepEqual(entries.map(e => e.id), ['old', 'tpl']);
});

owned('NQ07 storage read write and parse errors retain a functional memory store', async () => {
  const create = await storeFactory();
  for (const storage of [
    { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } },
    { getItem() { return null; }, setItem() { throw Error('quota'); } },
    { getItem() { return '{'; }, setItem() { throw Error('must remain memory'); } },
    null,
  ]) {
    const store = create({ storage, now: () => 0 });
    const result = store.post(sample());
    assert.equal(result.ok, true); assert.equal(result.persisted, false);
    assert.equal(store.list().length, 1); assert.equal(store.countToday(), 1);
  }
});

owned('NQ07 a throwing default localStorage getter cannot escape the factory', async () => {
  const create = await storeFactory(), old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('denied getter'); } });
    const store = create({ now: () => 0 });
    assert.deepEqual(store.post(sample()), { ok: true, persisted: false });
    assert.equal(store.countToday(), 1);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete globalThis.localStorage;
  }
});

owned('NQ07 sixth post is refused until midnight in UTC plus seven', async () => {
  const create = await storeFactory(), storage = memoryStorage();
  let time = Date.UTC(2026, 10, 12, 16, 59, 59, 999);
  const store = create({ storage, now: () => time });
  for (let i = 0; i < 5; i++) assert.deepEqual(store.post(sample(`entry-${i}`)), { ok: true, persisted: true });
  assert.equal(store.countToday(), 5);
  assert.deepEqual(store.post(sample('sixth')), { ok: false, reason: 'daily' });
  time++;
  assert.equal(vnDay(time), '2026-11-13');
  assert.equal(store.countToday(), 0);
  assert.equal(store.post(sample('next-day')).ok, true);
  assert.equal(store.countToday(), 1);
  const loaded = create({ storage, now: () => time });
  assert.equal(loaded.countToday(), 1);
  assert.equal(loaded.list().length, 6);
});

owned('NQ07 the 201st entry drops only the oldest and list results are defensive', async () => {
  const create = await storeFactory(), storage = memoryStorage();
  let time = 0;
  const store = create({ storage, perDay: 300, now: () => time++ });
  for (let i = 0; i < 201; i++) assert.equal(store.post(sample(`entry-${i}`)).ok, true);
  const rows = store.list();
  assert.equal(rows.length, 200);
  assert.equal(rows.some(row => row.id === 'entry-0'), false);
  assert.equal(rows[0].id, 'entry-200');
  rows[0].text = 'Changed'; rows.pop();
  assert.equal(store.list().length, 200);
  assert.equal(store.list()[0].text, sample().text);
});

owned('NQ07 daily quota survives retention smaller than the daily limit and reload', async () => {
  const create = await storeFactory(), storage = memoryStorage();
  const store = create({ storage, max: 1, now: () => 0 });
  for (let i = 0; i < 5; i++) assert.equal(store.post(sample(`entry-${i}`)).ok, true);
  assert.equal(store.list().length, 1); assert.equal(store.countToday(), 5);
  const loaded = create({ storage, max: 1, now: () => 0 });
  assert.equal(loaded.countToday(), 5);
  assert.deepEqual(loaded.post(sample('sixth')), { ok: false, reason: 'daily' });
});

owned('NQ07 persisted entries whitelist identity fields and template IDs deeply', async () => {
  const create = await storeFactory(), storage = memoryStorage(), time = Date.UTC(2026, 10, 12, 17);
  const store = create({ storage, now: () => time });
  const tpl = { ...mod.listCombos(templates())[0], name: 'private', class: 'private', birthYear: 2000 };
  assert.equal(store.post({ id: 'tpl', kind: 'tpl', tpl, sig: 'alumni', day: 'forged', at: -1, name: 'private', class: 'private', birthYear: 2000 }).ok, true);
  assert.equal(store.post({ ...sample(), name: 'private', class: 'private', birthYear: 2000 }).ok, true);
  const serialised = storage.getItem('hp3d.nq.board.v1');
  for (const key of ['name', 'class', 'birthYear']) assert.equal(serialised.includes(`"${key}"`), false);
  const row = store.list().find(row => row.id === 'tpl');
  assert.deepEqual(Object.keys(row).sort(), ['at', 'day', 'id', 'kind', 'sig', 'tpl']);
  assert.equal(row.day, vnDay(time)); assert.equal(row.at, time);
  assert.deepEqual(Object.keys(row.tpl).sort(), ['o', 't', 'w']);
  row.tpl.o = 'forged'; tpl.t = 'forged';
  assert.deepEqual(store.list().find(row => row.id === 'tpl').tpl, mod.listCombos(templates())[0]);
  for (const entry of [{ ...sample(), sig: 'name' }, { ...sample(), kind: 'other' }, null]) assert.equal(store.post(entry).ok, false);
});

owned('NQ07 rehydration drops malformed records and strips unknown stored fields', async () => {
  const create = await storeFactory(), storage = memoryStorage();
  const store = create({ storage, now: () => 0 });
  store.post(sample());
  const raw = JSON.parse(storage.getItem('hp3d.nq.board.v1'));
  raw.entries[0].name = 'private'; raw.entries[0].birthYear = 2000;
  raw.entries.push({ ...raw.entries[0], id: 'bad', sig: 'personal' });
  storage.setItem('hp3d.nq.board.v1', JSON.stringify(raw));
  const loaded = create({ storage, now: () => 0 });
  assert.equal(loaded.list().length, 1);
  loaded.post(sample('second'));
  assert.equal(storage.getItem('hp3d.nq.board.v1').includes('birthYear'), false);
});

class Target {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) {
    event.target ??= this; event.preventDefault ??= () => {}; event.stopPropagation ??= () => {};
    for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event);
    return true;
  }
  listenerCount() { return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0); }
}
function host() {
  const nodes = [], doc = new Target(), win = new Target();
  class Element extends Target {
    constructor(tag) { super(); this.tagName = tag; this.children = []; this.parentNode = null; this.dataset = {}; this.style = {}; this.textContent = ''; this.value = ''; this.hidden = false; nodes.push(this); }
    append(...children) { for (const child of children) { child.parentNode = this; this.children.push(child); } }
    appendChild(child) { this.append(child); return child; }
    replaceChildren(...children) { for (const child of this.children) child.parentNode = null; this.children = []; this.append(...children); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); this.parentNode = null; }
    setAttribute(key, value) { this[key] = String(value); }
    focus() { doc.activeElement = this; }
    set innerHTML(value) { throw Error('HTML injection: ' + value); }
  }
  doc.createElement = tag => new Element(tag); doc.body = new Element('body');
  doc.documentElement = { lang: 'vi' }; doc.defaultView = win;
  win.CustomEvent = class { constructor(type, { detail }) { this.type = type; this.detail = detail; } };
  const active = new Element('button'); active.focus();
  return { doc, win, nodes, active, count: () => doc.listenerCount() + win.listenerCount() + nodes.reduce((sum, node) => sum + node.listenerCount(), 0),
    find: name => nodes.findLast(node => node.name === name), current: () => nodes.filter(node => node.parentNode),
    L: pair => pair[doc.documentElement.lang === 'en' ? 'en' : 'vi'] };
}
async function setupUI({ freeSay = false, ...extra } = {}) {
  const create = await storeFactory(), { createBoardUI } = await import('../../js/nq/board/ui.js');
  const h = host(), store = create({ storage: memoryStorage(), now: () => 0 }), emitted = [];
  let allowed = freeSay;
  const ui = createBoardUI({ doc: h.doc, L: h.L, templates: templates(), seed: seeds(), store, canFreeSay: () => allowed,
    emit: event => emitted.push(event), now: () => 0, ...extra });
  return { ...h, ui, store, emitted, allow: value => { allowed = value; }, submit: () => h.find('board-form').dispatchEvent({ type: 'submit' }) };
}

owned('NQ07 untrusted UI never creates textarea and refuses a forged free submission', async () => {
  const h = await setupUI();
  assert.equal(h.count(), 0); assert.equal(h.ui.isOpen(), false);
  h.ui.open(); assert.equal(h.ui.isOpen(), true);
  assert.equal(h.nodes.filter(node => node.tagName === 'textarea').length, 0);
  h.find('kind').value = 'free'; h.submit();
  assert.equal(h.store.list().length, 0); assert.equal(h.emitted.length, 0);
  h.allow(true); h.submit();
  assert.equal(h.store.list().length, 0);
  h.ui.dispose(); assert.equal(h.count(), 0);
});

owned('NQ07 template submission emits exactly once and uses only role signatures', async () => {
  const h = await setupUI(); h.ui.open();
  h.find('sig').value = 'parent'; h.submit();
  assert.equal(h.store.list().length, 1);
  assert.equal(h.store.list()[0].kind, 'tpl');
  assert.deepEqual(h.emitted, [{ type: 'board_post', kind: 'tpl', sig: 'parent' }]);
  h.find('sig').value = 'personal-name'; h.submit();
  h.find('sig').value = 'student'; h.find('o').value = 'forged'; h.submit();
  assert.equal(h.store.list().length, 1); assert.equal(h.emitted.length, 1);
  h.ui.dispose(); assert.equal(h.count(), 0);
});

owned('NQ07 free submit checks trust again and rejects local moderation without a post', async () => {
  const h = await setupUI({ freeSay: true }); h.ui.open();
  const area = h.nodes.find(node => node.tagName === 'textarea'); assert.ok(area);
  h.find('kind').value = 'free'; area.value = 'Em cảm ơn thầy cô trường Ngô Quyền';
  h.allow(false); h.submit();
  assert.equal(h.store.list().length, 0); assert.equal(h.emitted.length, 0);
  h.allow(true); area.value = 'Gọi em 0912 345 678 nhé'; h.submit();
  assert.equal(h.store.list().length, 0);
  area.value = 'Em cảm ơn thầy cô trường Ngô Quyền'; h.submit();
  assert.equal(h.store.list()[0].text, area.value || 'Em cảm ơn thầy cô trường Ngô Quyền');
  assert.deepEqual(h.emitted, [{ type: 'board_post', kind: 'free', sig: 'student' }]);
  h.ui.dispose(); assert.equal(h.count(), 0);
});

owned('NQ07 daily refusal emits nothing and memory success still emits once', async () => {
  const h = await setupUI(); h.ui.open();
  for (let i = 0; i < 6; i++) h.submit();
  assert.equal(h.emitted.length, 5); assert.equal(h.store.countToday(), 5);
  assert.ok(h.nodes.some(node => node.textContent === templates().ui.daily.vi));
  h.ui.dispose();
  const create = await storeFactory(), store = create({ storage: null, now: () => 0 });
  const memory = await setupUI({ store }); memory.ui.open(); memory.submit();
  assert.equal(memory.emitted.length, 1);
  assert.ok(memory.nodes.some(node => node.textContent === templates().ui.savedMemory.vi));
  memory.ui.dispose(); assert.equal(memory.count(), 0);
});

owned('NQ07 list renders bilingual content as text and restores focus on escape', async () => {
  const unsafe = '<img src=x onerror=alert(1)>', seed = [{ id: 'markup', sig: 'student', text: { vi: unsafe, en: unsafe } }];
  const h = await setupUI({ seed }); h.doc.documentElement.lang = 'en'; h.ui.open();
  assert.ok(h.nodes.some(node => node.textContent.includes(unsafe)));
  assert.ok(h.nodes.some(node => node.textContent === templates().ui.title.en));
  h.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
  assert.equal(h.ui.isOpen(), false); assert.equal(h.doc.body.children.length, 0);
  assert.equal(h.doc.activeElement, h.active); assert.equal(h.count(), 0);
  h.ui.dispose();
});

owned('NQ07 reopening refreshes trust and dispose releases all listeners without timers', async () => {
  const h = await setupUI();
  for (let i = 0; i < 3; i++) {
    h.allow(i > 0); h.ui.open();
    assert.equal(h.doc.body.children.length, 1);
    h.ui.open(); assert.equal(h.doc.body.children.length, 1);
    h.ui.close(); assert.equal(h.count(), 0);
  }
  h.ui.open(); assert.ok(h.count() > 0);
  h.ui.dispose(); h.ui.dispose();
  assert.equal(h.count(), 0); assert.equal(h.doc.body.children.length, 0);
  assert.equal(h.ui.open(), false); assert.equal(h.ui.isOpen(), false);
  const source = fs.readFileSync(new URL('../../js/nq/board/ui.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\b(?:setTimeout|setInterval|requestAnimationFrame)\s*\(/);
});

owned('NQ07 default emit dispatches one hp3d:nq CustomEvent without message content', async () => {
  const h = await setupUI({ emit: undefined });
  const events = []; h.win.addEventListener('hp3d:nq', event => events.push(event.detail));
  h.ui.open(); h.submit();
  assert.deepEqual(events, [{ type: 'board_post', kind: 'tpl', sig: 'student' }]);
  h.ui.dispose(); assert.equal(h.count(), 1);
});

owned('NQ07 new modules pass lexical brand and JS i18n scans unchanged', () => {
  for (const file of ['rules', 'store', 'ui']) {
    const relative = `js/nq/board/${file}.js`, source = fs.readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
    assert.equal(lexJavaScript(source).state, 'code', relative);
    assert.deepEqual(scanBrandText(relative, source).hits, []);
    assert.deepEqual(scanJsLiterals(source, { file: relative }), []);
    assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/);
  }
});
