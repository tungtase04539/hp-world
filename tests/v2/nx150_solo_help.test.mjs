import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createSoloStreetHelp, listSoloStreetHelpSuccesses as list, readSoloStreetHelpSuccess as read, SOLO_STREET_HELP_VERSION } from '../../js/v2/solo/street_help.js';
import { streetHelpHash } from '../../js/shared/v2/world/street_help.js';
import { streetScheduleForDay } from '../../js/shared/v2/world/street.js';
import { mountServiceJob } from '../../js/jobs4/service/index.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { session, data, instant, stateAt, occurrenceAt, driveMechanic } from './fixtures/nx150/fixtures.mjs';

const request = () => randomUUID();
function engine(f, extra = {}) {
  const npc = f.registry.solo('npc');
  return createSoloStreetHelp({ store: npc.store, accountId: npc.accountId, current: npc.current, data,
    now: f.now, position: () => f.game.pState.pos, weather: () => f.game.weather.current.precipitation > .15, ...extra });
}
function start(f, producer) {
  const intent = { occurrenceId: occurrenceAt(f.now()).id, requestId: request() }, reply = producer.start(intent);
  assert.equal(reply.ok, true, JSON.stringify(reply)); return { intent, reply };
}
function inputs(f, reply, mode = 'keyboard') {
  const root = f.doc.createElement('section'); f.doc.body.append(root); const events = []; let finishes = 0;
  const mount = mountServiceJob({ enabled: true, jobId: 'sua_xe', root, task: reply.task, tables: data.tables,
    clock: { now: () => f.now() - reply.startedAt }, input: { target: root },
    runner: { record: event => events.push(structuredClone(event)), finish: () => finishes++, cancel: () => assert.fail('unexpected cancel') } });
  try { driveMechanic({ task: reply.task, root, mode, at: ms => { f.setTime(reply.startedAt + ms); mount.update(); } }); assert.equal(finishes, 1); }
  finally { mount.dispose(); root.remove(); }
  return { helpId: reply.helpId, requestId: request(), events };
}
function complete(f, producer, mode) { const started = start(f, producer), intent = inputs(f, started.reply, mode), result = producer.submit(intent); assert.equal(result.ok, true, JSON.stringify(result)); return { started, intent, result }; }
const refuses = (reply, code) => { assert.equal(reply.ok, false, JSON.stringify(reply)); if (code) assert.equal(reply.code, code); };
const rowKeys = ['schema', 'helpId', 'accountId', 'occurrenceId', 'eventType', 'zone', 'leadNpcId', 'status', 'startedAt', 'completedAt', 'taskHash', 'proofHash'].sort();

for (const mode of ['keyboard', 'touch']) test('NX150 real mechanic ' + mode + ': exact sync receipt, retained context and unchanged other authorities', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f); t.after(() => producer.dispose());
  assert.equal(SOLO_STREET_HELP_VERSION, 'street-help/1');
  assert.equal(producer.store, f.store); assert.equal(producer.accountId, 'A');
  const before = JSON.parse(f.storage.values.get(f.store.status().key)), writes = f.storage.writes.length;
  const { started, intent, result } = complete(f, producer, mode), row = result.receipt;
  assert.equal(result.then, undefined); assert.deepEqual(Object.keys(started.reply).sort(), ['ok', 'helpId', 'occurrenceId', 'leadNpcId', 'startedAt', 'task', 'taskHash', 'replayed'].sort());
  assert.deepEqual(Object.keys(result).sort(), ['ok', 'receipt', 'replayed']); assert.deepEqual(Object.keys(row).sort(), rowKeys);
  assert.equal(row.taskHash, streetHelpHash(started.reply.task));
  assert.equal(row.proofHash, streetHelpHash({ helpId: row.helpId, accountId: 'A', occurrenceId: row.occurrenceId, leadNpcId: row.leadNpcId, startedAt: row.startedAt, events: intent.events }));
  assert.match(row.taskHash, /^[a-f0-9]{64}$/); assert.match(row.proofHash, /^[a-f0-9]{64}$/);
  assert.ok(Number.isSafeInteger(row.startedAt) && Number.isSafeInteger(row.completedAt) && row.completedAt >= row.startedAt);
  assert.deepEqual(list(f.store, 'A'), [row]); assert.deepEqual(read(f.store, 'A', row.helpId), row);
  assert.equal(f.storage.writes.length - writes, 2, 'one existing store transaction per successful start/submit');
  const after = JSON.parse(f.storage.values.get(f.store.status().key)); delete after.data['v2.street_help:A']; assert.deepEqual(after, before, 'wallet/XP/relationship and all unrelated state are byte equivalent');
  const envelope = f.store.get('v2.street_help:A'); assert.deepEqual(Object.keys(envelope).sort(), ['schema', 'helps', 'occurrences', 'requests', 'tasks'].sort());
  assert.equal(envelope.tasks[row.helpId].seed, started.reply.task.seed); assert.deepEqual(envelope.tasks[row.helpId].task, started.reply.task);
  assert.equal(envelope.occurrences[row.occurrenceId], row.helpId); assert.equal(Object.keys(envelope.requests).length, 2);
  assert.equal([...f.storage.values.keys()].filter(key => key.includes('street_help')).length, 0);
});

