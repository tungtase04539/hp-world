import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createNpcSolo } from '../../js/v2/solo/npc.js';
import { createSoloStreetHelp, listSoloStreetHelpSuccesses, readSoloStreetHelpSuccess } from '../../js/v2/solo/street_help.js';
import { createVendorLookup } from '../../js/shared/v2/npc80/vendor.js';
import { gameTime, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { streetScheduleForDay } from '../../js/shared/v2/world/street.js';
import { mountServiceJob } from '../../js/jobs4/service/index.js';
import { emit } from '../../js/gamehooks.js';
import { content } from './fixtures/g12_content.mjs';
import { session, instant, tables, data as helpData, occurrenceAt, stateAt, driveMechanic } from './fixtures/nx150/fixtures.mjs';

const npcData = content();
const vendorMap = JSON.parse(fs.readFileSync(new URL('../../content/v2/npc_vendors.json', import.meta.url), 'utf8'));
const vendorOf = createVendorLookup({ ...npcData, vendorMap, objects: tables.objects });
const vendorId = 'npc.n12_chi_hong', objectId = 'obj.buudien-tea';
const onShift = day => Array.from({ length: 24 }, (_, h) => instant(day, h + .5)).find(ms => vendorOf(objectId, ms) === vendorId);
const points = (f, id = vendorId) => f.store.get('npc80:A')?.state.npcs[id]?.points ?? 0;

async function fixture(t, { storage } = {}) {
  const previous = globalThis.fetch;
  globalThis.fetch = async url => new Response(fs.readFileSync(new URL(url)));
  t.after(() => { globalThis.fetch = previous; });
  const f = await session(storage ? { storage } : {}); t.after(() => f.dispose());
  f.game.npc80Options = { store: f.store }; f.game.interior = { active: false, snapshot: null };
  const options = { ...npcData, store: f.store, accountId: 'A', now: f.now, registry: f.registry,
    position: () => f.game.pState.pos, weather: () => false };
  const npc = createNpcSolo(options); t.after(() => npc.dispose?.()); emit('frame', 0, 0, f.game);
  assert.equal(f.integrated.wallet.credit('nx146_fact_funds', 1_500_000).ok, true);
  let serial = 0;
  async function purchase({ at = onShift(2), id = objectId, kind = 'tea', itemId, reqId = 'nx146_real_' + String(++serial).padStart(5, '0') } = {}) {
    f.setTime(at, false);
    const socket = tables.transit_geo.objects.find(row => row.id === id).interaction;
    f.game.pState.pos = { x: socket.x, z: socket.z };
    const intent = { objectId: id, reqId, ...(itemId ? { itemId } : {}) }, result = await f.registry.solo('world').buy(kind, intent);
    assert.equal(result.ok, true, JSON.stringify(result));
    return { intent, result, key: `w15:${kind}:${id}:${reqId}` };
  }
  return Object.assign(f, { npc, options, purchase });
}

function producer(f, extra = {}) {
  const adapter = f.registry.solo('npc');
  return createSoloStreetHelp({ store: adapter.store, accountId: adapter.accountId, current: adapter.current, data: helpData,
    now: f.now, position: () => f.game.pState.pos, weather: () => false, ...extra });
}
function completeHelp(f, service) {
  const occurrence = occurrenceAt(f.now()); assert.ok(occurrence);
  const startIntent = { occurrenceId: occurrence.id, requestId: randomUUID() }, started = service.start(startIntent);
  assert.equal(started.ok, true, JSON.stringify(started));
  const root = f.doc.createElement('section'); f.doc.body.append(root); const events = []; let finished = 0;
  const mounted = mountServiceJob({ enabled: true, jobId: 'sua_xe', root, task: started.task, tables: helpData.tables,
    clock: { now: () => f.now() - started.startedAt }, input: { target: root },
    runner: { record: event => events.push(structuredClone(event)), finish: () => finished++, cancel: () => assert.fail('unexpected cancellation') } });
  try {
    driveMechanic({ task: started.task, root, at: ms => { f.setTime(started.startedAt + ms); mounted.update(); } });
    assert.equal(finished, 1);
  } finally { mounted.dispose(); root.remove(); }
  const submitIntent = { helpId: started.helpId, requestId: randomUUID(), events }, result = service.submit(submitIntent);
  assert.equal(result.ok, true, JSON.stringify(result));
  return { startIntent, started, submitIntent, result, row: result.receipt };
}

test('NX146 default constructor drains a real committed vendor purchase once through state', async t => {
  const fetchBefore = globalThis.fetch;
  globalThis.fetch = async url => new Response(fs.readFileSync(new URL(url)));
  t.after(() => { globalThis.fetch = fetchBefore; });
  const f = await session({ singleton: true });
  t.after(() => f.dispose());
  f.game.npc80Options = { store: f.store };
  const accountId = f.registry.solo('npc').accountId;
  const npc = createNpcSolo({ ...npcData, store: f.store, accountId, now: f.now,
    position: () => f.game.pState.pos, weather: () => false });
  t.after(() => npc.dispose?.());
  emit('frame', 0, 0, f.game);
  assert.equal(f.store.status().persistent, true);

  const objectId = 'obj.buudien-tea', vendorId = 'npc.n12_chi_hong';
  const at = Array.from({ length: 24 }, (_, h) => instant(2, h + .5))
    .find(ms => vendorOf(objectId, ms) === vendorId);
  assert.ok(at, 'the production vendor is at its authored work anchor');
  f.setTime(at, false);
  const socket = tables.transit_geo.objects.find(row => row.id === objectId).interaction;
  f.game.pState.pos = { x: socket.x, z: socket.z };
  const purchase = await f.registry.solo('world').buy('tea', { objectId, reqId: 'nx146_default_01' });
  assert.equal(purchase.ok, true, JSON.stringify(purchase));
  assert.equal(purchase.vendorId, vendorId);
  assert.ok(purchase.chargedPrice > 0);
  const source = f.store.get('v2.world.receipts'), wallet = f.store.get('v2.wallet');
  const state = npc.state();
  assert.equal(state.ok, true);
  assert.equal(state.state.npcs[vendorId]?.points ?? 0, 1,
    'a real committed vendor purchase must grant +1 to its recorded vendor');
  assert.deepEqual(npc.state().state, state.state);
  assert.deepEqual(f.store.get('v2.world.receipts'), source, 'draining never mutates producer receipts');
  assert.deepEqual(f.store.get('v2.wallet'), wallet, 'draining never charges again');
  assert.equal(f.store.get('npc80:solo'), undefined, 'the NYEb account is used without fallback');
});

test('NX146 four real buys persist 1/1/1/0 receipts and the fourth remains terminal next game day', async t => {
  const f = await fixture(t), bought = [];
  for (let n = 0; n < 4; n++) {
    bought.push(await f.purchase());
    assert.equal(f.npc.state().ok, true);
  }
  assert.equal(points(f), 3);
  const envelope = f.store.get('npc80:A'), saved = bought.map(row => envelope.completionReceipts['world_buy:' + row.key]);
  assert.deepEqual(saved.map(row => [row.ok, row.gained]), [[true, 1], [true, 1], [true, 1], [true, 0]]);
  for (const row of bought) assert.equal(envelope.state.completions['world_buy:' + row.key], 'buy:' + vendorId);
  f.setTime(onShift(3), false); const balance = f.integrated.wallet.balance(), sources = f.store.get('v2.world.receipts');
  for (const row of bought) assert.equal((await f.registry.solo('world').buy('tea', row.intent)).replay, true);
  const restored = createNpcSolo(f.options); t.after(() => restored.dispose?.()); emit('frame', 0, 0, f.game);
  assert.equal(restored.state().state.npcs[vendorId].points, 3);
  const replay = restored.trustedCompletion({ source: 'world_buy', completionId: bought[3].key, requestId: randomUUID() });
  assert.deepEqual(replay, saved[3]); assert.equal(f.integrated.wallet.balance(), balance);
  assert.deepEqual(f.store.get('v2.world.receipts'), sources);
  await f.purchase({ at: onShift(3) }); assert.equal(restored.state().state.npcs[vendorId].points, 4);
});

test('NX146 delayed purchases use their recorded game day rather than the state drain day', async t => {
  const f = await fixture(t), old = await f.purchase({ at: onShift(2) });
  await f.purchase({ at: onShift(3) });
  f.setTime(onShift(20), false);
  const state = f.npc.state().state.npcs[vendorId];
  assert.equal(state.points, 2);
  assert.deepEqual(state.purchaseDays, { [gameTime(onShift(2)).day]: 1, [gameTime(onShift(3)).day]: 1 });
  assert.equal(state.purchaseDays[gameTime(f.now()).day], undefined);
  assert.equal(f.store.get('v2.world.receipts')[old.key].at, onShift(2));
});

test('NX146 off-shift, no-vendor and free transactions have no buy gain; malformed and legacy receipts never backfill', async t => {
  const f = await fixture(t);
  const off = Array.from({ length: 24 }, (_, h) => instant(2, h + .5)).find(at => vendorOf(objectId, at) === null);
  assert.ok(off); const noShift = await f.purchase({ at: off }); assert.equal(noShift.result.vendorId, null);
  const unmapped = tables.objects.positions.find(row => row.kind === 'vending' && !vendorMap.rows.some(v => v.objectId === row.id));
  assert.ok(unmapped); assert.equal((await f.purchase({ id: unmapped.id, kind: 'vending', itemId: tables.world_v2.vending[0].id })).result.vendorId, null);
  const tap = tables.objects.positions.find(row => row.kind === 'public_tap'); await f.purchase({ id: tap.id, kind: 'tap' });
  assert.equal(Object.keys(f.npc.state().state.npcs).length, 0);
  const good = await f.purchase(), source = f.store.get('v2.world.receipts');
  for (const mutation of [row => { delete row.version; }, row => { delete row.vendorId; }, row => { row.vendorId = null; },
    row => { row.at += .5; }, row => { row.r.ok = false; }, row => { row.chargedPrice = 0; },
    row => { row.itemId = 'gift.unknown'; }, row => { row.i = '{'; }, row => { row.r.chargedPrice++; }]) {
    const broken = structuredClone(source); mutation(broken[good.key]); f.store.set('v2.world.receipts', broken);
    assert.equal(points(f), 0); assert.equal(Object.keys(f.npc.state().state.npcs).length, 0);
  }
  f.store.set('v2.world.receipts', source); assert.equal(f.npc.state().state.npcs[vendorId].points, 1);
});

test('NX146 state and relationship commands drain before reducing while preserving talk and trusted favour receipts', async t => {
  const f = await fixture(t), bought = await f.purchase();
  const target = npcData.records.find(r => r.id === vendorId), at = f.now();
  const state = f.npc.npcState(target.id, at); assert.equal(state.talkable, true);
  f.game.pState.pos = { x: state.x, z: state.z };
  const talk = { npcId: target.id, requestId: randomUUID() }, first = f.npc.talk(talk);
  assert.equal(first.gained, 2); assert.equal(first.points, 3);
  const withFavour = createNpcSolo({ ...f.options, completions: { resolve: () => ({ kind: 'favour', npcId: target.id }) } });
  t.after(() => withFavour.dispose?.());
  const trusted = { source: 'nx146_favour', completionId: 'real_owner_fact', requestId: randomUUID() };
  const favour = withFavour.trustedCompletion(trusted); assert.equal(favour.gained, 10);
  const data = f.store.get('npc80:A'); data.metadata = { retained: true }; data.state.flags = { retained: true };
  data.state.npcs[target.id].extra = { retained: true }; f.store.set('npc80:A', data);
  await f.purchase({ at: at + GAME_DAY_S * 1000 });
  const current = withFavour.state(), after = f.store.get('npc80:A');
  assert.equal(current.state.npcs[target.id].points, 14);
  assert.deepEqual(after.metadata, data.metadata); assert.deepEqual(after.state.flags, data.state.flags);
  assert.deepEqual(after.state.npcs[target.id].extra, data.state.npcs[target.id].extra);
  assert.deepEqual(after.receipts[talk.requestId], data.receipts[talk.requestId]);
  assert.deepEqual(after.receipts[trusted.requestId], data.receipts[trusted.requestId]);
  assert.deepEqual(after.completionReceipts['world_buy:' + bought.key], data.completionReceipts['world_buy:' + bought.key]);
  assert.deepEqual(withFavour.talk(talk), first); assert.deepEqual(withFavour.trustedCompletion(trusted), favour);
});

test('NX146 help points come only from the real start/submit mechanic success and remain replay safe', async t => {
  const f = await fixture(t), service = producer(f); t.after(() => service.dispose());
  const wallet = f.store.get('v2.wallet');
  const pending = service.start({ occurrenceId: occurrenceAt(f.now()).id, requestId: randomUUID() }); assert.equal(pending.ok, true);
  assert.equal(readSoloStreetHelpSuccess(f.store, 'A', pending.helpId), null);
  assert.equal(Object.keys(f.npc.state().state.npcs).length, 0, 'starting or entering an event is not help');
  const completed = completeHelp(f, service), before = f.store.get('v2.street_help:A');
  const state = f.npc.state(), lead = completed.row.leadNpcId;
  assert.equal(state.state.npcs[lead].points, 8);
  assert.equal(f.store.get('npc80:A').completionReceipts['street_events:' + completed.row.helpId].gained, 8);
  assert.deepEqual(service.submit(completed.submitIntent), { ...completed.result, replayed: true });
  assert.deepEqual(service.submit({ ...completed.submitIntent, requestId: randomUUID() }), { ...completed.result, replayed: true });
  f.game.pState.pos = { x: 1e7, z: 1e7 }; f.setTime(instant(100, 1), false);
  assert.equal(f.npc.state().state.npcs[lead].points, 8); assert.deepEqual(f.store.get('v2.street_help:A'), {
    ...before, requests: f.store.get('v2.street_help:A').requests,
  });
  assert.deepEqual(f.store.get('v2.wallet'), wallet);
});

test('NX146 pending, abandoned, foreign and incomplete helps produce no relationship gain', async t => {
  const f = await fixture(t), service = producer(f), pending = service.start({ occurrenceId: occurrenceAt(f.now()).id, requestId: randomUUID() });
  assert.equal(pending.ok, true); assert.equal(Object.keys(f.npc.state().state.npcs).length, 0);
  service.dispose(); f.setTime(instant(3, 12)); assert.equal(Object.keys(f.npc.state().state.npcs).length, 0);
  f.setTime(instant(2, 8) + 1000);
  const next = producer(f), done = completeHelp(f, next); t.after(() => next.dispose());
  const original = f.store.get('v2.street_help:A');
  for (const mutate of [row => { row.accountId = 'B'; }, row => { row.status = 'pending'; }, row => { delete row.completedAt; },
    row => { row.taskHash = 'bad'; }, row => { row.completedAt += .5; }, row => { row.proofHash = '0'.repeat(63); }]) {
    const broken = structuredClone(original); mutate(broken.helps[done.row.helpId]); f.store.set('v2.street_help:A', broken);
    assert.equal(Object.keys(f.npc.state().state.npcs).length, 0);
  }
  f.store.set('v2.street_help:B', original); f.store.set('v2.street_help:A', { schema: 'street-help/1', helps: {} });
  assert.equal(Object.keys(f.npc.state().state.npcs).length, 0, 'no enumeration or fallback to a different help account');
  f.store.set('v2.street_help:A', original);
  assert.equal(f.npc.state().state.npcs[done.row.leadNpcId].points, 8);
});

test('NX146 130 real help successes are drained beyond the first 128 consumed archive rows', { timeout: 120000 }, async t => {
  const f = await fixture(t), service = producer(f), done = []; t.after(() => service.dispose());
  for (let day = 0; day < 5000 && done.length < 130; day++) {
    for (const occurrence of streetScheduleForDay(helpData.tables, 'K2', day)) {
      if (occurrence.type !== 'xe_chet_may' || occurrence.startHour < 8 || occurrence.startHour > 18) continue;
      const at = instant(day, occurrence.startHour) + 1000;
      if (!stateAt(at).talkable) continue;
      f.setTime(at); done.push(completeHelp(f, service)); if (done.length === 130) break;
    }
  }
  assert.equal(done.length, 130);
  const source = f.store.get('v2.street_help:A'), lead = done[0].row.leadNpcId;
  assert.equal(listSoloStreetHelpSuccesses(f.store, 'A').length, 128);
  assert.equal(f.npc.state().state.npcs[lead].points, 128 * 8);
  assert.equal(f.npc.state().state.npcs[lead].points, 130 * 8);
  assert.equal(f.npc.state().state.npcs[lead].points, 130 * 8);
  assert.equal(Object.keys(f.store.get('npc80:A').completionReceipts).length, 130);
  assert.deepEqual(f.store.get('v2.street_help:A'), source, 'no producer receipt or archive cursor is changed');
});

test('NX146 fact adapters return exact facts without mutable policy, clocks, position or source writes', async t => {
  const f = await fixture(t), service = producer(f), done = completeHelp(f, service); t.after(() => service.dispose());
  const bought = await f.purchase();
  const { soloWorldBuyFacts } = await import('../../js/v2/solo/npc_facts_world.js');
  const { soloStreetHelpFacts } = await import('../../js/v2/solo/npc_facts_events.js');
  const keys = [], readOnly = { ...f.store, get(key) { keys.push(key); return f.store.get(key); }, set() { assert.fail('source write'); } };
  assert.deepEqual(soloWorldBuyFacts(readOnly, 'A'), [{ kind: 'buy', npcId: vendorId, completionId: bought.key }]);
  assert.deepEqual(soloStreetHelpFacts(readOnly, 'A'), [{ kind: 'event', npcId: done.row.leadNpcId, completionId: done.row.helpId }]);
  assert.ok(keys.every(key => ['npc80:A', 'v2.world.receipts', 'v2.street_help:A'].includes(key)));
  assert.deepEqual(soloStreetHelpFacts(readOnly, 'B'), []);
  for (const limit of [0, -1, 1.5, Infinity, NaN, '1', null]) {
    assert.throws(() => soloWorldBuyFacts(readOnly, 'A', { limit }), RangeError);
    assert.throws(() => soloStreetHelpFacts(readOnly, 'A', { limit }), RangeError);
  }
  const failure = { ...readOnly, get() { throw Error('nx146_source_storage_failure'); } };
  assert.throws(() => soloStreetHelpFacts(failure, 'A'), /nx146_source_storage_failure/);
  assert.throws(() => soloWorldBuyFacts(failure, 'A'), /nx146_source_storage_failure/);
});

function wrappedNpc(f, { get, set, current = () => true } = {}) {
  f.npc.dispose?.();
  const raw = f.store;
  const store = { ...raw, get: key => get ? get(key, raw) : raw.get(key), set: (key, value) => set ? set(key, value, raw) : raw.set(key, value),
    tx: fn => raw.tx(() => fn(store)) };
  const adapters = new Map(f.registry.features().map(name => { const old = f.registry.solo(name); return [name, { ...old, store,
    current: () => current() && (!old.current || old.current()) }]; }));
  const registry = { enabled: f.registry.enabled, solo: name => adapters.get(name) ?? null };
  f.game.npc80Options.store = store;
  const npc = createNpcSolo({ ...f.options, store, registry }); emit('frame', 0, 0, f.game);
  return npc;
}

test('NX146 callback write failures roll back the entire drain and retain real producer receipts for retry', async t => {
  const f = await fixture(t); await f.purchase(); await f.purchase();
  const source = f.store.get('v2.world.receipts'), wallet = f.store.get('v2.wallet'); let writes = 0, broken = true;
  const npc = wrappedNpc(f, { set(key, value, raw) { raw.set(key, value); if (key === 'npc80:A' && ++writes === 2 && broken) throw Error('nx146_write_failure'); } });
  t.after(() => npc.dispose?.());
  assert.throws(() => npc.state(), /nx146_write_failure/);
  assert.equal(f.store.get('npc80:A'), undefined); assert.deepEqual(f.store.get('v2.world.receipts'), source); assert.deepEqual(f.store.get('v2.wallet'), wallet);
  broken = false; assert.equal(npc.state().state.npcs[vendorId].points, 2);
});

test('NX146 source storage faults throw and identity loss inside tx rolls back without reviving', async t => {
  const f = await fixture(t); await f.purchase(); let broken = true;
  const npc = wrappedNpc(f, { get(key, raw) { if (key === 'v2.street_help:A' && broken) throw Error('nx146_help_read_failure'); return raw.get(key); } });
  t.after(() => npc.dispose?.());
  assert.throws(() => npc.state(), /nx146_help_read_failure/); assert.equal(f.store.get('npc80:A'), undefined);
  broken = false; assert.equal(npc.state().state.npcs[vendorId].points, 1);
  await f.purchase(); let live = true;
  const stale = wrappedNpc(f, { current: () => live, set(key, value, raw) { raw.set(key, value); if (key === 'npc80:A') live = false; } });
  t.after(() => stale.dispose?.());
  const before = f.store.get('npc80:A'); assert.deepEqual(stale.state(), { ok: false, code: 'NO_SESSION' });
  assert.deepEqual(f.store.get('npc80:A'), before); live = true; assert.equal(stale.state().ok, false);
});

test('NX146 real help success and its +8 receipt survive two fresh native processes using the persisted G20 document', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx146-help-durable-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const storage = {
    getItem(key) { try { return fs.readFileSync(path.join(directory, encodeURIComponent(key)), 'utf8'); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } },
    setItem(key, value) { fs.writeFileSync(path.join(directory, encodeURIComponent(key)), value); },
  };
  const f = await fixture(t, { storage }), service = producer(f), done = completeHelp(f, service); t.after(() => service.dispose());
  assert.equal(f.store.status().persistent, true); assert.equal(f.store.get('npc80:A'), undefined);
  const script = `
    import fs from 'node:fs'; import path from 'node:path';
    import { createLocalSoloStore } from './js/v2/solo/store.js';
    import { createSoloWallet } from './js/v2/solo/wallet.js';
    import { createNpcSolo } from './js/v2/solo/npc.js';
    import { createSoloStreetHelp, readSoloStreetHelpSuccess } from './js/v2/solo/street_help.js';
    import { createV2Registry } from './js/v2/registry.js';
    import { content } from './tests/v2/fixtures/g12_content.mjs';
    import { tables, data } from './tests/v2/fixtures/nx150/fixtures.mjs';
    const [directory, startJSON, submitJSON] = process.argv.slice(1);
    const storage = { getItem(key) { try { return fs.readFileSync(path.join(directory, encodeURIComponent(key)), 'utf8'); }
      catch(error) { if(error.code === 'ENOENT') return null; throw error; } },
      setItem(key,value) { fs.writeFileSync(path.join(directory,encodeURIComponent(key)),value); } };
    const store = createLocalSoloStore({storage}), registry = createV2Registry().init({v2:{buildFlag:true}});
    const wallet = createSoloWallet({store,tables});
    registry.registerSolo('wallet',{store,wallet}); registry.registerSolo('npc',{store,accountId:'A',current:()=>true});
    const service = createSoloStreetHelp({store,accountId:'A',current:()=>true,data,
      now:()=>{throw Error('producer replay sampled time');},position:()=>{throw Error('producer replay sampled position');},weather:()=>false});
    const replay = service.submit(JSON.parse(submitJSON)), startReplay = service.start(JSON.parse(startJSON));
    const npc = createNpcSolo({...content(),store,accountId:'A',registry,now:()=>{throw Error('fact drain sampled mutable time');}});
    const state = npc.state(), row = readSoloStreetHelpSuccess(store,'A',replay.receipt.helpId);
    console.log(JSON.stringify({persistent:store.status().persistent,row,replayed:replay.replayed,startReplayed:startReplay.replayed,
      points:state.state.npcs[row.leadNpcId].points,receipts:Object.keys(store.get('npc80:A').completionReceipts).length}));
    npc.dispose(); service.dispose();
  `;
  const run = () => JSON.parse(execFileSync(process.execPath, ['--import', fileURLToPath(new URL('../net/register.mjs', import.meta.url)),
    '--input-type=module', '-e', script, directory, JSON.stringify(done.startIntent), JSON.stringify(done.submitIntent)],
  { cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8', timeout: 30000 }));
  const first = run(), second = run();
  assert.equal(first.persistent, true); assert.equal(first.points, 8); assert.equal(first.receipts, 1);
  assert.equal(first.replayed, true); assert.equal(first.startReplayed, true); assert.deepEqual(first.row, done.row);
  assert.deepEqual(second, first, 'a new process reads the same permanent relationship receipt without another +8');
  assert.equal(f.npc.state().state.npcs[done.row.leadNpcId].points, 8);
  t.diagnostic('fresh native process replay: persistent=true, points=8, completionReceipts=1, repeated identically twice');
});
