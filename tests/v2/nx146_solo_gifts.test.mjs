import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createNpcSolo } from '../../js/v2/solo/npc.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createSoloNpcIdentity } from '../../js/v2/solo/npc_identity.js';
import { createV2Registry, init as initRegistry } from '../../js/v2/registry.js';
import { basePrice, counterPositionOk } from '../../js/shared/v2/shop_sim.js';
import { npcStateAt } from '../../js/shared/v2/npc_schedule.js';
import { gameTime, gameHourFloat, vnDay, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { ledgerLimit } from '../../js/shared/v2/econ.js';
import { emit } from '../../js/gamehooks.js';
import { content } from './fixtures/g12_content.mjs';
import { session, instant, tables } from './fixtures/nx150/fixtures.mjs';

const npcData = content(), record = npcData.records[0], npcId = record.id;
const catalog = JSON.parse(fs.readFileSync(new URL('../../content/v2/gifts.json', import.meta.url), 'utf8'));
const liked = catalog.items.find(item => record.likes.some(g => g.tag === item.tag));
const disliked = catalog.items.find(item => record.dislikes.some(g => g.tag === item.tag));
const neutral = catalog.items.find(item => ![...record.likes, ...record.dislikes].some(g => g.tag === item.tag));
const buy = (shopId, item = liked, requestId = randomUUID()) => ({ mode: 'buy', shopId, itemId: item.id, requestId });
const give = (item = liked, to = npcId, purchaseId, requestId = randomUUID()) =>
  ({ npcId: to, itemId: item.id, requestId, ...(purchaseId ? { purchaseId } : {}) });
const refused = (result, code) => { assert.equal(result.ok, false, JSON.stringify(result)); assert.equal(result.code, code); };
const pose = (at, id = npcId, raining = false) => npcStateAt(npcData.records.find(r => r.id === id), npcData.anchors,
  npcData.paths, { ...gameTime(at), hourFloat: gameHourFloat(at) }, { raining });
const points = (f, id = npcId) => f.store.get('npc80:A')?.state.npcs[id]?.points ?? 0;

async function fixture(t, { singleton = false, storage, completions, bindFrame = true, legacyHud = false } = {}) {
  const previous = globalThis.fetch, fetched = [];
  globalThis.fetch = async (url, options) => { fetched.push({ url: String(url), options }); return new Response(fs.readFileSync(new URL(url))); };
  t.after(() => { globalThis.fetch = previous; });
  const f = await session({ singleton, ...(storage ? { storage } : {}) });
  t.after(() => f.dispose());
  if (legacyHud) f.game.v2.search = '?v2=0';
  f.game.npc80Options = { store: f.store };
  f.game.interior = { active: false, snapshot: null };
  f.game.npc80.snapshot = () => ({ status: 'ready', records: npcData.records });
  const options = { ...npcData, store: f.store, accountId: f.registry.solo('npc').accountId, now: f.now,
    position: () => f.game.pState.pos, weather: () => false, ...(singleton ? {} : { registry: f.registry }), completions };
  const npc = createNpcSolo(options);
  t.after(() => npc.dispose?.());
  if (bindFrame) emit('frame', 0, 0, f.game);
  assert.equal(f.integrated.wallet.credit('nx146_fixture_funds', 1_500_000).ok, true);
  return Object.assign(f, { npc, options, fetched });
}

function move(f, id = npcId, at = instant(2, 10)) {
  f.setTime(at, false);
  f.game.interior.active = false; f.game.interior.snapshot = null;
  const state = pose(at, id);
  assert.equal(state.talkable, true, 'production NPC schedule is talkable at the fixture instant');
  f.game.pState.pos = { x: state.x, z: state.z };
  emit('frame', 0, 0, f.game);
}

function openShop(f, item = liked) {
  const adapter = f.registry.solo('shop4'), shopId = tables.shops.lots.find(lot => lot.kind === 'stall').id;
  if (!f.store.get('shop4.state')?.lots[shopId]?.holder) {
    assert.equal(adapter.command({ kind: 'claim', lotId: shopId, hold: 'rent', requestId: randomUUID() }).ok, true);
  }
  for (const body of [{ kind: 'menu', shopType: item.shopTypes[0], price: basePrice(tables, item.shopTypes[0]) }, { kind: 'open' }]) {
    const result = adapter.command({ ...body, lotId: shopId, requestId: randomUUID() });
    assert.equal(result.ok, true, JSON.stringify(result));
  }
  f.game.interior.active = true; f.game.interior.snapshot = { location: 'shop4:' + shopId };
  return shopId;
}

test('NX146 default NPC constructor lazily buys and gives an owned catalog gift with one wallet debit', async t => {
  const f = await fixture(t, { singleton: true });
  assert.equal(f.fetched.length, 0, 'constructing the original NPC path performs no catalog IO');
  const shopId = openShop(f), intent = buy(shopId), shops = f.store.get('shop4.state'), before = f.integrated.wallet.balance();
  const purchase = await f.npc.gift(intent);
  assert.equal(purchase.ok, true, JSON.stringify(purchase));
  assert.deepEqual({ ...purchase, ledgerKey: '<ledger>' }, { ok: true, schema: 'npc-gift-purchase/1', purchaseId: intent.requestId,
    itemId: liked.id, tag: liked.tag, shopId, shopType: liked.shopTypes[0], price: liked.price, ledgerKey: '<ledger>' });
  assert.equal(f.integrated.wallet.balance(), before - liked.price);
  assert.equal(f.integrated.wallet.receipt(purchase.ledgerKey).kind, 'npc_gift_buy');
  assert.equal(f.integrated.wallet.receipt(purchase.ledgerKey).amount, liked.price);
  assert.deepEqual(f.store.get('shop4.state'), shops, 'gift sales do not change stock, till or shop income');
  assert.equal(f.npc.state().giftAvailable, true);
  assert.equal(points(f), 0, 'buying a gift creates neither relationship points nor a gift slot');
  move(f);
  const intentGive = give(), result = await f.npc.gift(intentGive);
  assert.equal(result.ok, true, JSON.stringify(result)); assert.equal(result.gained, 6); assert.equal(result.purchaseId, purchase.purchaseId);
  assert.equal(points(f), 6); assert.equal(f.integrated.wallet.balance(), before - liked.price);
  assert.equal(f.store.get('npc80:A').state.npcs[npcId].giftDays[vnDay(f.now())], true);
  assert.deepEqual(await f.npc.gift(intentGive), result);
  assert.deepEqual(await f.npc.gift(intent), purchase);
  assert.deepEqual(f.store.get('shop4.state'), shops);
  assert.ok(Object.isFrozen(result)); assert.ok(Object.isFrozen(purchase));
});

for (const [name, item, gained] of [['liked', liked, 6], ['neutral', neutral, 1], ['disliked', disliked, 0]]) {
  test(`NX146 real ${name} catalog gift grants +${gained}, consumes the unit and VN slot, and never refunds`, async t => {
    const f = await fixture(t), shopId = openShop(f, item), before = f.integrated.wallet.balance();
    const purchased = await f.npc.gift(buy(shopId, item)); assert.equal(purchased.ok, true, JSON.stringify(purchased));
    move(f);
    const intent = give(item, npcId, purchased.purchaseId), first = await f.npc.gift(intent);
    assert.equal(first.ok, true, JSON.stringify(first)); assert.equal(first.gained, gained);
    const saved = f.store.get('npc80:A');
    assert.equal(saved.state.completions['gift_item:' + purchased.purchaseId], 'gift:' + npcId);
    assert.equal(saved.state.npcs[npcId].giftDays[vnDay(f.now())], true);
    assert.equal(points(f), gained); assert.equal(f.integrated.wallet.balance(), before - item.price);
    assert.deepEqual(await f.npc.gift(intent), first);
    move(f, npcId, f.now() + 86400000);
    refused(await f.npc.gift(give(item, npcId, purchased.purchaseId)), 'GIFT_NOT_OWNED');
    assert.equal(points(f), gained); assert.equal(f.integrated.wallet.balance(), before - item.price);
  });
}

test('NX146 used slots retain units, oldest owned units are deterministic, and NPCs have independent slots', async t => {
  const f = await fixture(t), shopId = openShop(f);
  const ids = ['00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001'];
  const purchased = [];
  for (const id of ids) purchased.push(await f.npc.gift(buy(shopId, liked, id)));
  for (const result of purchased) assert.equal(result.ok, true, JSON.stringify(result));
  move(f);
  const first = await f.npc.gift(give()); assert.equal(first.purchaseId, ids[1], 'same-instant units sort by purchase UUID');
  const savedState = f.store.get('npc80:A').state, balance = f.integrated.wallet.balance();
  refused(await f.npc.gift(give(liked, npcId, ids[0])), 'GIFT_SLOT_USED');
  assert.deepEqual(f.store.get('npc80:A').state, savedState); assert.equal(f.integrated.wallet.balance(), balance);
  const secondNpc = npcData.records.find(r => r.id !== npcId && pose(f.now(), r.id).talkable).id;
  move(f, secondNpc);
  const other = await f.npc.gift(give(liked, secondNpc, ids[0]));
  assert.equal(other.ok, true, JSON.stringify(other)); assert.equal(other.purchaseId, ids[0]);
  assert.equal(f.store.get('npc80:A').state.npcs[secondNpc].giftDays[vnDay(f.now())], true);
  assert.equal(Object.keys(f.store.get('npc80:A').state.completions).filter(key => key.startsWith('gift_item:')).length, 2);
});

test('NX146 explicit purchase selection and simultaneous retries cannot buy or consume twice', async t => {
  const f = await fixture(t), shopId = openShop(f), intent = buy(shopId), before = f.integrated.wallet.balance();
  const purchases = await Promise.all(Array.from({ length: 6 }, () => f.npc.gift(intent)));
  for (const result of purchases) { assert.equal(result.ok, true); assert.deepEqual(result, purchases[0]); }
  assert.equal(f.integrated.wallet.balance(), before - liked.price);
  const second = await f.npc.gift(buy(shopId)); assert.equal(second.ok, true);
  move(f);
  const firstGive = give(liked, npcId, second.purchaseId);
  const attempts = await Promise.all([f.npc.gift(firstGive), f.npc.gift(firstGive), f.npc.gift(give())]);
  assert.equal(attempts[0].ok, true); assert.deepEqual(attempts[1], attempts[0]); refused(attempts[2], 'GIFT_SLOT_USED');
  assert.equal(attempts[0].purchaseId, second.purchaseId); assert.equal(points(f), 6);
  assert.equal(f.store.get('npc80:A').state.completions['gift_item:' + purchases[0].purchaseId], undefined);
});

test('NX146 strict intents and fingerprints separate mode, shop, item and purchased unit without reinterpreting old refusals', async t => {
  const f = await fixture(t), shopId = openShop(f), intent = buy(shopId), bought = await f.npc.gift(intent);
  assert.equal(bought.ok, true);
  for (const changed of [{ ...intent, shopId: 'lot.k1.other' }, { ...intent, itemId: neutral.id },
    { ...give(), requestId: intent.requestId }]) refused(await f.npc.gift(changed), 'INTENT_CONFLICT');
  for (const field of ['price', 'tag', 'giftTag', 'amount', 'points', 'gain', 'vendor', 'accountId', 'position', 'time', 'shopType']) {
    refused(await f.npc.gift({ ...buy(shopId), [field]: 1 }), 'BAD_REQUEST');
    refused(await f.npc.gift({ ...give(), [field]: 1 }), 'BAD_REQUEST');
  }
  const invalid = [null, [], {}, { ...buy(shopId), purchaseId: randomUUID() }, { ...buy('invalid') },
    { ...give(), mode: 'consume' }, { ...give(), itemId: '' }, { ...give(), purchaseId: 'invalid' },
    { ...give(), requestId: 'bad' }, { ...give(), npcId: 'n01_linh' }, { ...buy(shopId), [Symbol('field')]: 1 }];
  const accessor = { ...buy(shopId) }; Object.defineProperty(accessor, 'itemId', { enumerable: true, get() { assert.fail('client getter'); } }); invalid.push(accessor);
  for (const value of invalid) refused(await f.npc.gift(value), 'BAD_REQUEST');
  move(f);
  const old = give(), data = f.store.get('npc80:A');
  const result = { ok: false, code: 'GIFT_UNAVAILABLE' };
  data.receipts[old.requestId] = { fingerprint: JSON.stringify(['gift', old.npcId, old.itemId, null, null]), result };
  f.store.set('npc80:A', data);
  assert.deepEqual(await f.npc.gift(old), result);
  refused(await f.npc.gift({ ...old, purchaseId: bought.purchaseId }), 'INTENT_CONFLICT');
  const first = give(liked, npcId, bought.purchaseId); assert.equal((await f.npc.gift(first)).ok, true);
  refused(await f.npc.gift({ ...first, purchaseId: randomUUID() }), 'INTENT_CONFLICT');
});

test('NX146 insufficient funds and closed, disallowed or distant shops leave wallet and owned units untouched', async t => {
  const f = await fixture(t), shopId = openShop(f), wallet = f.integrated.wallet;
  for (let n = 0; wallet.balance(); n++) {
    assert.equal(wallet.debit('nx146_empty_wallet_' + n, Math.min(wallet.balance(), ledgerLimit(tables.economy, 'solo_debit'))).ok, true);
  }
  const before = f.store.get('v2.wallet');
  refused(await f.npc.gift(buy(shopId)), 'INSUFFICIENT_FUNDS'); assert.deepEqual(f.store.get('v2.wallet'), before);
  assert.equal(wallet.credit('nx146_refill', 1_000_000).ok, true);
  f.game.interior.snapshot = null; f.game.interior.active = false;
  refused(await f.npc.gift(buy(shopId)), 'GIFT_SHOP_TOO_FAR');
  f.game.interior.active = true; f.game.interior.snapshot = { location: 'shop4:lot.k1.other' };
  refused(await f.npc.gift(buy(shopId)), 'GIFT_SHOP_TOO_FAR');
  openShop(f, neutral);
  assert.equal(neutral.shopTypes.includes(liked.shopTypes[0]), false, 'fixture uses different catalog shop types');
  refused(await f.npc.gift(buy(shopId, liked)), 'GIFT_SHOP_TYPE');
  assert.equal(f.registry.solo('shop4').command({ kind: 'close', lotId: shopId, requestId: randomUUID() }).ok, true);
  refused(await f.npc.gift(buy(shopId)), 'GIFT_SHOP_CLOSED');
  refused(await f.npc.gift(buy('lot.k1.absent')), 'GIFT_SHOP_CLOSED');
  assert.equal(Object.values(f.store.get('npc80:A').receipts).filter(row => row.result?.schema === 'npc-gift-purchase/1').length, 0);
});

test('NX146 carts reuse the exact existing six metre counter rule and reject every active interior', async t => {
  const f = await fixture(t), adapter = f.registry.solo('shop4');
  const cart = adapter.command({ kind: 'buy_cart', requestId: randomUUID() }); assert.equal(cart.ok, true);
  const state = f.store.get('shop4.state'), lot = state.lots[cart.lotId];
  Object.assign(lot, { open: true, shopType: liked.shopTypes[0], position: { x: 100, z: 100 } });
  f.store.set('shop4.state', state);
  f.game.pState.pos = { x: 106, z: 100 }; f.game.interior.active = false; f.game.interior.snapshot = null;
  assert.equal(counterPositionOk({ ...f.game.pState.pos, at: f.now() }, lot, f.now()), true);
  assert.equal((await f.npc.gift(buy(lot.id))).ok, true);
  f.game.pState.pos.x = 106.0001;
  refused(await f.npc.gift(buy(lot.id)), 'GIFT_SHOP_TOO_FAR');
  f.game.pState.pos.x = 100;
  for (const snapshot of [{ location: 'home:solo' }, { location: '' }, null]) {
    f.game.interior.active = true; f.game.interior.snapshot = snapshot;
    refused(await f.npc.gift(buy(lot.id)), 'GIFT_SHOP_TOO_FAR');
  }
});

test('NX146 far, asleep and interior NPC refusals retain ownership, while actual four metre talkability succeeds', async t => {
  const f = await fixture(t), shopId = openShop(f), purchase = await f.npc.gift(buy(shopId)); assert.equal(purchase.ok, true);
  const wallet = f.store.get('v2.wallet'); move(f);
  f.game.pState.pos.x += 4.0001;
  refused(await f.npc.gift(give()), 'NPC_TOO_FAR');
  move(f); f.game.interior.active = true; f.game.interior.snapshot = { location: 'shop4:' + shopId };
  refused(await f.npc.gift(give()), 'NPC_TOO_FAR');
  const sleeping = Array.from({ length: 24 }, (_, h) => instant(2, h + .5)).find(at =>
    pose(at).activity === 'sleep' && pose(at - 2000).activity === 'sleep');
  assert.ok(sleeping); f.setTime(sleeping, false); f.game.interior.active = false; f.game.interior.snapshot = null;
  f.game.pState.pos = { x: pose(sleeping).x, z: pose(sleeping).z };
  refused(await f.npc.gift(give()), 'NPC_ASLEEP');
  move(f); f.game.pState.pos.x += 4;
  const result = await f.npc.gift(give()); assert.equal(result.ok, true); assert.equal(result.purchaseId, purchase.purchaseId);
  assert.deepEqual(f.store.get('v2.wallet'), wallet);
});

test('NX146 game-day rollover retains a VN gift slot and a real VN midnight opens the next slot', async t => {
  const f = await fixture(t), shopId = openShop(f), units = [];
  for (let n = 0; n < 3; n++) { const unit = await f.npc.gift(buy(shopId)); assert.equal(unit.ok, true); units.push(unit); }
  move(f); const firstAt = f.now(); assert.equal((await f.npc.gift(give())).gained, 6);
  move(f, npcId, firstAt + GAME_DAY_S * 1000);
  assert.notEqual(gameTime(firstAt).day, gameTime(f.now()).day); assert.equal(vnDay(firstAt), vnDay(f.now()));
  refused(await f.npc.gift(give()), 'GIFT_SLOT_USED');
  let midnight;
  for (let day = 3; day < 30; day++) {
    const edge = Date.UTC(2026, 10, day, 17);
    if (pose(edge - 1).talkable && pose(edge + 1).talkable && gameTime(edge - 1).day === gameTime(edge + 1).day) { midnight = edge; break; }
  }
  assert.ok(midnight, 'real VN midnight occurs inside a production talkable schedule block');
  move(f, npcId, midnight - 1); assert.equal((await f.npc.gift(give())).gained, 6);
  move(f, npcId, midnight + 1); assert.equal((await f.npc.gift(give())).gained, 6);
  assert.equal(Object.keys(f.store.get('npc80:A').state.npcs[npcId].giftDays).length, 3);
});

test('NX146 ledger limits accept every real catalog price without changing the existing economy', () => {
  const limit = ledgerLimit(tables.economy, 'npc_gift_buy');
  assert.equal(limit, 1_500_000);
  for (const item of catalog.items) assert.ok(item.price >= 10000 && item.price <= 200000 && item.price <= limit);
});

test('NX146 v2=0 disposal, flag and observed account loss are inert and cannot revive a captured gift host', async t => {
  const f = await fixture(t, { legacyHud: true }), shopId = openShop(f), first = await f.npc.gift(buy(shopId)); assert.equal(first.ok, true);
  const before = f.store.get('v2.wallet'), saved = f.store.get('npc80:A');
  f.setAccount('B');
  refused(await f.npc.gift(buy(shopId)), 'NO_SESSION');
  assert.equal(f.npc.state().ok, false);
  assert.deepEqual(f.store.get('v2.wallet'), before); assert.deepEqual(f.store.get('npc80:A'), saved);
  f.setAccount('A'); refused(await f.npc.gift(buy(shopId)), 'NO_SESSION');
  assert.equal(typeof f.npc.dispose, 'function'); f.npc.dispose(); f.npc.dispose();
  refused(await f.npc.gift(buy(shopId)), 'SERVICE_STOPPED');
});

test('NX146 v2=0 a foreign account sharing the G20 document cannot give another account owned units', async t => {
  const f = await fixture(t, { legacyHud: true }), shopId = openShop(f), first = await f.npc.gift(buy(shopId)); assert.equal(first.ok, true);
  f.setAccount('B');
  const registry = createV2Registry().init({ v2: { buildFlag: true } }), identity = createSoloNpcIdentity(f.game);
  for (const [name, adapter] of [['wallet', { store: f.store, wallet: f.integrated.wallet }], ['shop4', { store: f.store }],
    ['npc', { store: f.store, accountId: identity.accountId, current: identity.current }]]) assert.equal(registry.registerSolo(name, adapter), true);
  const npc = createNpcSolo({ ...f.options, registry, accountId: 'B' }); t.after(() => npc.dispose?.());
  move(f);
  refused(await npc.gift(give(liked, npcId, first.purchaseId)), 'GIFT_NOT_OWNED');
  assert.equal(f.store.get('npc80:A').state.completions['gift_item:' + first.purchaseId], undefined);
  assert.equal(f.store.get('npc80:solo'), undefined);
});

test('NX146 persisted G20 purchases and consumption rehydrate from a filesystem document after all hosts are recreated', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx146-gifts-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const storage = { getItem(key) { try { return fs.readFileSync(path.join(directory, encodeURIComponent(key)), 'utf8'); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } },
    setItem(key, value) { fs.writeFileSync(path.join(directory, encodeURIComponent(key)), value); } };
  const f = await fixture(t, { storage }), shopId = openShop(f), intent = buy(shopId), purchase = await f.npc.gift(intent);
  assert.equal(purchase.ok, true); move(f);
  const giving = give(liked, npcId, purchase.purchaseId), result = await f.npc.gift(giving); assert.equal(result.gained, 6);
  f.npc.dispose();
  const store = createLocalSoloStore({ storage }), registry = createV2Registry().init({ v2: { buildFlag: true } });
  const identity = createSoloNpcIdentity(f.game);
  for (const [name, adapter] of [['wallet', { store, wallet: f.integrated.wallet }], ['shop4', { store }],
    ['npc', { store, accountId: 'A', current: identity.current }]]) registry.registerSolo(name, adapter);
  f.game.npc80Options.store = store;
  const restored = createNpcSolo({ ...f.options, store, registry, now: () => assert.fail('replay must not sample time') });
  t.after(() => restored.dispose?.()); emit('frame', 0, 0, f.game);
  const raw = storage.getItem(store.status().key);
  assert.equal(store.status().persistent, true);
  assert.deepEqual(await restored.gift(intent), purchase); assert.deepEqual(await restored.gift(giving), result);
  assert.equal(storage.getItem(store.status().key), raw);
  assert.equal(store.get('npc80:A').state.npcs[npcId].points, 6);
  initRegistry({ v2: { search: '?v2=0' } });
});

