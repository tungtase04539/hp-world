import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import * as story from '../../js/v2/story_book.js';
import { loadV2Story } from '../../js/v2/story_content.js';
import { createQuest3Solo } from '../../js/quest3_solo.js';
import { createSoloPortJobs4 } from '../../js/v2/solo/port.js';
import { LANDMARKS } from '../../js/landmarks.js';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { createMemorySoloStore, loadTables, seededRandom } from './harness.mjs';
import { createDom } from './fixtures/g12_dom.mjs';

const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(fs.readFileSync(new URL(path.replace(/^\.\//, ''), root), 'utf8'));
const content = Object.fromEntries(['main', 'side', 'daily'].map(name => [name, read(`content/dot3q/${name}.json`)]));
const { chapters } = await loadV2Story({ content, fetchJson: async path => read(path) });
const catalog = ['main', 'side', 'daily'].flatMap(kind => content[kind].quests);
const ch4 = chapters.find(chapter => chapter.id === 'ch4');
const quests = ch4.scenes.map(scene => catalog.find(q => q.id === `v2story.${scene.id}`));
const places = read('content/v2/places.json');
const epoch = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
const copyPath = 'content/v2/story/unlock_copy.json';
function copyFile() {
  assert.ok(fs.existsSync(new URL(copyPath, root)), 'chapter unlock copy is missing');
  return read(copyPath);
}
const completed = (q, status) => ({ questId: q.id, version: q.version, cycle: 'once', status,
  stepId: q.steps.at(-1).id, counters: {}, choices: { definition: q }, eventIds: [], claimedAt: status === 'claimed' ? epoch : null });

function client(t, { online = false, last = true, failed = false, allClaimed = false, hiddenLandmarks = [], failedContent = false } = {}) {
  const previous = globalThis.document, doc = createDom(); globalThis.document = doc;
  t.after(() => { globalThis.document = previous; });
  const fetches = [];
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input, root), path = url.pathname.slice(root.pathname.length);
    fetches.push(path);
    assert.ok(options?.signal, 'notice content requests have a bounded deadline');
    if (failedContent || !fs.existsSync(url)) return new Response('', { status: 404 });
    return new Response(fs.readFileSync(url), { headers: { 'content-type': 'application/json' } });
  });
  const saved = new Map(); let writes = 0;
  const solo = createQuest3Solo({ now: () => epoch, storage: { getItem: key => saved.get(key) ?? null,
    setItem(key, value) { writes++; saved.set(key, value); } } });
  let rows = quests.map((q, i) => completed(q, allClaimed ? 'claimed' : last ? i === quests.length - 1 ? 'done' : 'claimed' : i === 0 ? 'done' : 'active'));
  assert.equal(solo.save({ ...solo.state, quests: Object.fromEntries(rows.map(p => [`${p.questId}:once`, p])) }).ok, true);
  writes = 0;
  const direct = createQuest3Solo({ now: () => epoch, storage: { getItem: () => null, setItem() {} } });
  direct.importSave(solo.exportSave());
  const calls = [], facts = [], host = doc.createElement('div'); doc.body.append(host);
  const ctx = { signs: LANDMARKS.filter(lm => !hiddenLandmarks.includes(lm.id)).map(lm => ({ lm: structuredClone(lm) })), quest3Content: content,
    v2StoryData: { chapters }, dayNight: { hours: 10 }, pState: { pos: { x: 0, z: 0 } } };
  const qnet = online ? { async intent(payload) {
    calls.push(payload);
    if (failed) return { ok: false };
    return { ok: true, data: { progress: rows.map(p => p.questId === payload.targetId ? { ...p, status: 'claimed' } : p) } };
  }, async catalog() { return { ok: true, data: { quests: catalog } }; } } : null;
  const soloActions = failed ? { claimQuest: () => ({ ok: false, reason: 'not_eligible' }) } : solo;
  const view = story.createV2StoryView({ ctx, host, solo: online ? null : soloActions, qnet, catalog: () => catalog,
    progress: () => online ? rows : Object.values(solo.state.quests), origin: () => ({ advanceFacts: qs => facts.push(qs.map(q => q.id)), v2State: () => ({}) }),
    receive: data => { rows = data.progress; }, refresh: () => view.render(), lang: () => language });
  let language = 'vi'; t.after(() => view.destroy());
  const control = label => view.element.querySelectorAll('button').find(b => b.textContent === label);
  const selected = last ? quests.at(-1) : quests[0];
  view.show(selected.id);
  return { view, solo, direct, ctx, selected, calls, facts, fetches, control, writes: () => writes,
    card: () => view.element.querySelector('[data-chapter-unlock]'),
    language(value) { language = value; view.render(); },
    async claim() { const button = control(language === 'en' ? 'Complete scene' : 'Hoàn tất cảnh'); assert.ok(button, 'existing claim control'); await button.onclick(); } };
}

function assertCard(h, language) {
  const card = h.card(); assert.ok(card, 'successful final chapter claim must show the chapter unlock card');
  assert.equal(card.dataset.chapterUnlock, 'ch4');
  assert.ok(card.textContent.includes(language === 'en' ? 'This chapter opens up' : 'Chương này mở ra'));
  assert.deepEqual(card.querySelectorAll('[data-zone-id]').map(row => row.dataset.zoneId), ['K6', 'K4']);
  for (const id of ['K6', 'K4']) assert.ok(card.textContent.includes(places.zones.find(zone => zone.id === id).name[language]));
  assert.deepEqual(card.querySelectorAll('[data-system-id]').map(row => row.dataset.systemId), ['group_jobs', 'port_high_ranks']);
  const copy = copyFile();
  for (const id of ['group_jobs', 'port_high_ranks']) assert.ok(card.textContent.includes(copy.systems[id][language]));
}

test('NX181 solo last ch4 claim shows bilingual zones/systems, dismisses, and adds no save or reward', async t => {
  const h = client(t);
  assert.equal(h.card(), null, 'merely opening a done scene does not announce it');
  assert.equal(h.fetches.length, 0, 'notice assets are not a prerequisite for opening a scene');
  assert.equal(story.bookModel({ catalog, chapters: [ch4], progress: Object.values(h.solo.state.quests) }).sections[0].items[0].state, 'done', 'existing done/claimed model semantics remain intact');
  assert.equal(h.direct.claimQuest(h.selected).ok, true);
  await h.claim(); assertCard(h, 'vi');
  assert.deepEqual(h.solo.state, h.direct.state, 'same quest claim rewards and complete saved state as a direct claim');
  assert.equal(h.writes(), 1, 'only the existing quest claim writes state');
  assert.deepEqual(h.facts, [[h.selected.id]], 'existing origin advancement is unchanged');
  h.language('en'); assertCard(h, 'en');
  h.control('Dismiss').onclick(); assert.equal(h.card(), null);
  h.view.render(); h.view.tick(); h.view.hide(); h.view.show(h.selected.id);
  assert.equal(h.card(), null, 'dismissed notice stays dismissed in this view');
  assert.equal(h.writes(), 1);
});

test('NX181 an earlier ch4 scene claim does not show the card or fetch notice assets', async t => {
  const h = client(t, { last: false }); await h.claim();
  assert.equal(h.card(), null); assert.deepEqual(h.fetches, []);
});

test('NX181 online claim receives progress before showing the same bilingual notice', async t => {
  const h = client(t, { online: true }), staleClaim = h.control('Hoàn tất cảnh');
  await h.claim(); assertCard(h, 'vi');
  h.language('en'); assertCard(h, 'en');
  assert.deepEqual(h.calls, [{ kind: 'claim', targetId: h.selected.id }]);
  assert.equal(h.writes(), 0, 'online notice does not write solo state');
  h.control('Dismiss').onclick();
  // A stale replay control must not re-announce an already observed chapter.
  await staleClaim.onclick(); assert.equal(h.card(), null);
  h.view.show(h.selected.id); assert.equal(h.card(), null);
});

test('NX181 failed solo and online claims never announce a chapter', async t => {
  for (const online of [false, true]) await t.test(online ? 'online' : 'solo', async t => {
    const h = client(t, { online, failed: true }); await h.claim();
    assert.equal(h.card(), null); assert.equal(h.writes(), 0); assert.deepEqual(h.fetches, []);
    assert.match(h.view.element.textContent, /Chưa thể tiếp tục bước này/);
  });
});

test('NX181 opening an already claimed chapter does not announce it', t => {
  const h = client(t, { allClaimed: true });
  assert.equal(h.card(), null); assert.deepEqual(h.fetches, []);
  assert.equal(h.control('Hoàn tất cảnh'), undefined);
});

test('NX181 unavailable notice assets preserve the successful claim and raw ID fallbacks', async t => {
  const h = client(t, { failedContent: true }); await h.claim();
  const card = h.card(); assert.ok(card, 'optional display assets cannot block the claim');
  assert.equal(h.solo.state.quests[`${h.selected.id}:once`].status, 'claimed');
  assert.deepEqual(card.querySelectorAll('[data-system-id]').map(row => row.textContent), ['group_jobs', 'port_high_ranks']);
  assert.deepEqual(card.querySelectorAll('[data-zone-id]').map(row => row.textContent), ['K6', 'K4']);
  assert.doesNotMatch(h.view.element.textContent, /Chưa thể tiếp tục bước này/);
  assert.equal(h.writes(), 1);
});

test('NX181 a mapped landmark missing from live signs never gets invented coordinates', async t => {
  const h = client(t, { hiddenLandmarks: ['port'] }); await h.claim(); assertCard(h, 'vi');
  assert.equal(h.control('Chỉ đường'), undefined);
});

test('NX181 Directions calls map2 setDestination with a real current landmark, never zone coordinates', async t => {
  const h = client(t); await h.claim(); assertCard(h, 'vi');
  const calls = [], mapURL = new URL('../../js/map2/index.js', import.meta.url).href;
  const prior = globalThis.__nx181Destinations; globalThis.__nx181Destinations = calls;
  const hook = registerHooks({ load(url, context, next) {
    return url === mapURL ? { format: 'module', shortCircuit: true,
      source: 'export function setDestination(point) { globalThis.__nx181Destinations.push(point); return true; }' } : next(url, context);
  } });
  t.after(() => { hook.deregister(); if (prior === undefined) delete globalThis.__nx181Destinations; else globalThis.__nx181Destinations = prior; });
  const copy = copyFile();
  for (const id of ch4.unlocks.zones) {
    const zone = h.card().querySelectorAll('[data-zone-id]').find(row => row.dataset.zoneId === id);
    const buttons = zone.querySelectorAll('button');
    assert.equal(buttons.length, copy.zones[id].landmark ? 1 : 0);
    if (!buttons.length) continue;
    const lm = h.ctx.signs.find(sign => sign.lm.id === copy.zones[id].landmark).lm;
    lm.x += 3; lm.z -= 2;
    assert.equal(buttons[0].textContent, 'Chỉ đường');
    const expected = { x: lm.x, z: lm.z, label: lm.name.vi, id: lm.id, kind: 'landmark' };
    assert.equal(places.zones.find(zone => zone.id === id).pos, null);
    await buttons[0].onclick(); assert.deepEqual(calls.at(-1), expected);
  }
  assert.ok(calls.length > 0, 'at least one justified ch4 landmark supports directions');
  h.language('en');
  const directions = h.control('Directions'); assert.ok(directions);
  await directions.onclick(); assert.equal(calls.length, 2);
});

test('NX181 pure helper uses places names, falls back to raw IDs, and never mutates inputs', () => {
  assert.equal(typeof story.chapterUnlockNotice, 'function', 'chapterUnlockNotice export is missing');
  const copy = copyFile(), before = JSON.stringify([ch4, copy, places]);
  const notice = story.chapterUnlockNotice(ch4, copy, places, 'en');
  assert.equal(notice.title, 'This chapter opens up');
  assert.deepEqual(notice.zones.map(row => row.label), ch4.unlocks.zones.map(id => places.zones.find(zone => zone.id === id).name.en));
  assert.deepEqual(notice.systems.map(row => row.label), ch4.unlocks.systems.map(id => copy.systems[id].en));
  assert.equal(JSON.stringify([ch4, copy, places]), before);
  const missing = story.chapterUnlockNotice({ unlocks: { zones: ['K_unknown'], systems: ['system_unknown'] } }, {}, {}, 'vi');
  assert.deepEqual(missing.zones, [{ id: 'K_unknown', label: 'K_unknown' }]);
  assert.deepEqual(missing.systems, [{ id: 'system_unknown', label: 'system_unknown' }]);
  assert.deepEqual(story.chapterUnlockNotice({}, {}, {}, 'en').systems, []);
});

test('NX181 copy format covers every authored chapter system and all zones with only real optional landmarks', t => {
  const copy = copyFile(); assert.equal(copy.format, 1);
  const files = fs.readdirSync(new URL('content/v2/story/', root)).filter(name => /^ch[0-6].*\.json$/.test(name));
  const all = files.map(name => read(`content/v2/story/${name}`));
  const ids = [...new Set(all.flatMap(chapter => chapter.unlocks.systems))].sort();
  const missing = ids.flatMap(id => ['vi', 'en'].filter(lang => typeof copy.systems?.[id]?.[lang] !== 'string' || !copy.systems[id][lang].trim()).map(lang => `${id}.${lang}`));
  t.diagnostic(`UNLOCK_COPY_COVERAGE chapters=${files.length} systems=${ids.length} missing=${JSON.stringify(missing)}`);
  assert.deepEqual(missing, [], 'missing copy IDs must be reported here');
  assert.deepEqual(Object.keys(copy.systems).sort(), ids);
  for (const id of ids) for (const lang of ['vi', 'en']) {
    assert.doesNotMatch(copy.systems[id][lang], /\p{N}|\p{Extended_Pictographic}/u, `${id}.${lang}: no numbers or emoji`);
  }
  assert.deepEqual(Object.keys(copy.zones).sort(), places.zones.map(zone => zone.id).sort());
  for (const [id, entry] of Object.entries(copy.zones)) {
    assert.ok(Object.keys(entry).every(key => key === 'landmark'), `${id}: names only come from places.json`);
    if (entry.landmark) assert.ok(LANDMARKS.some(lm => lm.id === entry.landmark && Number.isFinite(lm.x) && Number.isFinite(lm.z)), `${id}: real landmark`);
  }
});

test('NX181 a fresh solo store still has available K6 port offers without chapter progress', () => {
  const tables = loadTables(), store = createMemorySoloStore();
  assert.equal(store.get('v2.jobs4.account.solo'), undefined);
  assert.equal(store.get('v2.origin'), undefined);
  const service = createSoloPortJobs4({ store, tables, now: () => epoch, rng: seededRandom(73) });
  const offers = service.offers('solo', { canPlay: true, age: '18+', playedMinutesToday: 0, accountCreatedAt: epoch - 96 * 3600000 });
  for (const jobId of ['boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han']) {
    const job = tables.jobs.rows.find(row => row.id === jobId), offer = offers.find(row => row.jobId === jobId);
    assert.equal(job.group, 'port', `${jobId} is a port job for the K6 chapter notice`);
    assert.equal(offer?.available, true, `${jobId} is offered without chapter progress`);
  }
  assert.equal(store.get('v2.origin'), undefined);
});

test('NX181 only story_book reads chapter zone/system unlock metadata; Provides are present', () => {
  const source = fs.readFileSync(new URL('js/v2/story_book.js', root), 'utf8');
  assert.ok(/export function chapterUnlockNotice\b/.test(source), 'chapterUnlockNotice Provides regex');
  assert.match(fs.readFileSync(new URL(copyPath, root), 'utf8'), /"port_high_ranks"/);
  const pattern = String.raw`unlocks[[:space:]]*(\??\.[[:space:]]*(zones|systems)|\[[[:space:]]*["'](zones|systems))`;
  let readers;
  try { readers = execFileSync('git', ['grep', '-n', '-E', pattern, '--', 'js', 'server/src', ':!js/v2/story_book.js'], { cwd: root, encoding: 'utf8', timeout: 10000 }); }
  catch (error) { if (error.status !== 1) throw error; readers = error.stdout; }
  assert.equal(readers, '', 'zone/system chapter metadata is informational only');
});
