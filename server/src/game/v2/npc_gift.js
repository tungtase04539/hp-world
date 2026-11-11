import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {isUuid} from '../../chat/util.js';
import {ledger} from '../quest3_store.js';
import {gameTime, vnDay} from '../../../../js/shared/v2/clock.js';
import {counterPositionOk} from '../../../../js/shared/v2/shop_sim.js';
import {applyRelEvent, relLevel, unlocks} from '../../../../js/shared/v2/npc80/rel.js';
import {freezeData, ledgerLimit} from '../../../../js/shared/v2/econ.js';
import {dailyLimitS} from '../../../../js/shared/safety.js';

export const NPC_GIFT_VERSION = 'npc-gift/1';
const PURCHASE = 'npc-gift-purchase/1';
const fail = code => freezeData({ok: false, code});
const hash = tuple => createHash('sha256').update(JSON.stringify(tuple)).digest('hex');
const shopIdOk = id => typeof id === 'string' && id.length <= 96 && /^lot\.(k[1-8]|ring_[ab])\.[a-z0-9_]+$/.test(id);
const itemIdOk = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(id);
const ledgerKey = (id, requestId) => `npc_gift_buy:${id.toLowerCase()}:${requestId.toLowerCase()}`;
const buyHash = i => hash([`${NPC_GIFT_VERSION}:buy`, 'buy', i.shopId, i.itemId, i.requestId.toLowerCase()]);
const fingerprint = i => i.mode === 'buy' ? buyHash(i) :
 // Keep the historical give tuple byte for byte. Explicit mode/unit uses a
 // separate domain; neither can alias talk, trusted facts or an old refusal.
 !Object.hasOwn(i, 'mode') && !Object.hasOwn(i, 'purchaseId') ? hash(['gift', i.npcId, i.itemId, null, null]) :
 hash([`${NPC_GIFT_VERSION}:give`, 'give', i.npcId, i.itemId, i.purchaseId?.toLowerCase() ?? null]);