function wrappedNpc(f, { set, current = () => true } = {}) {
  f.npc.dispose?.();
  const raw = f.store, store = { ...raw, set: (key, value) => set ? set(key, value, raw) : raw.set(key, value),
    tx: fn => raw.tx(() => fn(store)) };
  const adapters = new Map(f.registry.features().map(name => { const old = f.registry.solo(name); return [name, { ...old, store,
    current: () => current() && (!old.current || old.current()) }]; }));
  const registry = { enabled: f.registry.enabled, solo: name => adapters.get(name) ?? null };
  f.game.npc80Options.store = store;
  const npc = createNpcSolo({ ...f.options, store, registry }); emit('frame', 0, 0, f.game); return npc;
}

test('NX146 gift debit, ownership, consumption, slot and command receipt roll back together on a failed write', async t => {
  const f = await fixture(t), shopId = openShop(f); let broken = true;
  const npc = wrappedNpc(f, { set(key, value, raw) { raw.set(key, value); if (key === 'npc80:A' && broken) throw Error('nx146_gift_write_failed'); } });
  t.after(() => npc.dispose?.());
  const intent = buy(shopId), wallet = f.store.get('v2.wallet');
  await assert.rejects(Promise.resolve(npc.gift(intent)), /nx146_gift_write_failed/);
  assert.deepEqual(f.store.get('v2.wallet'), wallet); assert.equal(f.store.get('npc80:A'), undefined);
  broken = false; const purchase = await npc.gift(intent); assert.equal(purchase.ok, true);
  move(f); const giving = give(liked, npcId, purchase.purchaseId), envelope = f.store.get('npc80:A'), paid = f.store.get('v2.wallet');
  broken = true; await assert.rejects(Promise.resolve(npc.gift(giving)), /nx146_gift_write_failed/);
  assert.deepEqual(f.store.get('npc80:A'), envelope); assert.deepEqual(f.store.get('v2.wallet'), paid);
  broken = false; const result = await npc.gift(giving); assert.equal(result.gained, 6); assert.deepEqual(await npc.gift(giving), result);
});

