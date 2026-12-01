import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createI1Solo } from '../../js/v2/integration/solo.js';
import { createI1Content } from '../../js/v2/integration/ports.js';
import { createV2Registry, init as initDefaultRegistry } from '../../js/v2/registry.js';
import { createSoloOrigin } from '../../js/v2/solo/origin.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createSoloWallet } from '../../js/v2/solo/wallet.js';
import { createQuest3Solo } from '../../js/quest3_solo.js';
import { convertTasks } from '../../js/shared/v2/story/convert.js';
import { vnDay } from '../../js/shared/v2/clock.js';

const read = path => JSON.parse(fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const content = await createI1Content({ fetch: async url => new Response(fs.readFileSync(new URL(url))) }).preflight();
const tables = { ...content.tables, npc_index: content.npc.index,
  origins: read('content/v2/origin/origins.json'), chapters: [], sides: [] };
const favour = convertTasks(read('content/v2/tasks/viec_pho_K3.json'), tables).quests.find(q => q.id === 'v2vp.vp_k3_01');
const giver = 'npc.n21_chi_yen', epoch = Date.UTC(2026, 10, 11, 3);
const settle = () => new Promise(resolve => queueMicrotask(resolve));
const points = (store, accountId) => store.get('npc80:' + accountId)?.state.npcs[giver]?.points ?? 0;

function disk() {
  const data = new Map();
  return { data, reads: [], writes: [],
    getItem(key) { this.reads.push(key); return data.get(key) ?? null; },
    setItem(key, value) { this.writes.push(key); data.set(key, value); },
  };
}

async function session({ storage = disk(), accountId = 'A', game, registry, npcFacts, storyContext, search = '?v2=0', ...options } = {}) {
  let account = accountId;
  registry ??= createV2Registry().init({ v2: { buildFlag: true } });
  game ??= { v2: { search }, pState: { pos: { x: 0, z: 0 } }, net: { online: false, hudIdentity: () => ({ playerId: account }) } };
  const now = () => epoch, solo = createQuest3Solo({ storage, now });
  const origin = createSoloOrigin({ getState: () => solo.state, save: solo.save, tables, now, registry, npcFacts, storyContext });
  solo.useV2(origin);
  const calls = { snapshots: 0, refreshes: 0, subscriptions: 0 };
  game.v2Origin = origin;
  game.npc80 = {
    snapshot() { calls.snapshots++; return { status: 'ready', records: content.npc.records }; },
    subscribe() { calls.subscriptions++; return () => { calls.subscriptions--; }; },
    refresh() { calls.refreshes++; origin.state(); },
  };
  const integrated = await createI1Solo({ game, registry, tables, storage, now, eventTarget: new EventTarget(), ...options });
  return { storage, game, registry, solo, origin, integrated, calls,
    setAccount(value) { account = value; },
    done(extra = {}) {
      const cycle = vnDay(epoch), key = `${favour.id}:${cycle}`;
      const row = { questId: favour.id, version: favour.version, cycle, status: 'done', stepId: null,
        counters: {}, eventIds: [], choices: { definition: structuredClone(favour) }, updatedAt: epoch, claimedAt: null, ...extra };
      assert.equal(solo.save({ ...solo.state, quests: { ...solo.state.quests, [key]: row } }).ok, true);
      return key;
    },
  };
}

test('NX148 cached A durable favour belongs to npc80:A and leaves npc80:solo untouched', async t => {
  const f = await session();
  t.after(() => f.integrated.dispose());
  assert.equal(f.integrated.store.status().persistent, true, 'real persistent G20 store');
  assert.equal(f.origin.choose('sinh_vien').ok, true);
  f.done(); await settle();
  assert.equal(f.solo.claimQuest(favour).ok, true);
  const paidSave = f.solo.exportSave(), wallet = f.integrated.store.get('v2.wallet');
  assert.equal(points(f.integrated.store, 'A'), 0, 'relationship waits for the durable claim microtask');
  await settle();
  assert.equal(points(f.integrated.store, 'A'), 10, 'cached A must receive its durable favour +10');
  assert.equal(f.integrated.store.get('npc80:solo'), undefined, 'no fallback account grant');
  assert.equal(f.solo.exportSave(), paidSave);
  assert.deepEqual(f.integrated.store.get('v2.wallet'), wallet);
  f.origin.state(); f.origin.tick(); await settle();
  assert.equal(points(f.integrated.store, 'A'), 10, 'the original favour is granted once');
});

test('NX148 fresh offline constructors retain solo and expose the exact shared store through frozen facade copies', async t => {
  const base = createV2Registry().init({ v2: { buildFlag: true } }), published = new Map();
  const registry = { ...base, registerSolo(name, adapter) { published.set(name, adapter); return base.registerSolo(name, adapter); } };
  const f = await session({ registry, game: { net: null, pState: { pos: { x: 0, z: 0 } } } });
  t.after(() => f.integrated.dispose());
  const npc = registry.solo('npc');
  assert.equal(npc.accountId, 'solo'); assert.equal(npc.current(), true);
  assert.ok(Object.isFrozen(npc)); assert.notEqual(npc, published.get('npc'));
  assert.equal(f.integrated.adapters.npc, npc);
  for (const adapter of Object.values(f.integrated.adapters)) assert.equal(adapter.store, f.integrated.store);
  assert.throws(() => { npc.accountId = 'B'; }, TypeError);
  assert.equal(f.origin.choose('sinh_vien').ok, true);
  f.done(); await settle(); assert.equal(f.solo.claimQuest(favour).ok, true);
  const paid = f.solo.exportSave(); await settle();
  assert.equal(points(f.integrated.store, 'solo'), 10);
  assert.equal(f.integrated.store.get('npc80:A'), undefined);
  assert.equal(f.solo.exportSave(), paid);
});

test('NX148 same-account restart on the same game/store drains the original favour once and retains wallet/XP', async t => {
  const first = await session();
  first.origin.choose('sinh_vien'); first.done(); await settle();
  assert.equal(first.solo.claimQuest(favour).ok, true); await settle();
  const receipt = first.integrated.store.get('npc80:A'), save = first.solo.exportSave();
  first.integrated.dispose();
  const registry = createV2Registry().init({ v2: { buildFlag: true } });
  assert.equal(registry.registerSolo('wallet', first.integrated.adapters.wallet), true);
  const next = await session({ game: first.game, storage: first.storage, registry });
  t.after(() => next.integrated.dispose());
  assert.notEqual(next.integrated, first.integrated);
  assert.equal(next.integrated.store, first.integrated.store, 'replacement borrows the existing G20 store');
  assert.equal(next.integrated.wallet, first.integrated.wallet, 'there is no account wallet partition');
  assert.equal(next.registry.solo('npc').accountId, 'A');
  assert.equal(first.registry.solo('npc').current(), false);
  await settle(); next.origin.state(); next.origin.tick(); await settle();
  assert.deepEqual(next.integrated.store.get('npc80:A'), receipt);
  assert.equal(next.solo.exportSave(), save, 'no second payout or XP on restart');
  assert.equal(next.solo.claimQuest(favour).ok, false);
});

test('NX148 A to B during a queued claim cancels A and a replacement drains only its own durable facts', async t => {
  const first = await session(); t.after(() => first.integrated.dispose());
  first.origin.choose('sinh_vien'); first.done({ accountId: 'A' }); await settle();
  assert.equal(first.solo.claimQuest(favour).ok, true);
  const paid = first.solo.exportSave(), writes = first.storage.writes.length;
  first.setAccount('B');
  await settle();
  assert.equal(first.storage.writes.length, writes, 'account loss neither closes needs into storage nor grants a queued fact');
  assert.equal(points(first.integrated.store, 'A'), 0); assert.equal(points(first.integrated.store, 'B'), 0);
  assert.equal(first.registry.solo('npc').accountId, 'A', 'A never becomes a B adapter');
  assert.equal(first.registry.solo('npc').current(), false);
  assert.equal(Object.hasOwn(first.game, 'shop4Geometry'), false, 'owned geometry is released');
  const registry = createV2Registry().init({ v2: { buildFlag: true } });
  registry.registerSolo('wallet', first.integrated.adapters.wallet);
  const next = await session({ game: first.game, storage: first.storage, registry });
  t.after(() => next.integrated.dispose());
  await settle();
  assert.equal(next.registry.solo('npc').accountId, 'B');
  assert.equal(next.integrated.store, first.integrated.store);
  assert.equal(points(next.integrated.store, 'B'), 0, 'B does not consume the A-bound durable row');
  assert.equal(next.solo.exportSave(), paid);
  const cycle = '2026-11-10', key = `${favour.id}:${cycle}`;
  const row = { questId: favour.id, version: favour.version, cycle, accountId: 'B', status: 'claimed',
    choices: { definition: structuredClone(favour) } };
  assert.equal(next.solo.save({ ...next.solo.state, quests: { ...next.solo.state.quests, [key]: row } }).ok, true);
  const before = next.solo.exportSave(), wallet = next.integrated.store.get('v2.wallet');
  next.origin.state();
  assert.equal(points(next.integrated.store, 'B'), 10);
  assert.equal(next.integrated.store.get('npc80:A'), undefined);
  assert.equal(next.integrated.store.get('npc80:solo'), undefined);
  assert.equal(next.solo.exportSave(), before); assert.deepEqual(next.integrated.store.get('v2.wallet'), wallet);
  const after = next.storage.writes.length;
  first.origin.state(); first.origin.tick(); first.registry.solo('npc').refresh();
  assert.equal(next.storage.writes.length, after, 'stale origin/NPC callbacks cannot consume A or rewrite B');
});

for (const loss of ['online', 'flag', 'abort', 'dispose', 'outer owner']) {
  test('NX148 queued durable claim is cancelled after ' + loss + ' loss', async t => {
    const controller = new AbortController(); let owner = true;
    const f = await session({ signal: controller.signal, current: () => owner }); if (loss === 'online') f.game.v2 = { search: '?v2=0' };
    t.after(() => f.integrated.dispose());
    f.origin.choose('sinh_vien'); f.done(); await settle();
    assert.equal(f.solo.claimQuest(favour).ok, true);
    const save = f.solo.exportSave();
    if (loss === 'online') f.game.net.online = true;
    if (loss === 'flag') f.registry.init({ v2: { search: '?v2=0', buildFlag: false } });
    if (loss === 'abort') controller.abort();
    if (loss === 'dispose') f.integrated.dispose();
    if (loss === 'outer owner') owner = false;
    assert.equal(f.integrated.current(), false);
    const reads = f.storage.reads.length, writes = f.storage.writes.length;
    await settle(); f.origin.state(); f.origin.tick();
    const npc = f.registry.solo('npc');
    assert.equal(npc.state(), null); npc.refresh(); npc.subscribe(() => assert.fail('dead subscription'))();
    assert.equal(f.storage.reads.length, reads, 'pending/stale drains perform no storage reads');
    assert.equal(f.storage.writes.length, writes, 'pending/stale drains perform no storage writes');
    assert.equal(f.solo.exportSave(), save);
    assert.equal(f.integrated.store.get('npc80:A'), undefined);
    assert.equal(f.integrated.store.get('npc80:solo'), undefined);
    f.game.net.online = false; f.registry.init({ v2: { buildFlag: true } }); owner = true;
    assert.equal(npc.current(), false, 'a cancelled instance stays dead after the external condition returns');
  });
}

test('NX148 NPC facade state, refresh and previously subscribed callbacks stop at account loss', async t => {
  const f = await session(); t.after(() => f.integrated.dispose());
  let delivery, notifications = 0, released = 0;
  f.game.npc80.subscribe = callback => { delivery = callback; return () => { released++; }; };
  const npc = f.registry.solo('npc'), unsubscribe = npc.subscribe(() => { notifications++; });
  delivery({ status: 'ready' }); assert.equal(notifications, 1);
  assert.equal(npc.state().status, 'ready'); npc.refresh();
  const before = { ...f.calls }, writes = f.storage.writes.length;
  f.setAccount('B'); delivery({ status: 'ready' });
  assert.equal(notifications, 1); assert.equal(npc.state(), null); npc.refresh();
  assert.deepEqual(f.calls, before);
  assert.equal(f.storage.writes.length, writes);
  assert.equal(npc.accountId, 'A'); unsubscribe(); assert.equal(released, 1);
  f.setAccount('A'); assert.equal(npc.current(), false);
});

test('NX148 cached async startup cannot publish after online transition; the same game can build a replacement', async t => {
  const storage = disk(), registry = createV2Registry().init({ v2: { buildFlag: true } });
  const game = { v2: { search: '?v2=0' }, net: { online: false, hudIdentity: () => ({ playerId: 'A' }) }, pState: { pos: { x: 0, z: 0 } } };
  const options = { game, registry, tables, storage, now: () => epoch, eventTarget: new EventTarget() };
  const pending = createI1Solo(options), cached = createI1Solo(options);
  assert.equal(pending, cached);
  game.net.online = true;
  await assert.rejects(pending, /i1_solo_session_unavailable/);
  await assert.rejects(cached, /i1_solo_session_unavailable/);
  assert.deepEqual(registry.features(), []);
  assert.equal(storage.reads.length, 0); assert.equal(storage.writes.length, 0);
  assert.equal(Object.hasOwn(game, 'shop4Geometry'), false);
  game.net.online = false;
  const replacement = await createI1Solo(options); t.after(() => replacement.dispose());
  assert.equal(replacement.current(), true); assert.equal(registry.solo('npc').accountId, 'A');
  assert.equal(await createI1Solo(options), replacement);
});

for (const loss of ['account', 'flag', 'abort', 'outer owner']) {
  test('NX148 cached startup rejects ' + loss + ' loss before adapter/storage publication', async t => {
    const storage = disk(), registry = createV2Registry().init({ v2: { buildFlag: true } });
    let account = 'A', owner = true;
    const controller = new AbortController();
    const game = { v2: { search: '?v2=0' }, net: { online: false, hudIdentity: () => ({ playerId: account }) }, pState: { pos: { x: 0, z: 0 } } };
    const options = { game, registry, tables, storage, now: () => epoch, eventTarget: new EventTarget(),
      signal: controller.signal, current: () => owner };
    const pending = createI1Solo(options); assert.equal(createI1Solo(options), pending);
    if (loss === 'account') account = 'B';
    if (loss === 'flag') registry.init({ v2: { search: '?v2=0', buildFlag: false } });
    if (loss === 'abort') controller.abort();
    if (loss === 'outer owner') owner = false;
    await assert.rejects(pending, /i1_solo_session_unavailable/);
    assert.equal(storage.reads.length, 0); assert.equal(storage.writes.length, 0);
    assert.deepEqual(registry.features(), []);
    assert.equal(Object.hasOwn(game, 'shop4Geometry'), false);
    registry.init({ v2: { buildFlag: true } }); owner = true;
    const replacement = await createI1Solo({ ...options, signal: undefined });
    t.after(() => replacement.dispose());
    assert.equal(replacement.current(), true); assert.equal(registry.solo('npc').accountId, account);
  });
}

test('NX148 flag-off and online entry do no identity/storage/content IO; malformed IDs fail before setup', async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = () => assert.fail('no content fetch');
  try {
    const storage = { getItem: () => assert.fail('no storage reads'), setItem: () => assert.fail('no storage writes') };
    const game = { v2: { search: '?v2=0' }, net: { online: false, hudIdentity: () => assert.fail('flag-off identity read') } };
    const registry = createV2Registry().init({ v2: { search: '?v2=0', buildFlag: false } });
    assert.equal((await createI1Solo({ game, registry, storage })).enabled, false);
    registry.init({ v2: { buildFlag: true } }); game.net.online = true;
    assert.equal((await createI1Solo({ game, registry, storage })).enabled, false);
    game.net.online = false;
    for (const playerId of ['', ' ', 'A/B', 4, {}, false]) {
      game.net.hudIdentity = () => ({ playerId });
      await assert.rejects(createI1Solo({ game, registry, storage, tables }), /i1_solo_session_unavailable/);
      assert.deepEqual(registry.features(), []);
    }
  } finally { globalThis.fetch = oldFetch; }
});

