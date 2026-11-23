import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldBootstrap } from '../../js/v2/world.js';
import { startStreetHelpUI } from '../../js/v2/street_help_ui.js';
import { createSoloStreetHelp, listSoloStreetHelpSuccesses as list } from '../../js/v2/solo/street_help.js';
import { createI1ClientPorts } from '../../js/v2/integration/ports.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { session, settle, data, stateAt, occurrenceAt, driveMechanic } from './fixtures/nx150/fixtures.mjs';

const loseAuthority = f => { f.setAccount('B'); f.game.net.cfg = { v2: true }; f.game.net.economyAccountId = () => 'B'; f.game.net.online = true; };
const action = f => f.h.interactions().find(row => row.kind.includes('street-help'));
async function boot(f, extra = {}) {
  return createWorldBootstrap({ ...f.bootOptions, streetHelp: { ...f.uiOptions, ...extra } })(f.game);
}
function mounted(f) { return f.doc.body.querySelector('[data-street-help]'); }
function pending(f, account = 'A') { const doc = f.store.get('v2.street_help:' + account); const helpId = doc.occurrences[occurrenceAt(f.now()).id]; return { ...doc.tasks[helpId], helpId }; }
function finish(f, task = pending(f), mode) { const root = mounted(f); assert.ok(root); driveMechanic({ task: task.task, root, mode, at: ms => f.setTime(task.startedAt + ms) }); }
function cancelled(f) { mounted(f).dispatchEvent({ type: 'keydown', code: 'Escape', key: 'Escape' }); }

for (const accountId of ['solo', 'A']) test('NX150 UI fresh/cached ' + accountId + ': lazy content once, cancel and focus, real keyboard/touch completion, cleanup', async t => {
  const f = await session({ accountId }); t.after(() => f.dispose()); const focus = f.doc.createElement('button'); f.doc.body.append(focus); focus.focus();
  const world = await boot(f); t.after(() => world.dispose());
  assert.equal(f.fetches.length, 0); assert.ok(action(f)); assert.equal(f.modals.size, 1);
  const first = action(f).run(); assert.ok(mounted(f)); await first;
  const task = pending(f, accountId); assert.equal(f.fetches.length, 5); assert.equal(f.modals.values().next().value.isOpen(), true);
  assert.ok(mounted(f).querySelector('[data-service-job="sua_xe"]')); assert.equal(action(f), undefined);
  assert.equal(f.doc.activeElement, mounted(f)); cancelled(f); assert.equal(mounted(f), null); assert.equal(f.doc.activeElement, focus);
  assert.deepEqual(list(f.store, accountId), []); f.h.frame(); await action(f).run(); assert.equal(f.fetches.length, 5);
  assert.equal(pending(f, accountId).helpId, task.helpId, 'cancel preserves a single producer-owned occurrence reservation');
  finish(f, pending(f, accountId), accountId === 'A' ? 'touch' : 'keyboard');
  await settle(() => list(f.store, accountId).length === 1); await settle(() => !mounted(f));
  assert.equal(f.refreshes, 1); assert.equal(f.doc.activeElement, focus); assert.equal(f.messages.some(message => message.includes('+8')), false);
  world.dispose(); world.dispose(); assert.equal(f.modals.size, 0); assert.equal(f.h.frames.size, 0); assert.equal(f.h.providers.size, 0);
});

test('NX150 readiness is lazy, resolves after bootstrap, and an eager negative control cannot finish that dependency', async t => {
  const f = await session(); t.after(() => f.dispose()); let release, calls = 0;
  const readiness = new Promise(resolve => { release = resolve; });
  const world = await boot(f, { whenV2Ready: () => { calls++; return readiness; } }); t.after(() => world.dispose());
  assert.equal(calls, 0, 'boot and frame prompts never await I1');
  let eagerDone = false; const eager = (async () => { await readiness; eagerDone = true; })();
  await new Promise(resolve => setImmediate(resolve)); assert.equal(eagerDone, false, 'negative control reproduces I1 waiting on unfinished world');
  const running = action(f).run(); assert.equal(calls, 1); assert.equal(f.fetches.length, 0);
  release(f.ready); await eager; await running;
  assert.equal(eagerDone, true); assert.ok(mounted(f).querySelector('[data-service-job="sua_xe"]')); cancelled(f);
});

