import {
  initialNeeds, needMode, evaluateObservedNeeds, needsView, consumeNeeds, needsQualityMul,
  needsRates, urgentNeedsChange, validKey, NEEDS_POLICY,
} from '../../../js/shared/v2/needs/daily_costs.js';

const fail = (code, status = 400) => { throw Object.assign(new Error(code), { status }); };
export const evaluateServerNeeds = evaluateObservedNeeds;

// Small persistence port permits deterministic server/solo parity tests. The
// production implementation ALWAYS uses the caller's q, including receipts.
export function createNeedsStorage() {
  return {
    async lock(q, id) {
      if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [id])) fail('not_eligible', 403);
    },
    async load(q, id) {
      const r = await q.one('SELECT * FROM v2_needs WHERE account_id=$1', [id]);
      return r && { hunger: r.hunger, energy: r.energy, at: r.evaluated_ms, mode: r.mode,
        refreshedUntil: r.buff_until, taskHeavy: r.task_heavy, sleepSince: r.sleep_since,
        writtenAt: new Date(r.updated_at).getTime() };
    },
    async save(q, id, s) {
      await q.query(`INSERT INTO v2_needs(account_id,hunger,energy,evaluated_ms,mode,buff_until,task_heavy,sleep_since,updated_at)
        VALUES($1,$2,$3,$4::double precision,$5,$6,$7,$8,to_timestamp($4::double precision/1000.0))
        ON CONFLICT(account_id) DO UPDATE SET hunger=$2,energy=$3,evaluated_ms=$4,mode=$5,
        buff_until=$6,task_heavy=$7,sleep_since=$8,updated_at=to_timestamp($4::double precision/1000.0)`,
      [id, s.hunger, s.energy, s.at, s.mode, s.refreshedUntil, s.taskHeavy, s.sleepSince]);
    },
    receipt: (q, id, key) => q.one('SELECT intent,result FROM v2_needs_receipts WHERE account_id=$1 AND key=$2', [id, key]),
    async remember(q, id, key, intent, result) {
      await q.query('INSERT INTO v2_needs_receipts(account_id,key,intent,result) VALUES($1,$2,$3,$4)',
        [id, key, JSON.stringify(intent), JSON.stringify(result)]);
    },
  };
}

/** No tick/timer performs IO. observe() records only accepted RAM snapshots.
 * consumeTx/sleep join a caller transaction: caller publishes with state() AFTER
 * commit. A rolled-back effect must never enter a cache or reach a session.
 * pushStats is an internal injection, NOT a new STATS frame/codec definition.
 */
