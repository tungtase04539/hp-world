import fs from 'node:fs';
import { parseBool } from '../game/v2/registry.js';
import { createKeyedLimiter } from '../game/ratelimit.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { ledger } from '../game/quest3_store.js';
import { createStreetScheduler } from '../game/street_events.js';
import { BOARDING_AVAILABLE, sessionPurchaseEligibility } from '../game/transit.js';
import { worldRegionAccess } from '../../../js/shared/v2/world/region_access.js';
import { quote, worldObjects } from '../../../js/shared/v2/world/objects.js';
import { validateBusEvent } from '../../../js/shared/v2/bus_events.js';
import { REL_LEVELS } from '../../../js/shared/v2/npc.js';
import { relLevel, discountPct } from '../../../js/shared/v2/npc80/rel.js';
import { fromInterim } from '../../../js/shared/v2/npc80/convert.js';
import { createVendorLookup } from '../../../js/shared/v2/npc80/vendor.js';

const kinds = Object.freeze({ bus: 'bus_stop', ferry: 'ferry', tea: 'tea_stall', vending: 'vending', fuel: 'fuel', tap: 'public_tap' });
const extra = Object.freeze({ bus: ['routeId', 'busIndex'], ferry: ['pier'], tea: ['itemId'], vending: ['itemId'], fuel: ['vehicleClass', 'km'], tap: ['itemId'] });
const sources = Object.freeze({ bus: 'v2_bus_fare', ferry: 'v2_ferry_fare', tea: 'v2_tea', vending: 'v2_vending' });
const exact = (regex, value) => typeof value === 'string' && regex.exec(value)?.[0] === value;
const plain = value => value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const conflict = () => { throw httpError(409, 'idempotency_conflict'); };

function readWorldTable(name) {
  return JSON.parse(fs.readFileSync(new URL(`../../../content/v2/${name}.json`, import.meta.url), 'utf8'));
}

export function loadWorldTables() {
  return Object.fromEntries(['transit', 'transit_geo', 'world_v2', 'objects', 'events', 'economy', 'needs']
    .map(name => [name, readWorldTable(name)]));
}

export function loadVendorData() {
  const read = file => JSON.parse(fs.readFileSync(new URL('../../../' + file, import.meta.url), 'utf8'));
  const vendorMap = read('content/v2/npc_vendors.json'), index = read('content/v2/npc_index.json');
  const records = [...new Set(vendorMap.rows.map(row => row.npcId))].map(id => {
    const row = index.rows.find(row => row.id === id);
    return row ? fromInterim(read(row.interimFile), row) : null;
  });
  return { vendorMap, records, anchors: read('content/v2/npc80/anchors.json'),
    paths: read('content/v2/npc80/paths.json'), objects: read('content/v2/objects.json') };
}

const discounted = kind => kind === 'tea' || kind === 'vending';
function permittedPrices(kind, full) {
  return new Set([full, ...(discounted(kind) ? REL_LEVELS.map(level =>
    Math.floor(full * (100 - discountPct(level.id)) / 100)) : [])]);
}