for (const loss of ['account', 'mode', 'flag', 'dispose']) test('NX150 pending readiness cancels on declared authority/owner ' + loss + ', late readiness cannot create tasks/DOM', async t => {
  const f = await session(); t.after(() => f.dispose()); let release;
  const world = await boot(f, { whenV2Ready: () => new Promise(resolve => { release = resolve; }) }); t.after(() => world.dispose());
  const running = action(f).run(); assert.ok(mounted(f)); const writes = f.storage.writes.length;
  if (loss === 'account') loseAuthority(f); if (loss === 'mode') { f.game.net.cfg = { v2: true }; f.game.net.economyAccountId = () => 'A'; f.game.net.online = true; }
  if (loss === 'flag') f.game.v2.search = '?v2=0'; if (loss === 'dispose') world.dispose();
  f.h.frame(); assert.equal(mounted(f), null); release(f.ready); await running;
  assert.equal(f.storage.writes.length, writes); assert.equal(f.fetches.length, 0); assert.equal(f.store.get('v2.street_help:A'), undefined);
  assert.equal(f.modals.size, 0); assert.equal(action(f), undefined);
});

test('NX150 lazy content fetch is abortable; late content after declared authority switch cannot mount or write', async t => {
  const f = await session(); t.after(() => f.dispose()); const signals = []; let release;
  const world = await boot(f, { fetch: async (url, options) => {
    signals.push(options.signal); await new Promise(resolve => { release ??= resolve; }); return f.uiOptions.fetch(url, options);
  } }); t.after(() => world.dispose());
  const running = action(f).run(); await settle(() => signals.length > 0); const writes = f.storage.writes.length;
  loseAuthority(f); f.h.frame(); assert.ok(signals.every(signal => signal.aborted)); release(); await running;
  assert.equal(mounted(f), null); assert.equal(f.storage.writes.length, writes); assert.equal(f.store.get('v2.street_help:A'), undefined);
});

test('NX150 ready NPC states place prompt at the actual scheduled NPC, with busy/mount/status/context gates', async t => {
  const f = await session(); t.after(() => f.dispose()); const original = f.game.npc80.snapshot;
  const world = await boot(f); t.after(() => world.dispose()); assert.ok(action(f));
  const p = { ...f.game.pState.pos }, centre = data.tables.events.positions.find(row => row.typeId === 'xe_chet_may' && row.zone === 'K2');
  assert.ok(Math.hypot(centre.x - p.x, centre.z - p.z) > 4); Object.assign(f.game.pState.pos, centre); f.h.frame(); assert.equal(action(f), undefined);
  Object.assign(f.game.pState.pos, p); f.h.frame(); assert.ok(action(f));
  for (const key of ['minigame', 'dialogue', 'unavailable', 'currentJob']) {
    f.game.worldV2Ports.uiState = () => ({ [key]: true }); f.h.frame(); assert.equal(action(f), undefined, key);
  }
  f.game.worldV2Ports.uiState = () => ({ minigame: false, dialogue: false }); f.game.pState.mounted = {}; f.h.frame(); assert.equal(action(f), undefined);
  f.game.pState.mounted = null; f.game.npc80.snapshot = () => ({ ...original(), status: 'loading' }); f.h.frame(); assert.equal(action(f), undefined);
  f.game.npc80.snapshot = () => ({ ...original(), states: [] }); f.h.frame(); assert.equal(action(f), undefined);
  f.game.npc80.snapshot = original; f.h.frame(); assert.ok(action(f)); assert.equal(f.fetches.length, 0);
});