test('NX146 losing the NPC lease inside a gift write rolls back its wallet debit and never revives', async t => {
  const f = await fixture(t), shopId = openShop(f); let live = true;
  const npc = wrappedNpc(f, { current: () => live, set(key, value, raw) { raw.set(key, value); if (key === 'npc80:A') live = false; } });
  t.after(() => npc.dispose?.()); const wallet = f.store.get('v2.wallet');
  refused(await npc.gift(buy(shopId)), 'NO_SESSION');
  assert.deepEqual(f.store.get('v2.wallet'), wallet); assert.equal(f.store.get('npc80:A'), undefined);
  live = true; refused(await npc.gift(buy(shopId)), 'NO_SESSION');
});

test('NX146 disabled registry performs no catalog or storage IO through state, talk, gift or trusted commands', async t => {
  const f = await fixture(t); f.registry.init({ v2: { search: '?v2=0' } });
  const reads = f.storage.reads.length, writes = f.storage.writes.length, fetches = f.fetched.length;
  assert.equal(f.npc.state().ok, false);
  refused(f.npc.talk({ npcId, requestId: randomUUID() }), 'NO_SESSION');
  refused(await f.npc.gift(buy('lot.k1.unavailable')), 'NO_SESSION');
  refused(f.npc.trustedCompletion({ source: 'quest3', completionId: 'pending', requestId: randomUUID() }), 'NO_SESSION');
  assert.equal(f.storage.reads.length, reads); assert.equal(f.storage.writes.length, writes); assert.equal(f.fetched.length, fetches);
});

