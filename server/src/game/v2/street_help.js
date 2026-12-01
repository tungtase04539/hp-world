import { randomUUID } from 'node:crypto';
import { isUuid } from '../../chat/util.js';
import { freezeData } from '../../../../js/shared/v2/econ.js';
import { vnDay } from '../../../../js/shared/v2/clock.js';
import { zoneOf } from '../../../../js/shared/v2/world/objects.js';
import { streetEventsAt } from '../../../../js/shared/v2/world/street.js';
import { streetHelpLead, makeStreetHelpTask, scoreStreetHelp, streetHelpHash } from '../../../../js/shared/v2/world/street_help.js';

export const STREET_HELP_VERSION = 'street-help/1';
const hashPattern = /^[0-9a-f]{64}$/;
const occurrencePattern = /^k[1-8]\.-?[0-9]+\.[01]$/;
const identityKeys = ['id', 'type', 'zone', 'gameDay', 'startHour', 'endHour'];
const fail = code => freezeData({ ok: false, code });
const replay = result => freezeData({ ...result, replayed: true });
const validMs = value => Number.isSafeInteger(value) && value >= 0 && value < 8e15;
const eligible = ctx => ctx?.sessionId && ctx.canPlay === true && !ctx.dailyLimitReached &&
  ['16-17', '18+'].includes(ctx.age) && Number.isFinite(ctx.position?.x) && Number.isFinite(ctx.position?.z);