test('music-night prompt opens the musician controls and records the live performance', async t => {
  const {festivalData, maiAt, nextFestival} = await import('./g13/festival.mjs');
  const f = await session(); t.after(() => f.dispose());
  const {at, row} = nextFestival(f.now());
  f.game.npc80.snapshot = () => ({status: 'ready', records: festivalData.records, states: [maiAt(f.now())]});
  const move = time => { Object.assign(f.game.pState.pos, maiAt(time)); f.setTime(time, false); };
  move(at);
  const world = await boot(f); t.after(() => world.dispose());
  await action(f).run();
  const root = mounted(f);
  assert.ok(root.querySelector('[data-service-job="nghe_si"]'));
  assert.match(root.getAttribute('aria-label'), /Đệm nhạc|Play accompaniment/);
  const doc = f.store.get('v2.street_help:A'), task = doc.tasks[doc.occurrences[row.id]].task;
  for (const beat of task.stimuli) {
    move(at + beat.targetAtMs);
    root.dispatchEvent({type: 'keydown', code: beat.lane ? 'KeyJ' : 'KeyF'});
  }
  move(at + task.durationMs);
  root.dispatchEvent({type: 'keydown', code: 'Enter'});
  await settle(() => list(f.store, 'A').length === 1);
  assert.equal(list(f.store, 'A')[0].eventType, 'dem_nhac');
  assert.equal(mounted(f), null);
});

for (const mismatch of ['wallet', 'I1 store', 'I1 lease', 'NPC lease', 'snapshot lease']) test('NX150 ' + mismatch + ' ownership loss refuses the shared-store action without a fallback', async t => {
  const f = await session(); t.after(() => f.dispose()); let registry = f.registry, ready = f.ready;
  if (mismatch === 'wallet') registry = { solo: name => name === 'wallet' ? { store: createLocalSoloStore({ storage: null }) } : f.registry.solo(name) };
  if (mismatch === 'I1 store') ready = { ...ready, solo: { ...f.integrated, store: createLocalSoloStore({ storage: null }) } };
  if (mismatch === 'I1 lease') ready = { ...ready, solo: { ...f.integrated, current: () => false } };
  const world = await boot(f, { registry, whenV2Ready: async () => ready }); t.after(() => world.dispose()); const savedAction = action(f);
  if (mismatch === 'NPC lease') loseAuthority(f);
  if (mismatch === 'snapshot lease') { const snapshot = f.game.npc80.snapshot; let calls = 0; f.game.npc80.snapshot = () => { if (++calls > 1) loseAuthority(f); return snapshot(); }; }
  const writes = f.storage.writes.length; await savedAction.run();
  assert.equal(f.storage.writes.length, writes); assert.equal(f.store.get('v2.street_help:A'), undefined);
  if (!['NPC lease', 'snapshot lease'].includes(mismatch)) assert.match(mounted(f).textContent, /tạm thời chưa dùng được/);
});

test('NX150 active callbacks stop after declared authority/flag/dispose and stale mechanic keys cannot submit', async t => {
  for (const loss of ['account', 'flag', 'dispose']) {
    const f = await session(); const world = await boot(f); await action(f).run(); const root = mounted(f), task = pending(f), writes = f.storage.writes.length;
    if (loss === 'account') loseAuthority(f); if (loss === 'flag') f.game.v2.search = '?v2=0'; if (loss === 'dispose') world.dispose();
    f.h.frame(); assert.equal(mounted(f), null);
    for (const step of task.task.steps) {
      f.setTime(task.startedAt + Math.ceil(step.targetAtMs));
      root.dispatchEvent({ type: 'keydown', code: 'Enter', repeat: false });
      root.dispatchEvent({ type: 'keydown', code: 'KeyT', repeat: false });
      root.dispatchEvent({ type: 'keyup', code: 'KeyT' });
      root.dispatchEvent({ type: 'keydown', code: 'Space', repeat: false });
    }
    assert.equal(f.storage.writes.length, writes); assert.deepEqual(list(f.store, 'A'), []);
    assert.ok([...root.listeners.values()].every(set => set.size === 0)); world.dispose(); f.dispose();
  }
});