function legacySession({ accountId, npcFacts, storyContext, defaultRegistry = false } = {}) {
  const storage = disk(), store = createLocalSoloStore({ storage }), now = () => epoch;
  const wallet = createSoloWallet({ store, tables, now }), solo = createQuest3Solo({ storage, now });
  const adapters = new Map([['wallet', { store, wallet }]]), flags = { enabled: true };
  let registry;
  if (defaultRegistry) {
    // Exercise the production singleton default without starting the world.
    registry = null;
  } else registry = { enabled: () => flags.enabled, solo: name => adapters.get(name) ?? null };
  const origin = createSoloOrigin({ getState: () => solo.state, save: solo.save, tables, now,
    ...(registry ? { registry } : {}), npcFacts, storyContext });
  adapters.set('origin', { store, current: () => true, state: () => origin.state() });
  const npc = { store, current: () => true, state: () => ({ status: 'ready', records: content.npc.records }) };
  if (accountId !== undefined) npc.accountId = accountId;
  adapters.set('npc', npc); solo.useV2(origin);
  const cycle = vnDay(epoch);
  solo.save({ ...solo.state, quests: { [`${favour.id}:${cycle}`]: { questId: favour.id, version: favour.version,
    cycle, status: 'claimed', choices: { definition: favour } } } });
  return { storage, store, solo, origin, adapters, flags, npc };
}

