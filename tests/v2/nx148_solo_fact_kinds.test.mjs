import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as npcFacts from '../../js/v2/solo/npc_completions.js';
import { applySoloNpcFact } from '../../js/v2/solo/npc_completions.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createNpcSolo } from '../../js/v2/solo/npc.js';
import { convertTasks } from '../../js/shared/v2/story/convert.js';
import { GAME_DAY_S, gameTime } from '../../js/shared/v2/clock.js';
import { content } from './fixtures/g12_content.mjs';

const data = content(), giver = 'npc.n21_chi_yen', record = data.records.find(row => row.id === giver);
const epoch = Date.UTC(2026, 10, 11, 3);
function fixture() {
  const values = new Map(), storage = { writes: 0,
    getItem: key => values.get(key) ?? null,
    setItem(key, value) { this.writes++; values.set(key, value); },
  };
  return { storage, store: createLocalSoloStore({ storage }) };
}
const fact = (kind, completionId) => ({ kind, npcId: giver, completionId });
const apply = (f, value, { accountId = 'solo', source = 'quest3', ...options } = {}) =>
  f.store.tx(tx => applySoloNpcFact(tx, accountId, value, { source, record, at: epoch, ...options }));

test('NX148 trusted buy is supported by the atomic fact applier', () => {
  const f = fixture();
  const result = apply(f, fact('buy', 'buy_1'));
  assert.equal(result.ok, true, `buy must be accepted, got ${result.code}`);
  assert.equal(result.gained, 1);
  assert.equal(f.store.get('npc80:solo').state.npcs[giver].points, 1);
});

test('NX148 fact versions and the frozen trusted kind list retain the facts/1 ABI', () => {
  assert.equal(npcFacts.SOLO_NPC_FACTS_VERSION, 'solo-npc-facts/1');
  assert.deepEqual(npcFacts.SOLO_NPC_FACT_KINDS, ['favour', 'buy', 'event']);
  assert.ok(Object.isFrozen(npcFacts.SOLO_NPC_FACT_KINDS));
});

test('NX148 four same-game-day buys persist gains 1,1,1,0 and the capped completion stays terminal next day', () => {
  const f = fixture(), receipts = [1, 2, 3, 4].map(n => apply(f, fact('buy', 'buy_' + n)));
  assert.deepEqual(receipts.map(result => result.gained), [1, 1, 1, 0]);
  assert.ok(receipts.every(result => result.ok === true));
  const before = f.store.get('npc80:solo'), fourth = receipts[3];
  assert.equal(before.state.npcs[giver].points, 3);
  assert.equal(before.state.npcs[giver].purchaseDays[gameTime(epoch).day], 3);
  assert.equal(before.state.completions['quest3:buy_4'], 'buy:' + giver);
  assert.deepEqual(before.completionReceipts['quest3:buy_4'], fourth);
  assert.ok(Object.isFrozen(fourth));
  const writes = f.storage.writes;
  assert.deepEqual(apply(f, fact('buy', 'buy_4'), { at: epoch + GAME_DAY_S * 1000 }), fourth);
  assert.equal(f.storage.writes, writes, 'capped replay does not consume another day slot or persist again');
  assert.deepEqual(f.store.get('npc80:solo'), before);
  assert.equal(apply(f, fact('buy', 'buy_5'), { at: epoch + GAME_DAY_S * 1000 }).gained, 1);
});

test('NX148 event grants eight once and supported kind/NPC collisions return the original receipt before evidence validation', () => {
  const f = fixture(), value = fact('event', 'help_1');
  const receipt = apply(f, value, { source: 'street_events' });
  assert.equal(receipt.ok, true); assert.equal(receipt.gained, 8);
  const before = f.store.get('npc80:solo'), writes = f.storage.writes;
  assert.equal(before.state.completions['street_events:help_1'], 'event:' + giver);
  assert.deepEqual(before.completionReceipts['street_events:help_1'], receipt);
  for (const kind of ['favour', 'buy', 'event']) {
    const replay = apply(f, { ...value, kind, npcId: data.records[0].id }, { source: 'street_events', record: null, at: NaN });
    assert.deepEqual(replay, receipt);
    assert.equal(JSON.stringify(replay), JSON.stringify(receipt), 'stored receipt bytes stay unchanged');
  }
  assert.deepEqual(apply(f, value, { source: 'street_events', at: epoch + GAME_DAY_S * 1000 }), receipt);
  assert.equal(f.storage.writes, writes);
  assert.deepEqual(f.store.get('npc80:solo'), before);
});

test('NX148 conflicting reducer completions without receipts fail without tx.set or a gain', () => {
  for (const kind of ['favour', 'buy', 'event']) {
    const f = fixture(), value = fact(kind, 'conflict');
    const seed = { state: { npcs: {}, completions: { 'quest3:conflict': 'event:' + data.records[0].id } },
      receipts: {}, completionReceipts: {} };
    f.store.set('npc80:solo', seed);
    const writes = f.storage.writes;
    const result = f.store.tx(tx => applySoloNpcFact({ get: tx.get, tx: tx.tx,
      set: () => assert.fail('failure must not call tx.set') }, 'solo', value, { source: 'quest3', record, at: epoch }));
    assert.deepEqual(result, { ok: false, code: 'INTENT_CONFLICT' });
    assert.equal(f.storage.writes, writes);
    assert.deepEqual(f.store.get('npc80:solo'), seed);
  }
});