let defaultData;
async function loadGiftData() {
 return defaultData ??= (async () => {
  // The NX97 validator loads its schema at import. Defer even that import until
  // the enabled service is actually used; registration/flag-off performs no IO.
  const {validateGifts} = await import('../../../../tools/v2/check_gifts.mjs');
  const read = file => JSON.parse(fs.readFileSync(new URL('../../../../' + file, import.meta.url), 'utf8'));
  const catalog = read('content/v2/gifts.json'), shops = read('content/v2/shops.json'), economy = read('content/v2/economy.json');
  const index = read('content/v2/npc_index.json');
  const profiles = fs.readdirSync(new URL('../../../../content/v2/npc/', import.meta.url))
   .filter(file => /^n\d{2}_.+\.json$/.test(file)).map(file => read('content/v2/npc/' + file));
  const svg = fs.readFileSync(new URL('../../../../assets/ui3/icons.svg', import.meta.url), 'utf8');
  const iconNames = [...svg.matchAll(/<symbol\s+[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  if (!validateGifts({catalog, shops, index, profiles, iconNames}).ok || catalog.items.some(item => item.tag.length > 80)) throw Error('gift_catalog_invalid');
  return freezeData({catalog, shops, economy});
 })().catch(error => { defaultData = undefined; throw error; });
}

/** Owned units and consumption are immutable G12 receipts, not another inventory.
 * load/npcState are the existing G12 readers. All durable facts use the caller's
 * q after the account lock. authority may query db and must run outside db.tx.
 */
export function createNpcGift({db, records, anchors, now = Date.now, authority, weather = () => false, bus, load, npcState, loadData = loadGiftData} = {}) {
 const byId = new Map(records.map(record => [record.id, record]));
 let stopped = false, dataPromise;
 const data = () => dataPromise ??= Promise.resolve().then(loadData).then(value => {
  if (value?.catalog?.schema !== 'gift-catalog/1' || value.catalog.version !== 1 || !value.catalog.items?.length ||
      !value.shops?.types?.length || !Number.isSafeInteger(value.economy?.ledger?.defaultDebit)) throw Error('gift_catalog_unavailable');
  return value;
 }).catch(error => { dataPromise = undefined; throw error; });
 const available = async () => { if (stopped) return false; try { await data(); return !stopped; } catch { return false; } };
 const valid = (id, i) => {
  if (!isUuid(id) || !i || typeof i !== 'object' || Array.isArray(i) || !isUuid(i.requestId) || !itemIdOk(i.itemId)) return false;
  if (i.mode === 'buy') return shopIdOk(i.shopId) && Object.keys(i).every(k => ['mode', 'shopId', 'itemId', 'requestId'].includes(k));
  return (!Object.hasOwn(i, 'mode') || i.mode === 'give') && byId.has(i.npcId) && /^npc\.n(?:0[1-9]|[1-7][0-9]|80)_[a-z0-9_]+$/.test(i.npcId) &&
   (!Object.hasOwn(i, 'purchaseId') || isUuid(i.purchaseId)) && Object.keys(i).every(k => ['mode', 'npcId', 'itemId', 'requestId', 'purchaseId'].includes(k));
 };
 const receipt = (q, id, requestId) => q.one('SELECT fingerprint,result FROM v2_npc_rel_receipts WHERE account_id=$1 AND request_id=$2', [id, requestId]);
 const replay = (old, fp) => old.fingerprint === fp ? old.result : fail('INTENT_CONFLICT');
 const interior = (q, id, at) => q.one(`SELECT r.location FROM game.interior_presence p JOIN game.interior_rooms r ON r.id=p.room_id
  WHERE p.account_id=$1 AND p.expires_at>$2`, [id, new Date(at)]);
 const home = (q, id, at) => q.one('SELECT 1 FROM game.home_presence WHERE account_id=$1 AND expires_at>$2', [id, new Date(at)]);

 async function buy(q, id, i, item, tables, ctx, sampledAt, at) {
  // The persisted holder is the source of kind, open state, type and cart pose.
  // Reclaim/close/retype cannot change it while this transaction holds its lock.
  const shop = await q.one('SELECT lot_id,kind,open,data FROM v2_shop4_holders WHERE lot_id=$1 FOR UPDATE', [i.shopId]);
  if (!shop?.open) return fail('GIFT_SHOP_CLOSED');
  if (!['front', 'stall', 'cart'].includes(shop.kind) || !tables.shops.types.some(type => type.id === shop.data.shopType) || !item.shopTypes.includes(shop.data.shopType)) return fail('GIFT_SHOP_TYPE');
  const room = await interior(q, id, at), inHome = await home(q, id, at);
  const position = {x: ctx.position.x, z: ctx.position.z, at: sampledAt, room: room?.location};
  const lot = {id: shop.lot_id, kind: shop.kind, position: shop.data.position};
  // Any live presence forbids carts, including a room with an empty location.
  if (inHome || shop.kind === 'cart' && (room || ![lot.position?.x, lot.position?.z].every(Number.isFinite)) || !counterPositionOk(position, lot, at)) return fail('GIFT_SHOP_TOO_FAR');
  const limit = Math.min(tables.economy.ledger.defaultDebit, ledgerLimit(tables.economy, 'npc_gift_buy'));
  if (!Number.isSafeInteger(item.price) || item.price < 10000 || item.price > 200000 || item.price > limit) return fail('GIFT_PRICE_LIMIT');
  const key = ledgerKey(id, i.requestId);
  // No receipt means this key must be new. Never adopt an orphan or a debit
  // from another source (the general ledger's replay check omits source).
  if (await q.one('SELECT 1 FROM wallet_ledger WHERE idempotency_key=$1', [key])) return fail('GIFT_LEDGER_CONFLICT');
  try { await ledger(q, id, key, 'npc_gift_buy', -item.price, 'none', 'expense'); }
  catch (error) {
   // These are ledger JS assertions, outside an aborted SQL transaction. SQL
   // failures must escape so debit, aggregate and command receipt all roll back.
   if (!(error instanceof RangeError) || error.code || error.severity) throw error;
   const codes = {insufficient_funds: 'INSUFFICIENT_FUNDS', bad_amount: 'GIFT_PRICE_LIMIT', idempotency_conflict: 'GIFT_LEDGER_CONFLICT'};
   if (!Object.hasOwn(codes, error.message)) throw error;
   return fail(codes[error.message]);
  }
  return {ok: true, schema: PURCHASE, purchaseId: i.requestId.toLowerCase(), itemId: item.id, tag: item.tag,
   shopId: shop.lot_id, shopType: shop.data.shopType, price: item.price, ledgerKey: key};
 }

 function nearNpc(i, ctx, at) {
  const states = [npcState(i.npcId, at), npcState(i.npcId, at - 2000)];
  for (const ms of [at, at - 2000]) if (weather(ms) === true) {
   const s = npcState(i.npcId, ms), block = byId.get(i.npcId).schedule[s.blockIndex];
   if (s.talkable && !s.moving && ['shelter', 'indoors'].includes(block?.rain)) {
    const p = anchors.points[anchors.npcs[i.npcId].blocks[s.blockIndex].wet];
    if (p) states.push({...s, x: p.x, z: p.z});
   }
  }
  return states.some(s => s.talkable && Math.hypot(s.x - ctx.position.x, s.z - ctx.position.z) <= 4) ? null :
   fail(states.every(s => s.activity === 'sleep') ? 'NPC_ASLEEP' : 'NPC_TOO_FAR');
 }

 async function give(q, id, i, item, ctx, at) {
  if (await interior(q, id, at) || await home(q, id, at)) return {result: fail('NPC_TOO_FAR')};
  const far = nearNpc(i, ctx, at);
  if (far) return {result: far};
  const current = await load(q, id), calendarDay = vnDay(at), gameDay = gameTime(at).day;
  // The reducer's GIFT_SLOT_USED also denotes a FIRST disliked zero-gain gift.
  // Inspect the original slot; an actual used slot must never consume a unit.
  if (Object.hasOwn(current.npcs[i.npcId]?.giftDays ?? {}, calendarDay)) return {result: fail('GIFT_SLOT_USED')};
  const purchase = await q.one(`SELECT p.request_id,p.fingerprint,p.completion_key,p.result FROM v2_npc_rel_receipts p
   WHERE p.account_id=$1 AND p.result->>'schema'=$2 AND p.result->>'itemId'=$3 AND p.result->>'ok'='true'
    AND ($4::uuid IS NULL OR p.request_id=$4::uuid)
    AND NOT EXISTS(SELECT 1 FROM v2_npc_rel_receipts c WHERE c.account_id=p.account_id AND c.completion_key='gift_item:'||p.request_id::text)
   ORDER BY p.created_at,p.request_id LIMIT 1`, [id, PURCHASE, item.id, i.purchaseId ?? null]);
  if (!purchase) return {result: fail('GIFT_NOT_OWNED')};
  const unit = purchase.result, purchaseId = purchase.request_id;
  if (unit.purchaseId !== purchaseId || unit.itemId !== item.id || unit.tag !== item.tag || unit.price !== item.price ||
      !shopIdOk(unit.shopId) || !item.shopTypes.includes(unit.shopType) || purchase.completion_key !== null ||
      unit.ledgerKey !== ledgerKey(id, purchaseId) || purchase.fingerprint !== buyHash({shopId: unit.shopId, itemId: unit.itemId, requestId: purchaseId})) return {result: fail('GIFT_PURCHASE_INVALID')};
  const debit = await q.one('SELECT account_id,source,amount FROM wallet_ledger WHERE idempotency_key=$1', [unit.ledgerKey]);
  if (!debit || debit.account_id !== id.toLowerCase() || debit.source !== 'npc_gift_buy' || debit.amount !== -unit.price) return {result: fail('GIFT_PURCHASE_INVALID')};
  const reduced = applyRelEvent(current, {kind: 'gift', npcId: i.npcId, giftTag: item.tag, gameDay, vnDay: calendarDay}, byId.get(i.npcId));
  if (!['GAINED', 'GIFT_SLOT_USED'].includes(reduced.reason)) return {result: fail(reduced.reason)};
  const r = reduced.state.npcs[i.npcId], level = relLevel(r.points), u = unlocks(level);
  const h = {...r, completions: Object.fromEntries(Object.entries(reduced.state.completions).filter(([, v]) => v.endsWith(':' + i.npcId)))};
  delete h.points;
  const keys = o => Object.keys(o).sort((a, b) => Number(a) - Number(b));
  const talkDay = keys(r.talkDays).at(-1), buyDay = keys(r.purchaseDays).at(-1), giftDay = Object.keys(r.giftDays).sort().at(-1);
  await q.query(`INSERT INTO v2_npc_rel(account_id,npc_id,points,talk_game_day,buy_game_day,buy_count,gift_vn_day,flags,updated_at)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(account_id,npc_id) DO UPDATE SET
   points=EXCLUDED.points,talk_game_day=EXCLUDED.talk_game_day,buy_game_day=EXCLUDED.buy_game_day,buy_count=EXCLUDED.buy_count,
   gift_vn_day=EXCLUDED.gift_vn_day,flags=v2_npc_rel.flags||EXCLUDED.flags,updated_at=EXCLUDED.updated_at`,
  [id, i.npcId, r.points, talkDay ?? null, buyDay ?? null, buyDay === undefined ? 0 : r.purchaseDays[buyDay], giftDay ?? null, {g12: h, unlocks: u}, new Date(at)]);
  return {result: {ok: true, npcId: i.npcId, itemId: item.id, purchaseId, gained: reduced.gained, points: r.points, level, unlocks: u},
   completionKey: 'gift_item:' + purchaseId,
   emit: reduced.gained > 0 ? {accountId: id, npcId: i.npcId, gained: reduced.gained, points: r.points, level} : undefined};
 }

 async function command(id, intent) {
  if (stopped) return fail('SERVICE_STOPPED');
  if (!valid(id, intent)) return fail('BAD_REQUEST');
  // Snapshot intent before awaiting authority/content; callers cannot mutate it.
  const i = {...intent}, fp = fingerprint(i), prior = await receipt(db, id, i.requestId);
  if (prior) return freezeData(replay(prior, fp));
  let tables;
  try { tables = await data(); } catch { /* Bind an unavailable refusal below. */ }
  const item = tables?.catalog.items.find(row => row.id === i.itemId);
  const resolved = item ? await authority?.(id) : null, sampledAt = Math.floor(now());
  const ctx = resolved && {...resolved, position: {...resolved.position}};
  const committed = await db.tx(async q => {
   const account = await q.one('SELECT id,status,age_band FROM accounts WHERE id=$1 FOR UPDATE', [id]);
   if (stopped) return {result: fail('SERVICE_STOPPED')};
   if (!account || account.status !== 'active') return {result: fail('NOT_ELIGIBLE')};
   const old = await receipt(q, id, i.requestId);
   if (old) return {result: replay(old, fp)};
   const at = Math.floor(now()), day = gameTime(at).day;
   let outcome;
   if (!Number.isSafeInteger(day) || !Number.isSafeInteger(at)) outcome = {result: fail('INVALID_TIME')};
   // Preserve and bind the existing unavailable response for non-catalog IDs.
   else if (!item) outcome = {result: fail('GIFT_UNAVAILABLE')};
   else if (!['16-17', '18+'].includes(account.age_band)) outcome = {result: fail('NOT_ELIGIBLE')};
   else if (!ctx?.sessionId || ctx.canPlay !== true || ctx.dailyLimitReached || ![ctx.position?.x, ctx.position?.z].every(Number.isFinite) || at < sampledAt || at - sampledAt > 2500 || vnDay(at) !== vnDay(sampledAt)) outcome = {result: fail('NO_SESSION')};
   else if (account.age_band !== ctx.age) outcome = {result: fail('NOT_ELIGIBLE')};
   else {
    const played = account.age_band !== '18+' && await q.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2::date', [id, vnDay(at)]);
    if (played && played.seconds >= dailyLimitS(account.age_band, 3600)) outcome = {result: fail('NOT_ELIGIBLE')};
    else outcome = i.mode === 'buy' ? {result: await buy(q, id, i, item, tables, ctx, sampledAt, at)} : await give(q, id, i, item, ctx, at);
   }
   await q.query('INSERT INTO v2_npc_rel_receipts(account_id,request_id,fingerprint,completion_key,result) VALUES($1,$2,$3,$4,$5)',
    [id, i.requestId, fp, outcome.completionKey ?? null, outcome.result]);
   return outcome;
  });
  if (committed.emit && !stopped) { try { bus?.emit('v2.relationship.gain', committed.emit); } catch {} }
  return freezeData(committed.result);
 }
 return Object.freeze({command, available, stop() { stopped = true; }});
}