test('NX146 v2=0 identity loss during asynchronous catalog preparation cannot charge or persist any gift receipt', async t => {
  const f = await fixture(t, { legacyHud: true }), shopId = openShop(f), wallet = f.store.get('v2.wallet');
  let release, announce;
  const gate = new Promise(resolve => { release = resolve; }), entered = new Promise(resolve => { announce = resolve; });
  globalThis.fetch = async url => {
    if (new URL(url).pathname.endsWith('/gifts.json')) { announce(); await gate; }
    return new Response(fs.readFileSync(new URL(url)));
  };
  const pending = f.npc.gift(buy(shopId)); await entered; f.setAccount('B'); release();
  refused(await pending, 'NO_SESSION'); assert.deepEqual(f.store.get('v2.wallet'), wallet); assert.equal(f.store.get('npc80:A'), undefined);
});

test('NX146 a caller cannot alter an accepted gift intent while its catalog is preparing', async t => {
  const f = await fixture(t), shopId = openShop(f); let release, announce;
  const gate = new Promise(resolve => { release = resolve; }), entered = new Promise(resolve => { announce = resolve; });
  globalThis.fetch = async url => {
    if (new URL(url).pathname.endsWith('/gifts.json')) { announce(); await gate; }
    return new Response(fs.readFileSync(new URL(url)));
  };
  const intent = buy(shopId), expected = { ...intent }, pending = f.npc.gift(intent); await entered;
  intent.itemId = neutral.id; intent.shopId = 'lot.k1.other'; intent.requestId = randomUUID(); release();
  const result = await pending; assert.equal(result.ok, true); assert.equal(result.itemId, expected.itemId);
  assert.equal(result.shopId, expected.shopId); assert.equal(result.purchaseId, expected.requestId);
  assert.deepEqual(await f.npc.gift(expected), result);
});