test('NX148 gift/talk and invalid evidence remain unavailable without any transaction writes', () => {
  for (const kind of ['gift', 'talk', 'purchase', 'help', '', undefined]) {
    const f = fixture();
    const result = f.store.tx(tx => applySoloNpcFact({ get: tx.get, tx: tx.tx,
      set: () => assert.fail('unsupported trusted fact must not call tx.set') }, 'solo', fact(kind, 'invalid'),
    { source: 'quest3', record, at: epoch }));
    assert.deepEqual(result, { ok: false, code: 'COMPLETION_UNAVAILABLE' });
    assert.equal(f.storage.writes, 0);
  }
  for (const options of [{ at: NaN }, { record: null }, { record: data.records[0] }]) {
    for (const kind of ['buy', 'event']) {
      const f = fixture(), result = apply(f, fact(kind, 'invalid'), options);
      assert.equal(result.ok, false); assert.equal(f.storage.writes, 0);
    }
  }
});

test('NX148 npc80:A/B facts stay isolated and an outer rollback removes points and both receipt maps', () => {
  const f = fixture();
  f.store.set('v2.wallet', { balance: 12345, retained: true });
  const wallet = f.store.get('v2.wallet');
  assert.equal(apply(f, fact('buy', 'same'), { accountId: 'A' }).gained, 1);
  const a = f.store.get('npc80:A');
  assert.equal(apply(f, fact('event', 'same'), { accountId: 'B' }).gained, 8);
  assert.deepEqual(f.store.get('npc80:A'), a);
  const b = f.store.get('npc80:B'), writes = f.storage.writes;
  assert.throws(() => f.store.tx(tx => {
    assert.equal(applySoloNpcFact(tx, 'A', fact('event', 'rollback'), { source: 'quest3', record, at: epoch }).gained, 8);
    assert.equal(applySoloNpcFact(tx, 'B', fact('favour', 'rollback'), { source: 'quest3', record, at: epoch }).gained, 10);
    throw Error('nx148_outer_rollback');
  }), /nx148_outer_rollback/);
  assert.equal(f.storage.writes, writes);
  assert.deepEqual(f.store.get('npc80:A'), a); assert.deepEqual(f.store.get('npc80:B'), b);
  assert.equal(f.store.get('npc80:solo'), undefined);
  assert.deepEqual(f.store.get('v2.wallet'), wallet);
});

const requestId = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// The exact retained envelope from NX98, including its old day/request keys.
const npcRow = points => ({ points, talkDays: { '0': true }, purchaseDays: { '1': 3 }, giftDays: { '2026-11-01': true } });
const nx98Envelope = () => ({ state: { npcs: { [giver]: npcRow(10), [data.records[0].id]: npcRow(2) },
  completions: { 'old:fact': 'event:' + giver } }, receipts: { [requestId(0)]: { fingerprint: 'retained', result: { ok: false, code: 'GIFT_UNAVAILABLE' } } },
  completionReceipts: { 'old:fact': { ok: true, npcId: giver, gained: 8, points: 10, level: 'la', unlocks: {} } } });

test('NX148 favour receipt is byte-identical to the NX98 durable-quest fixture', () => {
  const read = path => JSON.parse(fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
  const tables = Object.fromEntries(['economy', 'jobs', 'ranks', 'npc_index'].map(name => [name, read(`content/v2/${name}.json`)]));
  const quest = convertTasks(read('content/v2/tasks/viec_pho_K3.json'), tables).quests.find(q => q.id === 'v2vp.vp_k3_01');
  const completionId = `${quest.id}:2026-11-11:pay`, automatic = fixture(), original = fixture();
  for (const f of [automatic, original]) f.store.set('npc80:solo', nx98Envelope());
  const originalFixture = npcFacts.createSoloNpcCompletions({ store: original.store, records: data.records, now: () => epoch,
    getDurableState: () => ({ quests: { [`${quest.id}:2026-11-11`]: { questId: quest.id, version: quest.version,
      cycle: '2026-11-11', status: 'claimed', choices: { definition: quest } } } }) });
  const expected = originalFixture.drain().results[0].result;
  assert.equal(expected.gained, 10); assert.equal(expected.points, 20); assert.equal(expected.level, 'biet_mat');
  assert.equal(JSON.stringify(apply(automatic, fact('favour', completionId))), JSON.stringify(expected));
  assert.deepEqual(automatic.store.get('npc80:solo'), original.store.get('npc80:solo'));
});

test('NX148 all supported facts match real createNpcSolo.trustedCompletion results, state and terminal receipts', () => {
  const atomic = fixture(), trusted = fixture(), facts = new Map();
  let at = epoch;
  const npc = createNpcSolo({ ...data, store: trusted.store, accountId: 'A', now: () => at,
    completions: { resolve(tx, accountId, intent) {
      assert.equal(tx, trusted.store); assert.equal(accountId, 'A');
      return facts.get(intent.source + ':' + intent.completionId);
    } } });
  const sequence = [1, 2, 3, 4].map(n => fact('buy', 'buy_' + n));
  sequence.push(fact('event', 'help_1'), fact('favour', 'favour_1'), fact('buy', 'buy_4'), fact('event', 'help_1'));
  for (const [n, value] of sequence.entries()) {
    if (n === 6) at += GAME_DAY_S * 1000;
    facts.set('quest3:' + value.completionId, value);
    const expected = npc.trustedCompletion({ source: 'quest3', completionId: value.completionId, requestId: requestId(n + 1) });
    assert.equal(expected.ok, true);
    assert.deepEqual(apply(atomic, value, { accountId: 'A', at }), expected);
    const a = atomic.store.get('npc80:A'), b = trusted.store.get('npc80:A');
    assert.deepEqual(a.state, b.state); assert.deepEqual(a.completionReceipts, b.completionReceipts);
    assert.deepEqual(a.receipts, {}, 'the atomic helper creates no request receipts');
  }
  assert.equal(atomic.store.get('npc80:solo'), undefined);
  assert.equal(trusted.store.get('npc80:solo'), undefined);
});
