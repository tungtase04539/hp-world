import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { scanBrandText } from '../../tools/ci_brand_grep.mjs';
import { scanJsLiterals } from '../../tools/check_i18n_js.mjs';
import { classifySourceText } from '../../tools/source_text_context.mjs';

await import('../net/register.mjs');

const ids = ['gate', 'flag', 'exhibits', 'seat_write', 'show', 'flower', 'photo'];
const trackerURL = new URL('../../js/nq/visit/tracker.js', import.meta.url);
const badgeURL = new URL('../../js/nq/visit/badge.js', import.meta.url);
const photoURL = new URL('../../js/nq/visit/photo_spot.js', import.meta.url);
// Missing candidate modules stay inert so the dispatch run fails on behaviour.
const { createVisitTracker } = fs.existsSync(trackerURL) ? await import(trackerURL) : {
  createVisitTracker: () => ({
    progress: () => ({ steps: ids.map(id => ({ id, done: false })), count: 0, total: 7, badge: false }),
    syncTitle() {}, reset() {}, dispose() {},
  }),
};
const { drawBadge, badgeCanvas } = fs.existsSync(badgeURL) ? await import(badgeURL) : {
  drawBadge() {}, badgeCanvas: () => ({}),
};
const { createPhotoSpot } = fs.existsSync(photoURL) ? await import(photoURL) : {
  createPhotoSpot: () => ({ shoot() {}, dispose() {} }),
};

const key = 'hp3d.nq.visit.v1';
const instant = Date.UTC(2026, 10, 12, 18, 0, 0);
function content() {
  const url = new URL('../../content/nq/visit.json', import.meta.url);
  return fs.existsSync(url) ? JSON.parse(fs.readFileSync(url, 'utf8')) : {
    version: 1, steps: ids.map(id => ({ id })), title: 'title_nq2011_ve_tham_truong',
  };
}
function memoryStorage(initial) {
  const values = new Map(initial === undefined ? [] : [[key, initial]]);
  return {
    values,
    getItem: name => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, String(value)),
    removeItem: name => values.delete(name),
  };
}
const fact = (events, detail) => events.dispatchEvent(new CustomEvent('hp3d:nq', { detail }));
const shot = (events, position) => events.dispatchEvent(new CustomEvent('hp-photo-shot', { detail: { position } }));
const run = () => [
  { type: 'gate_enter' }, { type: 'flag_visit' },
  ...Array.from({ length: 5 }, (_, i) => ({ type: 'exhibit_view', id: `e${i + 1}` })),
  { type: 'seat' }, { type: 'board_post' }, { type: 'show_watched' },
  { type: 'flower_given', teacherId: 'nq_t01' }, { type: 'photo_taken' },
];
function setup(options = {}) {
  const events = new EventTarget();
  const badges = [];
  events.addEventListener('hp3d:nq', event => {
    if (event.detail?.type === 'badge_earned') badges.push(event.detail);
  });
  const storage = memoryStorage();
  const tracker = createVisitTracker({ content: content(), events, storage, now: () => instant, ...options });
  return { events, badges, storage, tracker };
}
const done = (tracker, id) => tracker.progress().steps.find(step => step.id === id).done;

test('NQ09 tracker: 7 steps award the badge exactly once', t => {
  const { events, badges, tracker } = setup();
  t.after(() => tracker.dispose());
  for (const detail of [...run(), ...run()]) fact(events, detail);
  assert.equal(badges.length, 1, 'NQ09: completing all 7 visit steps must emit badge_earned exactly once');
  assert.deepEqual(badges[0], { type: 'badge_earned', badge: 'nq2011_visit', day: '2026-11-13' });
  assert.deepEqual(tracker.progress(), { steps: ids.map(id => ({ id, done: true })), count: 7, total: 7, badge: true });
});