export function createNeeds({ db, tables, now = Date.now, context = () => null,
  storage = createNeedsStorage(), pushStats = () => {}, dailyCosts = null } = {}) {
  const history = new Map(), sent = new Map(), seen = new Map();
  const publishing = new Map(), urgentPending = new Set();
  let stopped = false;
  function observe(id, ctx, at = now()) {
    if (stopped || !Number.isFinite(at)) return;
    const mode = needMode(tables.needs, ctx, at);
    let h = history.get(id);
    if (!h) { h = { samples: [], lastSeen: at, lastAt: at }; history.set(id, h); }
    if (at < h.lastAt) return;
    const last = h.samples.at(-1);
    // No close event exists in the G0 catalog. Missing presence freezes at the
    // last positively observed instant, not at a later HTTP poll.
    const stamp = mode === 'offline' && last?.mode !== 'offline' ? h.lastSeen : at;
    const sample = { at: stamp, mode, lastActiveMs: ctx?.lastActiveMs ?? null, rain: ctx?.rain === true };
    if (last?.at === stamp) h.samples[h.samples.length - 1] = sample;
    else if (!last || last.mode !== mode || last.lastActiveMs !== sample.lastActiveMs || last.rain !== sample.rain) h.samples.push(sample);
    if (mode !== 'offline') h.lastSeen = at;
    h.lastAt = at;
  }
  async function sample(id, at) {
    const ctx = await context(id);
    observe(id, ctx, at);
    return ctx;
  }
  async function readTx(q, id, at) {
    await storage.lock(q, id);
    const saved = await storage.load(q, id);
    // An earlier request can acquire the account lock after a later command.
    // Evaluate at the committed watermark; never rewind or reject that race.
    const evaluatedAt = Math.max(at, saved?.at ?? at);
    const state = evaluateServerNeeds(tables.needs, saved ?? initialNeeds(tables.needs, evaluatedAt), history.get(id)?.samples ?? [], evaluatedAt);
    return { saved, state };
  }
  function compact(id, at) {
    const h = history.get(id);
    if (!h) return;
    const prior = h.samples.findLast(s => s.at <= at);
    h.samples = [...(prior ? [{ ...prior, at }] : []), ...h.samples.filter(s => s.at > at)];
  }
  async function publishOne(id, state) {
    if (stopped) return;
    const previous = seen.get(id), last = sent.get(id);
    if (previous && previous.at > state.at) return;
    if (urgentNeedsChange(tables.needs, previous?.state, state, state.at, previous?.at)) urgentPending.add(id);
    const urgent = urgentPending.has(id);
    const rate = needsRates(tables.needs, state);
    // Domain values and rates in units/real second. G0 owns u8/i8 encoding and
    // rate scaling; no fractional crossing is lost before that boundary.
    const payload = { hunger: state.hunger, stamina: state.energy, rate };
    const signature = JSON.stringify([payload, state.refreshedUntil, state.at < state.refreshedUntil]);
    seen.set(id, { state: { ...state }, at: state.at });
    if ((!last || urgent || last.signature !== signature) && (!last || urgent || state.at - last.at >= NEEDS_POLICY.pushEveryMs)) {
      // Callback failure cannot undo a committed effect. Retain any pending
      // threshold/buff transition so the next lazy read can retry immediately.
      try {
        await pushStats(id, payload);
        if (!stopped) { sent.set(id, { at: state.at, signature }); urgentPending.delete(id); }
      } catch {}
    }
  }
  async function publish(id, state) {
    // An async transport must not let two reads observe the same old throttle
    // marker. Serialize only this owner's sends, after all DB work has ended.
    const work = (publishing.get(id) ?? Promise.resolve()).catch(() => {}).then(() => publishOne(id, state));
    publishing.set(id, work);
    try { await work; }
    finally { if (publishing.get(id) === work) publishing.delete(id); }
  }
  async function state(id, at = now()) {
    if (stopped) fail('needs_stopped', 503);
    await sample(id, at);
    const result = await db.tx(async q => {
      const { saved, state: next } = await readTx(q, id, at);
      const write = !saved || saved.mode !== next.mode || saved.taskHeavy !== next.taskHeavy ||
        saved.sleepSince !== next.sleepSince || next.at - saved.writtenAt > NEEDS_POLICY.writeAfterMs;
      if (write) await storage.save(q, id, next);
      return { next, write };
    });
    if (result.write) compact(id, result.next.at);
    if (dailyCosts) await dailyCosts.run(id, result.next.at);
    await publish(id, result.next);
    return needsView(result.next);
  }
  async function effectTx(q, id, key, intent, change) {
    if (!validKey(key)) fail('bad_idempotency_key');
    const at = now();
    const ctx = await sample(id, at);
    await storage.lock(q, id);
    const receipt = await storage.receipt(q, id, key);
    if (receipt) {
      if (JSON.stringify(receipt.intent) !== JSON.stringify(intent) &&
        (Object.keys(receipt.intent).length !== Object.keys(intent).length || Object.keys(intent).some(k => receipt.intent[k] !== intent[k]))) fail('idempotency_conflict', 409);
      return receipt.result;
    }
    const { state: before } = await readTx(q, id, at);
    const next = change(before, ctx), result = needsView(next);
    await storage.save(q, id, next);
    await storage.remember(q, id, key, intent, result);
    return result;
  }
  const consumeTx = (q, id, { kind, id: foodId, tasty = false, key }) =>
    effectTx(q, id, key, { action: 'consume', kind, id: foodId, tasty }, (s, ctx) =>
      consumeNeeds(tables, s, { kind, id: foodId, tasty, sunny: ctx?.sunny ?? false }));
  const sleep = (q, id, key) => effectTx(q, id, key, { action: 'sleep' }, s => ({ ...s, mode: 'sleep', sleepSince: s.at }));
  async function heavyTask(id, on, key) {
    if (typeof on !== 'boolean') fail('bad_heavy_task');
    await db.tx(q => effectTx(q, id, key, { action: 'heavy', on }, s => ({ ...s, taskHeavy: on,
      mode: on && s.mode !== 'offline' ? 'heavy' : history.get(id)?.samples.at(-1)?.mode ?? 'offline' })));
    return state(id);
  }
  return Object.freeze({ state, consumeTx, sleep, heavyTask, observe,
    async qualityMul(id, at = now()) {
      const value = await state(id, at);
      return needsQualityMul(tables.needs, { refreshedUntil: value.buffUntil }, at);
    },
    stop() { stopped = true; history.clear(); sent.clear(); seen.clear(); publishing.clear(); urgentPending.clear(); },
  });
}

/** The existing life event is post-commit and has no await/ACK contract.
 * drain() is for shutdown/tests. Errors are handled, never unhandled promises.
 */
export function subscribeNeedsDrinks({ bus, needs, db, onError = () => {} }) {
  const pending = new Set();
  const off = bus.on('v2.legacy.life.drink', event => {
    const work = db.tx(q => needs.consumeTx(q, event.accountId, { kind: 'drink', id: event.itemId,
      tasty: false, key: `life:${event.accountId}:${event.requestId}` }))
      .then(() => needs.state(event.accountId)).catch(error => { try { onError(error); } catch {} });
    pending.add(work); work.finally(() => pending.delete(work));
  });
  return Object.freeze({ stop: off, drain: () => Promise.all([...pending]) });
}