test('NX146 failed catalog loads can retry with a new UUID while the original refusal remains immutable', async t => {
  const f = await fixture(t), shopId = openShop(f), wallet = f.integrated.wallet.balance(); let broken = true;
  globalThis.fetch = async url => {
    const bytes = fs.readFileSync(new URL(url));
    return new Response(broken && new URL(url).pathname.endsWith('/gifts.json') ? JSON.stringify({ schema: 'invalid' }) : bytes);
  };
  const intent = buy(shopId), first = await f.npc.gift(intent); refused(first, 'GIFT_UNAVAILABLE');
  assert.equal(f.integrated.wallet.balance(), wallet); broken = false;
  const second = await f.npc.gift(buy(shopId)); assert.equal(second.ok, true);
  assert.equal(f.integrated.wallet.balance(), wallet - liked.price); assert.deepEqual(await f.npc.gift(intent), first);
});

test('NX146 changing only UTC date does not reopen the real VN gift slot', async t => {
  const f = await fixture(t), shopId = openShop(f);
  for (let n = 0; n < 2; n++) assert.equal((await f.npc.gift(buy(shopId))).ok, true);
  let midnight;
  for (let day = 3; day < 30; day++) {
    const edge = Date.UTC(2026, 10, day);
    if (pose(edge - 1).talkable && pose(edge + 1).talkable) { midnight = edge; break; }
  }
  assert.ok(midnight); assert.equal(vnDay(midnight - 1), vnDay(midnight + 1));
  move(f, npcId, midnight - 1); assert.equal((await f.npc.gift(give())).gained, 6);
  move(f, npcId, midnight + 1); refused(await f.npc.gift(give()), 'GIFT_SLOT_USED');
  assert.equal(Object.keys(f.store.get('npc80:A').state.completions).filter(key => key.startsWith('gift_item:')).length, 1);
});

