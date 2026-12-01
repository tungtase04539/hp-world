import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scanBrandText } from '../../tools/ci_brand_grep.mjs';
import { scanJsLiterals } from '../../tools/check_i18n_js.mjs';

await import('../net/register.mjs');
const { makeHumanoid } = await import('../../js/character.js');
const { Group } = await import('three');
const ids = ['nq_t01', 'nq_t02', 'nq_t03', 'nq_t04'];
const absent = () => ({ ok: false, code: 'absent' });
const empty = () => ({ v: 1, claimDay: null, held: 0, given: {}, day: null });
async function guarded(file, fallback) {
  const url = new URL(`../../js/nq/teachers/${file}.js`, import.meta.url);
  return fs.existsSync(url) ? import(url) : fallback;
}
const { createFlowers } = await guarded('flowers', { createFlowers: () => ({ claim: absent, give: absent, state: empty }) });
const { createTeacherRoster } = await guarded('roster', { createTeacherRoster: () => ({ teachers: [], missing: [], nearest: () => null, stats: () => ({ meshes: 0, tris: 0 }), update() {}, dispose() {} }) });
const { createTeacherTalk } = await guarded('talk', { createTeacherTalk: () => ({ show: absent, close() {}, dispose() {}, root: null, listenerCount: 0 }) });
function content() {
  const url = new URL('../../content/nq/teachers.json', import.meta.url);
  return fs.existsSync(url) ? JSON.parse(fs.readFileSync(url, 'utf8')) : { version: 0, teachers: [], ui: {} };
}
function memory(initial) {
  const values = new Map(initial === undefined ? [] : [['hp3d.nq.flowers.v1', initial]]);
  const writes = [];
  return { values, writes, getItem: key => values.get(key) ?? null, setItem(key, value) { writes.push([key, value]); values.set(key, value); } };
}
function setup(options = {}) {
  const events = new EventTarget(), seen = [];
  events.addEventListener('hp3d:nq', event => seen.push(event.detail));
  const storage = options.storage ?? memory();
  const flowers = createFlowers({ storage, now: () => Date.UTC(2026, 10, 20, 2), events, teacherIds: ids, ...options });
  return { flowers, storage, seen };
}

test('NQ08 flowers: VN day rollover re-opens the stall', () => {
  let now = Date.UTC(2026, 10, 19, 16, 59, 59);
  const { flowers: f } = setup({ now: () => now });
  assert.equal(f.claim().ok, true, 'NQ08: the stall must give one bouquet on the first claim of a VN day');
  assert.equal(f.claim().code, 'holding');
  assert.equal(f.give('nq_t01').ok, true);
  assert.equal(f.claim().code, 'claimed_today');
  now = Date.UTC(2026, 10, 19, 17, 0, 0);
  assert.equal(f.claim().ok, true);
  assert.equal(f.state().day, '2026-11-20');
});

test('NQ08 flowers: refused gifts never emit; successful gifts emit exactly once', () => {
  const { flowers, seen } = setup();
  assert.deepEqual(flowers.give('nq_t01'), { ok: false, code: 'no_flower' });
  assert.deepEqual(flowers.give('npc.n01_linh'), { ok: false, code: 'unknown_teacher' });
  assert.equal(flowers.claim().ok, true);
  assert.deepEqual(flowers.give('unknown'), { ok: false, code: 'unknown_teacher' });
  assert.equal(flowers.state().held, 1);
  assert.equal(flowers.give('nq_t01').ok, true);
  assert.deepEqual(flowers.give('nq_t01'), { ok: false, code: 'given_today' });
  assert.deepEqual(flowers.give('nq_t02'), { ok: false, code: 'no_flower' });
  assert.deepEqual(seen, [{ type: 'flower_given', teacherId: 'nq_t01', day: '2026-11-20' }]);
});

test('NQ08 flowers: a held bouquet survives midnight; teacher receipts expire by VN day', () => {
  let now = Date.UTC(2026, 10, 19, 16);
  const { flowers, seen } = setup({ now: () => now });
  assert.equal(flowers.claim().ok, true);
  now = Date.UTC(2026, 10, 19, 17);
  assert.equal(flowers.claim().code, 'holding');
  assert.equal(flowers.give('nq_t01').ok, true);
  assert.equal(flowers.claim().ok, true);
  assert.equal(flowers.give('nq_t01').code, 'given_today');
  assert.equal(flowers.state().held, 1);
  assert.equal(flowers.give('nq_t02').ok, true);
  now += 86400000;
  assert.equal(flowers.claim().ok, true);
  assert.equal(flowers.give('nq_t01').ok, true);
  assert.equal(seen.length, 3);
});

