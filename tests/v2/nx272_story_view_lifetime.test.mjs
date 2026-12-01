import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createQuest3Solo } from '../../js/quest3_solo.js';
import { npcStateAt } from '../../js/shared/v2/npc_schedule.js';
import { gameTime, gameHourFloat, V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { content as npcContent } from './fixtures/g12_content.mjs';
import fs from 'node:fs';
import { createV2StoryView } from '../../js/v2/story_book.js';
import { loadV2Story } from '../../js/v2/story_content.js';
import { LANDMARKS } from '../../js/landmarks.js';
import { createDom } from './fixtures/g12_dom.mjs';

const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(fs.readFileSync(new URL(path.replace(/^\.\//, ''), root), 'utf8'));
const content = Object.fromEntries(['main', 'side', 'daily'].map(kind => [kind, read(`content/dot3q/${kind}.json`)]));
const { chapters } = await loadV2Story({ content, fetchJson: async path => read(path) });
const catalog = ['main', 'side', 'daily'].flatMap(kind => content[kind].quests);
const chapter = chapters.find(row => row.id === 'ch4');
const quests = chapter.scenes.map(scene => catalog.find(q => q.id === `v2story.${scene.id}`));
assert.ok(quests.length > 1 && quests.every(Boolean), 'all selected quests are shipped, converted chapter scenes');
const selected = quests.at(-1);
const other = quests[0];
function readySnapshot(hour = 10) {
  const source = npcContent(), at = V2_CLOCK_EPOCH_MS + hour / 24 * GAME_DAY_S * 1000;
  return { status: 'ready', records: source.records,
    states: source.records.map(record => npcStateAt(record, source.anchors, source.paths, { ...gameTime(at), hourFloat: gameHourFloat(at) })) };
}
const row = (q, status = 'done', stepId = q.steps.at(-1).id) => ({ questId: q.id, version: q.version,
  cycle: 'once', status, stepId, counters: {}, choices: { definition: q }, eventIds: [] });
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const flush = () => new Promise(resolve => setImmediate(resolve));

// Track work on the real nodes returned to createV2StoryView, including detached
// nodes and writes that would otherwise leave the visible text unchanged.
function documentPort(effects) {
  const doc = createDom(), create = doc.createElement;
  doc.createElement = tag => {
    const el = create(tag); effects.push(['create', tag]);
    for (const name of ['append', 'replaceChildren', 'setAttribute', 'remove', 'focus']) {
      const method = el[name];
      el[name] = function (...args) { effects.push([name, this.tagName]); return method.apply(this, args); };
    }
    el.scrollIntoView = () => effects.push(['scroll', el.tagName]);
    for (const key of ['hidden', 'disabled']) {
      let value = el[key];
      Object.defineProperty(el, key, { get: () => value, set(next) { effects.push([key, next]); value = next; } });
    }
    el.dataset = new Proxy(el.dataset, { set(target, key, value) { effects.push(['dataset', key, value]); target[key] = value; return true; } });
    return el;
  };
  return doc;
}

function client(t, { initialRows = quests.map(q => row(q, q === selected ? 'done' : 'claimed')), solo = null } = {}) {
  const previous = globalThis.document, effects = [], doc = documentPort(effects);
  globalThis.document = doc;
  const host = doc.createElement('div'); doc.body.append(host);
  const calls = { intents: [], catalogs: 0, receives: [], refreshes: 0, facts: [], snapshots: 0,
    fetches: [], parses: [], order: [] };
  let rows = initialRows, snapshot = null;
  const success = (q = selected) => ({ ok: true, data: { progress: rows.map(p => p.questId === q.id ? { ...p, status: 'claimed' } : p) } });
  const ports = { intent: async payload => success(catalog.find(q => q.id === payload.targetId)),
    catalog: async () => ({ ok: true, data: { quests: catalog } }),
    fetch: async path => ({ ok: true, json: async () => read(path) }) };
  const qnet = { intent(payload) { calls.intents.push(payload); calls.order.push('intent'); return ports.intent(payload); },
    catalog() { calls.catalogs++; calls.order.push('catalog'); return ports.catalog(); } };
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    assert.ok(options?.signal, 'notice fetch retains its deadline');
    const url = new URL(input, root), path = url.pathname.slice(root.pathname.length);
    assert.ok(['content/v2/story/unlock_copy.json', 'content/v2/places.json'].includes(path), `unexpected display fetch: ${path}`);
    calls.fetches.push(path); calls.order.push('fetch');
    const response = await ports.fetch(path);
    return { ok: response.ok, async json() { calls.parses.push(path); return response.json(); } };
  });
  const ctx = { signs: LANDMARKS.map(lm => ({ lm: structuredClone(lm) })), quest3Content: content,
    v2StoryData: { chapters }, dayNight: { hours: 10 }, pState: { pos: { x: 0, z: 0 } },
    npc80: { snapshot() { calls.snapshots++; return snapshot; },
      subscribe() { throw Error('story views must not subscribe to NPC80'); },
      dispose() { throw Error('the owner controls NPC80 lifetime'); } } };
  const views = [];
  function mount() {
    let view;
    view = createV2StoryView({ ctx, host, solo, qnet: solo ? null : qnet, catalog: () => catalog, progress: () => rows,
      origin: () => ({ v2State: () => ({}), advanceFacts: qs => calls.facts.push(qs.map(q => q.id)) }),
      receive(data) { calls.order.push('receive'); calls.receives.push(data); rows = data.progress ?? rows; },
      refresh() { calls.order.push('refresh'); calls.refreshes++; view.render(); }, lang: () => 'en' });
    views.push(view); return view;
  }
  const view = mount(); view.show(selected.id);
  t.after(() => { for (const item of views) item.destroy(); globalThis.document = previous; });
  const control = (label, current = view) => current.element.querySelectorAll('button').find(b => b.textContent === label);
  const mark = () => structuredClone({ effects, calls: { ...calls, receives: calls.receives.length } });
  return { doc, host, view, ctx, ports, calls, effects, success, mount, control, mark,
    rows: () => rows, setRows: value => { rows = value; }, setSnapshot: value => { snapshot = value; },
    card: () => view.element.querySelector('[data-chapter-unlock]'),
    claim(current = view) { const button = control('Complete scene', current); assert.ok(button, 'actual Complete scene button'); return button.onclick(); } };
}

async function atAwait(h, stage) {
  const gate = deferred();
  if (stage === 'intent') h.ports.intent = () => gate.promise;
  else if (stage === 'catalog') h.ports.catalog = () => gate.promise;
  else h.ports.fetch = async path => stage === 'notice fetch' ? gate.promise
    : { ok: true, json: () => gate.promise.then(() => read(path)) };
  const pending = h.claim(); await flush();
  assert.equal(h.calls.intents.length, 1);
  if (stage !== 'intent') assert.equal(h.calls.catalogs, 1);
  if (stage.startsWith('notice')) {
    assert.equal(h.calls.receives.length, 1);
    assert.equal(h.calls.fetches.length, 2);
    assert.equal(h.calls.parses.length, stage === 'notice json' ? 2 : 0);
  }
  return { pending, resolve() {
    gate.resolve(stage === 'intent' ? h.success() : stage === 'catalog' ? { ok: true, data: { quests: catalog } }
      : stage === 'notice fetch' ? { ok: true, json: async () => ({}) } : undefined);
  }, reject: () => gate.reject(Error('deferred port rejected')) };
}

test('NX272 destroy before real Complete scene intent settles blocks catalog, receive, refresh and DOM/focus', async t => {
  const h = client(t), operation = await atAwait(h, 'intent');
  h.view.destroy(); const retired = h.mark();
  operation.resolve(); await operation.pending;
  assert.equal(globalThis.document, h.doc, 'the real document remains bound throughout the continuation');
  assert.equal(h.calls.catalogs, 0, 'retired action must not start a catalog request');
  assert.equal(h.calls.receives.length, 0, 'retired action must not receive progress');
  assert.equal(h.calls.refreshes, 0, 'retired finalizer must not refresh');
  assert.deepEqual(h.mark(), retired, 'no work, including detached DOM or focus, after retirement');
});

for (const stage of ['catalog', 'notice fetch', 'notice json']) {
  test(`NX272 destroy while awaiting ${stage} leaves every continuation inert`, async t => {
    const h = client(t), operation = await atAwait(h, stage);
    h.view.destroy(); const retired = h.mark();
    operation.resolve(); await operation.pending;
    assert.deepEqual(h.mark(), retired);
    assert.equal(h.view.element.parentNode, null);
  });
}

for (const stage of ['intent', 'catalog', 'notice fetch', 'notice json']) {
  test(`NX272 rejection from ${stage} after destroy cannot paint an error or refresh`, async t => {
    const h = client(t), operation = await atAwait(h, stage);
    h.view.destroy(); const retired = h.mark();
    operation.reject(); await assert.doesNotReject(operation.pending);
    assert.deepEqual(h.mark(), retired);
  });
}

for (const stage of ['intent', 'catalog', 'notice fetch', 'notice json']) {
  for (const switchScene of [false, true]) {
    test(`NX272 ${switchScene ? 'show another scene' : 'hide'} during ${stage} preserves progress without late presentation`, async t => {
      const h = client(t), operation = await atAwait(h, stage);
      if (switchScene) h.view.show(other.id); else h.view.hide();
      const active = h.doc.activeElement, refreshes = h.calls.refreshes;
      operation.resolve(); await operation.pending;
      assert.equal(h.calls.receives.length, 1, 'a live view still reconciles its acknowledged result');
      assert.equal(h.rows().find(p => p.questId === selected.id).status, 'claimed');
      assert.equal(h.view.element.hidden, !switchScene, 'a completion cannot reopen the view');
      assert.equal(h.card(), null, 'the old chapter notice never crosses a selection boundary');
      assert.equal(h.doc.activeElement, active, 'no late notice focus');
      assert.equal(h.calls.refreshes, refreshes + 1, 'live shared notebook consumers still refresh');
      if (stage === 'intent' || stage === 'catalog') assert.deepEqual(h.calls.fetches, [], 'do not begin obsolete notice requests');
      if (!switchScene) h.view.show(other.id);
      h.view.render(); h.view.tick(); assert.equal(h.card(), null, 'no stored notice leaks on a later render');
      assert.doesNotMatch(h.view.element.textContent, /This step is not ready/);
    });
  }
}

for (const stage of ['intent', 'catalog']) {
  test(`NX272 late ${stage} rejection is not shown in a new scene or after reopening the same scene`, async t => {
    const h = client(t), operation = await atAwait(h, stage);
    h.view.hide(); h.view.show(other.id);
    operation.reject(); await operation.pending;
    assert.doesNotMatch(h.view.element.textContent, /This step is not ready/);
    h.view.show(selected.id);
    assert.doesNotMatch(h.view.element.textContent, /This step is not ready/);
    assert.equal(h.calls.refreshes, 1);
    assert.equal(h.calls.receives.length, 0);
  });
}

test('NX272 a next-scene click invalidates the pending chapter presentation', async t => {
  const h = client(t), gate = deferred();
  h.setRows(h.rows().map(p => p.questId === other.id ? row(other) : p)); h.view.show(other.id);
  h.ports.intent = () => gate.promise;
  const pending = h.claim(), next = h.control('Next scene'); assert.ok(next);
  next.onclick(); const id = h.view.element.dataset.questId, active = h.doc.activeElement;
  assert.equal(id, catalog.find(q => q.requires?.questDone === other.id).id);
  gate.resolve(h.success(other)); await pending;
  assert.equal(h.view.element.dataset.questId, id); assert.equal(h.card(), null);
  assert.equal(h.doc.activeElement, active); assert.deepEqual(h.calls.fetches, []);
});

test('NX272 show of the same scene starts a new presentation generation', async t => {
  const h = client(t), operation = await atAwait(h, 'notice json');
  h.view.show(selected.id); const active = h.doc.activeElement;
  operation.resolve(); await operation.pending;
  assert.equal(h.card(), null); assert.equal(h.doc.activeElement, active);
  assert.equal(h.calls.refreshes, 1); assert.equal(h.calls.receives.length, 1);
});

for (const reject of [false, true]) {
  test(`NX272 obsolete ${reject ? 'rejected' : 'successful'} finalizer cannot clear a newer busy operation`, async t => {
    const h = client(t), first = deferred(), second = deferred();
    h.setRows(h.rows().map(p => p.questId === other.id ? row(other) : p));
    h.ports.intent = () => h.calls.intents.length === 1 ? first.promise : second.promise;
    const old = h.claim(); h.view.hide(); h.view.show(other.id);
    const currentButton = h.control('Complete scene'), current = currentButton.onclick();
    assert.equal(h.calls.intents.length, 2, 'the new selection can act immediately');
    if (reject) first.reject(Error('old failure')); else first.resolve(h.success());
    await old;
    const before = h.mark(); await currentButton.onclick();
    assert.deepEqual(h.mark(), before, 'a repeated click remains blocked by the current operation');
    assert.equal(h.calls.refreshes, 1); assert.equal(h.card(), null);
    second.resolve(h.success(other)); await current;
    assert.equal(h.calls.intents.length, 2); assert.equal(h.calls.refreshes, 2);
    assert.equal(h.rows().find(p => p.questId === other.id).status, 'claimed');
    assert.doesNotMatch(h.view.element.textContent, /This step is not ready/);
  });
}

for (const reject of [false, true]) {
  test(`NX272 obsolete notice parsing ${reject ? 'rejection' : 'completion'} cannot release a newer busy action`, async t => {
    const h = client(t), second = deferred();
    h.setRows(h.rows().map(p => p.questId === other.id ? row(other) : p));
    const old = await atAwait(h, 'notice json');
    h.view.hide(); h.view.show(other.id); h.ports.intent = () => second.promise;
    const control = h.control('Complete scene'), current = control.onclick();
    assert.equal(h.calls.intents.length, 2);
    if (reject) old.reject(); else old.resolve(); await old.pending;
    const before = h.mark(); await control.onclick(); assert.deepEqual(h.mark(), before);
    assert.equal(h.card(), null); assert.equal(h.calls.refreshes, 1);
    second.resolve(h.success(other)); await current;
    assert.equal(h.calls.intents.length, 2); assert.equal(h.calls.refreshes, 2);
  });
}

test('NX272 terminal methods, Escape and retained actual close/claim/next/start/choice/step handlers are inert', async t => {
  const h = client(t), handlers = [], remember = () => handlers.push(...h.view.element.querySelectorAll('button').map(button => button.onclick));
  remember(); h.view.show(other.id); remember();
  const q = catalog.find(q => q.id === 'v2story.ch0_van_phong.s02'); assert.ok(q);
  const snapshot = readySnapshot(), contact = snapshot.states[snapshot.records.findIndex(record => record.id === q.giver.npcId)];
  h.setSnapshot(snapshot); h.ctx.pState.pos = { x: contact.x, z: contact.z };
  h.view.show(q.id); remember(); assert.equal(h.control('Start scene').disabled, false);
  const step = q.steps[0], dialogue = h.ctx.quest3Content.dialogues.dialogues.find(d => d.id === step.dialogueId);
  h.setRows([...h.rows(), row(q, 'active', step.id)]); h.view.render(); remember();
  assert.equal(h.control(step.text.en).disabled, false, 'retained step handler starts enabled');
  const progress = row(q, 'active', step.id);
  progress.choices.dialogueDefinition = dialogue;
  progress.choices.dialogue = { stepId: step.id, nodeId: dialogue.entry, target: step.target };
  h.setRows([...h.rows().filter(p => p.questId !== q.id), progress]); h.view.render(); remember();
  const options = dialogue.nodes.find(n => n.id === dialogue.entry).options;
  assert.ok(options.length, 'real dialogue has real option handlers');
  for (const option of options) assert.equal(h.control(option.text.en).disabled, false, 'retained choice handler starts enabled');
  h.view.destroy(); const retired = h.mark();
  for (const run of handlers) await run();
  const escape = new Event('keydown'); Object.defineProperty(escape, 'key', { value: 'Escape' }); h.view.element.dispatchEvent(escape);
  h.view.show(selected.id); h.view.render(); h.view.tick(); h.view.hide(); h.view.hide(); h.view.destroy(); h.view.destroy();
  assert.deepEqual(h.mark(), retired);
  assert.equal(h.view.element.hidden, true); assert.equal(h.view.element.parentNode, null);
});

test('NX272 retained controls from an earlier selection cannot close, claim or select over the next scene', async t => {
  const h = client(t); h.setRows(h.rows().map(p => p.questId === other.id ? row(other) : p)); h.view.show(other.id);
  const handlers = h.view.element.querySelectorAll('button').map(button => button.onclick);
  h.view.show(selected.id); const current = h.mark();
  for (const run of handlers) await run();
  assert.deepEqual(h.mark(), current);
  assert.equal(h.view.element.dataset.questId, selected.id);
});

test('NX272 hiding twice is inert and a fresh instance uses the same services before the old request settles', async t => {
  const h = client(t), old = deferred(); h.ports.intent = () => old.promise;
  const pending = h.claim(); h.view.hide(); const hidden = h.mark(); h.view.hide();
  assert.deepEqual(h.mark(), hidden, 'hide is idempotent');
  h.view.destroy(); const fresh = h.mount(); fresh.show(other.id);
  h.setRows(h.rows().map(p => p.questId === other.id ? row(other) : p)); fresh.render();
  h.ports.intent = async () => h.success(other); await h.claim(fresh);
  assert.equal(h.calls.intents.length, 2); assert.equal(h.calls.receives.length, 1); assert.equal(h.calls.refreshes, 1);
  const active = h.mark(); old.resolve(h.success()); await pending;
  assert.deepEqual(h.mark(), active, 'retired completion cannot call shared services used by the fresh instance');
  assert.equal(fresh.element.hidden, false); assert.equal(fresh.element.dataset.questId, other.id);
});

test('NX272 successful live claim keeps catalog/receive/notice ordering and exact progress definitions', async t => {
  const h = client(t), definitions = JSON.stringify(catalog), before = h.rows();
  await h.claim();
  assert.deepEqual(h.calls.intents, [{ kind: 'claim', targetId: selected.id }]);
  assert.deepEqual(h.calls.order, ['intent', 'catalog', 'receive', 'fetch', 'fetch', 'refresh']);
  assert.equal(h.calls.refreshes, 1); assert.equal(h.calls.snapshots, 2, 'one initial show snapshot and one action snapshot');
  assert.equal(h.rows().find(p => p.questId === selected.id).status, 'claimed');
  assert.deepEqual(h.rows().filter(p => p.questId !== selected.id), before.filter(p => p.questId !== selected.id));
  assert.equal(h.calls.receives[0].catalog, catalog); assert.equal(JSON.stringify(catalog), definitions);
  assert.equal(h.card()?.dataset.chapterUnlock, 'ch4'); assert.equal(h.doc.activeElement.textContent, 'Dismiss');
  h.control('Dismiss').onclick(); h.view.render(); assert.equal(h.card(), null);
});

test('NX272 a real solo claim preserves rewards and facts; its retained claim cannot write after destroy', async t => {
  const now = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3), saved = new Map(); let writes = 0;
  const solo = createQuest3Solo({ now: () => now, storage: { getItem: key => saved.get(key) ?? null,
    setItem(key, value) { writes++; saved.set(key, value); } } });
  const initialRows = quests.map(q => row(q, q === selected ? 'done' : 'claimed'));
  assert.equal(solo.save({ ...solo.state, quests: Object.fromEntries(initialRows.map(p => [`${p.questId}:once`, p])) }).ok, true);
  const direct = createQuest3Solo({ now: () => now, storage: { getItem: () => null, setItem() {} } });
  direct.importSave(solo.exportSave()); writes = 0;
  const h = client(t, { solo, initialRows }), retained = h.control('Complete scene');
  assert.equal(direct.claimQuest(selected).ok, true); await h.claim();
  assert.deepEqual(solo.state, direct.state); assert.equal(writes, 1);
  assert.deepEqual(h.calls.facts, [[selected.id]]);
  h.view.destroy(); const retired = h.mark(), state = solo.exportSave();
  await retained.onclick(); h.view.show(selected.id); h.view.render(); h.view.tick();
  assert.deepEqual(h.mark(), retired); assert.equal(solo.exportSave(), state); assert.equal(writes, 1);
});

for (const failure of ['fetch', 'json']) {
  test(`NX272 optional notice ${failure} rejection leaves the successful claim nonfatal`, async t => {
    const h = client(t);
    h.ports.fetch = async () => {
      if (failure === 'fetch') throw Error('optional fetch failed');
      return { ok: true, json: async () => { throw Error('optional json failed'); } };
    };
    await h.claim();
    assert.equal(h.rows().find(p => p.questId === selected.id).status, 'claimed');
    assert.equal(h.card()?.dataset.chapterUnlock, 'ch4');
    assert.deepEqual(h.card().querySelectorAll('[data-zone-id]').map(n => n.textContent), ['K6', 'K4']);
    assert.doesNotMatch(h.view.element.textContent, /This step is not ready/);
    assert.equal(h.calls.refreshes, 1);
  });
}

let mapCase = 0;
function mapPort(t) {
  const previous = globalThis.__nx272MapPort;
  const port = { ready: deferred(), entered: deferred(), destinations: [] }; globalThis.__nx272MapPort = port;
  const target = `nx272:map:${++mapCase}`;
  const hook = registerHooks({ resolve(specifier, context, next) {
    return specifier === '../map2/index.js' && context.parentURL === new URL('js/v2/story_book.js', root).href
      ? { url: target, shortCircuit: true } : next(specifier, context);
  }, load(url, context, next) {
    return url === target ? { format: 'module', shortCircuit: true, source: "// Only the external map destination port is controlled. The shipped view's\n// actual Directions handler and dynamic import run unchanged in each test.\nconst port = globalThis.__nx272MapPort;\nport.entered.resolve();\nawait port.ready.promise;\nexport function setDestination(point) { port.destinations.push(point); return true; }\n" } : next(url, context);
  } });
  t.after(() => { hook.deregister(); if (previous === undefined) delete globalThis.__nx272MapPort; else globalThis.__nx272MapPort = previous; });
  return port;
}

for (const boundary of ['destroy', 'hide', 'show', 'dismiss']) {
  for (const reject of [false, true]) {
    test(`NX272 ${boundary} during Directions import prevents destination work on ${reject ? 'rejection' : 'resolution'}`, async t => {
      const h = client(t); await h.claim(); const port = mapPort(t);
      const directions = h.control('Directions'), dismiss = h.control('Dismiss'); assert.ok(directions);
      const pending = directions.onclick(); await port.entered.promise;
      if (boundary === 'dismiss') dismiss.onclick(); else if (boundary === 'show') h.view.show(other.id); else h.view[boundary]();
      const after = h.mark(), active = h.doc.activeElement;
      if (reject) port.ready.reject(Error('map import failed')); else port.ready.resolve();
      await assert.doesNotReject(pending);
      assert.deepEqual(port.destinations, []); assert.deepEqual(h.mark(), after); assert.equal(h.doc.activeElement, active);
      await directions.onclick(); await dismiss.onclick();
      assert.deepEqual(port.destinations, []); assert.deepEqual(h.mark(), after, 'retained notice controls are inert');
    });
  }
}

test('NX272 live Directions uses the shipped landmark through the actual async handler', async t => {
  const h = client(t); await h.claim(); const port = mapPort(t), pending = h.control('Directions').onclick();
  await port.entered.promise; port.ready.resolve(); await pending;
  const copy = read('content/v2/story/unlock_copy.json'), landmark = h.ctx.signs.find(s => s.lm.id === copy.zones.K6.landmark).lm;
  assert.deepEqual(port.destinations, [{ x: landmark.x, z: landmark.z, label: landmark.name.en, id: landmark.id, kind: 'landmark' }]);
});

test('NX272 shipped canonical meeting uses one snapshot per live operation and no snapshot after retirement', async t => {
  const h = client(t), q = catalog.find(q => q.id === 'v2story.ch0_van_phong.s02'); assert.ok(q);
  const snapshot = readySnapshot(), state = snapshot.states[snapshot.records.findIndex(record => record.id === q.giver.npcId)];
  assert.equal(state.talkable, true); h.ctx.pState.pos = { x: state.x, z: state.z }; h.ctx.dayNight.hours = 2;
  const measure = async run => { const count = h.calls.snapshots; await run(); assert.equal(h.calls.snapshots - count, 1); };
  h.setSnapshot(snapshot); await measure(() => h.view.show(q.id));
  assert.equal(h.control('Start scene').disabled, false, 'canonical meeting ignores legacy hours');
  const start = h.control('Start scene'); await measure(() => start.onclick());
  assert.deepEqual(h.calls.intents.at(-1), { kind: 'start', targetId: q.id });
  h.setSnapshot({ status: 'disposed' }); await measure(() => h.view.tick()); assert.equal(h.control('Start scene').disabled, true);
  h.setSnapshot(snapshot); await measure(() => h.view.tick()); assert.equal(h.control('Start scene').disabled, false);
  h.view.destroy(); const retired = h.mark(); h.view.tick(); h.view.render(); h.view.show(q.id); await start.onclick();
  assert.deepEqual(h.mark(), retired);
});

test('NX272 shipped goto retains presence dwell and hide resets the elapsed time', async t => {
  let at = 100000; t.mock.method(Date, 'now', () => at);
  const h = client(t), q = catalog.find(q => q.id === 'v2story.ch0_dan_chai.s02'); assert.ok(q);
  const step = q.steps.find(s => s.kind === 'goto' && s.target.landmarkId === 'lake'); assert.ok(step);
  h.setRows([...h.rows(), row(q, 'active', step.id)]);
  const landmark = h.ctx.signs.find(s => s.lm.id === step.target.landmarkId).lm;
  h.ctx.pState.pos = { x: landmark.x, z: landmark.z }; h.view.show(q.id);
  const action = () => h.control(step.text.en);
  assert.ok(action()); assert.equal(action().disabled, true);
  at += 999; h.view.tick(); assert.equal(action().disabled, true);
  at++; h.view.tick(); assert.equal(action().disabled, false);
  h.view.hide(); at += 5000; const snapshots = h.calls.snapshots; h.view.tick(); assert.equal(h.calls.snapshots, snapshots);
  h.view.show(q.id); assert.equal(action().disabled, true);
  at += 1000; h.view.tick(); assert.equal(action().disabled, false);
  await action().onclick(); assert.deepEqual(h.calls.intents.at(-1), { kind: 'goto', targetId: q.id });
});