test('NX148 adapters with no own accountId retain the legacy solo default without editing NX98 fixtures', async () => {
  const f = legacySession();
  assert.equal(Object.hasOwn(f.npc, 'accountId'), false);
  const save = f.solo.exportSave(); await settle();
  assert.equal(points(f.store, 'solo'), 10); assert.equal(f.store.get('npc80:A'), undefined);
  assert.equal(f.solo.exportSave(), save);
});

test('NX148 origin default registry constructor borrows the current NPC facade account and store', async () => {
  const registry = initDefaultRegistry({ v2: { search: '?v2=1' } });
  try {
    const f = legacySession({ accountId: 'A', defaultRegistry: true });
    for (const [name, adapter] of f.adapters) assert.equal(registry.registerSolo(name, adapter), true);
    await settle(); f.origin.state();
    assert.equal(points(f.store, 'A'), 10); assert.equal(f.store.get('npc80:solo'), undefined);
    assert.equal(registry.solo('npc').store, f.store);
  } finally { initDefaultRegistry({ v2: { search: '?v2=0' } }); }
});

test('NX148 explicit account facts require every store/account/current lease to agree, including after snapshot callbacks', async () => {
  const facts = { accountId: 'A', records: content.npc.records, current: () => true };
  let host;
  const f = legacySession({ accountId: 'A', npcFacts: facts, storyContext: () => ({ ...host }) });
  host = { store: f.store, accountId: 'A', current: () => true };
  const saved = f.solo.exportSave();
  for (const target of [f.adapters.get('wallet'), f.adapters.get('origin'), f.npc, host, facts]) {
    const before = f.storage.writes.length;
    target.accountId = 'B'; f.origin.state();
    assert.equal(f.storage.writes.length, before); target.accountId = 'A';
    const current = target.current;
    target.current = () => false; f.origin.state();
    assert.equal(f.storage.writes.length, before);
    if (current) target.current = current; else delete target.current;
  }
  const other = createLocalSoloStore({ storage: disk() });
  for (const target of [f.npc, host, facts]) {
    const prior = target.store, writes = f.storage.writes.length;
    target.store = other; f.origin.state(); assert.equal(f.storage.writes.length, writes);
    if (prior) target.store = prior; else delete target.store;
  }
  facts.store = undefined;
  f.origin.state(); assert.equal(points(f.store, 'A'), 0, 'an explicitly missing facts store is a mismatched lease');
  delete facts.store;
  const snapshot = f.npc.state;
  f.npc.state = () => { host.current = () => false; return snapshot(); };
  f.origin.state(); assert.equal(points(f.store, 'A'), 0, 'context lease rechecked immediately before drain');
  host.current = () => true;
  f.npc.state = () => { facts.current = () => false; return snapshot(); };
  f.origin.state(); assert.equal(points(f.store, 'A'), 0, 'explicit facts lease rechecked immediately before drain');
  facts.current = () => true; f.npc.state = snapshot;
  f.origin.state(); await settle();
  assert.equal(points(f.store, 'A'), 10); assert.equal(f.store.get('npc80:solo'), undefined);
  assert.equal(f.solo.exportSave(), saved);
});

