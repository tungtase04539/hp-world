import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash, randomUUID} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices} from '../src/app.js';
import {createRouter} from '../src/http/router.js';
import {register as registerNpcs} from '../src/api/npc.js';
import {createNpcRel} from '../src/game/npc_rel.js';
import {createPlaytime} from '../src/game/playtime.js';
import {ledger} from '../src/game/quest3_store.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {fromInterim} from '../../js/shared/v2/npc80/convert.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime, vnDay} from '../../js/shared/v2/clock.js';
import {ledgerLimit} from '../../js/shared/v2/econ.js';
import {msUntilVnMidnight} from '../../js/shared/safety.js';

// Repository content only. No fixture depends on the mounted task attachments.
const read = name => JSON.parse(fs.readFileSync(new URL('../../' + name, import.meta.url), 'utf8'));
const catalog = read('content/v2/gifts.json');
const shops = read('content/v2/shops.json');
const index = read('content/v2/npc_index.json');
const realRecords = index.rows.map(row => fromInterim(read(row.interimFile), row));
assert.ok(realRecords.every(row => !row.error));
const npcId = realRecords[0].id;
const liked = catalog.items.find(item => realRecords[0].likes.some(g => g.tag === item.tag));
const neutral = catalog.items.find(item => ![...realRecords[0].likes, ...realRecords[0].dislikes].some(g => g.tag === item.tag));
const disliked = catalog.items.find(item => realRecords[0].dislikes.some(g => g.tag === item.tag));
const start = V2_CLOCK_EPOCH_MS + Math.floor(10 * GAME_DAY_S * 1000 / 24);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const buyHash = i => hash(['npc-gift/1:buy', 'buy', i.shopId, i.itemId, i.requestId.toLowerCase()]);
const debitKey = (id, requestId) => `npc_gift_buy:${id.toLowerCase()}:${requestId.toLowerCase()}`;

// A stationary, always awake schedule isolates transaction/slot tests. Separate
// schedule tests below use the authored NPC80 schedules and geometry unchanged.
function fixtureContent() {
 const records = realRecords.slice(0, 2).map(r => ({...r, schedule: [{from: 0, to: 24, activity: 'work', rain: 'shelter'}]}));
 return {records, anchors: {points: {dry: {x: 0, z: 0, face: 0}, wet: {x: 30, z: 0, face: 0}},
  npcs: Object.fromEntries(records.map(r => [r.id, {blocks: [{dry: 'dry', wet: 'wet'}]}]))},
 paths: {walkSpeed: 1, rideSpeed: 3, routes: {dry: {points: [[0, 0]], cum: [0], length: 0}, wet: {points: [[30, 0]], cum: [0], length: 0}},
  npcBlocks: Object.fromEntries(records.map(r => [r.id, {dry: ['dry'], wet: ['wet']}]))}};
}