// A real I1 port handles the normal HTTP wire shape. The fixture endpoint uses
// the real solo producer for its result; it is not NYEc/server end-to-end proof.
async function onlineFixture() {
  const f = await session(), authorityStore = createLocalSoloStore({ storage: null });
  const authority = createSoloStreetHelp({ store: authorityStore, accountId: 'A', current: () => true, data, now: f.now,
    position: () => f.game.pState.pos, weather: () => false });
  f.game.net.cfg = { v2: true }; f.game.net.online = true; f.game.net.economyAccountId = () => 'A';
  f.game.worldV2Ports.uiState = () => ({ minigame: f.game.ui.isAnyModalOpen(), dialogue: false });
  const wire = [], control = { missing: false, release: null, holdSubmit: false };
  const ports = createI1ClientPorts(f.game, { config: { http: 'http://127.0.0.1:1' },
    session: { account: { id: 'A' }, accessToken: async () => 'synthetic-test-session' },
    fetch: async (url, init) => {
      const path = new URL(url).pathname, body = JSON.parse(init.body); wire.push({ path, body, signal: init.signal });
      if (control.missing) return new Response('{"ok":false,"code":"not_found"}', { status: 404 });
      if (control.holdSubmit && path.endsWith('/submit')) await new Promise(resolve => { control.release = resolve; });
      const result = path.endsWith('/start') ? authority.start(body) : authority.submit(body);
      return new Response(JSON.stringify(result), { status: result.ok ? 200 : 409 });
    } });
  const ready = { enabled: true, solo: null, ports, current: ports.current };
  const world = await boot(f, { registry: { solo: () => assert.fail('online must not require an offline NPC adapter') }, whenV2Ready: async () => ready });
  return { ...f, world, authorityStore, wire, control, ports, authority,
    dispose() { world.dispose(); ports.dispose(); authority.dispose(); f.dispose(); } };
}

test('NX150 online borrows real ready.ports.request, sends exact intents/expected account and unwraps result.data', async t => {
  const f = await onlineFixture(); t.after(() => f.dispose()); assert.ok(action(f)); await action(f).run();
  assert.equal(f.wire.length, 1); assert.equal(f.wire[0].path, '/v1/street-help/start');
  assert.deepEqual(Object.keys(f.wire[0].body).sort(), ['occurrenceId', 'requestId']); assert.ok(f.wire[0].signal);
  const doc = f.authorityStore.get('v2.street_help:A'), task = doc.tasks[doc.occurrences[occurrenceAt(f.now()).id]];
  finish(f, task); await settle(() => list(f.authorityStore, 'A').length === 1); await settle(() => !mounted(f));
  assert.equal(f.wire[1].path, '/v1/street-help/submit'); assert.deepEqual(Object.keys(f.wire[1].body).sort(), ['events', 'helpId', 'requestId']);
  assert.equal(f.fetches.length, 3); assert.equal(f.store.get('v2.street_help:A'), undefined, 'online never records success in the client solo document');
});

test('NX150 absent NYEc route is visibly unavailable and never falls back to solo', async t => {
  const f = await onlineFixture(); t.after(() => f.dispose()); f.control.missing = true; await action(f).run();
  assert.match(mounted(f).textContent, /tạm thời chưa dùng được/); assert.equal(mounted(f).querySelector('[data-service-job="sua_xe"]'), null);
  assert.deepEqual(list(f.authorityStore, 'A'), []); assert.equal(f.store.get('v2.street_help:A'), undefined);
});

test('NX150 late online submit result after mode switch is ignored and removes every UI callback', async t => {
  const f = await onlineFixture(); t.after(() => f.dispose()); await action(f).run(); f.control.holdSubmit = true;
  const doc = f.authorityStore.get('v2.street_help:A'), task = doc.tasks[doc.occurrences[occurrenceAt(f.now()).id]];
  finish(f, task); await settle(() => f.control.release); const root = mounted(f), messages = f.messages.length;
  f.game.net.online = false; f.h.frame(); assert.equal(mounted(f), null); assert.ok(f.wire.at(-1).signal.aborted);
  f.control.release(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.messages.length, messages); assert.equal(f.modals.size, 0); assert.equal(f.h.frames.size, 0); assert.equal(f.h.providers.size, 0);
  assert.ok([...root.listeners.values()].every(set => set.size === 0)); assert.equal(f.store.get('v2.street_help:A'), undefined);
});

