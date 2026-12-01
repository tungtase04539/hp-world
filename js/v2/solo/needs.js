import { assertSoloStore } from '../../shared/v2/index.js';
import { vnDay, isDayPlayed, gameHourFloat } from '../../shared/v2/clock.js';
import { needsWeatherFlags } from '../../shared/v2/needs.js';
import {
  initialNeeds, advanceNeeds, needMode, needsView, consumeNeeds, needsQualityMul,
  dailyCostItems, settle, costKey, validKey, NEEDS_POLICY, SECOND_MS, MINUTE_S, DAILY_LEDGER_KIND,
} from '../../shared/v2/needs/daily_costs.js';

/** Synchronous SoloStore transactions. The injected wallet must be synchronous,
 * idempotent by key and use this same store transaction (G20's integration).
 * No browser globals/storage access; construction freezes the page-closed gap.
 */
export function createSoloNeeds({ store, tables, wallet, now, context = () => ({}), viewerId = 'solo',
  playtime = null, ledgerKind = DAILY_LEDGER_KIND } = {}) {
  if (assertSoloStore(store) !== true || typeof now !== 'function') throw new TypeError('invalid_solo_needs');
  const prefix = `v2needs:${viewerId}:`, sources = new Map();
  const at = now(), prior = store.get(prefix + 'state'), ctx = context();
  let rain = needsWeatherFlags(tables.needs, ctx?.weather, gameHourFloat(at)).rain;
  let current = { ...(prior ?? initialNeeds(tables.needs, at)), at, writtenAt: at,
    mode: needMode(tables.needs, ctx, at), taskHeavy: false, sleepSince: null };
  let closed = false, closedValue;
  store.set(prefix + 'state', current);
  function assertOpen() {
    if (closed) throw Object.assign(new Error('solo_needs_closed'), { code: 'solo_needs_closed' });
  }
  function nextState(t) {
    const ctx = context(), mode = needMode(tables.needs, ctx, t);
    const flags = needsWeatherFlags(tables.needs, ctx?.weather, gameHourFloat(t));
    let next = advanceNeeds(tables.needs, current, t, current.mode, rain);
    if (mode === 'offline') { next.taskHeavy = false; next.sleepSince = null; }
    if (next.sleepSince !== null && ctx?.lastActiveMs > next.sleepSince) next.sleepSince = null;
    next.mode = mode === 'offline' ? mode : next.sleepSince !== null ? 'sleep' : next.taskHeavy ? 'heavy' : mode;
    return { next, flags };
  }
  function meter(q, next) {
    const day = vnDay(next.at), saved = q.get(prefix + 'played');
    const start = Math.max(current.at, Date.parse(`${day}T00:00:00+07:00`));
    const seconds = (saved?.day === day ? saved.seconds : 0) +
      (current.mode !== 'offline' ? Math.max(0, next.at - start) / SECOND_MS : 0);
    q.set(prefix + 'played', { day, seconds });
    return seconds;
  }
  function advance(t = now(), force = false, change = s => s) {
    const sampled = nextState(t);
    let next = { ...change(sampled.next) };
    store.tx(q => {
      meter(q, next);
      if (force || current.mode !== next.mode || t - current.writtenAt > NEEDS_POLICY.writeAfterMs) {
        next.writtenAt = t; q.set(prefix + 'state', next);
      }
    });
    // Keep the next interval's weather in RAM, after the store transaction.
    current = next; rain = sampled.flags.rain;
    return needsView(next);
  }
  function effect(key, intent, change) {
    assertOpen();
    if (!validKey(key)) throw new TypeError('bad_idempotency_key');
    const receiptKey = prefix + 'receipt:' + key;
    let next, result, nextRain;
    store.tx(q => {
      const receipt = q.get(receiptKey);
      if (receipt) {
        if (JSON.stringify(receipt.intent) !== JSON.stringify(intent)) throw new Error('idempotency_conflict');
        result = receipt.result; return;
      }
      const sampled = nextState(now());
      next = { ...change(sampled.next, sampled.flags) }; next.writtenAt = next.at;
      nextRain = sampled.flags.rain;
      meter(q, next); result = needsView(next);
      q.set(prefix + 'state', next); q.set(receiptKey, { intent, result });
    });
    if (next) { current = next; rain = nextRain; }
    return result;
  }
  function registerSource(kind, source) {
    assertOpen();
    if (!['home', 'place', 'helper', 'driver'].includes(kind) || typeof source?.holdings !== 'function' || typeof source?.onShort !== 'function') throw new TypeError('invalid_cost_source');
    if (sources.has(kind)) throw new Error('cost_source_registered');
    sources.set(kind, source);
    return () => { if (sources.get(kind) === source) sources.delete(kind); };
  }
  function runDailyCosts(t = undefined) {
    assertOpen();
    if (t === undefined) t = now();
    const day = vnDay(t), played = store.get(prefix + 'played');
    const minutes = (playtime ? playtime.usedTodayS(viewerId) : played?.day === day ? played.seconds : 0) / MINUTE_S;
    if (!isDayPlayed(minutes)) return { charge: [], short: [] };
    return store.tx(q => {
      const days = q.get(prefix + 'days') ?? {};
      if (Object.hasOwn(days, day)) return days[day];
      const holdings = [];
      for (const [kind, source] of sources) {
        const rows = source.holdings(q, viewerId, day);
        if (!Array.isArray(rows)) throw new TypeError('synchronous_holdings_required');
        for (const row of rows) {
          if (row.kind !== undefined && row.kind !== kind) throw new TypeError('cost_source_kind_mismatch');
          holdings.push({ ...row, kind });
        }
      }
      if (!holdings.some(r => r.kind === 'home')) holdings.push({ kind: 'home', ref: `${viewerId}:ward_bed`, id: 'ward_bed', hold: 'rent' });
      const items = dailyCostItems(tables, holdings, { minutes, playedDays: Object.keys(days).filter(d => d < day).length, vnDay: day, ledgerKind });
      const result = settle(items, wallet.balance());
      for (const item of result.charge) if (item.amount > 0) {
        const paid = wallet.debit(costKey(item, day), item.amount);
        if (paid?.then || paid === false || paid?.ok === false) throw new Error('solo_debit_failed');
      }
      for (const item of result.short) {
        if (sources.get(item.kind).onShort(q, viewerId, item)?.then) throw new TypeError('synchronous_onShort_required');
      }
      days[day] = result; q.set(prefix + 'days', days);
      return result;
    });
  }
  return Object.freeze({ store, registerSource, runDailyCosts,
    state(t = undefined) {
      if (closed) return needsView(current);
      if (t === undefined) t = now();
      const result = advance(t); if (wallet) runDailyCosts(t); return result;
    },
    consume(input) {
      assertOpen();
      const { kind, id, tasty = false, key } = input;
      return effect(key, { action: 'consume', kind, id, tasty }, (s, flags) =>
        consumeNeeds(tables, s, { kind, id, tasty, sunny: flags.sunny }));
    },
    sleep(key) { assertOpen(); return effect(key, { action: 'sleep' }, s => ({ ...s, mode: 'sleep', sleepSince: s.at })); },
    heavyTask(on, key) {
      assertOpen();
      if (typeof on !== 'boolean') throw new TypeError('bad_heavy_task');
      return effect(key, { action: 'heavy', on }, s => ({ ...s, taskHeavy: on,
        mode: s.mode === 'offline' ? 'offline' : on ? 'heavy' : needMode(tables.needs, context(), s.at) }));
    },
    qualityMul(t = now()) {
      return needsQualityMul(tables.needs, { refreshedUntil: closed ? current.refreshedUntil : advance(t).buffUntil }, t);
    },
    close(t = undefined) {
      if (closed) return closedValue;
      if (t === undefined) t = now();
      const next = { ...nextState(t).next, writtenAt: t }, value = needsView(next);
      next.mode = 'offline';
      const persistClose = q => { meter(q, next); q.set(prefix + 'state', next); };
      store.tx(persistClose);
      current = next; closed = true; closedValue = value;
      return value;
    },
  });
}
