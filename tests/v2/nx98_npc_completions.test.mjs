import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SOLO_NPC_FACTS_VERSION, createSoloNpcCompletions, applySoloNpcFact } from '../../js/v2/solo/npc_completions.js';
import { createNpcSolo } from '../../js/v2/solo/npc.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { convertTasks } from '../../js/shared/v2/story/convert.js';
import { content } from './fixtures/g12_content.mjs';

const read = path => JSON.parse(fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const tables = Object.fromEntries(['economy', 'jobs', 'ranks', 'npc_index'].map(name => [name, read(`content/v2/${name}.json`)]));
const quest = convertTasks(read('content/v2/tasks/viec_pho_K3.json'), tables).quests.find(q => q.id === 'v2vp.vp_k3_01');
const data = content(), giver = 'npc.n21_chi_yen', record = data.records.find(r => r.id === giver);
const epoch = Date.UTC(2026, 10, 11, 3), cycle = '2026-11-11';
const id = (day = cycle) => `${quest.id}:${day}:pay`;
const fact = (day = cycle) => ({ kind: 'favour', npcId: giver, completionId: id(day) });
const requestId = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function disk() {
  const values = new Map();
  return { values, writes: 0, reads: 0, deny: false,
    getItem(key) { this.reads++; return values.get(key) ?? null; },
    setItem(key, value) { if (this.deny) throw Error('quota'); this.writes++; values.set(key, value); },
  };
}
function durable(days = [cycle]) {
  return { quests: Object.fromEntries(days.map(day => [`${quest.id}:${day}`, {
    questId: quest.id, version: quest.version, cycle: day, status: 'claimed', choices: { definition: structuredClone(quest) },
  }])) };
}
function fixture({ storage = disk(), snapshot = durable(), now = () => epoch, accountId = 'solo', records = data.records } = {}) {
  const store = createLocalSoloStore({ storage });
  const completions = createSoloNpcCompletions({ store, accountId, records, getDurableState: () => snapshot, now });
  return { storage, store, completions, snapshot };
}
const npcRow = points => ({ points, talkDays: { '0': true }, purchaseDays: { '1': 3 }, giftDays: { '2026-11-01': true } });
const envelope = () => ({ state: { npcs: { [giver]: npcRow(10), [data.records[0].id]: npcRow(2) },
  completions: { 'old:fact': 'event:' + giver } }, receipts: { [requestId(0)]: { fingerprint: 'retained', result: { ok: false, code: 'GIFT_UNAVAILABLE' } } },
  completionReceipts: { 'old:fact': { ok: true, npcId: giver, gained: 8, points: 10, level: 'la', unlocks: {} } } });

test('NX98 fact ABI is exact, synchronous, read-only, account/store bound and canonical by id/interimId', () => {
  assert.equal(SOLO_NPC_FACTS_VERSION, 'solo-npc-facts/1');
  const f = fixture(), intent = { source: 'quest3', completionId: id() };
  const before = f.storage.writes;
  const resolved = f.store.tx(tx => f.completions.resolve(tx, 'solo', intent));
  assert.deepEqual(resolved, fact());
  assert.ok(Object.isFrozen(resolved)); assert.equal(resolved.then, undefined);
  assert.equal(f.storage.writes, before);
  assert.equal(f.completions.resolve(f.store, 'foreign', intent), null);
  assert.equal(f.completions.resolve(createLocalSoloStore({ storage: disk() }), 'solo', intent), null);
  assert.equal(f.completions.resolve(f.store, 'solo', { ...intent, source: 'other' }), null);
  const canonical = durable(); canonical.quests[`${quest.id}:${cycle}`].choices.definition.v2.pay.giver = giver;
  assert.deepEqual(fixture({ snapshot: canonical }).completions.drain().results[0].result.npcId, giver);
  const badRecords = [{ ...record, id: data.records[0].id, interimId: record.interimId, name: { vi: giver, en: giver } }];
  assert.equal(fixture({ records: badRecords }).completions.drain().applied, 0);
  assert.equal(fixture({ records: [{ ...record, id: null, interimId: undefined }] }).completions.drain().applied, 0);
  assert.equal(fixture({ records: [record, record] }).completions.drain().applied, 0, 'ambiguous records are not evidence');
});

test('NX98 state and completionReceipts exactly match trustedCompletion at identical now through replay/reload/next cycle', () => {
  const automatic = fixture(), trusted = fixture();
  automatic.store.set('npc80:solo', envelope()); trusted.store.set('npc80:solo', envelope());
  const requestsBefore = automatic.store.get('npc80:solo').receipts;
  let trustedNpc = createNpcSolo({ ...data, store: trusted.store, now: () => epoch, completions: trusted.completions });
  function compare(auto, twin, completionId, request) {
    const expected = trustedNpc.trustedCompletion({ source: 'quest3', completionId, requestId: request });
    const pass = auto.completions.drain();
    assert.equal(expected.ok, true); assert.equal(expected.gained, 10);
    assert.deepEqual(pass.results.find(row => row.completionId === completionId).result, expected);
    const a = auto.store.get('npc80:solo'), b = twin.store.get('npc80:solo');
    assert.deepEqual(a.state, b.state);
    assert.deepEqual(a.completionReceipts, b.completionReceipts);
    assert.deepEqual(a.receipts, requestsBefore, 'automatic path never creates/modifies request receipts');
    return pass;
  }
  const first = compare(automatic, trusted, id(), requestId(1));
  assert.equal(first.applied, 1);
  assert.equal(automatic.store.get('npc80:solo').state.npcs[giver].points, 20);
  assert.equal(first.results[0].result.level, 'biet_mat');
  assert.equal(first.results[0].result.unlocks.usesName, true);
  const writes = automatic.storage.writes;
  assert.equal(compare(automatic, trusted, id(), requestId(2)).applied, 0);
  assert.equal(automatic.storage.writes, writes, 'receipt replay causes no persistent write');
  const reloaded = fixture({ storage: automatic.storage }), reloadedTwin = fixture({ storage: trusted.storage });
  trustedNpc = createNpcSolo({ ...data, store: reloadedTwin.store, now: () => epoch, completions: reloadedTwin.completions });
  assert.equal(compare(reloaded, reloadedTwin, id(), requestId(3)).applied, 0);
  for (const f of [reloaded, reloadedTwin]) Object.assign(f.snapshot.quests, durable(['2026-11-12']).quests);
  assert.equal(compare(reloaded, reloadedTwin, id('2026-11-12'), requestId(4)).applied, 1);
  assert.equal(reloaded.store.get('npc80:solo').state.npcs[giver].points, 30);
  assert.equal(Object.keys(reloadedTwin.store.get('npc80:solo').receipts).length, 5);
});

test('NX98 applySoloNpcFact returns the saved receipt unchanged and never synthesizes a gain for REPLAY/INTENT_CONFLICT', () => {
  for (const [identity, code] of [['favour:' + giver, 'REPLAY'], ['favour:' + data.records[0].id, 'INTENT_CONFLICT']]) {
    const f = fixture(), seed = envelope();
    seed.state.completions['quest3:' + id()] = identity;
    f.store.set('npc80:solo', seed);
    const writes = f.storage.writes;
    assert.deepEqual(f.completions.drain().results[0].result, { ok: false, code });
    assert.deepEqual(f.store.get('npc80:solo'), seed);
    assert.equal(f.storage.writes, writes);
  }
  const f = fixture(), first = f.completions.drain().results[0].result;
  const replay = f.store.tx(tx => applySoloNpcFact(tx, 'solo', fact(), { source: 'quest3', record, at: NaN }));
  assert.deepEqual(replay, first, 'existing receipt precedes clock/reducer work');
  assert.deepEqual(f.store.tx(tx => applySoloNpcFact(tx, 'solo', fact(), { source: 'quest3' })), first,
    'a saved receipt also precedes re-resolving the record');
  assert.equal(f.store.get('npc80:solo').state.npcs[giver].points, 10);
});

test('NX98 atomic applier preserves all other state, day/completion maps and more than a thousand dedupe keys', () => {
  const f = fixture(), seed = envelope();
  seed.metadata = { retained: true }; seed.state.other = { unchanged: ['story', 'inventory'] };
  seed.state.npcs[giver].other = { retained: true };
  for (let n = 0; n < 1100; n++) {
    seed.state.completions['history:' + n] = 'favour:' + giver;
    seed.completionReceipts['history:' + n] = { ok: true, npcId: giver, gained: 10, points: 10 };
  }
  f.store.set('npc80:solo', seed);
  f.store.set('npc80:foreign', { untouched: true });
  f.store.set('v2.wallet', { balance: 98765, receipts: { retained: true } });
  f.completions.drain();
  const next = f.store.get('npc80:solo');
  assert.deepEqual(next.metadata, seed.metadata); assert.deepEqual(next.state.other, seed.state.other);
  assert.deepEqual(next.state.npcs[giver].other, seed.state.npcs[giver].other);
  assert.deepEqual(next.state.npcs[giver].talkDays, seed.state.npcs[giver].talkDays);
  assert.deepEqual(next.state.npcs[giver].purchaseDays, seed.state.npcs[giver].purchaseDays);
  assert.deepEqual(next.state.npcs[giver].giftDays, seed.state.npcs[giver].giftDays);
  assert.deepEqual(next.receipts, seed.receipts);
  for (const key of Object.keys(seed.completionReceipts)) assert.deepEqual(next.completionReceipts[key], seed.completionReceipts[key]);
  for (const key of Object.keys(seed.state.completions)) assert.equal(next.state.completions[key], seed.state.completions[key]);
  assert.equal(Object.keys(next.completionReceipts).length, 1102);
  assert.deepEqual(f.store.get('npc80:foreign'), { untouched: true });
  assert.deepEqual(f.store.get('v2.wallet'), { balance: 98765, receipts: { retained: true } });
});

test('NX98 synchronous rollback/source error leaves no receipt and a later drain retries; one clock sample per grant', () => {
  let clockCalls = 0;
  const f = fixture({ snapshot: durable([cycle, '2026-11-12']), now: () => { clockCalls++; return epoch; } });
  const before = f.storage.writes;
  assert.throws(() => f.store.tx(tx => {
    const result = applySoloNpcFact(tx, 'solo', fact(), { source: 'quest3', record, at: epoch });
    assert.equal(result.gained, 10);
    throw Error('nx98_crash_before_commit');
  }), /nx98_crash_before_commit/);
  assert.equal(f.storage.writes, before); assert.equal(f.store.get('npc80:solo'), undefined);
  let broken = true, reads = 0;
  const source = createSoloNpcCompletions({ store: f.store, records: data.records, now: () => epoch,
    getDurableState() { reads++; if (broken) throw Error('nx98_source_unavailable'); return f.snapshot; } });
  assert.throws(() => source.drain(), /nx98_source_unavailable/);
  assert.equal(f.store.get('npc80:solo'), undefined);
  broken = false;
  assert.equal(f.completions.drain().applied, 2);
  assert.equal(clockCalls, 2);
  assert.equal(f.completions.drain().applied, 0);
  assert.equal(clockCalls, 2);
  assert.equal(source.drain().applied, 0);
  assert.equal(reads, 2, 'each drain samples durable state afresh');
});

test('NX98 drain obtains the durable snapshot before tx and rejects asynchronous source/storage callbacks', () => {
  const storage = disk(), raw = createLocalSoloStore({ storage });
  let inside = false, state = durable(), snapshots = 0;
  const store = { get: key => raw.get(key), set: (key, value) => raw.set(key, value),
    tx(fn) { return raw.tx(() => { inside = true; try { return fn(store); } finally { inside = false; } }); } };
  const source = createSoloNpcCompletions({ store, records: data.records, now: () => epoch,
    getDurableState() { assert.equal(inside, false, 'snapshot accessor runs outside drain tx'); snapshots++; return state; } });
  assert.equal(source.drain().applied, 1); assert.equal(snapshots, 1);
  state = Promise.resolve(durable(['2026-11-12']));
  assert.equal(source.drain().applied, 0);
  assert.equal(raw.get('npc80:solo').state.npcs[giver].points, 10);
  assert.throws(() => raw.tx(() => Promise.resolve('not synchronous')), /synchronous_transaction_required/);
});

test('NX98 durable source account, duplicate identity and source/token limits reject forged facts', () => {
  for (const snapshot of [{ ...durable(), accountId: 'foreign' }, { ...durable(), v2: { accountId: 'foreign' } }]) {
    assert.equal(fixture({ snapshot }).completions.drain().applied, 0);
  }
  const duplicate = durable(); duplicate.quests.alias = structuredClone(Object.values(duplicate.quests)[0]);
  assert.equal(fixture({ snapshot: duplicate }).completions.drain().applied, 0);
  const longestCycle = 'a'.repeat(160 - quest.id.length - ':'.length - ':pay'.length);
  const longest = fixture({ snapshot: durable([longestCycle]) });
  assert.equal(longest.completions.drain().applied, 1);
  assert.equal(id(longestCycle).length, 160);
  assert.equal(fixture({ snapshot: durable([longestCycle + 'a']) }).completions.drain().applied, 0);
  for (const [badFact, options] of [
    [{ ...fact(), points: 999 }, {}], [{ ...fact(), kind: 'gift' }, {}], [{ ...fact(), kind: 'talk' }, {}],
    [{ ...fact(), npcId: data.records[0].id }, {}], [{ ...fact(), completionId: 'x'.repeat(161) }, {}],
    [fact(), { source: 'a'.repeat(42) }], [fact(), { source: 'Invalid' }], [fact(), { at: NaN }],
    [fact(), { record: { name: giver } }], [fact(), { record: { id: null } }],
  ]) {
    const f = fixture(), before = f.storage.writes;
    const result = f.store.tx(tx => applySoloNpcFact(tx, 'solo', badFact, { source: 'quest3', record, at: epoch, ...options }));
    assert.equal(result.ok, false);
    assert.equal(f.store.get('npc80:solo'), undefined);
    assert.equal(f.storage.writes, before);
  }
});

test('NX98 G20 quota fallback is recovered from the durable claim on a fresh persistent store', () => {
  const f = fixture(); f.storage.deny = true;
  assert.equal(f.completions.drain().applied, 1);
  assert.equal(f.store.status().persistent, false);
  assert.equal(f.storage.values.has(f.store.status().key), false);
  f.storage.deny = false;
  const recovered = fixture({ storage: f.storage });
  assert.equal(recovered.completions.drain().applied, 1);
  assert.equal(recovered.completions.drain().applied, 0);
  assert.equal(recovered.store.get('npc80:solo').state.npcs[giver].points, 10);
  assert.deepEqual(recovered.store.get('npc80:solo').receipts, {});
});