test('NX150 flag off before UI install touches no DOM, readiness, fetch, identity or hooks', () => {
  const effects = () => assert.fail('disabled UI side effect');
  const result = startStreetHelpUI({ v2: { search: '?v2=0' }, net: { hudIdentity: effects } }, { ctx: {}, hooks: { on: effects },
    document: new Proxy({}, { get: effects }), whenV2Ready: effects, fetch: effects }); result.dispose();
});

test('NX150 UI reports successful help as session-only after a storage write failure', async t => {
  const f = await session(); t.after(() => f.dispose()); const world = await boot(f); t.after(() => world.dispose());
  await action(f).run(); f.storage.fail = true; finish(f);
  await settle(() => list(f.store, 'A').length === 1); await settle(() => !mounted(f));
  assert.equal(f.store.status().persistent, false); assert.ok(f.messages.some(message => /chỉ lưu tạm trong phiên này/.test(message)));
});

test('NX150 declared server help rejects invalid non-null accounts before installing prompts or resolving readiness', () => {
  for (const accountId of ['', 7, ' ', 'A/B']) {
    const effects = () => assert.fail('unbound online UI side effect');
    const handle = startStreetHelpUI({ v2: { search: '?v2=1' }, net: { cfg: { v2: true }, online: true, economyAccountId: () => accountId } },
      { ctx: { prompt: {} }, hooks: { on: effects }, document: new Proxy({}, { get: effects }), whenV2Ready: effects });
    handle.dispose();
  }
});

for (const phase of ['readiness', 'mechanic']) test('NX150 another modal taking over during ' + phase + ' cancels help without stealing focus or writing success', async t => {
  const f = await session(); t.after(() => f.dispose()); let release;
  const world = await boot(f, phase === 'readiness' ? { whenV2Ready: () => new Promise(resolve => { release = resolve; }) } : {});
  t.after(() => world.dispose()); const opening = action(f).run();
  if (phase === 'mechanic') await opening;
  const writes = f.storage.writes.length, focus = f.doc.createElement('button'); f.doc.body.append(focus);
  let otherOpen = true;
  const off = f.game.ui.registerModal({ blocking: true, isOpen: () => otherOpen, close: () => { otherOpen = false; } }); t.after(off);
  focus.focus(); f.h.frame();
  assert.equal(Boolean(mounted(f)), false, 'an external modal must cancel the pending/mounted help UI');
  assert.equal(f.doc.activeElement, focus); assert.equal(f.storage.writes.length, writes); assert.deepEqual(list(f.store, 'A'), []);
  if (phase === 'readiness') { release(f.ready); await opening; assert.equal(f.fetches.length, 0); }
  otherOpen = false; f.h.frame(); assert.ok(action(f), 'closing the other modal permits a fresh bound help action');
});

test('NX150 a standalone aria-modal dialog cancels help and blocks new prompts', async t => {
  const f = await session(); t.after(() => f.dispose()); const world = await boot(f); t.after(() => world.dispose());
  await action(f).run();
  const dialog = f.doc.createElement('section'); dialog.setAttribute('aria-modal', 'true'); f.doc.body.append(dialog); t.after(() => dialog.remove());
  f.h.frame(); assert.equal(Boolean(mounted(f)), false); assert.equal(action(f), undefined); assert.deepEqual(list(f.store, 'A'), []);
  dialog.remove(); f.h.frame(); assert.ok(action(f));
});