// This is the immutable HTTP boundary needed BEFORE replay. Geometry, prices,
// class matching and timetable eligibility remain the shared G15a rules.
function intent(tables, raw) {
  if (!plain(raw) || !Object.hasOwn(kinds, raw.kind) ||
      Reflect.ownKeys(raw).some(key => !['kind', 'objectId', 'reqId', ...extra[raw.kind]].includes(key)) ||
      !['kind', 'objectId', 'reqId'].every(key => Object.hasOwn(raw, key)) ||
      !exact(/^[a-z0-9_-]{8,80}$/, raw.reqId)) throw httpError(400, 'invalid_request');
  const objects = worldObjects(tables), request = Object.freeze({ ...raw });
  if (!Array.isArray(objects) || !objects.some(o => o.id === request.objectId && o.kind === kinds[request.kind])) throw httpError(400, 'unknown_object');
  const key = `w15:${request.kind}:${request.objectId}:${request.reqId}`;
  if (key.length > 160 || !exact(/^[a-z0-9_.:-]+$/, key)) throw httpError(400, 'invalid_request_key');
  if (request.kind === 'bus') {
    const route = tables.transit.routes.find(row => row.id === request.routeId);
    if (!route?.stops.includes(request.objectId)) throw httpError(400, 'invalid_route');
    if (!Number.isSafeInteger(request.busIndex) || request.busIndex < 0 || request.busIndex >= tables.world_v2.busesPerRoute[request.routeId]) throw httpError(400, 'invalid_bus_index');
  }
  if (request.kind === 'ferry' && !['south', 'north'].includes(request.pier)) throw httpError(400, 'invalid_pier');
  if (request.kind === 'fuel') {
    if (typeof request.vehicleClass !== 'string' || !Object.hasOwn(tables.world_v2.fuel.classMap, request.vehicleClass)) throw httpError(400, 'invalid_vehicle_class');
    if (!Number.isFinite(request.km) || request.km <= 0 || request.km > Number.MAX_SAFE_INTEGER) throw httpError(400, 'invalid_km');
    return { request, key };
  }
  const price = quote(tables, request.kind, { objectId: request.objectId, itemId: request.itemId });
  if (!price.ok) throw httpError(400, price.code);
  if (request.kind === 'tap' ? price.price !== 0 : price.price <= 0) throw httpError(409, 'invalid_price');
  // With no receipt metadata column, distinct vending choices must have
  // distinct canonical amounts to be durably distinguishable on replay.
  const prices = permittedPrices(request.kind, price.price);
  if (request.kind === 'vending' && tables.world_v2.vending.some(item => item.id !== price.itemId &&
      [...permittedPrices('vending', quote(tables, 'vending', { objectId: request.objectId, itemId: item.id }).price)]
        .some(amount => prices.has(amount)))) throw httpError(409, 'ambiguous_item');
  return { request, key, price };
}