test('NQ09 tracker: events before the gate are ignored without buffering', t => {
  const { events, tracker, storage } = setup();
  t.after(() => tracker.dispose());
  for (const detail of run().slice(1)) fact(events, detail);
  assert.equal(tracker.progress().count, 0);
  fact(events, { type: 'gate_enter' });
  assert.equal(tracker.progress().count, 1);
  assert.deepEqual(JSON.parse(storage.getItem(key)).exhibits, []);
  fact(events, { type: 'board_post' });
  assert.equal(done(tracker, 'seat_write'), false);
});

test('NQ09 tracker: exhibits need five distinct valid ids and support exhibitId', t => {
  const { events, tracker } = setup();
  t.after(() => tracker.dispose());
  fact(events, { type: 'gate_enter' });
  for (const id of ['e1', 'e2', 'e2', 'e3', 'e4']) fact(events, { type: 'exhibit_view', id });
  assert.equal(done(tracker, 'exhibits'), false);
  for (const id of ['', 'INVALID', '../bad', 'x'.repeat(65), 3, {}, null]) fact(events, { type: 'exhibit_view', id });
  fact(events, { type: 'exhibit_view', id: 'e1', exhibitId: 'e5' });
  assert.equal(done(tracker, 'exhibits'), false);
  fact(events, { type: 'exhibit_view', id: null, exhibitId: 'e5' });
  assert.equal(done(tracker, 'exhibits'), true);
});

test('NQ09 tracker: seat and board are both required in either order', t => {
  for (const types of [['seat', 'board_post'], ['board_post', 'seat']]) {
    const { events, tracker } = setup();
    t.after(() => tracker.dispose());
    fact(events, { type: 'gate_enter' });
    fact(events, { type: types[0] });
    assert.equal(done(tracker, 'seat_write'), false);
    fact(events, { type: types[1] });
    assert.equal(done(tracker, 'seat_write'), true);
  }
});

test('NQ09 tracker: every post-gate step accepts any order', t => {
  const { events, tracker, badges } = setup();
  t.after(() => tracker.dispose());
  fact(events, run()[0]);
  for (const detail of run().slice(1).reverse()) fact(events, detail);
  assert.equal(tracker.progress().count, 7);
  assert.equal(badges.length, 1);
});

test('NQ09 tracker: malformed details and non-visit bus types do nothing', t => {
  const { events, tracker } = setup();
  t.after(() => tracker.dispose());
  fact(events, { type: 'gate_enter' });
  const before = tracker.progress();
  for (const detail of [undefined, null, 1, 'flag_visit', [], ['flag_visit'], {},
    { type: 4 }, { type: 'unknown' }, { type: 'badge_earned' }, { type: 'ceremony_phase' },
    { type: 'exhibit_view' }, Object.assign([], { type: 'flag_visit' })]) fact(events, detail);
  assert.deepEqual(tracker.progress(), before);
});

test('NQ09 tracker: reload retains partial progress, then badge without re-emitting', t => {
  const first = setup();
  for (const detail of run().slice(0, 5)) fact(first.events, detail);
  const before = first.tracker.progress();
  first.tracker.dispose();
  const second = setup({ storage: first.storage });
  assert.deepEqual(second.tracker.progress(), before);
  for (const detail of run().slice(5)) fact(second.events, detail);
  assert.equal(second.badges.length, 1);
  second.tracker.dispose();
  const third = setup({ storage: first.storage });
  t.after(() => third.tracker.dispose());
  assert.equal(third.tracker.progress().badge, true);
  assert.equal(third.badges.length, 0);
  for (const detail of run()) fact(third.events, detail);
  assert.equal(third.badges.length, 0);
});

