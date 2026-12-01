import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createQuest3Solo, SOLO_SAVE_KEY } from '../../js/quest3_solo.js';
import { createSoloOrigin } from '../../js/v2/solo/origin.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createSoloWallet } from '../../js/v2/solo/wallet.js';
import { createNpcSolo } from '../../js/v2/solo/npc.js';
import { convertTasks } from '../../js/shared/v2/story/convert.js';
import { vnDay } from '../../js/shared/v2/clock.js';
import { content as npcContent } from './fixtures/g12_content.mjs';

const read = path => JSON.parse(fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const tables = Object.fromEntries(['economy', 'jobs', 'ranks', 'npc_index'].map(name => [name, read(`content/v2/${name}.json`)]));
Object.assign(tables, { origins: read('content/v2/origin/origins.json'), chapters: [], sides: [] });
// Same shipped quest, clock, daily cycle and pay identity as the NX90 online twin.
// Convert locally: this fixture has no runtime dependency on the online package.
const shipped = convertTasks(read('content/v2/tasks/viec_pho_K3.json'), tables).quests;
const favour = shipped.find(q => q.id === 'v2vp.vp_k3_01');
const giver = 'npc.n21_chi_yen';
const epoch = Date.UTC(2026, 10, 11, 3);
const npcData = npcContent();
const settle = () => new Promise(resolve => queueMicrotask(resolve));
const points = npc => npc.state().state.npcs[giver]?.points ?? 0;
const completionId = cycle => `${favour.id}:${cycle}:pay`;

function disk() {
  const data = new Map();
  return { data, writes: [], deny: false,
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) { this.beforeWrite?.(key, value); if (this.deny) throw Error('quota'); this.writes.push(key); data.set(key, value); },
  };
}

function session({ storage = disk(), at = epoch, decorateStore = store => store, npcFacts, storyContext } = {}) {
  const now = () => at;
  const store = decorateStore(createLocalSoloStore({ storage }));
  const wallet = createSoloWallet({ store, tables, now });
  const solo = createQuest3Solo({ storage, now });
  const npc = createNpcSolo({ ...npcData, store, now });
  const adapters = new Map([['wallet', { store, wallet }]]);
  const flags = { enabled: true, current: true, status: 'ready', refreshes: 0 };
  const registry = { enabled: () => flags.enabled, solo: name => adapters.get(name) ?? null };
  const origin = createSoloOrigin({ getState: () => solo.state, save: solo.save, tables, now, registry, npcFacts, storyContext });
  adapters.set('origin', { store, current: () => flags.current, state: () => origin.state() });
  adapters.set('npc', { store, current: () => flags.current,
    state: () => ({ status: flags.status, records: npcData.records }), refresh: () => { flags.refreshes++; } });
  solo.useV2(origin);
  return { storage, store, wallet, solo, npc, origin, adapters, flags, now,
    setTime(value) { at = value; },
    done(q = favour) {
      const cycle = vnDay(at), key = `${q.id}:${cycle}`;
      const row = { questId: q.id, version: q.version, cycle, status: 'done', stepId: null,
        counters: {}, eventIds: [], choices: { definition: structuredClone(q) }, updatedAt: at, claimedAt: null };
      assert.equal(solo.save({ ...solo.state, quests: { ...solo.state.quests, [key]: row } }).ok, true);
      return { cycle, key, row };
    },
  };
}