test('NQ08 flowers: storage has only the versioned flower schema and snapshots cannot mutate it', () => {
  const { flowers, storage } = setup();
  assert.equal(flowers.claim().ok, true);
  const snapshot = flowers.state();
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.given), true);
  assert.throws(() => { snapshot.held = 0; }, TypeError);
  const writesBeforeRead = storage.writes.length;
  flowers.state();
  assert.equal(storage.writes.length, writesBeforeRead, 'state must not persist anything');
  assert.equal(flowers.give('nq_t01').ok, true);
  assert.deepEqual([...storage.values.keys()], ['hp3d.nq.flowers.v1']);
  assert.deepEqual(JSON.parse(storage.values.get('hp3d.nq.flowers.v1')), { v: 1, claimDay: '2026-11-20', held: 0, given: { nq_t01: '2026-11-20' } });
  const reopened = setup({ storage }).flowers;
  assert.equal(reopened.claim().code, 'claimed_today');
  assert.equal(reopened.give('nq_t01').code, 'given_today');
});

test('NQ08 flowers: throwing storage, malformed data and a denied default storage use memory safely', context => {
  for (const storage of [
    { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } },
    { getItem() { return null; }, setItem() { throw Error('quota'); } },
    memory('{'), memory('null'), memory('[]'), memory('{"v":2,"held":9}'),
    memory('{"v":1,"claimDay":"2026-99-99","held":1,"given":{}}')
  ]) {
    const { flowers, seen } = setup({ storage });
    assert.equal(flowers.claim().ok, true);
    assert.equal(flowers.give('nq_t03').ok, true);
    assert.equal(flowers.claim().code, 'claimed_today');
    assert.equal(seen.length, 1);
  }
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  context.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('denied'); } });
  const fallback = createFlowers({ now: () => Date.UTC(2026, 10, 20), teacherIds: ids, events: new EventTarget() });
  assert.equal(fallback.claim().ok, true);
  assert.equal(fallback.claim().code, 'holding');
});

test('NQ08 flowers: persisted extras are not propagated and unknown receipts are discarded', () => {
  const storage = memory(JSON.stringify({ v: 1, claimDay: '2026-11-19', held: 1, given: { nq_t01: '2026-11-19', unknown: '2026-11-20' }, unrelated: 'discard' }));
  const { flowers } = setup({ storage });
  assert.equal(flowers.give('nq_t02').ok, true);
  assert.deepEqual(JSON.parse(storage.values.get('hp3d.nq.flowers.v1')), { v: 1, claimDay: '2026-11-19', held: 0, given: { nq_t01: '2026-11-19', nq_t02: '2026-11-20' } });
});

test('NQ08 flowers: invalid and throwing clocks leave state and events unchanged', () => {
  for (const now of [() => NaN, () => Infinity, () => 8e15, () => { throw Error('clock'); }]) {
    const { flowers, storage, seen } = setup({ now });
    assert.deepEqual(flowers.claim(), { ok: false, code: 'invalid_time' });
    assert.deepEqual(flowers.give('nq_t01'), { ok: false, code: 'invalid_time' });
    assert.equal(flowers.state().held, 0);
    assert.equal(flowers.state().day, null);
    assert.equal(storage.writes.length, 0);
    assert.deepEqual(seen, []);
  }
});