test('NQ09 tracker: storage errors and garbage fall back to working memory', t => {
  for (const storage of [null,
    { getItem() { throw Error('read'); }, setItem() { throw Error('write'); } },
    memoryStorage('not json'), memoryStorage('null'), memoryStorage('[]'),
    memoryStorage('{"v":2}'), memoryStorage('{"v":1,"started":"yes"}')]) {
    const { events, tracker, badges } = setup({ storage });
    t.after(() => tracker.dispose());
    assert.equal(tracker.progress().count, 0);
    for (const detail of run()) fact(events, detail);
    assert.equal(tracker.progress().badge, true);
    assert.equal(badges.length, 1);
  }
});

test('NQ09 tracker: denied default storage access does not crash', t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('denied'); } });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  const { events, tracker, badges } = setup({ storage: undefined });
  t.after(() => tracker.dispose());
  for (const detail of run()) fact(events, detail);
  assert.equal(badges.length, 1);
});

test('NQ09 tracker: persisted data is whitelisted, deduplicated and capped at 64 ids', t => {
  const { events, tracker, storage } = setup();
  t.after(() => tracker.dispose());
  fact(events, { type: 'gate_enter', privateData: 'discard' });
  for (let i = 0; i < 75; i++) fact(events, { type: 'exhibit_view', id: `e${i}`, privateData: 'discard' });
  const saved = JSON.parse(storage.getItem(key));
  assert.deepEqual(Object.keys(saved).sort(), ['v', 'started', 'done', 'exhibits', 'seat', 'board', 'badgeAt'].sort());
  assert.equal(saved.v, 1);
  assert.equal(saved.started, true);
  assert.equal(saved.exhibits.length, 64);
  assert.equal(new Set(saved.exhibits).size, 64);
  assert.ok(saved.exhibits.every(id => /^[a-z0-9_.-]{1,64}$/.test(id)));
  assert.ok(Object.values(saved.done).every(value => value === true));
  assert.equal(JSON.stringify(saved).includes('privateData'), false);
});

test('NQ09 tracker: reload sanitizes forged completion and discards extra fields', t => {
  const storage = memoryStorage(JSON.stringify({ v: 1, started: true,
    done: { gate: true, exhibits: true, seat_write: true, unknown: true },
    exhibits: ['e1', 'e1', 'INVALID', 'e2'], seat: true, board: false,
    badgeAt: instant, privateData: 'discard' }));
  const { events, tracker } = setup({ storage });
  t.after(() => tracker.dispose());
  assert.equal(done(tracker, 'exhibits'), false);
  assert.equal(done(tracker, 'seat_write'), false);
  assert.equal(tracker.progress().badge, false);
  fact(events, { type: 'flag_visit' });
  const saved = JSON.parse(storage.getItem(key));
  assert.deepEqual(saved.exhibits, ['e1', 'e2']);
  assert.equal('unknown' in saved.done, false);
  assert.equal('privateData' in saved, false);
});

test('NQ09 tracker: progress is deeply frozen and reset/dispose are safe', t => {
  const { events, tracker, storage, badges } = setup();
  t.after(() => tracker.dispose());
  fact(events, { type: 'gate_enter' });
  const progress = tracker.progress();
  assert.ok(Object.isFrozen(progress));
  assert.ok(Object.isFrozen(progress.steps));
  assert.ok(progress.steps.every(Object.isFrozen));
  assert.throws(() => { progress.steps[0].done = false; }, TypeError);
  tracker.reset();
  assert.equal(tracker.progress().count, 0);
  const saved = storage.getItem(key);
  assert.ok(saved === null || JSON.parse(saved).started === false);
  fact(events, { type: 'flag_visit' });
  assert.equal(tracker.progress().count, 0);
  for (const detail of run()) fact(events, detail);
  assert.equal(badges.length, 1);
  tracker.reset();
  tracker.dispose();
  tracker.dispose();
  for (const detail of run()) fact(events, detail);
  assert.equal(tracker.progress().count, 0);
});