test('NX146 only a current offline frame with the exact NPC store and account can prepare gifts', async t => {
  const f = await fixture(t, { bindFrame: false }), shopId = openShop(f);
  for (const other of [{ ...f.game, npc80Options: { store: createLocalSoloStore({ storage: null }) } },
    { ...f.game, net: { online: false, hudIdentity: () => ({ playerId: 'B' }) } },
    { ...f.game, net: { online: true, cfg:{v2:true},economyAccountId:()=> 'A',hudIdentity: () => ({ playerId: 'A' }) } }]) {
    emit('frame', 0, 0, other); refused(await f.npc.gift(buy(shopId)), 'NO_SESSION');
  }
  assert.equal(f.fetched.length, 0); assert.equal(f.store.get('npc80:A'), undefined);
  emit('frame', 0, 0, f.game); assert.equal((await f.npc.gift(buy(shopId))).ok, true);
});

test('NX146 persisted shop facts are rechecked after asynchronous preparation', async t => {
  const f = await fixture(t), shopId = openShop(f), wallet = f.store.get('v2.wallet'); let release, announce;
  const gate = new Promise(resolve => { release = resolve; }), entered = new Promise(resolve => { announce = resolve; });
  globalThis.fetch = async url => {
    if (new URL(url).pathname.endsWith('/gifts.json')) { announce(); await gate; }
    return new Response(fs.readFileSync(new URL(url)));
  };
  const pending = f.npc.gift(buy(shopId)); await entered;
  assert.equal(f.registry.solo('shop4').command({ kind: 'close', lotId: shopId, requestId: randomUUID() }).ok, true);
  release(); refused(await pending, 'GIFT_SHOP_CLOSED'); assert.deepEqual(f.store.get('v2.wallet'), wallet);
});