test('NX148 a changed store current lease during NPC snapshot cannot commit a pending fact', async () => {
  const f = legacySession({ accountId: 'A' });
  let current = true;
  const store = { get: f.store.get, set: f.store.set, tx: fn => f.store.tx(() => fn(store)), current: () => current };
  for (const adapter of f.adapters.values()) adapter.store = store;
  const snapshot = f.npc.state;
  f.npc.state = () => { current = false; return snapshot(); };
  const writes = f.storage.writes.length;
  f.origin.state(); await settle();
  assert.equal(f.storage.writes.length, writes); assert.equal(f.store.get('npc80:A'), undefined);
  current = true; f.npc.state = snapshot; f.origin.state();
  assert.equal(points(f.store, 'A'), 10);
});

test('NX148 origin defaults use only an own adapter accountId and fail closed for invalid captured IDs', async () => {
  for (const accountId of ['', null, 4, 'B']) {
    const f = legacySession({ accountId, npcFacts: { accountId: 'A', records: content.npc.records } });
    await settle(); f.origin.state();
    assert.equal(f.store.get('npc80:A'), undefined); assert.equal(f.store.get('npc80:solo'), undefined);
  }
  const f = legacySession(); Object.setPrototypeOf(f.npc, { accountId: 'B' });
  await settle(); f.origin.state();
  assert.equal(f.store.get('npc80:B'), undefined, 'an inherited account is never selected');
  assert.equal(f.store.get('npc80:solo'), undefined, 'a conflicting inherited lease fails closed');
});