test('NQ09 tracker: title waits for v2 and syncTitle grants only once', t => {
  let enabled = false;
  const grants = [];
  const { events, tracker } = setup({ v2Enabled: () => enabled, titles: { grant: id => { grants.push(id); return { granted: true }; } } });
  t.after(() => tracker.dispose());
  tracker.syncTitle();
  for (const detail of run()) fact(events, detail);
  tracker.syncTitle();
  assert.equal(grants.length, 0);
  enabled = true;
  tracker.syncTitle();
  tracker.syncTitle();
  for (const detail of run()) fact(events, detail);
  assert.deepEqual(grants, ['title_nq2011_ve_tham_truong']);
});

test('NQ09 tracker: enabled title service grants on award and on a completed reload', t => {
  const held = new Set();
  let awards = 0;
  const titles = { grant(id) { if (held.has(id)) return { granted: false }; held.add(id); awards++; return { granted: true }; } };
  const first = setup({ titles, v2Enabled: () => true });
  for (const detail of run()) fact(first.events, detail);
  first.tracker.syncTitle();
  assert.equal(awards, 1);
  first.tracker.dispose();
  const second = setup({ storage: first.storage, titles, v2Enabled: () => true });
  t.after(() => second.tracker.dispose());
  second.tracker.syncTitle();
  assert.equal(awards, 1);
  assert.equal(second.badges.length, 0);
});

test('NQ09 tracker: title failures are swallowed and may be retried', t => {
  let fail = true;
  let granted = 0;
  const { events, tracker, badges } = setup({ v2Enabled: () => true,
    titles: { grant() { if (fail) throw Error('unavailable'); granted++; return { granted: true }; } } });
  t.after(() => tracker.dispose());
  for (const detail of run()) fact(events, detail);
  assert.equal(badges.length, 1);
  assert.doesNotThrow(() => tracker.syncTitle());
  fail = false;
  tracker.syncTitle();
  tracker.syncTitle();
  assert.equal(granted, 1);
});

test('NQ09 tracker: a zero timestamp stays awarded across reload and reentrant events', t => {
  const first = setup({ now: () => 0 });
  first.events.addEventListener('hp3d:nq', event => {
    if (event.detail?.type === 'badge_earned') for (const detail of run()) fact(first.events, detail);
  });
  for (const detail of run()) fact(first.events, detail);
  assert.equal(first.badges.length, 1);
  assert.equal(JSON.parse(first.storage.getItem(key)).badgeAt, 0);
  first.tracker.dispose();
  const second = setup({ storage: first.storage, now: () => 0 });
  t.after(() => second.tracker.dispose());
  for (const detail of run()) fact(second.events, detail);
  assert.equal(second.tracker.progress().badge, true);
  assert.equal(second.badges.length, 0);
});

test('NQ09 photo: distance boundary, finite horizontal position, shoot and disposal', t => {
  const events = new EventTarget();
  const photos = [];
  events.addEventListener('hp3d:nq', event => photos.push(event.detail));
  const spot = createPhotoSpot({ x: 10, z: -5, events });
  t.after(() => spot.dispose());
  shot(events, { x: 13.99, z: -5, y: Infinity });
  assert.equal(photos.length, 1);
  shot(events, { x: 14.01, z: -5 });
  shot(events, { x: NaN, z: -5 });
  shot(events, { x: 10, z: Infinity });
  shot(events, { x: '10', z: -5 });
  shot(events, null);
  events.dispatchEvent(new CustomEvent('hp-photo-shot', { detail: null }));
  assert.equal(photos.length, 1);
  shot(events, { x: 10, z: -1 });
  assert.equal(photos.length, 2);
  spot.shoot({ x: 13.99, z: -5 });
  spot.shoot({ x: 14.01, z: -5 });
  spot.shoot({ x: NaN, z: -5 });
  assert.equal(photos.length, 3);
  assert.ok(photos.every(detail => detail.type === 'photo_taken' && detail.spot === 'nq_photo'));
  spot.dispose(); spot.dispose();
  shot(events, { x: 10, z: -5 });
  spot.shoot({ x: 10, z: -5 });
  assert.equal(photos.length, 3);
});