test('NX150 same requests replay, conflicting requests refuse, new UUID with identical completed proof returns original success', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), a = start(f, producer);
  assert.deepEqual(producer.start(a.intent), { ...a.reply, replayed: true });
  const other = producer.start({ ...a.intent, requestId: request() }); assert.equal(other.helpId, a.reply.helpId); assert.equal(other.replayed, true);
  refuses(producer.start({ ...a.intent, occurrenceId: 'k2.9999.0' }), 'intent_conflict');
  const proof = inputs(f, a.reply), result = producer.submit(proof); assert.equal(result.ok, true);
  assert.deepEqual(producer.submit(proof), { ...result, replayed: true });
  assert.deepEqual(producer.submit({ ...proof, requestId: request() }), { ...result, replayed: true });
  const changed = structuredClone(proof); changed.events[0].atMs++;
  refuses(producer.submit(changed), 'intent_conflict');
  refuses(producer.submit({ ...changed, requestId: request() }), 'proof_conflict');
  refuses(producer.start({ occurrenceId: a.intent.occurrenceId, requestId: proof.requestId }), 'intent_conflict');
  assert.equal(list(f.store, 'A').length, 1);
  const envelope = f.store.get('v2.street_help:A'); assert.equal(Object.keys(envelope.tasks).length, 1); assert.equal(Object.keys(envelope.helps).length, 1);
});

test('NX150 replay authenticates first and precedes mutable clock/policy/position/weather eligibility', async t => {
  const f = await session(); t.after(() => f.dispose()); let live = true, observed = 0;
  const mutable = structuredClone(data), producer = engine(f, { data: mutable, current: () => live,
    now: () => { observed++; return f.now(); }, position: () => { observed++; return f.game.pState.pos; }, weather: () => { observed++; return false; } });
  const { started, intent, result } = complete(f, producer);
  mutable.policy.rows = []; mutable.records = []; f.setTime(instant(500, 1)); f.game.pState.pos = { x: 1e7, z: 1e7 };
  const count = observed;
  assert.deepEqual(producer.start(started.intent), { ...started.reply, replayed: true });
  assert.deepEqual(producer.submit(intent), { ...result, replayed: true });
  assert.deepEqual(producer.submit({ ...intent, requestId: request() }), { ...result, replayed: true });
  assert.equal(observed, count); assert.deepEqual(read(f.store, 'A', result.receipt.helpId), result.receipt);
  live = false; const writes = f.storage.writes.length, reads = f.storage.reads.length;
  refuses(producer.submit(intent), 'session_unavailable'); refuses(producer.start(started.intent), 'session_unavailable');
  assert.equal(f.storage.writes.length, writes); assert.equal(f.storage.reads.length, reads);
  live = true; refuses(producer.submit(intent), 'session_unavailable');
});