test('NX98 real solo street claim durably grants its giver +10 once across both save reloads', async () => {
  assert.equal(favour.v2.pay.giver, 'n21_chi_yen');
  assert.equal(favour.v2.pay.rel, 10);
  const f = session();
  assert.equal(Object.isFrozen(f.solo), true);
  assert.equal(f.origin.choose('sinh_vien').ok, true);
  const { key, cycle } = f.done();
  await settle();
  assert.equal(points(f.npc), 0, 'done but unclaimed is not relationship evidence');
  const before = f.solo.state.wallet, amount = f.origin.claimMoney(favour);
  let checkedBeforeCommit = false;
  f.storage.beforeWrite = name => {
    if (name !== SOLO_SAVE_KEY) return;
    checkedBeforeCommit = true;
    assert.equal(f.solo.getDurableState().quests[key].status, 'done');
    assert.equal(points(f.npc), 0, 'grant cannot precede the durable quest commit');
  };
  assert.equal(f.solo.claimQuest(favour).ok, true);
  f.storage.beforeWrite = undefined;
  assert.equal(checkedBeforeCommit, true);
  assert.equal(f.solo.getDurableState().quests[key].status, 'claimed');
  const afterClaim = f.solo.exportSave();
  assert.equal(points(f.npc), 0, 'grant waits for the scheduled drain after durable save');
  await settle();
  assert.equal(points(f.npc), 10, 'claimed street favour must durably grant its giver +10');
  assert.equal(f.solo.state.wallet, before + amount);
  assert.equal(f.solo.state.v2.earnings.length, 1);
  assert.equal(f.solo.exportSave(), afterClaim, 'drain never resaves quests or pays again');
  const envelope = f.store.get('npc80:solo');
  assert.deepEqual(envelope.receipts, {}, 'automatic completion has no request receipt');
  assert.equal(envelope.state.completions['quest3:' + completionId(cycle)], 'favour:' + giver);
  assert.equal(envelope.completionReceipts['quest3:' + completionId(cycle)].gained, 10);
  const reloaded = session({ storage: f.storage });
  await settle();
  reloaded.origin.state(); reloaded.origin.tick();
  assert.equal(reloaded.solo.claimQuest(favour).ok, false);
  await settle();
  assert.equal(points(reloaded.npc), 10);
  assert.deepEqual(reloaded.store.get('npc80:solo'), envelope);
  assert.equal(reloaded.solo.exportSave(), afterClaim);
  assert.ok(f.storage.data.has(SOLO_SAVE_KEY));
  assert.ok(f.storage.data.has(f.store.status().key));
});

function observedStore(raw) {
  const calls = { get: [], set: [], tx: 0 }, faults = { rollback: false };
  const store = { get(key) { calls.get.push(key); return raw.get(key); },
    set(key, value) { calls.set.push(key); return raw.set(key, value); },
    tx(fn) { calls.tx++; return raw.tx(() => { const result = fn(store); if (faults.rollback) throw Error('nx98_rollback'); return result; }); },
    status: () => raw.status(), calls, faults,
    reset() { calls.get.length = calls.set.length = calls.tx = 0; },
  };
  return store;
}
function saveClaim(f, { q = favour, cycle = vnDay(f.now()), status = 'claimed', choices, extra = {}, saveExtra = {} } = {}) {
  const row = { questId: q.id, version: q.version, cycle, status, stepId: null, counters: {}, eventIds: [],
    choices: { definition: structuredClone(q), ...choices }, claimedAt: f.now(), ...extra };
  const key = `${row.questId}:${row.cycle}`;
  assert.equal(f.solo.save({ ...f.solo.state, ...saveExtra, quests: { ...f.solo.state.quests, [key]: row } }).ok, true);
  return key;
}