test('NQ09 photo: injected emitter receives one detail per shot and zero radius works', t => {
  const events = new EventTarget();
  const emitted = [];
  const spot = createPhotoSpot({ x: 0, z: 0, radius: 0, events, emit: detail => emitted.push(detail) });
  t.after(() => spot.dispose());
  shot(events, { x: 0, z: 0 });
  spot.shoot({ x: 0, z: 0 });
  spot.shoot({ x: 0.01, z: 0 });
  assert.deepEqual(emitted, [{ type: 'photo_taken', spot: 'nq_photo' }, { type: 'photo_taken', spot: 'nq_photo' }]);
});

test('NQ09 photo: invalid coordinates or radius throw at creation', () => {
  for (const options of [{ x: NaN, z: 0 }, { x: 0, z: Infinity }, { x: '0', z: 0 },
    { x: 0, z: 0, radius: -1 }, { x: 0, z: 0, radius: NaN }, { x: 0, z: 0, radius: Infinity },
    { x: 0, z: 0, radius: '4' }, { z: 0 }]) assert.throws(() => createPhotoSpot(options), TypeError);
});

function recordingContext() {
  const log = [];
  const properties = {};
  const rounded = value => typeof value === 'number' ? Math.round(value * 1e6) / 1e6 : value;
  const ctx = new Proxy(properties, {
    get(target, name) {
      if (Object.hasOwn(target, name)) return target[name];
      return (...args) => {
        log.push(['call', name, ...args.map(rounded)]);
        if (name === 'measureText') {
          const pixels = Number(/([0-9.]+)px/.exec(target.font)?.[1] ?? 12);
          return { width: Array.from(String(args[0])).length * pixels * 0.55 };
        }
      };
    },
    set(target, name, value) { log.push(['set', name, rounded(value)]); target[name] = value; return true; },
  });
  return { ctx, log };
}
const hash = log => createHash('sha256').update(JSON.stringify(log)).digest('hex');
const pinnedBadgeHash = '991bd98c87a3c8251f315e64af65b391f0434b0731a34f5ea4027665e4d6fd95';
function render(year, language = 'vi', supplied = content()) {
  const recording = recordingContext();
  drawBadge(recording.ctx, { size: 256, L: pair => pair[language], content: supplied, year });
  return recording;
}

test('NQ09 badge: recorded drawing matches the pinned deterministic hash', t => {
  const first = render(2026);
  const second = render(2026);
  assert.ok(first.log.length > 0, 'badge must draw into the supplied recording context');
  assert.deepEqual(first.log, second.log);
  assert.equal(hash(first.log), pinnedBadgeHash);
  assert.notEqual(hash(first.log), hash(render(2027).log));
  const labels = first.log.filter(row => row[0] === 'call' && row[1] === 'fillText').map(row => row[2]);
  assert.ok(labels.includes('THPT Ngô Quyền'));
  assert.ok(labels.some(label => label.includes('2026')));
  assert.ok(labels.every(label => label === label.normalize('NFC')));
  assert.ok(first.log.some(row => row[0] === 'set' && row[1] === 'font' && row[2].includes('"Be Vietnam Pro", sans-serif')));
  t.diagnostic(`NQ09_BADGE_SHA256 ${hash(first.log)}`);
});

test('NQ09 badge: localization normalizes NFC, wraps long text and replaces year', () => {
  const supplied = structuredClone(content());
  supplied.badge.school.vi = supplied.badge.school.vi.normalize('NFD');
  supplied.badge.line.vi = 'Một lời tri ân thật dài dành cho ngày trở về {year}';
  const recording = render(2027, 'vi', supplied);
  const labels = recording.log.filter(row => row[1] === 'fillText');
  assert.ok(labels.some(row => row[2] === 'THPT Ngô Quyền'));
  assert.ok(labels.length > 4);
  assert.ok(labels.every(row => row[2] === row[2].normalize('NFC') && !row[2].includes('{year}')));
  const english = render(2026, 'en').log.filter(row => row[1] === 'fillText').map(row => row[2]).join(' ');
  assert.ok(english.includes('Ngo Quyen High School'));
  assert.ok(english.includes('2026'));
});