test('NX146 a permanent owned purchase survives generic wallet-history pruning and can still be given once', { timeout: 120000 }, async t => {
  const f = await fixture(t), shopId = openShop(f), purchase = await f.npc.gift(buy(shopId)); assert.equal(purchase.ok, true);
  for (let n = 0; n < 1002; n++) assert.equal(f.integrated.wallet.credit('nx146_history_' + n, 1).ok, true);
  assert.equal(f.integrated.wallet.receipt(purchase.ledgerKey), null, 'G20 prunes an old generic history entry');
  const before = f.integrated.wallet.balance(); move(f);
  const first = await f.npc.gift(give(liked, npcId, purchase.purchaseId)); assert.equal(first.gained, 6);
  assert.equal(f.integrated.wallet.balance(), before);
  move(f, npcId, f.now() + 86400000);
  refused(await f.npc.gift(give(liked, npcId, purchase.purchaseId)), 'GIFT_NOT_OWNED');
});

// Meaning table: v2=0 HUD loss remains terminal above; enabled device HUD
// changes retain the receipt owner. A separate game supplies foreign identity.
test('NX146 enabled-device HUD changes retain the gift host and replay each receipt once', async t => {
  const f = await fixture(t), shopId = openShop(f), intent = buy(shopId), purchase = await f.npc.gift(intent);
  assert.equal(purchase.ok, true); move(f);
  const giving = give(liked, npcId, purchase.purchaseId), result = await f.npc.gift(giving), before = f.store.get('npc80:A'), wallet = f.store.get('v2.wallet');
  for (const hud of ['B', 'A']) {
    f.setAccount(hud); assert.equal(f.integrated.current(), true);
    assert.equal(f.registry.solo('npc').accountId, 'A'); assert.equal(f.registry.solo('npc').current(), true);
    assert.deepEqual(await f.npc.gift(intent), purchase); assert.deepEqual(await f.npc.gift(giving), result);
    assert.deepEqual(f.store.get('npc80:A'), before); assert.deepEqual(f.store.get('v2.wallet'), wallet);
  }
  const other = { v2: { search: '?v2=1' }, net: { online: false, hudIdentity: () => ({ playerId: 'B' }) }, npc80Options: { store: f.store }, pState: f.game.pState, interior: f.game.interior };
  const registry = createV2Registry().init(other), identity = createSoloNpcIdentity(other);
  for (const [name, adapter] of [['wallet', { store: f.store, wallet: f.integrated.wallet }], ['shop4', { store: f.store }],
    ['npc', { store: f.store, accountId: identity.accountId, current: identity.current }]]) registry.registerSolo(name, adapter);
  const foreign = createNpcSolo({ ...f.options, accountId: 'B', registry }); t.after(() => foreign.dispose());
  emit('frame', 0, 0, other);
  refused(await foreign.gift(give(liked, npcId, purchase.purchaseId)), 'GIFT_NOT_OWNED');
});

test('NX146 enabled-device HUD change during asynchronous catalog preparation preserves one debit', async t => {
  const f = await fixture(t), shopId = openShop(f); let release, entered;
  const gate = new Promise(resolve => { release = resolve; }), waiting = new Promise(resolve => { entered = resolve; });
  globalThis.fetch = async url => { entered(); await gate; return new Response(fs.readFileSync(new URL(url))); };
  const intent = buy(shopId), before = f.integrated.wallet.balance(), pending = f.npc.gift(intent);
  await waiting;
  f.setAccount('B'); release(); const result = await pending; assert.equal(result.ok, true);
  assert.equal(f.integrated.wallet.balance(), before - liked.price); assert.equal(f.registry.solo('npc').accountId, 'A');
  assert.deepEqual(await f.npc.gift(intent), result); assert.equal(f.store.get('npc80:B'), undefined);
});