test('NX98 two real claims coalesce into one microtask/transaction/refresh; next cycle gains once', async () => {
  const f = session({ decorateStore: observedStore });
  f.origin.choose('sinh_vien');
  await settle();
  const second = shipped.find(q => q.id !== favour.id && q.v2.pay.giver === favour.v2.pay.giver);
  assert.ok(second, 'shipped K3 has a second favour by the same giver');
  f.solo.save({ ...f.solo.state, jobs: { guide: { xp: 120, level: 2 } }, citizenXp: 25 });
  assert.equal(f.wallet.credit('nx98:seed', 12000).ok, true);
  f.done(); f.done(second);
  const jobsBefore = structuredClone(f.solo.state.jobs), citizenBefore = f.solo.state.citizenXp;
  const walletBefore = f.store.get('v2.wallet');
  f.store.reset();
  let scheduled = 0;
  const enqueue = globalThis.queueMicrotask;
  globalThis.queueMicrotask = fn => { scheduled++; enqueue(fn); };
  try {
    assert.equal(f.solo.claimQuest(favour).ok, true);
    assert.equal(f.solo.claimQuest(second).ok, true);
    assert.equal(f.solo.claimQuest(favour).ok, false);
    assert.equal(scheduled, 1);
    assert.equal(points(f.npc), 0);
  } finally { globalThis.queueMicrotask = enqueue; }
  const save = f.solo.exportSave(), paidWallet = f.solo.state.wallet;
  f.adapters.get('npc').refresh = () => {
    f.flags.refreshes++;
    // Real refresh/subscriber re-entry must not recursively drain or refresh.
    f.origin.state(); f.origin.tick();
  };
  await settle();
  assert.equal(points(f.npc), 20);
  assert.equal(f.flags.refreshes, 1);
  assert.equal(f.store.calls.tx, 1);
  assert.equal(f.store.calls.set.length, 2);
  assert.ok(f.store.calls.set.every(key => key === 'npc80:solo'));
  assert.equal(f.solo.exportSave(), save);
  assert.deepEqual(f.solo.state.jobs, jobsBefore);
  assert.equal(f.solo.state.citizenXp, citizenBefore ?? 0);
  assert.deepEqual(f.store.get('v2.wallet'), walletBefore);
  f.setTime(epoch + 86400000);
  f.done();
  assert.equal(f.solo.claimQuest(favour).ok, true);
  const nextPaidWallet = f.solo.state.wallet;
  assert.ok(nextPaidWallet >= paidWallet);
  await settle();
  assert.equal(points(f.npc), 30);
  assert.equal(Object.keys(f.store.get('npc80:solo').completionReceipts).length, 3);
  f.origin.state(); f.origin.tick(); await settle();
  assert.equal(points(f.npc), 30);
  assert.equal(f.solo.state.wallet, nextPaidWallet);
});

test('NX98 durable historical claims backfill once, including before choosing an origin', async () => {
  const f = session();
  const key = saveClaim(f, { cycle: '2026-11-09', choices: { flags: { retained_story_flag: true } } });
  const before = f.solo.exportSave();
  await settle();
  assert.equal(points(f.npc), 10);
  assert.equal(f.solo.state.quests[key].choices.v2Effects, undefined, 'no synthetic quest effect/outbox save');
  assert.equal(f.solo.exportSave(), before);
  const reloaded = session({ storage: f.storage });
  await settle();
  assert.equal(points(reloaded.npc), 10);
  assert.equal(reloaded.solo.exportSave(), before);
});

test('NX98 a crash after quest commit before its microtask recovers solely from the durable claim', async () => {
  const enqueue = globalThis.queueMicrotask, lost = [];
  let f;
  globalThis.queueMicrotask = fn => { lost.push(fn); };
  try {
    f = session(); f.origin.choose('sinh_vien'); f.done();
    assert.equal(f.solo.claimQuest(favour).ok, true);
    assert.equal(points(f.npc), 0);
    assert.equal(lost.length, 1);
  } finally { globalThis.queueMicrotask = enqueue; }
  const save = f.solo.exportSave();
  const recovered = session({ storage: f.storage });
  await settle();
  assert.equal(points(recovered.npc), 10);
  assert.equal(recovered.solo.exportSave(), save);
  assert.equal(recovered.flags.refreshes, 1);
});