test('NQ09 badge: canvas factory uses the injected document and requested dimensions', () => {
  const { ctx, log } = recordingContext();
  const canvas = { getContext(kind) { assert.equal(kind, '2d'); return ctx; } };
  const document = { createElement(tag) { assert.equal(tag, 'canvas'); return canvas; } };
  assert.equal(badgeCanvas({ document, size: 384, L: pair => pair.vi, content: content(), year: 2026 }), canvas);
  assert.equal(canvas.width, 384);
  assert.equal(canvas.height, 384);
  assert.ok(log.some(row => row[1] === 'fillText'));
});

test('NQ09 content: ordered steps, bilingual leaves, matching placeholders and clean brands', () => {
  const value = content();
  assert.equal(value.version, 1);
  assert.deepEqual(value.steps.map(step => step.id), ids);
  assert.equal(value.title, 'title_nq2011_ve_tham_truong');
  for (const step of value.steps) for (const field of ['label', 'hint']) assert.ok(step[field]);
  assert.equal(value.badge.name.vi, 'Kỷ niệm chương "Về thăm trường · 20/11"');
  assert.deepEqual(value.badge.school, { vi: 'THPT Ngô Quyền', en: 'Ngo Quyen High School' });
  for (const field of ['progress', 'done', 'earned']) assert.ok(value.ui[field]);
  let pairs = 0;
  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (Object.hasOwn(node, 'vi') || Object.hasOwn(node, 'en')) {
      assert.deepEqual(Object.keys(node).sort(), ['en', 'vi']);
      assert.equal(typeof node.vi, 'string'); assert.equal(typeof node.en, 'string');
      assert.ok(node.vi.trim()); assert.ok(node.en.trim());
      const placeholders = text => [...text.matchAll(/\{[a-z_]+\}/g)].map(match => match[0]).sort();
      assert.deepEqual(placeholders(node.vi), placeholders(node.en));
      pairs++;
    } else for (const child of Object.values(node)) walk(child);
  }
  walk(value);
  assert.equal(pairs, 20);
  assert.ok(value.badge.line.vi.includes('{year}') && value.badge.line.en.includes('{year}'));
  assert.deepEqual(scanBrandText('content/nq/visit.json', JSON.stringify(value)).hits, []);
});

test('NQ09 source: all three modules have zero JS localization and brand findings', () => {
  for (const name of ['tracker', 'badge', 'photo_spot']) {
    const url = new URL(`../../js/nq/visit/${name}.js`, import.meta.url);
    assert.ok(fs.existsSync(url), `${name} implementation must exist`);
    const source = fs.readFileSync(url, 'utf8');
    const file = `js/nq/visit/${name}.js`;
    assert.deepEqual(scanJsLiterals(source, { file }), [], file);
    assert.deepEqual(scanBrandText(file, source).hits, [], file);
    assert.doesNotMatch(source, /\b(?:const|let|var|function)\s+(?:t|tr|tf|tx)\b/);
  }
});

test('NQ09 badge: injected text must pass the release source-context gate', () => {
  const source = fs.existsSync(badgeURL) ? fs.readFileSync(badgeURL, 'utf8') : '';
  const classified = classifySourceText({ path: 'js/nq/visit/badge.js', source });
  const findings = [...classified.errors, ...classified.signs.filter(sign => sign.unknown)]
    .map(({ line, column, reason }) => ({ line, column, reason }));
  assert.deepEqual(findings, [], 'NQ09: injected badge text must pass the release source-context gate');
});