test('NX150 exact intent fields reject all client authority and descriptors before any write', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), a = start(f, producer), proof = inputs(f, a.reply), writes = f.storage.writes.length;
  for (const field of ['accountId', 'leadNpcId', 'time', 'nowMs', 'startedAt', 'completedAt', 'status', 'task', 'seed', 'rank', 'points', 'quality', 'elapsedMs']) {
    refuses(producer.start({ ...a.intent, requestId: request(), [field]: 'client' }), 'invalid_request');
    refuses(producer.submit({ ...proof, requestId: request(), [field]: 'client' }), 'invalid_request');
  }
  for (const requestId of [null, '', 'req1', 123, {}, []]) { refuses(producer.start({ ...a.intent, requestId })); refuses(producer.submit({ ...proof, requestId })); }
  const getter = { ...a.intent }; Object.defineProperty(getter, 'occurrenceId', { enumerable: true, get() { assert.fail('authority getter must not run'); } });
  refuses(producer.start(getter)); refuses(producer.start(Object.assign(Object.create({}), a.intent)));
  const symbol = { ...a.intent, [Symbol('field')]: 1 }; refuses(producer.start(symbol));
  assert.equal(f.storage.writes.length, writes); assert.deepEqual(list(f.store, 'A'), []);
});

test('NX150 incomplete, future, oversized, malformed and incomplete-duration logs cannot create a success or replay receipt', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), a = start(f, producer), good = inputs(f, a.reply), writes = f.storage.writes.length;
  const bad = [[], good.events.slice(0, -1), Array.from({ length: a.reply.task.logLimits.maxEvents + 1 }, () => good.events[0]),
    [{ ...good.events[0], payload: { partId: 'x'.repeat(a.reply.task.logLimits.maxBytes + 1) } }]];
  const future = structuredClone(good.events); future.at(-1).atMs += 500000; bad.push(future);
  const malicious = structuredClone(good.events); malicious[0].payload.quality = 1.25; bad.push(malicious);
  const cyclic = []; cyclic.push(cyclic); bad.push(cyclic);
  for (const events of bad) refuses(producer.submit({ ...good, requestId: request(), events }));
  f.setTime(a.reply.startedAt + 1000); refuses(producer.submit({ ...good, requestId: request() }), 'future_events');
  f.setTime(a.reply.startedAt + a.reply.task.maxDurationMs + 1); refuses(producer.submit({ ...good, requestId: request() }));
  assert.equal(f.storage.writes.length, writes); assert.equal(Object.keys(f.store.get('v2.street_help:A').requests).length, 1);
  assert.deepEqual(list(f.store, 'A'), []); assert.equal(read(f.store, 'A', a.reply.helpId), null);
});

for (const context of ['expired', 'wrong-zone', 'far', 'invalid-weather']) test('NX150 start and submit refuse ' + context + ' eligibility', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), a = start(f, producer), proof = inputs(f, a.reply);
  if (context === 'expired') f.setTime(instant(2, 10));
  if (context === 'wrong-zone') f.game.pState.pos = stateAt(instant(0, 20), data.records[1]);
  if (context === 'far') f.game.pState.pos.z += 50;
  if (context === 'invalid-weather') {
    const refusing = engine(f, { weather: () => null }); refuses(refusing.submit(proof));
    // A new occurrence avoids the reserved start's intentionally eligible-independent replay.
    f.setTime(instant(2, 8) + 1000); const store = createLocalSoloStore({ storage: null });
    refuses(engine(f, { store, weather: () => null }).start({ occurrenceId: a.intent.occurrenceId, requestId: request() }));
  } else {
    refuses(producer.submit(proof));
    const empty = createLocalSoloStore({ storage: null }); refuses(engine(f, { store: empty }).start({ occurrenceId: a.intent.occurrenceId, requestId: request() }));
  }
  assert.equal(read(f.store, 'A', a.reply.helpId), null);
});

test('NX150 real sleeping lead, wet position and unsupported occurrences are rejected by NYEa', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f);
  let asleep;
  for (let day = 0; day < 100 && !asleep; day++) for (const occurrence of streetScheduleForDay(data.tables, 'K5', day)) {
    if (occurrence.type !== 'xe_chet_may') continue;
    const at = instant(day, occurrence.startHour + .1), state = stateAt(at, data.records[1]);
    if (state.activity === 'sleep') { asleep = { at, state, occurrence }; break; }
  }
  assert.ok(asleep); f.setTime(asleep.at, false); f.game.pState.pos = { x: asleep.state.x, z: asleep.state.z };
  refuses(producer.start({ occurrenceId: asleep.occurrence.id, requestId: request() }), 'npc_asleep');
  f.setTime(instant(2, 8) + 1000); f.game.weather.current.precipitation = 1;
  f.game.pState.pos.x += 4; refuses(producer.start({ occurrenceId: occurrenceAt(f.now()).id, requestId: request() }));
  let active;
  for (let day = 0; day < 100 && !active; day++) active = streetScheduleForDay(data.tables, 'K2', day).find(e => e.type !== 'xe_chet_may');
  assert.ok(active);
  f.setTime(instant(active.gameDay, active.startHour) + 1000); refuses(producer.start({ occurrenceId: active.id, requestId: request() }));
});