// Each legacy HUD-loss phase keeps its rejection assertions above; enabled
// device sessions exercise the corresponding phase without losing ownership.
test('NX148 enabled-device queued claim under A survives HUD B and grants exactly once', async t => {
  const f = await session({ search: '?v2=1' }); t.after(() => f.integrated.dispose());
  f.origin.choose('sinh_vien'); f.done({ accountId: 'A' }); await settle();
  assert.equal(f.solo.claimQuest(favour).ok, true); f.setAccount('B'); await settle();
  assert.equal(f.integrated.current(), true); assert.equal(f.registry.solo('npc').accountId, 'A');
  assert.equal(points(f.integrated.store, 'A'), 10); assert.equal(points(f.integrated.store, 'B'), 0);
  const receipt = f.integrated.store.get('npc80:A'); f.setAccount('A'); f.origin.state(); f.origin.tick(); await settle();
  assert.deepEqual(f.integrated.store.get('npc80:A'), receipt);
});

test('NX148 enabled-device captured NPC callbacks continue across HUD changes and stop on authority loss', async t => {
  const f = await session({ search: '?v2=1' }); t.after(() => f.integrated.dispose()); let delivery, notifications = 0;
  f.game.npc80.subscribe = fn => { delivery = fn; return () => {}; };
  const npc = f.registry.solo('npc'); const off = npc.subscribe(() => notifications++); t.after(off);
  f.setAccount('B'); delivery({ status: 'ready' }); assert.equal(notifications, 1); assert.equal(npc.current(), true); npc.refresh();
  f.game.net.cfg = { v2: true }; f.game.net.economyAccountId = () => 'server-B'; f.game.net.online = true;
  delivery({ status: 'late' }); assert.equal(notifications, 1); assert.equal(npc.current(), false);
  f.game.net.online = false; assert.equal(npc.current(), false);
});

test('NX148 enabled-device pending startup keeps first A before adapter publication', async t => {
  const storage = disk(), registry = createV2Registry().init({ v2: { search: '?v2=1' } }); let account = 'A';
  const game = { v2: { search: '?v2=1' }, net: { online: false, hudIdentity: () => ({ playerId: account }) }, pState: { pos: { x: 0, z: 0 } } };
  const pending = createI1Solo({ game, registry, tables, storage, now: () => epoch, eventTarget: new EventTarget() }); account = 'B';
  const ready = await pending; t.after(() => ready.dispose()); assert.equal(ready.current(), true); assert.equal(registry.solo('npc').accountId, 'A');
});