/** I1 registers this AFTER game/v2. Disabled means zero app calls or file IO. */
export async function register(app, opts = {}) {
  if ((opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) !== true) return;
  const tables = opts.tables ?? loadWorldTables(), db = app.db, now = () => Math.floor(app.nowMs());
  const zonesExt = tables.zones_ext ?? readWorldTable('zones_ext');
  // An unreadable vendor file must not stop the route plugin: fall back to full price (null lookup).
  let vendor;
  try { vendor = createVendorLookup(opts.vendorData ?? loadVendorData()); }
  catch { vendor = () => null; }
  const limiter = createKeyedLimiter({ rate: 4, burst: 12, max: 20000 });
  const scheduler = createStreetScheduler({ app, tables, db });
  const taps = new Map(), fuelPending = new Map(), work = new Set();
  let stopped = false;

  async function identity(req) {
    const token = /^Bearer (.{1,4096})$/.exec(req.headers?.authorization || '')?.[1];
    const claims = token && await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    if (!limiter.take(claims.sub, now())) throw httpError(429, 'rate_limited');
    return claims.sub;
  }
  async function lock(q, id, key) {
    const row = await q.one("SELECT id,age_band FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [id]);
    if (!row) throw httpError(403, 'not_eligible');
    // Account first; then serialize same-key collisions across DIFFERENT accounts.
    await q.query('SELECT pg_advisory_xact_lock(72420230, hashtext($1))', [key]);
    return row;
  }
  async function context(id) {
    // quest3Authority may use app.db (playtime). Resolve outside db.tx so a
    // PGlite transaction never waits for a query queued behind itself.
    return await app.get('quest3Authority').context(id).catch(() => null);
  }
  function eligible(account, ctx) {
    if (!account || !['16-17', '18+'].includes(account.age_band)) throw httpError(403, 'not_eligible');
    if (ctx?.canPlay !== true || ctx.dailyLimitReached) throw httpError(403, 'not_eligible');
  }
  function firstAttempt(id, request, account, ctx) {
    eligible(account, ctx);
    const result = sessionPurchaseEligibility(tables, request, app.get('sessions').byAccount.get(id), now());
    if (!result.ok) throw httpError(409, result.code);
  }
  function fact(id, request, price) {
    const payload = { accountId: id, pointId: request.objectId, itemId: price.itemId, amount: price.price, requestId: request.reqId };
    if (validateBusEvent('v2.legacy.life.drink', payload) !== true) throw httpError(400, 'invalid_drink_payload');
    return payload;
  }
  function emit(payload) {
    // Deliberately post-commit: a crash here can lose delivery. The ledger is
    // durable, but this is not an outbox and replay never repeats the effect.
    app.get('v2bus').emit('v2.legacy.life.drink', payload);
  }
  function matches(row, id, source, prices) {
    if (!row || row.account_id !== id || row.source !== source || !prices.has(-Number(row.amount)) ||
        !Number.isSafeInteger(Number(row.balance)) || Number(row.balance) < 0) conflict();
  }
  const receipt = (q, key) => q.one('SELECT account_id,source,amount,balance,balance_version FROM wallet_ledger WHERE idempotency_key=$1', [key]);
  const response = (row, replay) => ({ ok: true, balance: Number(row.balance), replay });

  async function paid(id, { request, key, price }) {
    const ctx = await context(id); // no mutable eligibility rejection before replay
    const committed = await db.tx(async q => {
      const account = await lock(q, id, key), source = sources[request.kind];
      // Keep an immutable receipt snapshot alongside the SQL transaction clock.
      // The ledger.already path can then use the stored amount even when the
      // usual pre-read misses, before any mutable eligibility/price checks.
      const { at, stored } = await q.one(`SELECT floor(extract(epoch from now())*1000)::bigint AS at,
        (SELECT row_to_json(r) FROM (
          SELECT account_id,source,amount,balance,balance_version FROM wallet_ledger WHERE idempotency_key=$1
        ) r) AS stored`, [key]);
      const prices = permittedPrices(request.kind, price.price);
      const replay = async stored => {
        matches(stored, id, source, prices);
        const row = await ledger(q, id, key, source, Number(stored.amount), 'none', 'expense');
        if (row.already !== true) conflict();
        matches(await receipt(q, key), id, source, prices);
        return { result: response(stored, true) };
      };
      const prior = await receipt(q, key);
      if (prior) return replay(prior);
      if (stored) return replay(stored);
      firstAttempt(id, request, account, ctx);
      // No opt-in bypass: a boolean flag or a fare receipt cannot create a
      // movement entitlement or bind an otherwise unrecorded departure.
      if (['bus', 'ferry'].includes(request.kind) && !BOARDING_AVAILABLE) throw httpError(409, 'boarding_unavailable');
      const vendorId = discounted(request.kind) ? vendor(request.objectId, Number(at)) : null;
      const points = vendorId ? (await q.one('SELECT points FROM v2_npc_rel WHERE account_id=$1 AND npc_id=$2', [id, vendorId]))?.points ?? 0 : 0;
      const charged = { ...price, price: vendorId ? Math.floor(price.price * (100 - discountPct(relLevel(points))) / 100) : price.price };
      const amount = -charged.price;
      const row = await ledger(q, id, key, source, amount, 'none', 'expense');
      // Preserve the ledger's authoritative replay path as well as the
      // pre-read path; replay always validates and uses its stored amount.
      if (row.already) return replay(await receipt(q, key));
      return { result: response(row, false), effect: fact(id, request, charged) };
    });
    if (committed.effect) emit(committed.effect);
    return committed.result;
  }

  const TAP_CAP = opts.tapCap ?? 20000, TAP_TTL_MS = 10 * 60 * 1000;
  function sweepTaps() {
    const cutoff = now() - TAP_TTL_MS;
    for (const [token, e] of taps) if (e.doneAt && e.doneAt < cutoff) taps.delete(token);
  }

  function tap(id, { request, key, price }) {
    const token = `${id}:${request.reqId}`, signature = JSON.stringify([request.kind, request.objectId, price.itemId]);
    const old = taps.get(token);
    if (old) {
      if (old.signature !== signature) conflict();
      return old.promise.then(result => ({ ...result, replay: true }));
    }
    if (taps.size >= TAP_CAP) sweepTaps();
    // Never evict an in-flight or still-fresh entry: that would let a duplicate through.
    if (taps.size >= TAP_CAP) throw httpError(409, 'tap_capacity');
    const entry = { signature, doneAt: 0 };
    entry.promise = (async () => {
      const ctx = await context(id);
      const payload = await db.tx(async q => {
        const account = await lock(q, id, key); firstAttempt(id, request, account, ctx);
        return fact(id, request, price); // no zero-amount ledger, no numeric needs write
      });
      emit(payload);
      entry.doneAt = now();
      return { ok: true, replay: false };
    })().catch(error => { if (taps.get(token) === entry) taps.delete(token); throw error; });
    taps.set(token, entry);
    return entry.promise;
  }

  function fuel(id, { request, key }) {
    const token = `${id}:${request.reqId}`, signature = JSON.stringify([request.objectId, request.vehicleClass, request.km]);
    const old = fuelPending.get(token);
    if (old) { if (old.signature !== signature) conflict(); return old.promise; }
    const entry = { signature };
    entry.promise = (async () => {
      if (request.vehicleClass === 'container_tractor' || tables.world_v2.fuel.classMap[request.vehicleClass] === null) throw httpError(409, 'fuel_exempt');
      const ctx = await context(id);
      await db.tx(async q => { const account = await lock(q, id, key); firstAttempt(id, request, account, ctx); });
      if (typeof opts.fuel !== 'function') throw httpError(409, 'fuel_unavailable');
      // Release the account lock BEFORE G9 takes its own transaction/lock.
      // Its receipt, debit and tank are the single authority, including retries.
      return await opts.fuel(id, { vehicleClass: request.vehicleClass, km: request.km, requestId: request.reqId });
    })().finally(() => { if (fuelPending.get(token) === entry) fuelPending.delete(token); });
    fuelPending.set(token, entry);
    return entry.promise;
  }

  const safe = fn => async (...args) => {
    try { return await fn(...args); }
    catch (error) {
      if (error.status) throw error;
      if (['insufficient_funds', 'idempotency_conflict'].includes(error.message)) throw httpError(409, error.message);
      if (error.code === '23505') throw httpError(409, 'idempotency_conflict');
      app.log?.warn?.('world v2 request failed');
      throw httpError(503, 'service_unavailable');
    }
  };
  const buy = safe((id, raw) => {
    if (stopped) throw httpError(503, 'service_unavailable');
    const parsed = intent(tables, raw);
    const pending = parsed.request.kind === 'fuel' ? fuel(id, parsed) : parsed.request.kind === 'tap' ? tap(id, parsed) : paid(id, parsed);
    work.add(pending); pending.then(() => work.delete(pending), () => work.delete(pending));
    return pending;
  });
  const state = safe(async id => {
    if (stopped) throw httpError(503, 'service_unavailable');
    const account = await db.one("SELECT age_band FROM accounts WHERE id=$1 AND status='active'", [id]);
    eligible(account, await context(id));
    return scheduler.state();
  });
  const stop = async () => {
    stopped = true; await scheduler.stop();
    await Promise.allSettled([...work]); taps.clear(); fuelPending.clear();
  };
  try {
    await scheduler.start();
    const regionAccess = () => worldRegionAccess(zonesExt, { doson: app.config?.quest3?.dosonReady === true });
    const service = Object.freeze({ buy, state, scheduler, regionAccess, stop });
    app.provide('worldV2', service); app.onStop(stop);
    app.http.get('/v1/world/state', safe(async req => state(await identity(req))));
    app.http.post('/v1/world/buy', safe(async req => buy(await identity(req), req.json)), { bodyLimit: 1024 });
    return service;
  } catch (error) { await stop(); throw error; }
}