test('NX150 a failed transaction callback rolls back task, indexes, success and request; retry remains possible', async t => {
  const f = await session(); t.after(() => f.dispose()); let interrupt = true;
  const wrapped = { ...f.store, tx: fn => f.store.tx(() => { const result = fn(wrapped); if (interrupt) throw Error('fixture interrupted callback'); return result; }) };
  const producer = engine(f, { store: wrapped }), intent = { occurrenceId: occurrenceAt(f.now()).id, requestId: request() }, before = f.storage.values.get(f.store.status().key);
  assert.throws(() => producer.start(intent), /interrupted callback/); assert.equal(f.store.get('v2.street_help:A'), undefined); assert.equal(f.storage.values.get(f.store.status().key), before);
  interrupt = false; const reply = producer.start(intent), proof = inputs(f, reply), pending = f.store.get('v2.street_help:A');
  interrupt = true; assert.throws(() => producer.submit(proof), /interrupted callback/); assert.deepEqual(f.store.get('v2.street_help:A'), pending); assert.equal(read(f.store, 'A', reply.helpId), null);
  interrupt = false; assert.equal(producer.submit(proof).ok, true); assert.equal(list(f.store, 'A').length, 1);
});

test('NX150 durable reconstruction replays original facts and tasks; pending/expired reconstruction is never success', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), { started, intent, result } = complete(f, producer);
  const restored = createLocalSoloStore({ storage: f.storage }), replacement = engine(f, { store: restored });
  assert.equal(restored.status().persistent, true); assert.deepEqual(list(restored, 'A'), [result.receipt]);
  assert.deepEqual(replacement.submit(intent), { ...result, replayed: true }); assert.deepEqual(replacement.start(started.intent), { ...started.reply, replayed: true });
  const fresh = await session(); t.after(() => fresh.dispose()); const pendingEngine = engine(fresh), pending = start(fresh, pendingEngine);
  pendingEngine.dispose(); const recovered = createLocalSoloStore({ storage: fresh.storage }); fresh.setTime(instant(3, 12));
  assert.equal(read(recovered, 'A', pending.reply.helpId), null); assert.deepEqual(list(recovered, 'A'), []);
  refuses(engine(fresh, { store: recovered }).submit({ helpId: pending.reply.helpId, requestId: request(), events: [] }));
});

test('NX150 setItem failure preserves a fact in explicitly memory-only mode and does not claim restart durability', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), started = start(f, producer), proof = inputs(f, started.reply);
  f.storage.fail = true; const result = producer.submit(proof); assert.equal(result.ok, true); assert.equal(f.store.status().persistent, false);
  assert.deepEqual(read(f.store, 'A', started.reply.helpId), result.receipt); assert.equal(producer.submit(proof).replayed, true);
  f.storage.fail = false; const restored = createLocalSoloStore({ storage: f.storage }); assert.deepEqual(list(restored, 'A'), []);
  assert.equal(read(restored, 'A', started.reply.helpId), null); assert.equal(f.store.status().persistent, false, 'successful later storage access never silently upgrades the in-memory owner');
});

