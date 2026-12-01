import {v2Online} from '../net_binding.js';
import { assertSoloStore } from '../../shared/v2/index.js';
import { freezeData, ledgerLimit } from '../../shared/v2/econ.js';
import { gameTime, gameHourFloat, vnDay } from '../../shared/v2/clock.js';
import { npcStateAt } from '../../shared/v2/npc_schedule.js';
import { applyRelEvent, relLevel, unlocks } from '../../shared/v2/npc80/rel.js';
import { SHOP_TYPE_META, counterPositionOk } from '../../shared/v2/shop_sim.js';
import { on } from '../../gamehooks.js';
import { getV2Enabled, solo } from '../registry.js';
import { createSoloNpcIdentity } from './npc_identity.js';

export const SOLO_NPC_GIFT_VERSION = 'solo-npc-gift/1';
const PURCHASE = 'npc-gift-purchase/1';
const defaultRegistry = Object.freeze({ enabled: getV2Enabled, solo });
const fail = code => freezeData({ ok: false, code });
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
const token = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(value);
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const shopId = value => typeof value === 'string' && value.length <= 96 && /^lot\.(k[1-8]|ring_[ab])\.[a-z0-9_]+$/.test(value);
const itemId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(value);
const own = (value, key) => Object.hasOwn(value, key) ? value[key] : undefined;
const fields = (value, required, allowed = required) => {
  if (!plain(value)) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  return Reflect.ownKeys(descriptors).every(key => allowed.includes(key) && descriptors[key].enumerable &&
    Object.hasOwn(descriptors[key], 'value')) && required.every(key => Object.hasOwn(descriptors, key));
};
// The historical give tuple, like talk/trusted in npc.js, must stay byte-identical.
const fingerprint = intent => intent.mode === 'buy'
  ? JSON.stringify([SOLO_NPC_GIFT_VERSION + ':buy', 'buy', intent.shopId, intent.itemId, intent.requestId.toLowerCase()])
  : !Object.hasOwn(intent, 'mode') && !Object.hasOwn(intent, 'purchaseId')
    ? JSON.stringify(['gift', intent.npcId, intent.itemId, null, null])
    : JSON.stringify([SOLO_NPC_GIFT_VERSION + ':give', 'give', intent.npcId, intent.itemId, intent.purchaseId?.toLowerCase() ?? null]);
const mergeState = (before, after) => ({ ...before, ...after,
  npcs: Object.fromEntries(Object.entries(after.npcs).map(([id, row]) => [id, { ...before.npcs?.[id], ...row }])) });

function validateData(value) {
  const { catalog, shops, economy } = value ?? {};
  if (!fields(catalog, ['version', 'schema', 'items']) || catalog.schema !== 'gift-catalog/1' || catalog.version !== 1 ||
      !Array.isArray(catalog.items) || !catalog.items.length || !Array.isArray(shops?.types) || !shops.types.length ||
      !Number.isSafeInteger(economy?.ledger?.defaultDebit) || economy.ledger.defaultDebit <= 0) throw Error('gift_catalog_invalid');
  const types = new Set(shops.types.map(row => row.id)), ids = new Set(), tags = new Set();
  const kinds = ['food', 'drink', 'tea', 'coffee', 'sweet', 'fruit', 'flower', 'plant', 'book', 'tool', 'craft', 'fish',
    'photo', 'music', 'clothing', 'toy', 'stationery', 'household'];
  let previous;
  for (const item of catalog.items) {
    if (!fields(item, ['id', 'tag', 'giftKinds', 'name', 'price', 'shopTypes', 'glyph']) || !itemId(item.id) ||
        typeof item.tag !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(item.tag) || item.id !== 'gift.' + item.tag ||
        ids.has(item.id) || tags.has(item.tag) || previous !== undefined && previous >= item.tag ||
        !Number.isSafeInteger(item.price) || item.price < 10000 || item.price > 200000 || item.glyph !== 'gift' ||
        !fields(item.name, ['vi', 'en']) || !['vi', 'en'].every(lang => typeof item.name[lang] === 'string' && /\S/.test(item.name[lang])) ||
        !Array.isArray(item.giftKinds) || !item.giftKinds.length || new Set(item.giftKinds).size !== item.giftKinds.length ||
        !item.giftKinds.every(kind => kinds.includes(kind)) || !Array.isArray(item.shopTypes) || !item.shopTypes.length ||
        new Set(item.shopTypes).size !== item.shopTypes.length || !item.shopTypes.every(type => types.has(type) && Object.hasOwn(SHOP_TYPE_META, type))) {
      throw Error('gift_catalog_invalid');
    }
    ids.add(item.id); tags.add(item.tag); previous = item.tag;
  }
  return freezeData(structuredClone({ catalog, shops, economy }));
}