async function setup(t, {dir = 'memory', content = fixtureContent()} = {}) {
 const raw = await createDb({driver: 'pglite', pgliteDir: dir});
 await migrate(raw);
 let at = start, fault, ctx = {sessionId: 'active-session', canPlay: true, age: '18+', position: {x: 0, z: 0}}, rain = false;
 const scope = new AsyncLocalStorage();
 const trace = [], events = [], stops = [];
 const db = {...raw, async tx(fn) {
  return raw.tx(q => scope.run(true, async () => {
   const inspect = async sql => {
    trace.push(sql);
    if (!fault?.match.test(sql)) return;
    const mode = fault.mode; fault = undefined;
    if (mode === 'sql') await q.query('SELECT nx144_missing_sql_column');
    if (mode === 'range-prototype') throw new RangeError('toString');
    if (mode === 'range-sqlstate') throw Object.assign(new RangeError('insufficient_funds'), {code: '22003', severity: 'ERROR'});
    if (mode === 'commit') return;
    throw Error('nx144_forced_failure');
   };
   let rejectCommit = false;
   const checked = async (sql, p, method) => {
    if (fault?.mode === 'commit' && fault.match.test(sql)) rejectCommit = true;
    await inspect(sql); return q[method](sql, p);
   };
   const result = await fn({...q, query: (sql, p) => checked(sql, p, 'query'), one: (sql, p) => checked(sql, p, 'one')});
   if (rejectCommit) throw Error('nx144_forced_rollback');
   return result;
  }));
 }};
 const bus = createV2Bus();
 bus.on('v2.relationship.gain', event => { assert.notEqual(scope.getStore(), true, 'emit after COMMIT'); events.push(event); });
 const authority = async id => {
  assert.notEqual(scope.getStore(), true, 'gift authority must resolve outside db.tx');
  await raw.one('SELECT id FROM accounts WHERE id=$1', [id]);
  return typeof ctx === 'function' ? ctx(id) : ctx;
 };
 let app;
 function mount() {
  app = {...createServices(), db, http: createRouter(), config: {v2: {enabled: true}}, nowMs: () => at, onStop: fn => stops.push(fn), log: {warn() {}}};
  app.provide('auth', {verifyAccess: async token => ({sub: token})});
  app.provide('chat', {isBanned: async () => false});
  app.provide('playtime', createPlaytime({db, now: () => at}));
  app.provide('v2bus', bus);
  registerNpcs(app, {content, authority, weather: () => rain});
 }
 mount();
 t.after(async () => { for (const stop of stops.reverse()) await stop(); await raw.close(); });
 async function account(balance = 1000000, age = '18+') {
  const id = (await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id', [age])).id;
  if (balance) await db.tx(async q => {
   await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [id]);
   await ledger(q, id, `nx144_open:${id}`, 'nx144_fixture', balance);
  });
  return id;
 }
 async function request(id, json, route = '/v1/npc/gift', method = 'POST') {
  let reply;
  // Advance the real route limiter's injected time without crossing a game day.
  at += 251;
  await app.http.handle({method, path: route, headers: id ? {authorization: `Bearer ${id}`} : {}, body: async () => Buffer.from(JSON.stringify(json ?? {}))},
   {sent: false, send(status, _headers, body) { this.sent = true; reply = {status, body: JSON.parse(body)}; }});
  return reply;
 }
 async function shop(owner, item = liked, {kind = 'stall', open = true, type = item.shopTypes[0], position = {x: 0, z: 0}, shopId} = {}) {
  const lot = shops.lots.find(l => l.kind === kind);
  shopId ??= lot?.id ?? `lot.k1.nx144_${randomUUID().replaceAll('-', '')}`;
  await db.query('INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [shopId, kind, lot?.zone ?? 'K1']);
  await db.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open,data)
   VALUES($1,$2,$3,'rent',0,$4,1,$5,$5,$6,$7)`, [shopId, kind, owner, 'nx144_shop:' + randomUUID(), vnDay(at), open, {shopType: type, position, stock: [{id: type, quantity: 7}]}]);
  return shopId;
 }
 async function presence(id, location, expires = at + 60000) {
  if (!location) return db.query('DELETE FROM game.interior_presence WHERE account_id=$1', [id]);
  const room = await db.one('INSERT INTO game.interior_rooms(location,shard) VALUES($1,0) ON CONFLICT(location,shard) DO UPDATE SET location=$1 RETURNING id', [location]);
  await db.query('INSERT INTO game.interior_presence(account_id,room_id,expires_at) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET room_id=$2,expires_at=$3', [id, room.id, new Date(expires)]);
 }
 const wallet = async id => (await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id]))?.balance ?? 0;
 const counts = async id => (await db.one(`SELECT
  (SELECT count(*)::int FROM wallet_ledger WHERE account_id=$1 AND source='npc_gift_buy') AS debits,
  (SELECT count(*)::int FROM v2_npc_rel_receipts WHERE account_id=$1 AND completion_key LIKE 'gift_item:%') AS consumed,
  (SELECT count(*)::int FROM v2_npc_rel WHERE account_id=$1) AS relationships`, [id]));
 async function seedOwned(id, shopId, item = liked, requestId = randomUUID()) {
  const intent = {mode: 'buy', shopId, itemId: item.id, requestId};
  const result = {ok: true, schema: 'npc-gift-purchase/1', purchaseId: requestId.toLowerCase(), itemId: item.id, tag: item.tag, shopId, shopType: item.shopTypes[0], price: item.price, ledgerKey: debitKey(id, requestId)};
  await db.tx(async q => {
   await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [id]);
   await ledger(q, id, result.ledgerKey, 'npc_gift_buy', -item.price, 'none', 'expense');
   await q.query('INSERT INTO v2_npc_rel_receipts(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4)', [id, requestId, buyHash(intent), result]);
  });
  return result;
 }
 return {db, raw, request, account, shop, presence, wallet, counts, seedOwned, events, trace, content,
  npc: () => app.get('npcRel'), mount, stop: () => app.get('npcRel').stop(), time: () => at, setTime: ms => {at = ms;}, context: value => {ctx = value;}, rain: value => {rain = value;}, fault: (match, mode = 'before') => {fault = {match, mode};}};
}

test('NX144 A1 authenticated existing-shape route consumes a committed owned unit and adds +6', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 const owned = await run.seedOwned(id, shopId), before = await run.wallet(id);
 const intent = {npcId, itemId: liked.id, requestId: randomUUID()};
 const reply = await run.request(id, intent);
 t.diagnostic(`route POST /v1/npc/gift status=${reply.status} body=${JSON.stringify(reply.body)}`);
 assert.equal(reply.status, 200, 'base must fail here with 503/GIFT_UNAVAILABLE, never an import error');
 assert.equal(reply.body.gained, 6);
 assert.equal(reply.body.purchaseId, owned.purchaseId);
 assert.equal(await run.wallet(id), before);
 assert.deepEqual(await run.counts(id), {debits: 1, consumed: 1, relationships: 1});
 assert.equal(run.events.length, 1);
});

const buying = (shopId, item = liked, requestId = randomUUID()) => ({mode: 'buy', shopId, itemId: item.id, requestId});
const giving = (item = liked, to = npcId, purchaseId) => ({npcId: to, itemId: item.id, requestId: randomUUID(), ...(purchaseId ? {purchaseId} : {})});
const expectCode = (reply, code, status = 503) => assert.deepEqual(reply, {status, body: {error: code}});
const giftRows = (run, id) => run.db.query('SELECT * FROM v2_npc_rel WHERE account_id=$1 ORDER BY npc_id', [id]).then(r => r.rows);
const receiptRows = (run, id) => run.db.query('SELECT request_id,fingerprint,completion_key,result FROM v2_npc_rel_receipts WHERE account_id=$1 ORDER BY created_at,request_id', [id]).then(r => r.rows);
const active = position => ({sessionId: 'active-session', canPlay: true, age: '18+', position: position ?? {x: 0, z: 0}});

test('NX144 end to end: purchase mode then unchanged give shape debits the catalog price exactly once', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 const initial = await run.wallet(id), ownerWallet = await run.wallet(owner);
 const shopBefore = await run.db.one('SELECT * FROM v2_shop4_holders WHERE lot_id=$1', [shopId]);
 await run.presence(id, 'shop4:' + shopId);
 const buy = buying(shopId), purchase = await run.request(id, buy);
 assert.equal(purchase.status, 200, JSON.stringify(purchase));
 assert.deepEqual(purchase.body, {ok: true, schema: 'npc-gift-purchase/1', purchaseId: buy.requestId.toLowerCase(), itemId: liked.id,
  tag: liked.tag, shopId, shopType: liked.shopTypes[0], price: liked.price, ledgerKey: debitKey(id, buy.requestId)});
 assert.deepEqual(await run.counts(id), {debits: 1, consumed: 0, relationships: 0});
 assert.equal(run.events.length, 0, 'a gift purchase is not a world-buy relationship fact');
 await run.presence(id, null);
 const give = giving(), result = await run.request(id, give);
 assert.equal(result.status, 200, JSON.stringify(result)); assert.equal(result.body.gained, 6);
 assert.equal(result.body.purchaseId, purchase.body.purchaseId);
 run.context(null); // Replay does not need a present session, room or current slot.
 assert.deepEqual(await run.request(id, buy), purchase);
 assert.deepEqual(await run.request(id, give), result);
 assert.equal(initial - await run.wallet(id), liked.price);
 assert.equal(await run.wallet(owner), ownerWallet);
 assert.deepEqual(await run.db.one('SELECT * FROM v2_shop4_holders WHERE lot_id=$1', [shopId]), shopBefore);
 assert.deepEqual(await run.counts(id), {debits: 1, consumed: 1, relationships: 1});
 const immutable = await run.db.one('SELECT result FROM v2_npc_rel_receipts WHERE account_id=$1 AND request_id=$2', [id, buy.requestId]);
 assert.deepEqual(immutable.result, purchase.body);
 const debit = await run.db.one('SELECT source,amount FROM wallet_ledger WHERE idempotency_key=$1', [purchase.body.ledgerKey]);
 assert.deepEqual(debit, {source: 'npc_gift_buy', amount: -liked.price});
 assert.equal(run.events.length, 1);
 t.diagnostic(`buy+give wallet delta=${initial - await run.wallet(id)} catalog=${liked.price}; debit=1 consumption=1 gain=6`);
});

for (const [name, item, gained] of [['liked', liked, 6], ['neutral', neutral, 1], ['disliked', disliked, 0]]) {
 test(`NX144 ${name} gift applies the shared reducer: +${gained}, consumes one unit and gives no refund`, async t => {
  const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner, item);
  await run.presence(id, 'shop4:' + shopId);
  const before = await run.wallet(id), buy = await run.request(id, buying(shopId, item));
  assert.equal(buy.status, 200, JSON.stringify(buy)); await run.presence(id, null);
  const give = await run.request(id, giving(item));
  assert.equal(give.status, 200, JSON.stringify(give)); assert.equal(give.body.gained, gained);
  const row = (await giftRows(run, id))[0];
  assert.equal(row.points, gained); assert.equal(row.flags.g12.giftDays[vnDay(run.time())], true);
  assert.deepEqual(row.flags.g12.purchaseDays, {}); assert.deepEqual(row.flags.g12.talkDays, {});
  assert.equal(before - await run.wallet(id), item.price);
  assert.deepEqual(await run.counts(id), {debits: 1, consumed: 1, relationships: 1});
  assert.equal(run.events.length, gained ? 1 : 0);
 });
}

test('NX144 original VN slot refuses a second gift without consuming or rewriting relationship; another NPC has its own slot', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner), otherNpc = realRecords[1].id;
 await run.presence(id, 'shop4:' + shopId);
 const first = await run.request(id, buying(shopId)), second = await run.request(id, buying(shopId));
 assert.equal(first.status, 200); assert.equal(second.status, 200); await run.presence(id, null);
 assert.equal((await run.request(id, giving())).body.purchaseId, first.body.purchaseId);
 const before = await giftRows(run, id), wallet = await run.wallet(id), refusal = giving();
 expectCode(await run.request(id, refusal), 'GIFT_SLOT_USED');
 assert.deepEqual(await giftRows(run, id), before); assert.equal(await run.wallet(id), wallet);
 assert.equal((await run.counts(id)).consumed, 1);
 const saved = await run.db.one('SELECT completion_key FROM v2_npc_rel_receipts WHERE account_id=$1 AND request_id=$2', [id, refusal.requestId]);
 assert.equal(saved.completion_key, null);
 const other = await run.request(id, giving(liked, otherNpc));
 assert.equal(other.status, 200, JSON.stringify(other)); assert.equal(other.body.purchaseId, second.body.purchaseId);
 assert.equal((await run.counts(id)).consumed, 2);
});

test('NX144 game-day and UTC midnight keep the slot; VN midnight resets it', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 for (let n = 0; n < 3; n++) await run.seedOwned(id, shopId);
 const used = await run.request(id, giving()); assert.equal(used.status, 200);
 const beforeDay = gameTime(run.time()).day, beforeVn = vnDay(run.time());
 run.setTime(run.time() + GAME_DAY_S * 1000);
 assert.notEqual(gameTime(run.time()).day, beforeDay); assert.equal(vnDay(run.time()), beforeVn);
 expectCode(await run.request(id, giving()), 'GIFT_SLOT_USED');
 run.setTime(Date.UTC(2026, 10, 2, 0, 0, 0)); // UTC midnight, still the same VN day.
 assert.equal(vnDay(run.time()), beforeVn);
 expectCode(await run.request(id, giving()), 'GIFT_SLOT_USED');
 run.setTime(Date.UTC(2026, 10, 2, 16, 59, 59));
 const denied = giving(); expectCode(await run.request(id, denied), 'GIFT_SLOT_USED');
 run.setTime(Date.UTC(2026, 10, 2, 17, 0, 0));
 assert.notEqual(vnDay(run.time()), beforeVn);
 expectCode(await run.request(id, denied), 'GIFT_SLOT_USED', 503); // Immutable refusal survives the boundary.
 assert.equal((await run.request(id, giving())).body.gained, 6);
 const row = (await giftRows(run, id))[0];
 assert.equal(Object.keys(row.flags.g12.giftDays).length, 2); assert.equal(row.points, 12);
 assert.equal((await run.counts(id)).consumed, 2);
});

test('NX144 optional purchaseId selects a unit; missing, foreign and consumed units never grant or debit', async t => {
 const run = await setup(t), id = await run.account(), other = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 const a = await run.seedOwned(id, shopId), b = await run.seedOwned(id, shopId), foreign = await run.seedOwned(other, shopId);
 const wallet = await run.wallet(id);
 expectCode(await run.request(id, giving(liked, npcId, randomUUID())), 'GIFT_NOT_OWNED');
 expectCode(await run.request(id, giving(liked, npcId, foreign.purchaseId)), 'GIFT_NOT_OWNED');
 assert.equal((await run.request(id, giving(liked, npcId, b.purchaseId))).body.purchaseId, b.purchaseId);
 expectCode(await run.request(id, giving(liked, realRecords[1].id, b.purchaseId)), 'GIFT_NOT_OWNED');
 const next = await run.request(id, giving(liked, realRecords[1].id));
 assert.equal(next.body.purchaseId, a.purchaseId); assert.equal(await run.wallet(id), wallet);
 assert.equal((await run.counts(id)).consumed, 2); assert.equal((await run.counts(other)).consumed, 0);
});

test('NX144 buy fingerprint separates modes/shops/items and preserves historical give and immutable refusal receipts', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 const shop2 = await run.shop(owner, liked, {kind: 'cart'});
 await run.presence(id, 'shop4:' + shopId);
 const buy = buying(shopId), bought = await run.request(id, buy); assert.equal(bought.status, 200);
 for (const changed of [{...buy, shopId: shop2}, {...buy, itemId: neutral.id}, {...giving(), requestId: buy.requestId}]) expectCode(await run.request(id, changed), 'INTENT_CONFLICT', 409);
 const oldId = randomUUID(), oldGive = {npcId, itemId: liked.id, requestId: oldId};
 const oldResult = {ok: false, code: 'GIFT_UNAVAILABLE'};
 await run.db.query('INSERT INTO v2_npc_rel_receipts(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4)', [id, oldId, hash(['gift', npcId, liked.id, null, null]), oldResult]);
 expectCode(await run.request(id, oldGive), 'GIFT_UNAVAILABLE');
 expectCode(await run.request(id, {...buy, requestId: oldId}), 'INTENT_CONFLICT', 409);
 expectCode(await run.request(id, {...oldGive, purchaseId: bought.body.purchaseId}), 'INTENT_CONFLICT', 409);
 await run.presence(id, null);
 const give = giving(), given = await run.request(id, give); assert.equal(given.status, 200);
 expectCode(await run.request(id, {...give, mode: 'give'}), 'INTENT_CONFLICT', 409);
 const rows = await receiptRows(run, id);
 assert.equal(rows.find(r => r.request_id === give.requestId).fingerprint, hash(['gift', npcId, liked.id, null, null]));
 assert.equal(rows.find(r => r.request_id === buy.requestId).fingerprint, buyHash(buy));
 assert.equal((await run.counts(id)).debits, 1);
});

test('NX144 strict authenticated route rejects spoofed fields, modes and malformed IDs without any write', async t => {
 const run = await setup(t), id = await run.account();
 expectCode(await run.request(null, giving()), 'unauthorized', 401);
 const base = giving();
 for (const key of ['price', 'tag', 'giftTag', 'amount', 'points', 'vendor', 'time', 'accountId', 'position', 'room', 'shopType']) {
  expectCode(await run.request(id, {...base, [key]: key === 'accountId' ? randomUUID() : 1}), 'BAD_REQUEST', 400);
 }
 for (const value of [null, [], {}, {...base, itemId: ''}, {...base, itemId: 'bad id'}, {...base, npcId: 'n01_linh'}, {...base, requestId: 'bad'}, {...base, purchaseId: 'bad'}, {...base, mode: 'consume'}, {...base, mode: null}, {...buying('lot.k1.x'), purchaseId: randomUUID()}, {...buying('bad')}, {...buying('lot.k1.x'), npcId}]) {
  expectCode(await run.request(id, value), 'BAD_REQUEST', 400);
 }
 assert.deepEqual(await receiptRows(run, id), []); assert.deepEqual(await run.counts(id), {debits: 0, consumed: 0, relationships: 0});
});

test('NX144 unavailable catalog item refusal is immutable and binds its request identity', async t => {
 const run = await setup(t), id = await run.account(), intent = {...giving(), itemId: 'owned-item'};
 expectCode(await run.request(id, intent), 'GIFT_UNAVAILABLE');
 expectCode(await run.request(id, intent), 'GIFT_UNAVAILABLE');
 expectCode(await run.request(id, {...intent, itemId: liked.id}), 'INTENT_CONFLICT', 409);
 assert.equal((await receiptRows(run, id)).length, 1); assert.equal((await run.counts(id)).consumed, 0);
});

test('NX144 gift preserves existing talk/trusted hashes, day counters, completions, flags and receipt results', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 const service = createNpcRel({...run.content, db: run.db, now: run.time, authority: () => active(),
  completions: {resolve: async () => ({kind: 'buy', npcId})}}); t.after(() => service.stop());
 const talk = {npcId, requestId: randomUUID()}, trusted = {source: 'nx144_fixture', completionId: 'one', requestId: randomUUID()};
 const talked = await service.talk(id, talk), completed = await service.trustedCompletion(id, trusted);
 assert.equal(talked.gained, 2); assert.equal(completed.gained, 1);
 await run.db.query("UPDATE v2_npc_rel SET flags=flags||'{\"nx144_keep\":true}'::jsonb WHERE account_id=$1 AND npc_id=$2", [id, npcId]);
 const before = (await giftRows(run, id))[0]; await run.seedOwned(id, shopId);
 assert.equal((await run.request(id, giving())).body.gained, 6);
 const after = (await giftRows(run, id))[0];
 for (const key of ['talkDays', 'purchaseDays', 'completions']) assert.deepEqual(after.flags.g12[key], before.flags.g12[key]);
 assert.equal(after.flags.nx144_keep, true); assert.equal(after.points, before.points + 6);
 assert.equal(after.buy_count, before.buy_count); assert.equal(after.buy_game_day, before.buy_game_day);
 const rows = await receiptRows(run, id);
 assert.equal(rows.find(r => r.request_id === talk.requestId).fingerprint, hash(['talk', npcId, null, null, null]));
 assert.equal(rows.find(r => r.request_id === trusted.requestId).fingerprint, hash(['trusted', null, null, trusted.source, trusted.completionId]));
 assert.deepEqual(await service.talk(id, talk), talked); assert.deepEqual(await service.trustedCompletion(id, trusted), completed);
});

for (const [name, settings, prepare, code] of [
 ['closed shop', {open: false}, async () => {}, 'GIFT_SHOP_CLOSED'],
 ['wrong sale type', {type: 'sua_xe'}, async () => {}, 'GIFT_SHOP_TYPE'],
 ['outside fixed shop', {}, async () => {}, 'GIFT_SHOP_TOO_FAR'],
 ['unrelated room', {}, (r, id) => r.presence(id, 'nx144:unrelated'), 'GIFT_SHOP_TOO_FAR'],
 ['expired interior', {}, (r, id, shopId) => r.presence(id, 'shop4:' + shopId, r.time() - 1), 'GIFT_SHOP_TOO_FAR'],
 ['distant cart', {kind: 'cart', position: {x: 6.01, z: 0}}, async () => {}, 'GIFT_SHOP_TOO_FAR'],
 ['cart missing geometry', {kind: 'cart', position: {}}, async () => {}, 'GIFT_SHOP_TOO_FAR'],
 ['cart from interior', {kind: 'cart'}, (r, id) => r.presence(id, 'nx144:unrelated'), 'GIFT_SHOP_TOO_FAR'],
 ['cart with active interior lacking location', {kind: 'cart'}, async (r, id) => {
  const room = await r.db.one("INSERT INTO game.interior_rooms(location,shard) VALUES('',0) RETURNING id");
  await r.db.query('INSERT INTO game.interior_presence(account_id,room_id,expires_at) VALUES($1,$2,$3)', [id, room.id, new Date(r.time() + 60000)]);
 }, 'GIFT_SHOP_TOO_FAR'],
]) test(`NX144 ${name} refuses with an exact code and zero debit`, async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner, liked, settings);
 await prepare(run, id, shopId); const before = await run.wallet(id);
 expectCode(await run.request(id, buying(shopId)), code);
 assert.equal(await run.wallet(id), before); assert.deepEqual(await run.counts(id), {debits: 0, consumed: 0, relationships: 0});
});

test('NX144 accepted world position buys a cart gift at the six metre boundary without interior presence', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner, liked, {kind: 'cart', position: {x: 6, z: 0}});
 assert.equal((await run.request(id, buying(shopId))).status, 200);
 assert.equal((await run.counts(id)).debits, 1);
});

test('NX144 fractional server clocks use integer milliseconds for the shared counter rule and preserve give behavior', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner, liked, {kind: 'cart'});
 run.setTime(run.time() + .75);
 const bought = await run.request(id, buying(shopId)); assert.equal(bought.status, 200, JSON.stringify(bought));
 const given = await run.request(id, giving()); assert.equal(given.status, 200, JSON.stringify(given)); assert.equal(given.body.gained, 6);
 expectCode(await run.request(id, {...giving(), itemId: 'owned-item'}), 'GIFT_UNAVAILABLE');
 assert.deepEqual(await run.counts(id), {debits: 1, consumed: 1, relationships: 1});
});

test('NX144 locked shop facts are reloaded after authority and active home presence cannot use stale world coordinates', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner, liked, {kind: 'cart'});
 run.context(async () => { await run.raw.query('UPDATE v2_shop4_holders SET open=false WHERE lot_id=$1', [shopId]); return active(); });
 expectCode(await run.request(id, buying(shopId)), 'GIFT_SHOP_CLOSED');
 await run.db.query('UPDATE v2_shop4_holders SET open=true WHERE lot_id=$1', [shopId]);
 run.context(active());
 await run.db.query('INSERT INTO game.home_presence(account_id,owner_id,expires_at) VALUES($1,$1,$2)', [id, new Date(run.time() + 60000)]);
 expectCode(await run.request(id, buying(shopId)), 'GIFT_SHOP_TOO_FAR');
 await run.seedOwned(id, shopId);
 expectCode(await run.request(id, giving()), 'NPC_TOO_FAR', 409);
 await run.db.query('DELETE FROM game.home_presence WHERE account_id=$1', [id]);
 run.trace.length = 0;
 assert.equal((await run.request(id, giving())).status, 200);
 assert.match(run.trace[0], /SELECT id,status,age_band FROM accounts .*FOR UPDATE/);
 assert.equal((await run.counts(id)).debits, 1);
});

test('NX144 insufficient funds returns the exact ledger refusal with no debit, aggregate or ownership', async t => {
 const run = await setup(t), id = await run.account(liked.price - 1), owner = await run.account(), shopId = await run.shop(owner);
 await run.presence(id, 'shop4:' + shopId);
 const before = await run.wallet(id), request = buying(shopId);
 expectCode(await run.request(id, request), 'INSUFFICIENT_FUNDS');
 assert.equal(await run.wallet(id), before); assert.deepEqual(await run.counts(id), {debits: 0, consumed: 0, relationships: 0});
 assert.equal((await run.db.one("SELECT count(*)::int AS n FROM economy_daily WHERE source='npc_gift_buy'")).n, 0);
 const refused = (await receiptRows(run, id))[0]; assert.equal(refused.completion_key, null);
 await run.db.tx(q => ledger(q, id, `nx144_more:${id}`, 'nx144_fixture', liked.price));
 expectCode(await run.request(id, request), 'INSUFFICIENT_FUNDS');
 assert.equal((await run.request(id, buying(shopId))).status, 200);
});

test('NX144 eligible active session and durable age/playtime are rechecked after authority, outside its transaction', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 t.mock.method(Date, 'now', () => run.time());
 await run.presence(id, 'shop4:' + shopId);
 for (const context of [null, {...active(), canPlay: false}, {...active(), dailyLimitReached: true}, {...active(), sessionId: null}]) {
  run.context(context);
  const reply = await run.request(id, buying(shopId));
  assert.equal(reply.status, 403); assert.ok(['NO_SESSION', 'NOT_ELIGIBLE'].includes(reply.body.error));
 }
 run.context(async accountId => {
  await run.raw.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [accountId]);
  return active();
 });
 expectCode(await run.request(id, buying(shopId)), 'NOT_ELIGIBLE', 403);
 await run.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [id]);
 run.context({...active(), age: '16-17'});
 await run.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,3600)', [id, vnDay(run.time())]);
 const exhausted = await run.request(id, buying(shopId)), resetMs = msUntilVnMidnight(run.time());
 assert.deepEqual(exhausted, {status: 403, body: {error: 'playtime_over',
  retryAfterS: Math.ceil(resetMs / 1000), resetAt: new Date(run.time() + resetMs).toISOString()}});
 await run.db.query('UPDATE playtime_daily SET seconds=3599 WHERE account_id=$1', [id]);
 // Playtime keeps today's budget in RAM; a fresh service reloads the edited durable fixture.
 run.mount();
 assert.equal((await run.request(id, buying(shopId))).status, 200);
 assert.equal((await run.counts(id)).debits, 1);
});

test('NX144 far, sleeping and unrelated-interior NPCs retain owned units', async t => {
 const c = fixtureContent(); c.records[1].schedule[0].activity = 'sleep';
 const run = await setup(t, {content: c}), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 await run.seedOwned(id, shopId);
 run.context(active({x: 4.01, z: 0})); expectCode(await run.request(id, giving()), 'NPC_TOO_FAR', 409);
 run.context(active()); expectCode(await run.request(id, giving(liked, c.records[1].id)), 'NPC_ASLEEP', 409);
 await run.presence(id, 'nx144:unrelated'); expectCode(await run.request(id, giving()), 'NPC_TOO_FAR', 409);
 await run.presence(id, null);
 assert.equal((await run.request(id, giving())).body.gained, 6);
 assert.deepEqual(await run.counts(id), {debits: 1, consumed: 1, relationships: 1});
});

test('NX144 real NPC80 schedule accepts current/2s latency positions and rejects dry-only shelter spoofing', async t => {
 const content = {records: realRecords, anchors: read('content/v2/npc80/anchors.json'), paths: read('content/v2/npc80/paths.json')};
 const run = await setup(t, {content}), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 for (let n = 0; n < 2; n++) await run.seedOwned(id, shopId);
 run.setTime(V2_CLOCK_EPOCH_MS + Math.floor(6.5 * GAME_DAY_S * 1000 / 24));
 run.context(active(run.npc().npcState(npcId, run.time() - 1749))); // request adds 251ms, exactly the latency candidate.
 assert.equal((await run.request(id, giving())).status, 200);
 run.setTime(run.time() + 86400000);
 // Find an authored stationary shelter policy and test the same geometry as talk.
 let instant; const baseDay = Math.ceil((run.time() - V2_CLOCK_EPOCH_MS) / (GAME_DAY_S * 1000));
 for (let h = 0; h < 24; h += .25) {
  const at = V2_CLOCK_EPOCH_MS + baseDay * GAME_DAY_S * 1000 + Math.floor(h * GAME_DAY_S * 1000 / 24), s = run.npc().npcState(npcId, at, true);
  const block = realRecords[0].schedule[s.blockIndex];
  if (s.talkable && !s.moving && ['shelter', 'indoors'].includes(block?.rain)) { instant = at; break; }
 }
 assert.ok(instant); run.setTime(instant);
 const wet = run.npc().npcState(npcId, instant, true), dry = run.npc().npcState(npcId, instant, false);
 const len = Math.hypot(wet.x - dry.x, wet.z - dry.z); assert.ok(len > .5);
 run.context(active({x: wet.x + (wet.x - dry.x) / len * 3.9, z: wet.z + (wet.z - dry.z) / len * 3.9}));
 run.rain(false); expectCode(await run.request(id, giving()), 'NPC_TOO_FAR', 409);
 run.rain(true); assert.equal((await run.request(id, giving())).status, 200);
});

for (const mutation of ['tag', 'price', 'source', 'account', 'amount', 'fingerprint', 'missing_debit']) test(`NX144 durable purchase proof rejects ${mutation} tampering`, async t => {
 const run = await setup(t), id = await run.account(), other = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 const unit = await run.seedOwned(id, shopId);
 if (mutation === 'tag' || mutation === 'price') {
  const forged = {...unit, [mutation]: mutation === 'tag' ? neutral.tag : unit.price + 1};
  await run.db.query('UPDATE v2_npc_rel_receipts SET result=$3 WHERE account_id=$1 AND request_id=$2', [id, unit.purchaseId, forged]);
 } else if (mutation === 'fingerprint') await run.db.query('UPDATE v2_npc_rel_receipts SET fingerprint=$3 WHERE account_id=$1 AND request_id=$2', [id, unit.purchaseId, '0'.repeat(64)]);
 else if (mutation === 'missing_debit') await run.db.query('DELETE FROM wallet_ledger WHERE idempotency_key=$1', [unit.ledgerKey]);
 else {
  const column = {source: 'source', account: 'account_id', amount: 'amount'}[mutation];
  await run.db.query(`UPDATE wallet_ledger SET ${column}=$2 WHERE idempotency_key=$1`, [unit.ledgerKey, mutation === 'source' ? 'nx144_fixture' : mutation === 'account' ? other : -unit.price - 1]);
 }
 const before = await run.wallet(id); expectCode(await run.request(id, giving()), 'GIFT_PURCHASE_INVALID');
 assert.equal(await run.wallet(id), before); assert.equal((await run.counts(id)).consumed, 0); assert.equal(run.events.length, 0);
});

test('NX144 concurrent same-request buys and competing gives across service instances have one debit/consumption', async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 await run.presence(id, 'shop4:' + shopId); const buy = buying(shopId);
 const purchases = await Promise.all(Array.from({length: 6}, () => run.request(id, buy)));
 purchases.forEach(reply => assert.deepEqual(reply, purchases[0])); assert.equal(purchases[0].status, 200);
 assert.equal((await run.counts(id)).debits, 1); await run.presence(id, null);
 // A second independent authority shares only durable DB state.
 const other = createNpcRel({...run.content, db: run.db, now: run.time, authority: async () => active()}); t.after(() => other.stop());
 const unitId = purchases[0].body.purchaseId, give = giving(liked, npcId, unitId);
 const [first, duplicate, competing] = await Promise.all([run.npc().gift(id, give), other.gift(id, give), other.gift(id, giving(liked, realRecords[1].id, unitId))]);
 assert.deepEqual(first, duplicate); assert.equal(Number(first.ok) + Number(competing.ok), 1);
 assert.equal((first.ok ? competing : first).code, 'GIFT_NOT_OWNED');
 assert.deepEqual(await run.counts(id), {debits: 1, consumed: 1, relationships: 1});
});

for (const [operation, match, mode] of [
 ['purchase receipt', /INSERT INTO v2_npc_rel_receipts/, 'before'],
 ['purchase aggregate SQL', /INSERT INTO economy_daily/, 'sql'],
 ['purchase before commit', /INSERT INTO v2_npc_rel_receipts/, 'commit'],
 ['give state', /INSERT INTO v2_npc_rel\(/, 'sql'],
 ['give receipt', /INSERT INTO v2_npc_rel_receipts/, 'before'],
 ['give before commit', /INSERT INTO v2_npc_rel_receipts/, 'commit'],
]) test(`NX144 rollback at ${operation} leaves no partial debit, consumption, relationship or event`, async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 const isGive = operation.startsWith('give');
 if (isGive) await run.seedOwned(id, shopId); else await run.presence(id, 'shop4:' + shopId);
 const before = await run.wallet(id), rows = await receiptRows(run, id), counters = await run.counts(id);
 const intent = isGive ? giving() : buying(shopId);
 run.trace.length = 0; run.fault(match, mode);
 expectCode(await run.request(id, intent), 'service_unavailable');
 assert.equal(await run.wallet(id), before); assert.deepEqual(await receiptRows(run, id), rows); assert.deepEqual(await run.counts(id), counters);
 assert.equal(run.events.length, 0);
 if (mode === 'sql') {
  const failure = run.trace.findIndex(sql => match.test(sql));
  assert.ok(failure >= 0); assert.equal(run.trace.slice(failure + 1).some(sql => /INSERT INTO v2_npc_rel_receipts/.test(sql)), false, 'no receipt write after SQL error');
 }
 assert.equal((await run.request(id, intent)).status, 200, 'same intent retries after rollback');
 assert.equal(run.events.length, isGive ? 1 : 0);
});

test('NX144 actual ledger accepts catalog prices and both band endpoints, keeps the 1,500,000 limit and rejects overflow', async t => {
 const run = await setup(t), id = await run.account();
 const economy = read('content/v2/economy.json'), limit = ledgerLimit(economy, 'npc_gift_buy');
 assert.equal(limit, 1500000); assert.equal(economy.ledger.defaultDebit, 1500000);
 const prices = [...new Set([10000, 10001, 199999, 200000, ...catalog.items.map(item => item.price)])].sort((a, b) => a - b);
 // The existing ledger accepts the closed integer interval [-limit, -1].
 // Exhaustively prove inclusion of every integer in the specified price band;
 // exercise the actual SQL ledger at its boundaries and every authored price.
 for (let price = 10000; price <= 200000; price++) assert.ok(Number.isSafeInteger(price) && price <= limit);
 for (let n = 0; n < 5; n++) await run.db.tx(q => ledger(q, id, `nx144_fund:${id}:${n}`, 'nx144_fixture', 1500000));
 const before = await run.wallet(id);
 for (const price of prices) await run.db.tx(async q => {
  await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [id]);
  await ledger(q, id, `nx144_band:${id}:${price}`, 'npc_gift_buy', -price, 'none', 'expense');
 });
 const sum = prices.reduce((a, b) => a + b, 0); assert.equal(before - await run.wallet(id), sum);
 await run.db.tx(q => ledger(q, id, `nx144_limit:${id}`, 'npc_gift_buy', -1500000, 'none', 'expense'));
 const balance = await run.wallet(id);
 await assert.rejects(run.db.tx(q => ledger(q, id, `nx144_over:${id}`, 'npc_gift_buy', -1500001, 'none', 'expense')), {name: 'RangeError', message: 'bad_amount'});
 assert.equal(await run.wallet(id), balance);
 const rows = await run.db.one("SELECT count(*)::int AS n,sum(amount)::bigint AS amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key LIKE 'nx144_band:%'", [id]);
 assert.deepEqual(rows, {n: prices.length, amount: -sum});
 t.diagnostic(`ledger band=10000..200000; exhaustive interval checks=190001; real SQL prices=${JSON.stringify(prices)}; sum=${sum}; limit=1500000 accepted,1500001 rejected`);
});

for (const mode of ['range-prototype', 'range-sqlstate']) test(`NX144 does not swallow unknown or SQL RangeError (${mode})`, async t => {
 const run = await setup(t), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 await run.presence(id, 'shop4:' + shopId);
 const before = await run.wallet(id), intent = buying(shopId);
 run.fault(/WITH prior AS MATERIALIZED/, mode);
 expectCode(await run.request(id, intent), 'service_unavailable');
 assert.equal(await run.wallet(id), before); assert.deepEqual(await receiptRows(run, id), []);
 assert.equal((await run.request(id, intent)).status, 200);
});

test('NX144 durable restart replays purchase/give receipts and cannot consume the unit again', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx144-db-'));
 const run = await setup(t, {dir}), id = await run.account(), owner = await run.account(), shopId = await run.shop(owner);
 await run.presence(id, 'shop4:' + shopId); const buy = buying(shopId), bought = await run.request(id, buy);
 assert.equal(bought.status, 200); await run.presence(id, null);
 const give = giving(), given = await run.request(id, give); assert.equal(given.status, 200);
 const wallet = await run.wallet(id); await run.stop(); await run.raw.close();
 const restored = await setup(t, {dir}); restored.context(null);
 assert.deepEqual(await restored.request(id, buy), bought); assert.deepEqual(await restored.request(id, give), given);
 restored.context(active()); expectCode(await restored.request(id, giving(liked, realRecords[1].id, bought.body.purchaseId)), 'GIFT_NOT_OWNED');
 assert.equal(await restored.wallet(id), wallet); assert.deepEqual(await restored.counts(id), {debits: 1, consumed: 1, relationships: 1});
 assert.equal(restored.events.length, 0);
 await restored.stop(); await restored.raw.close(); fs.rmSync(dir, {recursive: true, force: true});
});

test('NX144 concurrent new buys obey funds and concurrent buy/give plus per-NPC slot never lose a unit', async t => {
 const run = await setup(t), id = await run.account(liked.price), owner = await run.account(), shopId = await run.shop(owner, liked, {kind: 'cart'});
 const buys = await Promise.all([run.request(id, buying(shopId)), run.request(id, buying(shopId))]);
 assert.equal(buys.filter(reply => reply.status === 200).length, 1);
 expectCode(buys.find(reply => reply.status !== 200), 'INSUFFICIENT_FUNDS');
 assert.equal(await run.wallet(id), 0); assert.equal((await run.counts(id)).debits, 1);
 const units = await run.account(), buy = buying(shopId), give = giving(liked, npcId, buy.requestId);
 const [bought, given] = await Promise.all([run.request(units, buy), run.request(units, give)]);
 assert.equal(bought.status, 200);
 if (given.status !== 200) {
  expectCode(given, 'GIFT_NOT_OWNED');
  assert.equal((await run.request(units, giving())).status, 200);
 }
 assert.deepEqual(await run.counts(units), {debits: 1, consumed: 1, relationships: 1});
 const target = await run.account();
 assert.equal((await run.request(target, buying(shopId))).status, 200);
 assert.equal((await run.request(target, buying(shopId))).status, 200);
 const gifts = await Promise.all([run.request(target, giving()), run.request(target, giving())]);
 assert.equal(gifts.filter(reply => reply.status === 200).length, 1);
 expectCode(gifts.find(reply => reply.status !== 200), 'GIFT_SLOT_USED');
 assert.equal((await run.counts(target)).consumed, 1);
 assert.equal((await run.request(target, giving(liked, realRecords[1].id))).status, 200);
 assert.equal((await run.counts(target)).consumed, 2);
});

test('NX144 flag-off has no IO/routes and stop prevents new work; catalog availability is lazy and fail closed', async t => {
 const off = new Proxy({config: {v2: {enabled: false}}}, {get(target, key) { if (key === 'config') return target[key]; throw Error('flag_off_io:' + String(key)); }});
 registerNpcs(off); registerNpcs(off, {enabled: false});
 const {createNpcGift, NPC_GIFT_VERSION} = await import('../src/game/v2/npc_gift.js');
 assert.equal(NPC_GIFT_VERSION, 'npc-gift/1');
 let reads = 0;
 const gifts = createNpcGift({records: [], loadData() { reads++; throw Error('missing_catalog'); }});
 assert.equal(reads, 0); assert.equal(await gifts.available(), false); assert.equal(reads, 1);
 gifts.stop(); assert.equal(await gifts.available(), false); assert.equal(reads, 1);
 const run = await setup(t), id = await run.account();
 assert.equal((await run.request(id, {}, '/v1/npc', 'GET')).body.giftAvailable, true);
 const service = run.npc(); await run.stop();
 await assert.rejects(async () => service.gift(id, giving()), e => e.status === 503 && e.code === 'service_unavailable');
 await assert.rejects(service.state(id), e => e.status === 503 && e.code === 'service_unavailable');
 const direct = createNpcRel({...run.content, db: run.db}); direct.stop();
 assert.deepEqual(await direct.gift(id, giving()), {ok: false, code: 'SERVICE_STOPPED'});
 assert.deepEqual(await direct.state(id), {ok: false, code: 'SERVICE_STOPPED'});
});