test('NX150 account A/B isolation and terminal disposed callbacks, including immediately before a write', async t => {
  const a = await session(); t.after(() => a.dispose()); const producer = engine(a), done = complete(a, producer);
  const b = await session({ storage: a.storage, accountId: 'B' }); t.after(() => b.dispose()); const other = engine(b);
  assert.equal(a.store, b.store); assert.deepEqual(list(b.store, 'B'), []); assert.equal(read(b.store, 'B', done.result.receipt.helpId), null);
  refuses(other.submit(done.intent), 'help_unavailable'); complete(b, other); assert.equal(list(a.store, 'A').length, 1); assert.equal(list(a.store, 'B').length, 1);
  // Enabled device: HUD id changes never move the receipt owner (v2=0 HUD loss is covered in nx150_help_ui).
  a.setAccount('B'); const writes = a.storage.writes.length; assert.equal(producer.submit(done.intent).replayed, true); assert.equal(a.storage.writes.length, writes);
  assert.deepEqual(list(a.store, 'A').length, 1); assert.equal(list(a.store, 'B').length, 1);
  // Declared server authority loss stays terminal, including after the HUD returns to A.
  a.game.net.cfg = { v2: true }; a.game.net.economyAccountId = () => 'B'; a.game.net.online = true;
  refuses(producer.submit(done.intent), 'session_unavailable'); assert.equal(a.storage.writes.length, writes);
  a.setAccount('A'); refuses(producer.start(done.started.intent), 'session_unavailable');
  other.dispose(); other.dispose(); refuses(other.start({ occurrenceId: occurrenceAt(b.now()).id, requestId: request() }), 'session_unavailable');
  const c = await session(); t.after(() => c.dispose()); let live = true;
  const revoked = engine(c, { current: () => live, weather: () => { live = false; return false; } });
  refuses(revoked.start({ occurrenceId: occurrenceAt(c.now()).id, requestId: request() }), 'session_unavailable'); assert.equal(c.store.get('v2.street_help:A'), undefined);
});

test('NX150 committed readers use one account key, never write or consult policy, propagate read errors and reject incomplete rows', async t => {
  const f = await session(); t.after(() => f.dispose()); const done = complete(f, engine(f)), row = done.result.receipt, reads = [];
  const reader = { ...f.store, get(key) { reads.push(key); return f.store.get(key); }, set() { assert.fail('reader write'); }, tx() { assert.fail('reader transaction'); } };
  assert.deepEqual(list(reader, 'A', { limit: 500 }), [row]); assert.deepEqual(read(reader, 'A', row.helpId), row); assert.deepEqual(reads, ['v2.street_help:A', 'v2.street_help:A']);
  for (const limit of [0, -1, 1.5, Infinity, NaN, '1', null]) assert.throws(() => list(reader, 'A', { limit }), RangeError);
  assert.equal(read(reader, 'A', 'missing'), null); assert.equal(read(reader, 'B', row.helpId), null);
  for (const method of [() => read({ ...reader, get() { throw Error('fixture read failed'); } }, 'A', row.helpId),
    () => list({ ...reader, get() { throw Error('fixture read failed'); } }, 'A')]) assert.throws(method, /fixture read failed/);
  const original = f.store.get('v2.street_help:A');
  for (const change of [r => { delete r.leadNpcId; }, r => { delete r.completedAt; }, r => { r.accountId = 'B'; }, r => { r.status = 'pending'; },
    r => { r.completedAt = r.startedAt - 1; }, r => { r.startedAt += .5; }, r => { r.taskHash = '0'.repeat(63); }, r => { r.proofHash = r.proofHash.toUpperCase(); }, r => { r.points = 8; }]) {
    const broken = structuredClone(original); change(broken.helps[row.helpId]); f.store.set('v2.street_help:A', broken);
    assert.equal(read(f.store, 'A', row.helpId), null); assert.deepEqual(list(f.store, 'A'), []);
  }
  f.store.set('v2.street_help:A', original);
  const noInternals = structuredClone(original); delete noInternals.tasks; delete noInternals.requests; delete noInternals.occurrences;
  f.store.set('v2.street_help:A', noInternals); assert.deepEqual(read(f.store, 'A', row.helpId), row, 'immutable archive does not depend on requests or current mapping');
});