test('NX98 relationship rollback leaves quest, receipts and payout retryable; state retries atomically', async () => {
  const f = session({ decorateStore: observedStore });
  f.origin.choose('sinh_vien'); f.done(); await settle();
  f.store.faults.rollback = true;
  assert.equal(f.solo.claimQuest(favour).ok, true);
  const questSave = f.solo.exportSave();
  await settle();
  assert.equal(points(f.npc), 0);
  assert.equal(f.store.get('npc80:solo'), undefined);
  assert.equal(f.flags.refreshes, 0);
  assert.equal(f.solo.getDurableState().quests[favour.id + ':' + vnDay(epoch)].status, 'claimed');
  f.store.faults.rollback = false;
  f.origin.state();
  assert.equal(points(f.npc), 10);
  assert.equal(f.flags.refreshes, 1);
  assert.equal(f.solo.exportSave(), questSave);
  f.origin.state();
  assert.equal(points(f.npc), 10);
  assert.equal(f.flags.refreshes, 1);
});

test('NX98 failed quest save grants zero; a later real durable claim grants exactly ten', async () => {
  const f = session();
  f.origin.choose('sinh_vien'); f.done(); await settle();
  f.solo.useV2(null); // Existing no-provider path reports the real quota failure.
  f.storage.deny = true;
  const failed = f.solo.claimQuest(favour);
  assert.equal(failed.ok, false); assert.equal(failed.reason, 'quota');
  f.origin.state(); f.origin.tick(); await settle();
  assert.equal(points(f.npc), 0);
  f.storage.deny = false;
  f.solo.useV2(f.origin);
  assert.equal(f.solo.claimQuest(favour).ok, true);
  await settle();
  assert.equal(points(f.npc), 10);
  assert.equal(f.solo.state.v2.earnings.length, 1);
});

test('NX98 memory-only claim grants zero until that same claimed save is really persisted', async () => {
  const f = session();
  f.origin.choose('sinh_vien');
  const { key } = f.done(); await settle();
  const before = f.solo.state.wallet, amount = f.origin.claimMoney(favour);
  f.storage.deny = true;
  f.storage.beforeWrite = name => {
    if (name === SOLO_SAVE_KEY) assert.equal(points(f.npc), 0, 'no gain inside/before the quest storage commit');
  };
  const result = f.solo.claimQuest(favour);
  assert.equal(result.ok, true); assert.equal(result.memoryOnly, true);
  assert.equal(f.solo.state.quests[key].status, 'claimed');
  assert.equal(f.solo.getDurableState().quests[key].status, 'done');
  f.origin.state(); f.origin.tick(); await settle();
  assert.equal(points(f.npc), 0);
  assert.equal(f.store.get('npc80:solo'), undefined);
  const memoryClaim = f.solo.exportSave();
  f.storage.deny = false; f.storage.beforeWrite = undefined;
  const recovered = session({ storage: f.storage });
  await settle();
  assert.equal(points(recovered.npc), 0);
  assert.equal(recovered.solo.importSave(memoryClaim).ok, true);
  assert.equal(points(recovered.npc), 0);
  recovered.origin.tick();
  assert.equal(points(recovered.npc), 10);
  recovered.origin.state(); await settle();
  assert.equal(points(recovered.npc), 10);
  assert.equal(recovered.solo.state.wallet, before + amount);
  assert.equal(recovered.solo.state.v2.earnings.length, 1);
});

test('NX98 ready records arrive after the microtask; state retries and refreshes the borrowed adapter once', async () => {
  const f = session({ decorateStore: observedStore });
  f.flags.status = 'loading';
  saveClaim(f); const save = f.solo.exportSave();
  f.store.reset();
  await settle();
  assert.equal(f.store.calls.tx, 0);
  assert.equal(points(f.npc), 0);
  f.flags.status = 'ready';
  f.adapters.get('npc').dispose = () => assert.fail('borrowed NPC adapter must never be disposed');
  f.origin.state();
  assert.equal(points(f.npc), 10);
  assert.equal(f.flags.refreshes, 1);
  f.origin.state(); f.origin.tick();
  assert.equal(f.flags.refreshes, 1);
  assert.equal(f.solo.exportSave(), save);
});