/** The original NPC80 constructor supplies everything required. Runtime adapters
 * are borrowed from its registry; one frame hook supplies the matching game's
 * current world/interior context. Neither imports nor construction read storage,
 * fetch content, create a wallet or inspect a debug global. */
export function createSoloNpcGift({ store, records, anchors, paths, shelter, now, weather = () => false, accountId = 'solo',
  registry = defaultRegistry, fetch: fetchContent, loadData, before } = {}) {
  if (assertSoloStore(store) !== true || typeof now !== 'function') throw Error('INVALID_SOLO_HOST');
  const byId = new Map(records.map(record => [record.id, record])), key = 'npc80:' + accountId;
  let disposed = false, cancelled = false, bound = false, game, identity, loaded, pending, accountHash;
  const lost = new Error('npc_solo_lease_lost');
  const agrees = value => value && (!('store' in value) || value.store === store) &&
    (!('accountId' in value) || value.accountId === accountId) && (!('current' in value) || value.current() === true);
  const hostCurrent = () => !game || game.npc80Options?.store === store && identity?.current() === true;

  function lease(needShop = false) {
    if (disposed || cancelled) return null;
    try {
      if (registry.enabled() !== true) { if (bound) cancelled = true; return null; }
      const npc = registry.solo('npc'), wallet = registry.solo('wallet'), shop = needShop ? registry.solo('shop4') : null;
      if (!token(accountId) || !npc || npc.store !== store || !Object.hasOwn(npc, 'accountId') || npc.accountId !== accountId ||
          typeof npc.current !== 'function' || !wallet || wallet.store !== store || !wallet.wallet ||
          needShop && (!shop || shop.store !== store) || ![npc, wallet, store, ...(shop ? [shop] : [])].every(agrees) || !hostCurrent()) {
        if (bound) cancelled = true;
        return null;
      }
      bound = true;
      const current = () => {
        if (disposed || cancelled) return false;
        try {
          if (registry.enabled() !== true || registry.solo('npc') !== npc || registry.solo('wallet') !== wallet ||
              needShop && registry.solo('shop4') !== shop || ![npc, wallet, store, ...(shop ? [shop] : [])].every(agrees) || !hostCurrent()) cancelled = true;
        } catch { cancelled = true; }
        return !disposed && !cancelled;
      };
      return { npc, wallet: wallet.wallet, shop, current, check() { if (!current()) throw lost; } };
    } catch { if (bound) cancelled = true; return null; }
  }

  const releaseFrame = on('frame', (_dt, _time, candidate) => {
    if (disposed || cancelled || !candidate || v2Online(candidate) || candidate.npc80Options?.store !== store) return;
    if (game && candidate !== game) return;
    if (!game) {
      const next = createSoloNpcIdentity(candidate);
      if (next?.accountId !== accountId || next.current() !== true || !lease()) return;
      game = candidate; identity = next;
    } else if (!hostCurrent()) cancelled = true;
  });
  const requiresLease = () => {
    if (disposed || cancelled || bound) return true;
    try { return registry.solo('npc') !== null; } catch { return true; }
  };
  const read = tx => {
    const data = tx.get(key) ?? { state: { npcs: {}, completions: {} }, receipts: {}, completionReceipts: {} };
    if (!plain(data) || !plain(data.state) || !plain(data.receipts) || !plain(data.completionReceipts ?? {})) throw Error('INVALID_STATE');
    return data;
  };
  const replay = (data, intent, fp) => {
    const old = own(data.receipts, intent.requestId) ?? own(data.receipts, intent.requestId.toLowerCase());
    return old ? old.fingerprint === fp ? freezeData(old.result) : fail('INTENT_CONFLICT') : null;
  };
  const transact = (fn, captured = lease()) => {
    if (!captured) return fail(disposed ? 'SERVICE_STOPPED' : 'NO_SESSION');
    try {
      captured.check();
      return store.tx(tx => { captured.check(); const result = fn(tx, captured); captured.check(); return result; });
    } catch (error) { if (error === lost) return fail(disposed ? 'SERVICE_STOPPED' : 'NO_SESSION'); throw error; }
  };
  const valid = intent => {
    if (!plain(intent)) return false;
    // Inspect descriptors before reading any caller-provided values.
    const descriptors = Object.getOwnPropertyDescriptors(intent);
    if (Reflect.ownKeys(descriptors).some(k => typeof k !== 'string' || !descriptors[k].enumerable || !Object.hasOwn(descriptors[k], 'value'))) return false;
    if (!uuid(intent.requestId) || !itemId(intent.itemId)) return false;
    return intent.mode === 'buy'
      ? fields(intent, ['mode', 'shopId', 'itemId', 'requestId']) && shopId(intent.shopId)
      : fields(intent, ['npcId', 'itemId', 'requestId'], ['mode', 'npcId', 'itemId', 'requestId', 'purchaseId']) &&
        (!Object.hasOwn(intent, 'mode') || intent.mode === 'give') && byId.has(intent.npcId) &&
        (!Object.hasOwn(intent, 'purchaseId') || uuid(intent.purchaseId));
  };

  async function prepare() {
    if (!pending) {
      const controller = new AbortController();
      let timer;
      const load = async () => {
        if (loadData) return loadData();
        const fetcher = fetchContent ?? game?.npc80Options?.fetch ?? globalThis.fetch;
        const json = async file => {
          const response = await fetcher(new URL('../../../content/v2/' + file + '.json', import.meta.url), { signal: controller.signal });
          if (!response.ok) throw Error('gift_catalog_unavailable');
          return response.json();
        };
        const [catalog, shops, economy] = await Promise.all(['gifts', 'shops', 'economy'].map(json));
        return { catalog, shops, economy };
      };
      // A rejected or hung local read never permanently blocks later attempts.
      const deadline = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(Error('gift_catalog_timeout')); }, 5000); });
      pending = Promise.race([Promise.resolve().then(load), deadline]).then(validateData).then(value => loaded = value)
        .catch(error => { pending = undefined; throw error; }).finally(() => clearTimeout(timer));
    }
    const data = await pending;
    if (!accountHash) {
      const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([SOLO_NPC_GIFT_VERSION, accountId])));
      accountHash = [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    }
    return data;
  }
  const ledgerKey = purchaseId => 'npc_gift_buy:' + accountHash + ':' + purchaseId.toLowerCase();
  const context = () => {
    if (!game || !hostCurrent()) return null;
    const p = game.pState?.pos, snapshot = game.interior?.snapshot;
    if (![p?.x, p?.z].every(Number.isFinite)) return null;
    return { x: p.x, z: p.z, snapshot, inside: !!game.interior?.active || snapshot !== undefined && snapshot !== null };
  };
  function purchase(tx, data, intent, item, tables, ctx, at, wallet) {
    const lot = tx.get('shop4.state')?.lots?.[intent.shopId];
    if (!lot || lot.id !== intent.shopId || !token(lot.holder) || lot.open !== true || lot.temporaryClosed === true) return fail('GIFT_SHOP_CLOSED');
    if (!['front', 'stall', 'cart'].includes(lot.kind) || !tables.shops.types.some(type => type.id === lot.shopType) ||
        !item.shopTypes.includes(lot.shopType)) return fail('GIFT_SHOP_TYPE');
    if (lot.kind === 'cart' && (ctx.inside || ![lot.position?.x, lot.position?.z].every(Number.isFinite)) ||
        lot.kind !== 'cart' && !ctx.snapshot || !counterPositionOk({ x: ctx.x, z: ctx.z, at, room: ctx.snapshot?.location }, lot, at)) return fail('GIFT_SHOP_TOO_FAR');
    if (!Number.isSafeInteger(item.price) || item.price > ledgerLimit(tables.economy, 'npc_gift_buy')) return fail('GIFT_PRICE_LIMIT');
    const id = intent.requestId.toLowerCase(), debitKey = ledgerKey(id);
    if (typeof wallet.receipt !== 'function' || typeof wallet.debit !== 'function') return fail('GIFT_UNAVAILABLE');
    if (wallet.receipt(debitKey)) return fail('GIFT_LEDGER_CONFLICT');
    const debit = wallet.debit(debitKey, item.price, 'npc_gift_buy');
    if (debit?.then) throw Error('synchronous_transaction_required');
    if (debit?.ok !== true) return fail(debit?.code === 'insufficient_funds' ? 'INSUFFICIENT_FUNDS' :
      ['over_limit', 'invalid_amount'].includes(debit?.code) ? 'GIFT_PRICE_LIMIT' : 'GIFT_LEDGER_CONFLICT');
    if (debit.replay || debit.key !== debitKey || debit.kind !== 'npc_gift_buy' || debit.amount !== item.price) throw Error('GIFT_LEDGER_CONFLICT');
    return freezeData({ ok: true, schema: PURCHASE, purchaseId: id, itemId: item.id, tag: item.tag,
      shopId: lot.id, shopType: lot.shopType, price: item.price, ledgerKey: debitKey });
  }
  function give(data, intent, item, ctx, at, wallet) {
    if (ctx.inside) return fail('NPC_TOO_FAR');
    const record = byId.get(intent.npcId);
    const states = [at, at - 2000].map(ms => npcStateAt(record, anchors, paths,
      { ...gameTime(ms), hourFloat: gameHourFloat(ms) }, { raining: weather(ms) === true, shelter }));
    if (!states.some(state => state.talkable && Math.hypot(state.x - ctx.x, state.z - ctx.z) <= 4)) {
      return fail(states.every(state => state.activity === 'sleep') ? 'NPC_ASLEEP' : 'NPC_TOO_FAR');
    }
    const day = vnDay(at);
    if (Object.hasOwn(data.state.npcs?.[intent.npcId]?.giftDays ?? {}, day)) return fail('GIFT_SLOT_USED');
    const candidates = Object.entries(data.receipts).filter(([id, receipt]) => receipt?.result?.schema === PURCHASE &&
      receipt.result.itemId === item.id && (!intent.purchaseId || id === intent.purchaseId.toLowerCase()) &&
      receipt.purchase?.accountId === accountId && !Object.hasOwn(data.state.completions ?? {}, 'gift_item:' + id) &&
      !Object.hasOwn(data.completionReceipts ?? {}, 'gift_item:' + id))
      .sort(([a, x], [b, y]) => (x.purchase.at - y.purchase.at) || (a < b ? -1 : a > b ? 1 : 0));
    const selected = candidates[0];
    if (!selected) return fail('GIFT_NOT_OWNED');
    const [id, receipt] = selected, unit = receipt.result;
    if (!uuid(id) || id !== id.toLowerCase() || unit.ok !== true || unit.purchaseId !== id || unit.tag !== item.tag || unit.price !== item.price ||
        !shopId(unit.shopId) || !item.shopTypes.includes(unit.shopType) || unit.ledgerKey !== ledgerKey(id) ||
        !Number.isSafeInteger(receipt.purchase.at) || receipt.purchase.at < 0 ||
        receipt.fingerprint !== fingerprint({ mode: 'buy', shopId: unit.shopId, itemId: unit.itemId, requestId: id })) return fail('GIFT_PURCHASE_INVALID');
    // The immutable account receipt is permanent debit evidence even after G20
    // prunes an old generic wallet-history entry. A retained entry must agree.
    const debit = wallet.receipt?.(unit.ledgerKey);
    if (debit && (debit.key !== unit.ledgerKey || debit.kind !== 'npc_gift_buy' || debit.direction !== 'debit' || debit.amount !== unit.price)) return fail('GIFT_PURCHASE_INVALID');
    const completionKey = 'gift_item:' + id;
    const reduced = applyRelEvent(data.state, { kind: 'gift', npcId: intent.npcId, giftTag: item.tag,
      gameDay: gameTime(at).day, vnDay: day, completionId: completionKey }, record);
    // FIRST disliked gifts have the reducer's GIFT_SLOT_USED reason too. Only
    // the original day map above distinguishes a refusal from valid consumption.
    if (!['GAINED', 'GIFT_SLOT_USED'].includes(reduced.reason)) return fail(reduced.reason);
    data.state = mergeState(data.state, reduced.state);
    const points = data.state.npcs[intent.npcId].points, level = relLevel(points);
    const result = freezeData({ ok: true, npcId: intent.npcId, itemId: item.id, purchaseId: id,
      gained: reduced.gained, points, level, unlocks: unlocks(level) });
    data.completionReceipts = { ...data.completionReceipts, [completionKey]: result };
    return result;
  }

  function command(intent) {
    if (disposed) return fail('SERVICE_STOPPED');
    if (!valid(intent)) return fail('BAD_REQUEST');
    const i = { ...intent }, fp = fingerprint(i), captured = lease(i.mode === 'buy');
    if (!captured) return fail(requiresLease() ? 'NO_SESSION' : 'GIFT_UNAVAILABLE');
    const old = replay(read(store), i, fp);
    if (!captured.current()) return fail('NO_SESSION');
    const execute = tables => transact((tx, live) => {
      before?.(tx, live); live.check();
      const data = read(tx), repeated = replay(data, i, fp);
      if (repeated) return repeated;
      const item = tables?.catalog.items.find(row => row.id === i.itemId);
      let result, at;
      if (!item) result = fail('GIFT_UNAVAILABLE');
      else {
        at = Math.floor(now());
        if (!Number.isSafeInteger(at) || !Number.isSafeInteger(gameTime(at).day) || typeof vnDay(at) !== 'string') result = fail('INVALID_TIME');
        else {
          const ctx = context(); live.check();
          result = !ctx ? fail('NO_SESSION') : i.mode === 'buy'
            ? purchase(tx, data, i, item, tables, ctx, at, live.wallet) : give(data, i, item, ctx, at, live.wallet);
        }
      }
      const receipt = { fingerprint: fp, result };
      if (result.ok && result.schema === PURCHASE) receipt.purchase = { accountId, at };
      Object.defineProperty(data.receipts, i.requestId.toLowerCase(), { value: receipt, enumerable: true, writable: true, configurable: true });
      live.check(); tx.set(key, data); live.check();
      return result;
    }, captured);
    if (old) return execute(null);
    if (!game || !hostCurrent()) return fail('NO_SESSION');
    // Preparation is always outside the existing synchronous transaction.
    return (async () => {
      let data;
      if (!captured.current()) return fail('NO_SESSION');
      try { data = await prepare(); } catch { /* Bind the catalog-unavailable refusal if this owner is still current. */ }
      if (!captured.current()) return fail(disposed ? 'SERVICE_STOPPED' : 'NO_SESSION');
      return execute(data);
    })();
  }
  return Object.freeze({ command, lease, requiresLease, transact,
    available: () => !!loaded && !!lease() && !!game && hostCurrent(),
    dispose() { if (disposed) return; disposed = true; releaseFrame(); game = undefined; identity = undefined; },
  });
}