const viWords = new Set(['Ngô', 'Quyền', 'Hải', 'Phòng', 'Việt', 'Nam', 'Nhà', 'Thầy', 'Cô', 'Bác', 'Sử', 'Văn']);
const enWords = new Set(['I', 'Ngo', 'Quyen', 'Hai', 'Phong', 'Vietnam', 'Vietnamese', 'Teachers', 'Day']);
const personalNames = ['Lan', 'Hùng', 'Mai', 'Minh', 'Tuấn', 'Hương', 'Linh', 'Dũng', 'Thảo', 'Hà'];
function roleOnlyLine(text, lang) {
  const allowed = lang === 'vi' ? viWords : enWords;
  return text.split(/[.!?…]+/u).every(sentence => {
    const words = sentence.match(/\p{L}+(?:['’]\p{L}+)?/gu) ?? [];
    return words.every((word, index) => !personalNames.includes(word) && (index === 0 || !/^\p{Lu}/u.test(word) || allowed.has(word)));
  });
}
function leaves(value) {
  if (!value || typeof value !== 'object') return [];
  if ('vi' in value || 'en' in value) return [value];
  return Object.values(value).flatMap(leaves);
}

test('NQ08 content: exactly four fictional role titles, bilingual lines and modest distinct looks', () => {
  const data = content();
  assert.equal(data.version, 1);
  assert.deepEqual(data.teachers.map(row => row.id), ids);
  assert.deepEqual(data.teachers.map(row => row.role.vi), ['Cô chủ nhiệm', 'Thầy dạy Sử', 'Cô dạy Văn', 'Bác bảo vệ']);
  assert.deepEqual(data.teachers.map(row => row.role.en), ['Homeroom teacher', 'History teacher', 'Literature teacher', 'School guard']);
  assert.deepEqual(data.teachers.map(row => row.cell), ['nq_lop_hoc', 'nq_truyen_thong', 'nq_hoi_truong', 'nq_lop_hoc']);
  assert.equal(data.teachers[3].spot, 'gate');
  assert.equal(new Set(data.teachers.map(row => JSON.stringify(row.look))).size, 4);
  for (const row of data.teachers) {
    assert.equal('name' in row, false, 'the role is the only display name');
    assert.ok(row.greet.length >= 5); // NQMISC2 item 4: five lines per role.
    assert.equal(row.thanks.length, 3);
    assert.ok(row.alumni.length >= 5);assert.ok(row.guest.length >= 5); // NQMISC2 item 4
    assert.equal(new Set(row.thanks.map(line => line.vi)).size, 3);
    assert.deepEqual(Object.keys(row.look).sort(), ['hair', 'shirt', 'shorts', 'skin']);
    for (const color of Object.values(row.look)) assert.ok(Number.isInteger(color) && color >= 0 && color <= 0xffffff);
  }
  assert.equal(new Set(data.teachers.flatMap(row => row.thanks.map(line => line.vi))).size, 12);
  for (const key of ['give', 'next', 'close', 'claim', 'claimed', 'dialogLabel']) assert.ok(data.ui[key]);
  for (const pair of leaves(data)) {
    assert.deepEqual(Object.keys(pair).sort(), ['en', 'vi']);
    for (const lang of ['vi', 'en']) {
      assert.equal(typeof pair[lang], 'string');
      assert.ok(pair[lang].trim());
      assert.ok(roleOnlyLine(pair[lang], lang), `${lang}: ${pair[lang]}`);
      assert.doesNotMatch(pair[lang], /\{[^}]*\}|\b(?:19|20)\d{2}\b/u);
    }
  }
});

test('NQ08 content: proper-name controls reject personal names in both languages', () => {
  assert.equal(roleOnlyLine('Cô Lan', 'vi'), false);
  assert.equal(roleOnlyLine('Mrs Lan', 'en'), false);
  for (const name of personalNames) {
    assert.equal(viWords.has(name), false);
    assert.equal(enWords.has(name), false);
    assert.equal(roleOnlyLine(name, 'vi'), false, name);
    assert.equal(roleOnlyLine(name, 'en'), false, name);
    assert.equal(roleOnlyLine(`Cô ${name}`, 'vi'), false, name);
    assert.equal(roleOnlyLine(`Please meet ${name}`, 'en'), false, name);
  }
});

test('NQ08 content: teacher IDs stay disjoint from all NPC80 rows and reserved patterns', () => {
  const data = content();
  assert.equal(data.teachers.length, 4);
  const index = JSON.parse(fs.readFileSync(new URL('../../content/v2/npc_index.json', import.meta.url), 'utf8'));
  const npcIds = new Set(index.rows.map(row => row.id));
  for (const { id } of data.teachers) {
    assert.equal(npcIds.has(id), false);
    assert.doesNotMatch(id, /^npc\.|^n\d{2}_/u);
  }
});

test('NQ08 content and JS: brand scanner clean and no JS localization findings', () => {
  const json = new URL('../../content/nq/teachers.json', import.meta.url);
  assert.equal(fs.existsSync(json), true);
  assert.deepEqual(scanBrandText('content/nq/teachers.json', fs.readFileSync(json, 'utf8')).hits, []);
  for (const file of ['flowers', 'roster', 'talk']) {
    const url = new URL(`../../js/nq/teachers/${file}.js`, import.meta.url);
    assert.equal(fs.existsSync(url), true);
    const source = fs.readFileSync(url, 'utf8'), path = `js/nq/teachers/${file}.js`;
    assert.deepEqual(scanBrandText(path, source).hits, [], path);
    assert.deepEqual(scanJsLiterals(source, { file: path }), [], path);
    assert.doesNotMatch(source, /(?:import\s|from\s).*contract\.js|\b(?:setTimeout|setInterval|requestAnimationFrame)\s*\(/u);
  }
});

test('NQ08 roster: real humanoids, three spots, horizontal nearest, idle bounds and safe disposal', context => {
  const data = content(), parent = new Group();
  const spots = Object.fromEntries(ids.slice(0, 3).map((id, index) => [id, { x: index * 4, y: 3 + index, z: 2, yaw: index * .25 }]));
  const roster = createTeacherRoster({ makeHumanoid, teachers: data.teachers, spots, parent });
  assert.equal(roster.teachers.length, 3);
  assert.deepEqual(roster.missing, ['nq_t04']);
  assert.equal(Object.isFrozen(roster.teachers), true);
  assert.equal(roster.stats().meshes, 6);
  assert.equal(roster.stats().tris, roster.teachers.reduce((sum, row) => sum + row.rig.tris, 0));
  assert.ok(roster.stats().tris <= 12000);
  assert.equal(roster.nearest({ x: .1, y: 900, z: 2 }, .2)?.id, 'nq_t01');
  assert.equal(roster.nearest({ x: 0, z: 2 }, 0)?.id, 'nq_t01');
  assert.equal(roster.nearest({ x: 0, z: 10 }, 1), null);
  assert.equal(roster.nearest({ x: NaN, z: 2 }, 2), null);
  assert.equal(roster.nearest({ x: 0, z: 2 }, -1), null);
  const spies = [];
  const shared = roster.teachers[0].rig.mesh.material;
  assert.equal(shared.name, 'hp_humanoid');
  const sharedSpy = context.mock.method(shared, 'dispose');
  const depthSpy = context.mock.method(roster.teachers[0].rig.mesh.customDepthMaterial, 'dispose');
  for (const [index, row] of roster.teachers.entries()) {
    assert.equal(Object.isFrozen(row), true);
    assert.equal(row.rig.group.name, `nq_teacher:${row.id}`);
    assert.equal(row.rig.group.userData.nqTeacherId, row.id);
    let meshes = 0;
    row.rig.group.traverse(node => { if (node.isMesh) meshes++; assert.equal(!!node.isLight, false); });
    assert.ok(meshes <= 2);
    for (const resource of [row.rig.mesh.geometry, row.rig.mesh.skeleton, row.rig.blob.geometry, row.rig.blob.material]) spies.push(context.mock.method(resource, 'dispose'));
    assert.equal(row.rig.group.rotation.y, index * .25);
  }
  for (const [dt, time] of [[.016, 0], [.1, 100], [1e9, 1e300], [-1, -1e300], [NaN, NaN]]) {
    roster.update(dt, time);
    for (const [index, { rig }] of roster.teachers.entries()) {
      assert.deepEqual(rig.group.position.toArray(), [index * 4, 3 + index, 2]);
      assert.ok(Number.isFinite(rig.torso.rotation.x) && Math.abs(rig.torso.rotation.x) <= .02);
      assert.ok(Number.isFinite(rig.torso.scale.y) && Math.abs(rig.torso.scale.y - 1) <= .01);
    }
  }
  roster.dispose(); roster.dispose(); roster.update(.1, 1);
  assert.equal(parent.children.length, 0);
  assert.equal(sharedSpy.mock.callCount(), 0);
  assert.equal(depthSpy.mock.callCount(), 0);
  for (const spy of spies) assert.equal(spy.mock.callCount(), 1);
  assert.deepEqual(roster.stats(), { meshes: 0, tris: 0 });
  assert.equal(roster.nearest({ x: 0, z: 2 }, 5), null);
});

test('NQ08 roster: absent, non-finite and incomplete spots do not allocate humanoids', () => {
  const data = content();
  let builds = 0;
  const roster = createTeacherRoster({ makeHumanoid() { builds++; throw Error('must not allocate'); }, teachers: data.teachers,
    spots: { nq_t01: { x: 0, y: 0, z: 0 }, nq_t02: { x: Infinity, y: 0, z: 0, yaw: 0 }, nq_t03: { x: 0, y: NaN, z: 0, yaw: 0 } }, parent: new Group() });
  assert.deepEqual(roster.missing, ids);
  assert.equal(builds, 0);
  assert.deepEqual(roster.stats(), { meshes: 0, tris: 0 });
  roster.dispose();
});

function fakeDocument() {
  const listeners = new Set();
  let doc;
  class Target extends EventTarget {
    addEventListener(type, fn, options) {
      super.addEventListener(type, fn, options);
      if (![...listeners].some(row => row.target === this && row.type === type && row.fn === fn)) listeners.add({ target: this, type, fn });
    }
    removeEventListener(type, fn, options) {
      super.removeEventListener(type, fn, options);
      for (const row of listeners) if (row.target === this && row.type === type && row.fn === fn) listeners.delete(row);
    }
  }
  class Element extends Target {
    constructor(tag) { super(); this.tagName = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.style = {}; this.disabled = false; this.hidden = false; this._text = ''; }
    append(...nodes) { for (const node of nodes) { node.remove?.(); node.parentNode = this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(row => row !== this); this.parentNode = null; }
    set textContent(value) { for (const child of this.children) child.parentNode = null; this.children = []; this._text = String(value); }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    set innerHTML(_value) { throw Error('unsafe_html'); }
    setAttribute(key, value) { this.attrs[key] = String(value); }
    getAttribute(key) { return this.attrs[key] ?? null; }
    focus() { doc.activeElement = this; }
    click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
    querySelectorAll(tag) { return this.children.flatMap(node => [...(node.tagName === tag ? [node] : []), ...node.querySelectorAll(tag)]); }
    querySelector(tag) { return this.querySelectorAll(tag)[0] ?? null; }
  }
  doc = new Target();
  doc.createElement = tag => new Element(tag);
  doc.body = new Element('body');
  doc.activeElement = null;
  doc.listenerCount = () => listeners.size;
  return doc;
}
const button = (view, label) => view.root?.querySelectorAll('button').find(node => node.textContent === label && !node.hidden);

test('NQ08 talk: injected document, localized heading, deterministic lines, alumni and no gift without flowers', () => {
  const data = content(), document = fakeDocument(), { flowers } = setup();
  const view = createTeacherTalk({ document, L: pair => pair.en, content: data, flowers, index: 1 });
  view.show({ teacherId: 'nq_t01', role: 'student', highlightGift: true });
  assert.ok(view.root);
  assert.equal(view.root.getAttribute('role'), 'dialog');
  assert.equal(view.root.getAttribute('aria-modal'), 'true');
  assert.equal(view.root.getAttribute('aria-label'), data.ui.dialogLabel.en);
  assert.equal(view.root.querySelector('h2').textContent, data.teachers[0].role.en);
  assert.equal(view.root.querySelector('p').textContent, data.teachers[0].greet[1].en);
  assert.equal(button(view, data.ui.give.en), undefined);
  button(view, data.ui.next.en).click();
  assert.equal(view.root.querySelector('p').textContent, data.teachers[0].greet[2].en); // NQMISC2: next advances through the expanded deck.
  view.show({ teacherId: 'nq_t02', role: 'alumni' });
  assert.equal(view.root.querySelector('p').textContent, data.teachers[1].alumni[1].en);
  for (const role of ['guest', undefined]) {
    view.show({ teacherId: 'nq_t03', role });
    assert.equal(view.root.querySelector('p').textContent, data.teachers[2].guest[1].en); // NQMISC2: guests have their own deck.
  }
  view.dispose(); view.dispose();
  assert.equal(document.listenerCount(), 0);
  assert.equal(view.listenerCount, 0);
  assert.equal(document.body.children.length, 0);
  assert.equal(view.show({ teacherId: 'nq_t01' }), undefined);
  assert.equal(document.listenerCount(), 0);
});

test('NQ08 talk: give, next thanks, failed stale action, daily eligibility and guard stall', () => {
  const data = content(), document = fakeDocument();
  let now = Date.UTC(2026, 10, 19, 16);
  const { flowers, seen } = setup({ now: () => now });
  const view = createTeacherTalk({ document, L: pair => pair.vi, content: data, flowers, index: ({ kind }) => kind === 'thanks' ? 1 : 0 });
  view.show({ teacherId: 'nq_t04' });
  assert.ok(button(view, data.ui.claim.vi));
  button(view, data.ui.claim.vi).click();
  assert.equal(flowers.state().held, 1);
  assert.equal(button(view, data.ui.claimed.vi).disabled, true);
  view.show({ teacherId: 'nq_t01', highlightGift: true });
  assert.equal(button(view, data.ui.claim.vi), undefined);
  assert.equal(document.activeElement, button(view, data.ui.give.vi));
  button(view, data.ui.give.vi).click();
  assert.equal(view.root.querySelector('p').textContent, data.teachers[0].thanks[1].vi);
  assert.equal(button(view, data.ui.give.vi), undefined);
  button(view, data.ui.next.vi).click();
  assert.equal(view.root.querySelector('p').textContent, data.teachers[0].thanks[2].vi);
  now += 86400000;
  assert.equal(flowers.claim().ok, true);
  view.show({ teacherId: 'nq_t01' });
  assert.ok(button(view, data.ui.give.vi));
  flowers.give('nq_t02');
  button(view, data.ui.give.vi).click();
  assert.equal(view.root.querySelector('p').textContent, data.teachers[0].noFlower.vi);
  assert.equal(button(view, data.ui.give.vi), undefined);
  assert.equal(seen.length, 2);
  view.dispose();
  assert.equal(document.listenerCount(), 0);
});

test('NQ08 talk: given-today is hidden even with another bouquet held', () => {
  const data = content(), document = fakeDocument();
  const storage = memory(JSON.stringify({ v: 1, claimDay: '2026-11-19', held: 1, given: { nq_t01: '2026-11-20' } }));
  const { flowers } = setup({ storage });
  const view = createTeacherTalk({ document, L: pair => pair.vi, content: data, flowers });
  view.show({ teacherId: 'nq_t01', highlightGift: true });
  assert.ok(view.root);
  assert.equal(button(view, data.ui.give.vi), undefined);
  view.dispose();
  assert.equal(document.listenerCount(), 0);
});

test('NQ08 talk: Escape, close and disposal restore focus and release every listener without timers', () => {
  const data = content(), document = fakeDocument(), { flowers } = setup();
  const previous = document.createElement('button'); document.body.append(previous); previous.focus();
  let closes = 0;
  const view = createTeacherTalk({ document, L: pair => pair.vi, content: data, flowers, onClose: () => closes++ });
  view.show({ teacherId: 'unknown' });
  assert.equal(view.root, null);
  for (let turn = 0; turn < 3; turn++) {
    view.show({ teacherId: 'nq_t01' });
    assert.ok(document.listenerCount() > 0);
    assert.equal(view.listenerCount, document.listenerCount());
    const escape = new Event('keydown', { cancelable: true });
    Object.defineProperty(escape, 'key', { value: 'Escape' });
    document.dispatchEvent(escape);
    assert.equal(escape.defaultPrevented, true);
    assert.equal(view.root, null);
    assert.equal(document.activeElement, previous);
    assert.equal(document.listenerCount(), 0);
    view.close();
  }
  assert.equal(closes, 3);
  view.show({ teacherId: 'nq_t03' });
  button(view, data.ui.close.vi).click();
  assert.equal(document.activeElement, previous);
  assert.equal(closes, 4);
  view.show({ teacherId: 'nq_t04' });
  view.dispose(); view.dispose();
  assert.equal(document.activeElement, previous);
  assert.equal(closes, 5);
  assert.equal(document.listenerCount(), 0);
  assert.equal(view.listenerCount, 0);
});