test('NX98 each drain resolves adapters/store afresh; mismatches stay pending and a consistent replacement recovers', async () => {
  const f = session({ decorateStore: observedStore });
  await settle();
  const replacement = observedStore(createLocalSoloStore({ storage: disk() }));
  const wallet = f.adapters.get('wallet');
  f.adapters.set('wallet', { ...wallet, store: replacement });
  saveClaim(f);
  f.store.reset(); replacement.reset();
  f.origin.state(); f.origin.tick();
  assert.equal(f.store.calls.tx + replacement.calls.tx, 0);
  assert.equal(points(f.npc), 0);
  const npcHost = f.adapters.get('npc'), owner = f.adapters.get('origin');
  f.adapters.set('npc', { ...npcHost, store: replacement });
  f.adapters.set('origin', { ...owner, store: replacement });
  f.origin.state();
  const npc = createNpcSolo({ ...npcData, store: replacement, now: f.now });
  assert.equal(points(npc), 10);
  assert.equal(points(f.npc), 0, 'stale store is never written');
  assert.ok(replacement.calls.get.filter(key => key.startsWith('npc80:')).every(key => key === 'npc80:solo'));
});

test('NX98 host invalidation during a borrowed snapshot cannot commit to a stale store', async () => {
  const f = session(); await settle();
  const wallet = f.adapters.get('wallet'), npc = f.adapters.get('npc'), state = npc.state;
  const otherStore = createLocalSoloStore({ storage: disk() });
  npc.state = () => { f.adapters.set('wallet', { store: otherStore }); return state(); };
  saveClaim(f); f.origin.state();
  assert.equal(points(f.npc), 0);
  assert.equal(otherStore.get('npc80:solo'), undefined);
  npc.state = state; f.adapters.set('wallet', wallet);
  f.origin.state(); assert.equal(points(f.npc), 10);
});

test('NX98 foreign origin snapshots, current guards and explicit account mismatches refuse without consuming claims', async () => {
  for (const name of ['wallet', 'origin', 'npc']) {
    const f = session(); await settle();
    const host = f.adapters.get(name);
    f.adapters.set(name, { ...host, accountId: 'foreign' });
    saveClaim(f); f.origin.state();
    assert.equal(points(f.npc), 0, name + ' foreign account');
    f.adapters.set(name, { ...host, current: () => false });
    f.origin.state();
    assert.equal(points(f.npc), 0, name + ' stale adapter');
    f.adapters.set(name, host); f.origin.state();
    assert.equal(points(f.npc), 10, name + ' recovered');
  }
  const f = session(); await settle();
  const owner = f.adapters.get('origin');
  f.adapters.set('origin', { ...owner, state: () => ({ ...f.origin.state() }) });
  saveClaim(f); f.origin.state();
  assert.equal(points(f.npc), 0, 'a copied snapshot is not owned by this origin');
  f.adapters.set('origin', owner); f.origin.tick();
  assert.equal(points(f.npc), 10);
});

test('NX98 explicit host mismatch stays pending; optional typed account/records never guess or enumerate keys', async () => {
  let host;
  const f = session({ storyContext: () => host }); await settle();
  saveClaim(f);
  host = { store: createLocalSoloStore({ storage: disk() }) };
  f.origin.state(); assert.equal(points(f.npc), 0);
  host = { store: f.store, accountId: 'foreign' };
  f.origin.state(); assert.equal(points(f.npc), 0);
  host = { store: f.store };
  f.origin.state(); assert.equal(points(f.npc), 10);

  const bound = session({ npcFacts: { accountId: 'explicit-account', records: npcData.records }, decorateStore: observedStore });
  for (const name of ['wallet', 'origin', 'npc']) bound.adapters.get(name).accountId = 'explicit-account';
  const other = { state: { npcs: {}, completions: {} }, receipts: { retained: true }, completionReceipts: {} };
  bound.store.set('npc80:solo', other);
  saveClaim(bound);
  await settle();
  assert.equal(bound.store.get('npc80:explicit-account').state.npcs[giver].points, 10);
  assert.deepEqual(bound.store.get('npc80:solo'), other);
  assert.ok(bound.store.calls.set.every(key => ['npc80:solo', 'npc80:explicit-account'].includes(key)));
});