test('NX150 archive caps at 128 in stable ascending helpId order without evicting any success, task or replay receipt', { timeout: 120000 }, async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), done = [];
  for (let day = 0; day < 5000 && done.length < 130; day++) {
    for (const occurrence of streetScheduleForDay(data.tables, 'K2', day)) {
      if (occurrence.type !== 'xe_chet_may' || occurrence.startHour < 8 || occurrence.startHour > 18) continue;
      const at = instant(day, occurrence.startHour) + 1000;
      if (!stateAt(at).talkable) continue;
      f.setTime(at); done.push(complete(f, producer));
      if (done.length === 130) break;
    }
  }
  assert.equal(done.length, 130);
  const sorted = done.map(item => item.result.receipt).sort((a, b) => a.helpId < b.helpId ? -1 : a.helpId > b.helpId ? 1 : 0);
  assert.deepEqual(list(f.store, 'A'), sorted.slice(0, 128)); assert.deepEqual(list(f.store, 'A', { limit: 1e20 }), sorted.slice(0, 128));
  assert.deepEqual(list(f.store, 'A', { limit: 3 }), sorted.slice(0, 3));
  const envelope = f.store.get('v2.street_help:A');
  assert.equal(Object.keys(envelope.helps).length, 130); assert.equal(Object.keys(envelope.occurrences).length, 130);
  assert.equal(Object.keys(envelope.tasks).length, 130); assert.equal(Object.keys(envelope.requests).length, 260);
  assert.deepEqual(read(f.store, 'A', done[0].result.receipt.helpId), done[0].result.receipt);
  assert.equal(producer.submit(done[0].intent).replayed, true); assert.equal(producer.start(done[0].started.intent).replayed, true);
});

test('NX150 lease loss inside set rolls back, and disposal cannot revive a replay or create a fallback binding', async t => {
  const f = await session(); t.after(() => f.dispose()); let live = true;
  const wrapped = { ...f.store, set(key, value) { f.store.set(key, value); live = false; } };
  const producer = engine(f, { store: wrapped, current: () => live });
  refuses(producer.start({ occurrenceId: occurrenceAt(f.now()).id, requestId: request() }), 'session_unavailable');
  assert.equal(f.store.get('v2.street_help:A'), undefined);
  live = true; refuses(producer.start({ occurrenceId: occurrenceAt(f.now()).id, requestId: request() }), 'session_unavailable');
  for (const missing of ['store', 'accountId', 'current', 'now', 'position', 'weather']) {
    const options = { store: f.store, accountId: 'A', current: () => true, now: f.now, position: () => f.game.pState.pos, weather: () => false, data };
    delete options[missing]; assert.throws(() => createSoloStreetHelp(options), /street_help_binding/);
  }
});

test('NX150 a real K5 schedule becoming asleep during mechanic input refuses submit', async t => {
  const f = await session(); t.after(() => f.dispose()); let chosen;
  for (let day = 0; day < 100 && !chosen; day++) for (const occurrence of streetScheduleForDay(data.tables, 'K5', day)) {
    if (occurrence.type !== 'xe_chet_may') continue;
    const at = instant(day, 7) + 1000, end = at + 240700;
    if (7 < occurrence.startHour || 7.9 >= occurrence.endHour) continue;
    if (stateAt(at - 2000, data.records[1]).talkable && stateAt(end, data.records[1]).activity === 'sleep') { chosen = { at, occurrence }; break; }
  }
  assert.ok(chosen, 'canonical K5 occurrence spans the real sleep transition'); f.setTime(chosen.at);
  // Start within NYEa's existing two-second schedule grace, then submit while
  // the same real lead is asleep. The producer never supplies a sleep override.
  const producer = engine(f, { position: () => { const s = stateAt(f.now() === chosen.at ? chosen.at - 2000 : f.now(), data.records[1]); return { x: s.x, z: s.z }; } });
  const reply = producer.start({ occurrenceId: chosen.occurrence.id, requestId: request() }); assert.equal(reply.ok, true);
  const proof = inputs(f, reply); refuses(producer.submit(proof), 'npc_asleep'); assert.equal(read(f.store, 'A', reply.helpId), null);
});

test('NX150 retained producer seed must still agree with the retained mechanic task', async t => {
  const f = await session(); t.after(() => f.dispose()); const producer = engine(f), started = start(f, producer), proof = inputs(f, started.reply);
  const pending = f.store.get('v2.street_help:A'); pending.tasks[started.reply.helpId].seed = request();
  f.store.set('v2.street_help:A', pending);
  refuses(producer.submit(proof), 'invalid_state'); assert.equal(read(f.store, 'A', started.reply.helpId), null);
});