const exact = (value, keys) => value && [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
  Reflect.ownKeys(value).length === keys.length && keys.every(key => {
    const d = Object.getOwnPropertyDescriptor(value, key);
    return d?.enumerable && Object.hasOwn(d, 'value');
  });
const columns = 'help_id,account_id,occurrence_key,event_type,area,lead_npc_id,status,started_at,completed_at,task_hash,proof_hash';

// Archive projection deliberately knows no current policy, NPC content or clock.
function project(row, accountId) {
  if (!row || row.status !== 'succeeded' || row.account_id !== accountId || !isUuid(row.help_id) ||
      !occurrencePattern.test(row.occurrence_key) || typeof row.event_type !== 'string' || !/^[a-z][a-z0-9_]{0,95}$/.test(row.event_type) ||
      !/^K[1-8]$/.test(row.area) || !/^npc\.n[0-9]{2}_[a-z0-9_]+$/.test(row.lead_npc_id) ||
      !validMs(row.started_at) || !validMs(row.completed_at) || row.completed_at < row.started_at ||
      !hashPattern.test(row.task_hash) || !hashPattern.test(row.proof_hash)) return null;
  return freezeData({ schema: STREET_HELP_VERSION, helpId: row.help_id, accountId: row.account_id,
    occurrenceId: row.occurrence_key, eventType: row.event_type, zone: row.area, leadNpcId: row.lead_npc_id,
    status: 'succeeded', startedAt: row.started_at, completedAt: row.completed_at,
    taskHash: row.task_hash, proofHash: row.proof_hash });
}

export async function listStreetHelpSuccesses(q, accountId, { limit = 128 } = {}) {
  if (!Number.isInteger(limit) || limit <= 0) throw new TypeError('street_help_limit');
  if (!isUuid(accountId)) return [];
  const id = accountId.toLowerCase();
  const rows = (await q.query(`SELECT ${columns} FROM v2_street_help
    WHERE account_id=$1 AND status='succeeded' AND completed_at IS NOT NULL
      AND proof_hash IS NOT NULL ORDER BY help_id ASC LIMIT $2`, [id, Math.min(limit, 128)])).rows;
  return freezeData(rows.map(row => project(row, id)).filter(Boolean));
}

export async function readStreetHelpSuccess(q, accountId, helpId) {
  if (!isUuid(accountId) || !isUuid(helpId)) return null;
  const id = accountId.toLowerCase();
  const row = await q.one(`SELECT ${columns} FROM v2_street_help
    WHERE account_id=$1 AND help_id=$2 AND status='succeeded'`, [id, helpId.toLowerCase()]);
  return row?.help_id === helpId.toLowerCase() ? project(row, id) : null;
}

/** Authority is resolved lazily. The live session lease supplements the NPC
 * envelope with accepted-state freshness; no transit/movement service is called.
 * Trusted authority injection can also be used by hosts without a session map.
 */
export function createStreetHelp({ app, db = app?.db, tables, data, now = () => app.nowMs(),
  authority = id => app.get('quest3Authority').context(id),
  weather = ms => app.get('worldclock').weather(ms).intensity > .15 } = {}) {
  let stopped = false, stopPromise, loading;
  const pending = new Set();
  // app.nowMs is a fractional monotonic epoch clock; retained times use ms.
  const time = () => { const value = now(); return Number.isFinite(value) ? Math.floor(value) : NaN; };
  const abort = code => { throw Object.assign(new Error(code), { streetHelpCode: code }); };
  const running = () => { if (stopped) abort('SERVICE_STOPPED'); };
  const load = async () => {
    if (!loading) loading = Promise.resolve().then(() => typeof data === 'function' ? data() : data).then(value => {
      if (!value) throw new Error('street_help_content_unavailable');
      const source = tables ?? value.tables;
      const merged = source?.world_copy?.variants?.length
        ? { ...source, events: { ...source.events, variants: source.world_copy.variants } } : source;
      return { policy: value.policy, tables: merged, records: value.records, anchors: value.anchors, paths: value.paths };
    }).catch(error => { loading = undefined; throw error; });
    return loading;
  };
  const sessionOf = id => app?.has?.('sessions') ? app.get('sessions').byAccount.get(id) : undefined;
  const leaseOf = id => {
    const session = sessionOf(id);
    return { session, connection: session?.conn, sessionId: session?.id, mapped: app?.has?.('sessions') === true };
  };
  function actor(id, lease, ctx, at) {
    running();
    if (!eligible(ctx)) abort('NO_SESSION');
    if (!lease.mapped) return { x: ctx.position.x, z: ctx.position.z };
    const s = sessionOf(id);
    const acceptedAt = Math.floor(s?.lastAcceptT);
    if (!s || s !== lease.session || s.conn !== lease.connection || !s.conn || s.id !== ctx.sessionId ||
        s.id !== lease.sessionId || s.state !== 'active' || s.v?.pending || s.ageBand !== ctx.age ||
        !Number.isFinite(s.lastAcceptT) || at < acceptedAt || at - acceptedAt > 2000 ||
        Number.isFinite(s.connectedAt) && s.lastAcceptT < s.connectedAt ||
        !Number.isFinite(s.entity?.x) || !Number.isFinite(s.entity?.z) ||
        s.entity.x !== ctx.position.x || s.entity.z !== ctx.position.z) abort('NO_SESSION');
    return { x: s.entity.x, z: s.entity.z };
  }
  const request = (q, id, requestId) => q.one(
    'SELECT operation,fingerprint,result FROM v2_street_help_requests WHERE account_id=$1 AND request_id=$2', [id, requestId]);
  const help = (q, id, op, i) => q.one(`SELECT * FROM v2_street_help WHERE account_id=$1 AND ${op === 'start' ? 'occurrence_key' : 'help_id'}=$2`,
    [id, op === 'start' ? i.occurrenceId : i.helpId]);
  const proofHash = (row, events) => streetHelpHash({ helpId: row.help_id, accountId: row.account_id,
    occurrenceId: row.occurrence_key, leadNpcId: row.lead_npc_id, startedAt: row.started_at, events });
  function oldRequest(row, op, fingerprint) {
    return row.operation === op && row.fingerprint === fingerprint ? replay(row.result) : fail('INTENT_CONFLICT');
  }
  function oldHelp(row, op, i) {
    if (!row) return null;
    if (op === 'start') return replay(row.start_result);
    if (row.status !== 'succeeded') return null;
    return proofHash(row, i.events) === row.proof_hash ? replay(row.submit_result) : fail('INTENT_CONFLICT');
  }
  async function saveRequest(q, id, op, i, fingerprint, result, helpId) {
    await q.query(`INSERT INTO v2_street_help_requests(account_id,request_id,operation,fingerprint,help_id,result)
      VALUES($1,$2,$3,$4,$5,$6)`, [id, i.requestId, op, fingerprint, helpId, result]);
    running();
  }

  async function command(op, accountId, intent) {
    running();
    const keys = op === 'start' ? ['occurrenceId', 'requestId'] : ['helpId', 'requestId', 'events'];
    if (!isUuid(accountId) || !exact(intent, keys) || !isUuid(intent.requestId) ||
        (op === 'start' ? typeof intent.occurrenceId !== 'string' || intent.occurrenceId.length > 160 || !occurrencePattern.test(intent.occurrenceId)
          : !isUuid(intent.helpId) || !Array.isArray(intent.events) || intent.events.length > 1024)) return fail('BAD_REQUEST');
    let i, fingerprint;
    try {
      // Canonical validation precedes cloning, so getters/toJSON never run.
      streetHelpHash(intent);
      i = structuredClone(intent); i.requestId = i.requestId.toLowerCase();
      if (op === 'submit') i.helpId = i.helpId.toLowerCase();
      fingerprint = streetHelpHash(op === 'start' ? { operation: op, occurrenceId: i.occurrenceId }
        : { operation: op, helpId: i.helpId, events: i.events });
    } catch { return fail('BAD_REQUEST'); }
    const id = accountId.toLowerCase();
    const account = await db.one('SELECT status FROM accounts WHERE id=$1', [id]);
    running();
    if (account?.status !== 'active') return fail('NOT_ELIGIBLE');
    // Replay precedes content, clocks and mutable authority. Recheck under the
    // account lock below before publishing any new request/task/result.
    const prior = await request(db, id, i.requestId);
    running();
    if (prior) return oldRequest(prior, op, fingerprint);
    const previous = await help(db, id, op, i);
    running();
    const repeated = oldHelp(previous, op, i);
    if (repeated?.ok === false) return repeated;
    let content, lease, initial, primedAt;
    if (!repeated) {
      if (op === 'submit' && !previous) return fail('HELP_UNAVAILABLE');
      lease = leaseOf(id);
      content = await load(); running();
      initial = await authority(id); primedAt = time();
      if (!validMs(primedAt)) return fail('INVALID_TIME');
      actor(id, lease, initial, primedAt);
    }
    return db.tx(async q => {
      const locked = await q.one('SELECT id,status,age_band FROM accounts WHERE id=$1 FOR UPDATE', [id]);
      running();
      if (locked?.status !== 'active') return fail('NOT_ELIGIBLE');
      const old = await request(q, id, i.requestId); running();
      if (old) return oldRequest(old, op, fingerprint);
      const retained = await help(q, id, op, i); running();
      const again = oldHelp(retained, op, i);
      if (again) {
        if (again.ok) await saveRequest(q, id, op, i, fingerprint, { ...again, replayed: false }, retained.help_id);
        return again;
      }
      if (op === 'submit' && !retained) return fail('HELP_UNAVAILABLE');
      // Another transaction cannot remove a retained task while this account
      // lock is held. If an external deletion raced preflight, retry cleanly.
      if (!content || !lease) abort('INTENT_CONFLICT');
      function sample() {
        const at = time(), ctx = initial;
        running();
        // Authority may query the pool, so resolve its eligibility envelope
        // before db.tx. Under the account lock, resample the accepted actor and
        // recheck the same live session/connection after every storage await.
        if (!validMs(at) || at < primedAt || at - primedAt > 2000 || vnDay(at) !== vnDay(primedAt)) abort('NO_SESSION');
        if (ctx?.sessionId !== initial.sessionId || locked.age_band !== ctx?.age) abort('NO_SESSION');
        const position = actor(id, lease, ctx, at), raining = weather(at);
        if (typeof raining !== 'boolean') throw new Error('street_help_weather_unavailable');
        const zone = zoneOf(content.tables, position.x, position.z);
        const active = streetEventsAt(content.tables, zone, at);
        if (!Array.isArray(active)) abort('NOT_ELIGIBLE');
        const occurrence = active.find(row => row.id === (op === 'start' ? i.occurrenceId : retained.occurrence_key));
        if (!occurrence) abort('INACTIVE_OCCURRENCE');
        if (retained && (!identityKeys.every(key => retained.occurrence[key] === occurrence[key]) ||
            retained.lead_npc_id !== streetHelpLead(occurrence.type, occurrence.zone))) abort('INTENT_CONFLICT');
        return { at, position, raining, occurrence, ctx };
      }
      let current = sample();
      const seed = op === 'start' ? randomUUID() : retained.seed;
      const evaluate = state => op === 'start'
        ? makeStreetHelpTask({ occurrence: state.occurrence, seed, nowMs: state.at,
          position: state.position, raining: state.raining, data: content })
        : scoreStreetHelp({ task: retained.task, events: i.events, elapsedMs: state.at - retained.started_at,
          occurrence: state.occurrence, nowMs: state.at, position: state.position, raining: state.raining,
          data: content, leadNpcId: retained.lead_npc_id });
      if (retained && (retained.task.seed !== seed || streetHelpHash(retained.task) !== retained.task_hash)) abort('INTENT_CONFLICT');
      const checked = evaluate(current);
      if (!checked.ok) abort(checked.code.toUpperCase());
      let result, helpId;
      if (op === 'start') {
        helpId = randomUUID();
        result = { ok: true, helpId, occurrenceId: current.occurrence.id, leadNpcId: checked.leadNpcId,
          startedAt: current.at, task: checked.task, taskHash: streetHelpHash(checked.task), replayed: false };
        const occurrence = Object.fromEntries(identityKeys.map(key => [key, current.occurrence[key]]));
        await q.query(`INSERT INTO v2_street_help(help_id,account_id,occurrence_key,event_type,area,lead_npc_id,
          status,started_at,task_hash,occurrence,seed,task,start_result)
          VALUES($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9,$10,$11,$12)`,
        [helpId, id, occurrence.id, occurrence.type, occurrence.zone, checked.leadNpcId, current.at,
          result.taskHash, occurrence, seed, checked.task, result]);
      } else {
        helpId = retained.help_id;
        const hash = proofHash(retained, i.events);
        const receipt = project({ ...retained, status: 'succeeded', completed_at: current.at, proof_hash: hash }, id);
        if (!receipt) abort('INTENT_CONFLICT');
        result = { ok: true, receipt, replayed: false };
        await q.query(`UPDATE v2_street_help SET status='succeeded',completed_at=$3,proof_hash=$4,proof_events=$5,submit_result=$6
          WHERE account_id=$1 AND help_id=$2 AND status='pending'`, [id, helpId, current.at, hash, i.events, result]);
      }
      // An await must never publish work from a lost/replaced/stale session or
      // from an event which expired while storage was busy. Throw to roll back.
      current = sample();
      const rechecked = evaluate(current);
      if (!rechecked.ok) abort(rechecked.code.toUpperCase());
      await saveRequest(q, id, op, i, fingerprint, result, helpId);
      current = sample();
      const final = evaluate(current);
      if (!final.ok) abort(final.code.toUpperCase());
      q.beforeCommit?.(() => { running(); actor(id, lease, current.ctx, time()); });
      return freezeData(result);
    });
  }
  function dispatch(op, id, intent) {
    const work = command(op, id, intent).catch(error => {
      if (error.streetHelpCode) return fail(error.streetHelpCode);
      throw error;
    });
    pending.add(work);
    work.then(() => pending.delete(work), () => pending.delete(work));
    return work;
  }
  return Object.freeze({ start: (id, intent) => dispatch('start', id, intent),
    submit: (id, intent) => dispatch('submit', id, intent),
    stop() {
      if (!stopPromise) { stopped = true; stopPromise = Promise.allSettled([...pending]).then(() => undefined); }
      return stopPromise;
    } });
}