for (const flag of ['hobby-active', 'kite-active']) test('NX150 respects the existing ' + flag + ' lifetime before and during help', async t => {
  const f = await session(); t.after(() => f.dispose()); f.doc.body.classList.add(flag);
  const world = await boot(f); t.after(() => world.dispose()); assert.equal(action(f), undefined);
  assert.equal(f.fetches.length, 0); assert.equal(f.store.get('v2.street_help:A'), undefined);
  f.doc.body.classList.remove(flag); f.h.frame(); await action(f).run();
  f.doc.body.classList.add(flag); f.h.frame(); assert.equal(Boolean(mounted(f)), false); assert.equal(action(f), undefined);
  assert.deepEqual(list(f.store, 'A'), []);
});

for (const accountId of ['solo', 'A']) test('NX150 UI ' + accountId + ': no re-offer after success, and none after an expired reservation', async t => {
  const f = await session({ accountId }); t.after(() => f.dispose());
  const world = await boot(f); t.after(() => world.dispose());
  await action(f).run(); finish(f, pending(f, accountId), 'keyboard');
  await settle(() => list(f.store, accountId).length === 1); await settle(() => !mounted(f));
  f.h.frame(); assert.equal(action(f), undefined, 'succeeded occurrence is not offered again');
});

test('NX150 UI: reservation older than its window is closed once and never re-offered', async t => {
  const f = await session(); t.after(() => f.dispose());
  const world = await boot(f); t.after(() => world.dispose());
  await action(f).run(); const task = pending(f); cancelled(f); assert.equal(mounted(f), null);
  f.setTime(task.startedAt + task.task.maxDurationMs + 1000); f.h.frame();
  if (action(f)) { await action(f).run(); assert.equal(mounted(f), null, 'expired replay never mounts'); f.h.frame(); }
  assert.equal(action(f), undefined);
});

// Meaning table: legacy identity follows HUD; enabled help follows the device.
test('NX150 v2=0 HUD lease loss is terminal while enabled-device identity remains A', async () => {
  const { createSoloNpcIdentity } = await import('../../js/v2/solo/npc_identity.js');
  for (const enabled of [false, true]) {
    let id = 'A'; const game = { v2: { search: enabled ? '?v2=1' : '?v2=0' }, net: { online: false, hudIdentity: () => ({ playerId: id }) } };
    const lease = createSoloNpcIdentity(game); id = 'B'; assert.equal(lease.current(), enabled); id = 'A'; assert.equal(lease.current(), enabled);
  }
});

for (const phase of ['readiness', 'content', 'snapshot', 'active']) test('NX150 enabled-device HUD continuity during ' + phase, async t => {
  const f = await session(); t.after(() => f.dispose()); let release; const signals = [];
  const contentGate = new Promise(resolve => { if (phase === 'content') release = resolve; });
  const extra = phase === 'readiness' ? { whenV2Ready: () => new Promise(resolve => { release = resolve; }) } :
    phase === 'content' ? { fetch: async (url, options) => { signals.push(options.signal); await contentGate; return f.uiOptions.fetch(url, options); } } : {};
  const world = await boot(f, extra); t.after(() => world.dispose());
  if (phase === 'snapshot') { const snapshot = f.game.npc80.snapshot; f.game.npc80.snapshot = () => { f.setAccount('B'); return snapshot(); }; }
  const opening = action(f).run();
  if (phase === 'content') await settle(() => signals.length);
  if (phase === 'active') await opening;
  const root = mounted(f); f.setAccount('B'); f.h.frame(); assert.equal(mounted(f), root); assert.equal(f.integrated.current(), true);
  if (phase === 'readiness') release(f.ready);
  if (phase === 'content') { assert.ok(signals.every(signal => !signal.aborted)); release(); }
  await opening; assert.equal(mounted(f), root); assert.equal(f.registry.solo('npc').accountId, 'A');
  f.setAccount('A'); f.h.frame(); finish(f, pending(f), 'keyboard');
  await settle(() => list(f.store, 'A').length === 1); await settle(() => !mounted(f));
  assert.equal(f.store.get('v2.street_help:B'), undefined); const receipt = f.store.get('v2.street_help:A');
  f.h.frame(); assert.equal(action(f), undefined); assert.deepEqual(f.store.get('v2.street_help:A'), receipt);
});