const deniedRows = [
  ['active', (_q, p) => { p.status = 'active'; }],
  ['done', (_q, p) => { p.status = 'done'; }],
  ['unclaimed', (_q, p) => { delete p.status; }],
  ['legacy', (q, p) => { p.questId = q.id = 'daily.legacy'; }],
  ['missing definition', (_q, p) => { delete p.choices.definition; }],
  ['wrong version', (_q, p) => { p.version++; }],
  ['wrong pinned id', q => { q.id = 'v2vp.other'; }],
  ['wrong task', q => { q.v2.task = 'other'; }],
  ['wrong source', q => { q.v2.source = 'other'; }],
  ['wrong kind', q => { q.kind = 'side'; }],
  ['unknown giver', q => { q.v2.pay.giver = 'n99_absent'; }],
  ['name as giver', q => { q.v2.pay.giver = 'Chị Yến'; }],
  ['forged gain', q => { q.v2.pay.rel = 1000; }],
  ['story choice only', (q, p) => { delete q.v2.pay; p.choices.v2Effects = [{ key: 'pay', effects: [{ kind: 'rel', npc: 'n21_chi_yen', delta: 10 }] }]; }],
  ['foreign row', (_q, p) => { p.accountId = 'foreign'; }],
  ['invalid cycle token', (_q, p) => { p.cycle = 'bad cycle'; }],
];
for (const [name, mutate] of deniedRows) test('NX98 durable row refused: ' + name, async () => {
  const f = session();
  const q = structuredClone(favour), p = { questId: q.id, version: q.version, cycle: vnDay(epoch), status: 'claimed', choices: { definition: q } };
  mutate(q, p);
  assert.equal(f.solo.save({ ...f.solo.state, quests: { [p.questId + ':' + p.cycle]: p } }).ok, true);
  await settle(); f.origin.state(); f.origin.tick();
  assert.equal(points(f.npc), 0);
  assert.equal(f.store.get('npc80:solo'), undefined);
});

test('NX98 pinned pay giver wins over forged story effects and the caller/catalog definition', async () => {
  const f = session(); f.origin.choose('sinh_vien'); f.done(); await settle();
  const key = favour.id + ':' + vnDay(epoch), row = f.solo.state.quests[key];
  f.solo.save({ ...f.solo.state, quests: { [key]: { ...row, choices: { ...row.choices,
    v2Effects: [{ key: 'pay', effects: [{ kind: 'rel', npc: 'n24_co_ngan', delta: 9999 }] }] } } } });
  const caller = structuredClone(favour); caller.v2.pay.giver = 'n24_co_ngan'; caller.v2.pay.rel = 9999;
  assert.equal(f.solo.claimQuest(caller).ok, true);
  const save = f.solo.exportSave();
  await settle();
  assert.equal(points(f.npc), 10);
  assert.equal(f.npc.state().state.npcs['npc.n24_co_ngan'], undefined);
  assert.equal(f.solo.exportSave(), save);
});

test('NX98 flag off does no registry adapter/storage I/O even with pending durable claims', async () => {
  const f = session({ decorateStore: observedStore }); await settle();
  saveClaim(f);
  f.flags.enabled = false;
  f.store.reset();
  const hosts = [...f.adapters];
  for (const [name] of hosts) f.adapters.set(name, new Proxy({}, { get() { assert.fail('disabled path inspected adapter ' + name); } }));
  f.solo.useV2(f.origin); f.origin.state(); f.origin.tick(); await settle();
  assert.deepEqual(f.store.calls, { get: [], set: [], tx: 0 });
  for (const [name, adapter] of hosts) f.adapters.set(name, adapter);
  f.flags.enabled = true; f.origin.state();
  assert.equal(points(f.npc), 10);
});
