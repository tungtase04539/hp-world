#!/usr/bin/env node
// NX102: a live route inventory and an exact, reviewed security-gap ratchet.
// Import is inert. Only runRouteCensus (or the CLI) owns servers and fixtures.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FIXTURES = new URL('../test/fixtures/nx102/', import.meta.url);
const DEFAULT_GAPS = new URL('gaps.json', FIXTURES);
const PROBES = ['missing', 'missing_query', 'deleted', 'banned', 'u18', 'burst'];
export const STRICT_RESOLVED_TAGS = Object.freeze(['NX170', 'NX176', 'NX196', 'NX197', 'NX203']);
const REJECTIONS = {
  missing: ['unauthorized'], missing_query: ['unauthorized'],
  deleted: ['unauthorized', 'banned', 'account_inactive', 'not_eligible', 'account_deleted', 'friend_denied', 'NOT_ELIGIBLE'],
  banned: ['unauthorized', 'banned', 'account_inactive', 'not_eligible', 'account_deleted', 'friend_denied', 'NOT_ELIGIBLE'],
  u18: ['playtime_over', 'daily_limit', 'not_eligible', 'NOT_ELIGIBLE', 'NO_SESSION'],
};
const AUTH_CODES = new Set(Object.values(REJECTIONS).flat());
const key = r => `${r.mode} ${r.method} ${r.template} ${r.probe}`;
const routeKey = r => `${r.listener || 'game'} ${r.method} ${r.template}`;
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const sorted = rows => [...rows].sort((a, b) => order(key(a), key(b)));
const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const anchorFile = anchor => anchor.replace(/:\d+$/, '');
const coverage = (code, row = {}, detail = '') => ({ code, ...row, ...(detail ? { detail } : {}) });
const problem = error => /^[a-z0-9_:.-]{1,100}$/i.test(String(error.code || error.message)) ? String(error.code || error.message) : 'harness_error';

function burstAuthBarrier(size) {
  let remaining = size, release;
  const ready = new Promise(resolve => { release = resolve; });
  return { ready, release, arrive(trace) {
    if (trace.authArrived) return false;
    trace.authArrived = true;
    if (--remaining === 0) release();
    return true;
  } };
}

function observeBurstAuthentication(app, context) {
  const auth = app.get('auth');
  for (const name of ['verifyAccess', 'verifyActive']) {
    if (typeof auth[name] !== 'function') continue;
    const verify = auth[name];
    auth[name] = async (...args) => {
      const claims = await verify(...args), trace = context.getStore();
      // Validate every real token/status first, then admit the read batch.
      // HTTP concurrency alone allows slow auth to refill working buckets.
      if (trace?.authBarrier?.arrive(trace)) await trace.authBarrier.ready;
      return claims;
    };
    app.onStop(() => { auth[name] = verify; });
  }
}

// Observe committed mutation targets, never SQL text, parameters or row values.
// This catches updates which table-count snapshots cannot see. Transactions and
// savepoint rollbacks discard their observations along with the actual writes.
function observeMutations(app, traces) {
  const context = new AsyncLocalStorage();
  const wrap = (db, journal = () => context.getStore()) => {
    const output = { ...db };
    for (const method of ['query', 'one', 'exec']) {
      if (!db[method]) continue;
      const invoke = db[method].bind(db);
      output[method] = async (...args) => {
        const result = await invoke(...args), state = journal();
        if (!state) return result;
        const sql = String(args[0]);
        const save = /^\s*SAVEPOINT\s+(\w+)/i.exec(sql), rollback = /^\s*ROLLBACK TO(?: SAVEPOINT)?\s+(\w+)/i.exec(sql);
        if (save) state.savepoints.set(save[1], new Set(state.tables));
        if (rollback) state.tables = new Set(state.savepoints.get(rollback[1]) || []);
        const changed = method === 'one' ? result != null : method === 'query' ? result.rowCount > 0 : false;
        if (changed && /^\s*(?:INSERT|UPDATE|DELETE|WITH)\b/i.test(sql)) {
          for (const match of sql.matchAll(/\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+([a-z_][a-z0-9_.]*)/gi)) {
            const table = match[1].toLowerCase();
            if (!['set', 'of'].includes(table)) state.tables.add(table);
          }
        }
        return result;
      };
    }
    return output;
  };
  const db = app.db, wrapped = wrap(db);
  const transaction = db.tx;
  wrapped.tx = async (fn, ...rest) => {
    const parent = context.getStore(), child = { tables: new Set(), savepoints: new Map() };
    const out = await transaction((q) => context.run(child, () => fn(wrap(q))), ...rest);
    if (parent) for (const table of child.tables) parent.tables.add(table);
    return out;
  };
  // Preserve the app.db identity used by optional hooks attached during boot.
  Object.assign(db, wrapped);
  for (const method of ['get', 'post', 'put', 'patch', 'delete', 'route']) {
    const add = app.http[method];
    app.http[method] = (...args) => {
      const index = method === 'route' ? 2 : 1, handler = args[index];
      args[index] = async (req, res) => {
        const state = { tables: new Set(), savepoints: new Map() };
        try { return await context.run(state, () => handler(req, res)); }
        finally {
          const trace = traces.get(req.headers['x-nx102-census-id']);
          if (trace) trace.committedWrites = [...state.tables].sort(order);
        }
      };
      return add(...args);
    };
  }
}

function validateGapDocument(doc, label) {
  if (!doc || doc.schemaVersion !== 1 || !Array.isArray(doc.gaps)) throw Error(`${label}: malformed_baseline`);
  const seen = new Set();
  let previous = '';
  for (const row of doc.gaps) {
    if (!row || !['on', 'off'].includes(row.mode) || !/^(GET|POST|PUT|PATCH|DELETE|HEAD)$/.test(row.method) ||
        typeof row.template !== 'string' || !row.template.startsWith('/') || /[?*\s]/.test(row.template) ||
        !PROBES.includes(row.probe) || typeof row.reason !== 'string' || !row.reason.trim() ||
        !row.observed || typeof row.observed !== 'object' || Array.isArray(row.observed) ||
        !/^[\w/.-]+:\d+$/.test(row.source || '') || !row.followUp?.owner || !row.followUp?.tag ||
        row.coverageError || row.reason.includes('coverage_error')) throw Error(`${label}: invalid_gap_key_or_metadata`);
    const k = key(row);
    if (seen.has(k)) throw Error(`${label}: duplicate_gap_key ${k}`);
    if (previous && order(previous, k) > 0) throw Error(`${label}: unsorted_gap_keys`);
    seen.add(k); previous = k;
  }
  return doc.gaps;
}

/** Exact mode/method/template/probe keys only. Reviewed owner resolutions also fail until pruned. */
export function compareRouteGaps(observed, baseline) {
  const current = validateGapDocument(Array.isArray(observed) ? { schemaVersion: 1, gaps: sorted(observed) } : observed, 'observed');
  const known = validateGapDocument(baseline, 'baseline');
  const have = new Set(current.map(key)), allowed = new Set(known.map(key));
  const newGaps = current.filter(r => !allowed.has(key(r)));
  const resolvedGaps = known.filter(r => !have.has(key(r)));
  const staleResolvedGaps = sorted(resolvedGaps.filter(r => STRICT_RESOLVED_TAGS.includes(r.followUp.tag)))
    .map(r => ({ ...r, message: `stale_resolved_gap ${key(r)}` }));
  return { ok: newGaps.length === 0 && staleResolvedGaps.length === 0, currentGaps: sorted(current), newGaps: sorted(newGaps), resolvedGaps: sorted(resolvedGaps),
    staleResolvedGaps,
    warnings: sorted(resolvedGaps).map(r => `resolved_gap ${key(r)}`) };
}

/** Ambiguous business failures and setup failures are never evidence of protection. */
export function classifyRouteProbe(probe, control, response, businessCodes = []) {
  if (!control || control.status >= 500 || control.status === 429 || AUTH_CODES.has(control.code) || [401, 407].includes(control.status) ||
      control.status === 403 && !businessCodes.includes(control.code)) {
    return { outcome: 'coverage_error', reason: 'failed_positive_control' };
  }
  if (!response || response.status >= 500) return { outcome: 'coverage_error', reason: 'probe_setup_failure' };
  if (response.status === 429 && (probe !== 'burst' || response.code !== 'rate_limited')) return { outcome: 'coverage_error', reason: 'unrelated_429' };
  if (control.status === response.status && [400, 404, 409].includes(response.status)) {
    return { outcome: 'coverage_error', reason: 'ambiguous_business_control' };
  }
  if (probe === 'burst') return response.status === 429 && response.code === 'rate_limited'
    ? { outcome: 'protected', reason: 'named_rate_rejection' } : { outcome: 'gap', reason: 'burst_not_limited' };
  if ([401, 403].includes(response.status) && REJECTIONS[probe]?.includes(response.code) && response.code !== control.code) {
    if (response.effects?.changed?.length || response.effects?.imageWrites) return { outcome: 'gap', reason: 'rejected_with_side_effect' };
    return { outcome: 'protected', reason: 'named_auth_or_eligibility_rejection' };
  }
  return { outcome: 'gap', reason: 'accepted_past_auth' };
}

function reconcile(mode, live, inventory, adapters) {
  const errors = [], seen = new Set(), classified = new Map(), adapted = new Map();
  for (const row of inventory.filter(r => r.modes?.includes(mode))) {
    const k = routeKey(row);
    if (classified.has(k)) errors.push(coverage('duplicate_classification', { mode, method: row.method, template: row.template }));
    if (!['public', 'admin-only', 'player-authenticated'].includes(row.classification) || !row.reason || !/^[\w/.-]+:\d+$/.test(row.source || '')) {
      errors.push(coverage('invalid_classification', { mode, method: row.method, template: row.template }));
    }
    classified.set(k, row);
  }
  for (const row of adapters.filter(r => r.modes?.includes(mode))) {
    const k = routeKey(row);
    if (adapted.has(k)) errors.push(coverage('duplicate_adapter', { mode, method: row.method, template: row.template }));
    if (!['bearer', 'json', 'query'].includes(row.token) || !row.params || !Object.hasOwn(row, 'body') || !row.limiter ||
        /[*?\s]/.test(row.template || '') || !row.source) errors.push(coverage('invalid_adapter', { mode, method: row.method, template: row.template }));
    adapted.set(k, row);
  }
  for (const row of live) {
    const k = routeKey(row), spec = classified.get(k);
    if (seen.has(k)) errors.push(coverage('duplicate_live_route', { mode, ...row }));
    seen.add(k);
    if (!spec) errors.push(coverage('unclassified_route', { mode, ...row }));
    else if (spec.classification === 'player-authenticated' && !adapted.has(k)) errors.push(coverage('missing_adapter', { mode, ...row }));
  }
  for (const [k, row] of classified) if (!seen.has(k)) errors.push(coverage('missing_inventory_route', { mode, method: row.method, template: row.template }));
  for (const [k, row] of adapted) if (!seen.has(k) || classified.get(k)?.classification !== 'player-authenticated') {
    errors.push(coverage('orphan_adapter', { mode, method: row.method, template: row.template }));
  }
  return errors;
}

function arithmetic(text) {
  if (!/^[\d\s./*()+-]+$/.test(text)) throw Error('limiter_policy_not_numeric');
  const n = Function(`"use strict"; return (${text})`)();
  if (!Number.isFinite(n) || n <= 0) throw Error('invalid_limiter_policy');
  return n;
}

async function limiterPolicy(adapter, limits, config) {
  const policy = adapter.limiter, source = await fs.readFile(path.join(ROOT, anchorFile(policy.source)), 'utf8');
  if (policy.kind === 'none') return { kind: 'missing_limiter', source: policy.source };
  let rate, burst;
  if (policy.kind === 'named') {
    if (!source.includes(policy.name) && !source.includes("'platformRead'")) throw Error('limiter_source_mismatch');
    [rate, burst] = limits[policy.name] || [];
  } else if (policy.kind === 'inline') {
    const match = new RegExp(`\\b${policy.binding}\\s*=\\s*createKeyedLimiter\\(\\{\\s*rate\\s*:\\s*([^,}]+),\\s*burst\\s*:\\s*([^,}]+)`).exec(source);
    if (!match) throw Error('limiter_binding_not_found');
    rate = arithmetic(match[1]); burst = arithmetic(match[2]);
  } else if (policy.kind === 'perMinute') {
    if (!source.includes(`limit(${policy.burst})`)) throw Error('limiter_source_mismatch');
    burst = policy.burst; rate = burst / 60;
  } else if (policy.kind === 'catalog') {
    if (!source.includes('rateBurst')) throw Error('limiter_source_mismatch');
    const api = (await readJson(path.join(ROOT, 'content/v2/so16/layout.json'))).rules.api;
    burst = adapter.method === 'POST' && adapter.template === '/v1/so/album' ? api.albumPostsPerMinute : api.rateBurst;
    rate = adapter.method === 'POST' && adapter.template === '/v1/so/album' ? burst / 60 : api.ratePerSecond;
  } else if (policy.kind === 'questWindow') {
    if (!source.includes('config.intentRate') || !source.includes('rate(account);')) throw Error('limiter_source_mismatch');
    burst = config.quest3.intentRate; rate = burst;
  } else throw Error('unknown_limiter_policy');
  if (!Number.isInteger(burst) || !(rate > 0)) throw Error('invalid_limiter_policy');
  return { kind: 'token_bucket', bucket: policy.bucket, ...(policy.name ? { name: policy.name } : {}), rate, burst, source: policy.source };
}

function replace(value, fixture) {
  if (typeof value === 'string') return value.startsWith('$') ? fixture[value.slice(1)] ?? value : value;
  if (Array.isArray(value)) return value.map(v => replace(v, fixture));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replace(v, fixture)]));
  return value;
}

async function withStreetHelpClock(app, fixture, fn) {
  if (!fixture.streetHelp) return fn();
  // Only the serialized street-help HTTP scenarios use this deterministic
  // event clock. Auth, playtime, token buckets and all other probes keep theirs.
  const now = app.nowMs;
  app.nowMs = () => fixture.streetHelp.at;
  try { return await fn(); } finally { app.nowMs = now; }
}

async function streetHelpFixture(app, adapter, fixture, assets) {
  if (!assets.streetHelp) {
    const [clock, schedule, street, convert, help] = await Promise.all([
      import('../../js/shared/v2/clock.js'), import('../../js/shared/v2/npc_schedule.js'),
      import('../../js/shared/v2/world/street.js'), import('../../js/shared/v2/npc80/convert.js'),
      import('../../js/shared/v2/world/street_help.js'),
    ]);
    const index = await readJson(path.join(ROOT, 'content/v2/npc_index.json'));
    const row = index.rows.find(r => r.id === 'npc.n18_chu_tam');
    assets.streetHelp = { ...clock, ...schedule, ...street, hash: help.streetHelpHash,
      record: convert.fromInterim(await readJson(path.join(ROOT, row.interimFile)), row),
      anchors: await readJson(path.join(ROOT, 'content/v2/npc80/anchors.json')),
      paths: await readJson(path.join(ROOT, 'content/v2/npc80/paths.json')),
      tables: Object.fromEntries(await Promise.all(['events', 'world_v2'].map(async name =>
        [name, await readJson(path.join(ROOT, `content/v2/${name}.json`))]))) };
  }
  const data = assets.streetHelp;
  fixture.streetHelp = { at: Math.ceil(data.V2_CLOCK_EPOCH_MS + (2 * 24 + 8) * data.GAME_DAY_S * 1000 / 24) + 1000 };
  const move = () => {
    const at = fixture.streetHelp.at;
    const position = data.npcStateAt(data.record, data.anchors, data.paths,
      { ...data.gameTime(at), hourFloat: data.gameHourFloat(at) }, { raining: false });
    Object.assign(fixture.live.entity, { x: position.x, z: position.z });
    fixture.live.connectedAt = at; fixture.live.lastAcceptT = at;
  };
  move();
  fixture.occurrenceId = data.streetEventsAt(data.tables, 'K2', fixture.streetHelp.at).find(r => r.type === 'xe_chet_may')?.id;
  fixture.requestId = randomUUID();
  if (!fixture.occurrenceId) throw Error('street_help_occurrence_unavailable');
  if (adapter.template.endsWith('/submit')) {
    // Produce the pending task through the real authenticated route. Never
    // insert a task/success row or provide an authority/score stub.
    const started = await withStreetHelpClock(app, fixture, async () => {
      const response = await fetch(`http://127.0.0.1:${app.ports.game}/v1/street-help/start`, {
        method: 'POST', headers: { authorization: 'Bearer ' + fixture.token, 'content-type': 'application/json' },
        body: JSON.stringify({ occurrenceId: fixture.occurrenceId, requestId: randomUUID() }), signal: AbortSignal.timeout(4000) });
      if (response.status !== 200) throw Error('street_help_start_failed');
      return response.json();
    });
    const events = []; let previous = -1;
    for (const step of started.task.steps) {
      const task = started.task, cue = Math.max(step.scheduledMs, previous < 0 ? 0 : previous + task.retryDelayMs);
      const atMs = Math.max(step.targetAtMs, cue + task.validation.minReactionMs + 80);
      const payload = { stepId: step.id, partId: step.partId };
      events.push({ atMs, reactionMs: atMs - cue, kind: step.action === 'torque' ? 'press' : step.action, payload });
      previous = atMs;
      if (step.action === 'torque') {
        const releaseAt = atMs + (step.arcCenterDeg - task.torque.startDeg) * task.torque.rotationMs / task.torque.rotationDeg;
        events.push({ atMs: releaseAt, reactionMs: releaseAt - cue, kind: 'release', payload }); previous = releaseAt;
      }
    }
    fixture.helpId = started.helpId; fixture.helpEvents = events;
    fixture.streetHelp.at += Math.ceil(events.at(-1).atMs); move();
  }
}

async function accountFixture(app, adapter, probe, serial, assets, vnDayKey) {
  const age = probe === 'u18' ? '16-17' : '18+';
  // Seed a real pending task as an adult before lowering this submit actor's
  // age. The exhausted minor budget is still seeded before its first read.
  const initialAge = adapter.setup === 'street_help' && adapter.template.endsWith('/submit') ? '18+' : age;
  const make = async suffix => {
    // These are self-made fixture identities. No provider request is performed.
    // Keep the same three rows in one statement to bound fixture setup cost.
    const row = await app.db.one(`WITH account AS (
      INSERT INTO accounts(age_band,created_at,play_seconds) VALUES($1,$2,7200) RETURNING id
    ), character AS (
      INSERT INTO characters(account_id,nickname,discriminator,display_name) SELECT id,$3,$4,$3 FROM account
    ) INSERT INTO identities(provider,subject,account_id) SELECT 'google','nx102:' || id,id FROM account RETURNING account_id AS id`,
      [initialAge, new Date(Date.now() - 8 * 86400000), 'Census' + serial + suffix, 1000 + serial % 8000]);
    return row.id;
  };
  const id = await make('a'), peer = await make('b');
  if (probe === 'u18') {
    await app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2::date,$3)', [id, vnDayKey(Date.now()), app.config.safety.minorDailyS]);
  }
  // Prime the real cache only AFTER the minor's durable budget is inserted.
  // Some v2 commands call authority from a transaction; no first-read IO may
  // then queue behind that same PGlite transaction.
  const initialUsed = await app.get('playtime').usedTodayS(id);
  if (probe === 'u18' && initialUsed < app.config.safety.minorDailyS) throw Error('minor_budget_not_preloaded');
  const auth = app.get('auth'), token = await auth.issueAccess({ id, kind: 'guest' });
  const fixture = { id, peer, token, identity: 'nx102:' + id, png: assets.png, image: assets.image, session: serial + 1,
    evidence: { ageBand: age, accountState: probe === 'deleted' ? 'hard_deleted' : probe === 'banned' ? 'banned' : 'active',
      ...(probe === 'u18' ? { budgetSeconds: app.config.safety.minorDailyS, initialUsed, budgetSeededBeforeFirstRead: true } : {}) } };
  fixture.eventSession = randomUUID();
  fixture.place = assets.place;
  fixture.endpoint = 'https://updates.push.services.mozilla.com/nx102-' + serial;
  fixture.lifePoint = assets.lifePoint.id;
  if (adapter.setup === 'identity') await app.db.query("DELETE FROM identities WHERE account_id=$1 AND provider='google'", [id]);
  if (adapter.setup === 'referral') fixture.referral = await app.get('platform').referralCode(peer);
  // Real session manager and real gateway authority. The fixture does not enter
  // the simulation's active array, so timers cannot kick or accrue test players.
  const sessions = app.get('sessions'), live = sessions.create(id);
  live.ageBand = initialAge; live.state = 'active'; live.conn = { send: () => 1, close() {} };
  live.displayName = 'Census'; live.playSeconds = 7200; live.accountCreatedMs = Date.now() - 8 * 86400000;
  live.lastActiveMs = app.nowMs(); live.lastAcceptT = Math.floor(app.nowMs()); live.blocked = new Set();
  live.channel = 1;
  fixture.live = live;
  if (adapter.setup === 'life') { live.entity.x = assets.lifePoint.x; live.entity.z = assets.lifePoint.z; }
  if (adapter.setup === 'visit') {
    const target = sessions.create(peer); target.state = 'active'; target.conn = { send: () => 1, close() {} }; target.channel = 1;
  }
  if (adapter.setup === 'friends') {
    await app.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,1,'code')", [id, peer]);
  }
  if (adapter.setup === 'friend_code') {
    fixture.code = 'AB' + String(serial).padStart(6, '2');
    const hash = createHash('sha256').update(fixture.code).digest();
    await app.db.query("INSERT INTO friend_codes(code_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')", [hash, peer]);
  }
  if (adapter.setup === 'meet') {
    const hash = createHash('sha256').update('nx102-meet-' + serial).digest(); fixture.link = hash.toString('hex').slice(0, 12);
    await app.db.query("INSERT INTO meet_links(code_hash,account_id,kind,place,expires_at) VALUES($1,$2,'area',$3,now()+interval '1 hour')", [hash, id, assets.place]);
  }
  if (adapter.setup === 'consent') await app.db.query('INSERT INTO demo_consent(account_id,enabled) VALUES($1,true)', [id]);
  if (adapter.setup === 'photo') {
    const photo = await app.db.one('INSERT INTO game.player_photo(account_id,image) VALUES($1,$2) RETURNING id', [peer, assets.png]); fixture.photo = photo.id;
  }
  if (adapter.setup === 'mail') {
    const row = await app.db.one("INSERT INTO game.mail_campaign(subject_vi,subject_en,body_vi,body_en,attachment,audience,expires_at,state,prepared_by) VALUES('Census','Census','Census','Census','[]','{}',now()+interval '1 hour','sent','nx102') RETURNING id");
    fixture.mail = row.id;
    await app.db.query('INSERT INTO game.mail_receipt(campaign_id,account_id) VALUES($1,$2)', [fixture.mail, id]);
  }
  if (adapter.setup === 'party_invite') {
    const party = await app.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [peer]);
    await app.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [peer, party.id]);
    const invite = await app.db.one("INSERT INTO game.party_invite(party_id,from_id,to_id,expires_at) VALUES($1,$2,$3,now()+interval '1 hour') RETURNING id", [party.id, peer, id]);
    fixture.invite = invite.id;
  }
  if (adapter.setup === 'npc_gift_replay') {
    fixture.requestId = randomUUID();
    const fingerprint = createHash('sha256').update(JSON.stringify(['gift', assets.npcId, 'nx102_fixture', null, null])).digest('hex');
    await app.db.query('INSERT INTO v2_npc_rel_receipts(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4)',
      [id, fixture.requestId, fingerprint, { ok: true, npcId: assets.npcId, gained: 0 }]);
  }
  if (adapter.setup === 'street_help') {
    await streetHelpFixture(app, adapter, fixture, assets);
    if (initialAge !== age) {
      await app.db.query('UPDATE accounts SET age_band=$2 WHERE id=$1', [id, age]);
      live.ageBand = age;
    }
  }
  if (adapter.setup === 'port') {
    // One self-made, owned lobby exercises the real reducer without playing a
    // shift. The action adapter explicitly selects committed-receipt replay.
    if (!assets.shipFactory) {
      assets.shipFactory = (await import('../../js/shared/v2/jobs/port/ship_shift.js')).makeShipShift;
      assets.shipTables = Object.fromEntries(await Promise.all(['economy', 'ranks', 'jobs'].map(async name => [name, await readJson(path.join(ROOT, `content/v2/${name}.json`))])));
    }
    const at = Math.floor(app.nowMs()), shift = randomUUID(); fixture.shift = shift;
    const party = await app.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [peer]);
    await app.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$3),($2,$3)', [id, peer, party.id]);
    await app.get('playtime').usedTodayS(peer);
    const state = structuredClone(assets.shipFactory('nx102', { tables: assets.shipTables, shiftId: shift, leaderId: peer, nowMs: at,
      members: [{ accountId: peer, role: 'ra_hieu', rank: 'tho' }, { accountId: id, role: 'chang_buoc', rank: 'tho' }] }));
    if (state.ok === false) throw Error('port_fixture_' + state.code);
    state.port = { version: 1, create: { reqId: 'nx102', hash: 'fixture' }, requests: [], rounds: [], membershipRevision: 0,
      openUntilMs: at + 600000, lastNowMs: at, scenario: { version: 1, gameHour: 12, weather: { kind: 'clear' } }, taskJson: JSON.stringify(state.task) };
    if (adapter.template.endsWith('/join')) state.status = 'cancelled';
    if (adapter.template.endsWith('/action')) {
      const body = replace(adapter.body, fixture);
      const canonical = v => JSON.stringify(v, (_key, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => order(a, b))) : item);
      state.port.requests.push({ version: 1, accountId: id, op: 'action', round: body.round, reqId: body.reqId,
        hash: createHash('sha256').update(canonical({ kind: 'ca_tau', accountId: id, op: 'action', body })).digest('hex') });
    }
    await app.db.query("INSERT INTO v2_jobs4_mixed_shift(id,kind,leader,party_id,seed,state,scenario,status,expires_at) VALUES($1,'ca_tau',$2,$3,'nx102',$4,$5,$6,$7)",
      [shift, peer, party.id, state, state.port.scenario, state.status, new Date(at + 600000)]);
    await app.db.query("INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role) VALUES($1,$2,'ra_hieu'),($1,$3,'chang_buoc')", [shift, peer, id]);
  }
  if (probe === 'deleted') {
    // References such as a party leader can prevent physical deletion. The
    // minimal account fixture is deliberately removable; no cleanup is skipped.
    await app.db.query('DELETE FROM game.party_invite WHERE from_id=$1 OR to_id=$1', [id]);
    await app.db.query('DELETE FROM accounts WHERE id=$1', [id]);
    await auth.revoke?.(id);
  } else if (probe === 'banned') {
    await app.db.query("UPDATE accounts SET status='banned' WHERE id=$1", [id]);
    await auth.revoke?.(id);
  }
  return fixture;
}

async function snapshot(app, dir, fixture) {
  const account = await app.db.one('SELECT status,age_band,(badges_imported_at IS NOT NULL) AS imported FROM accounts WHERE id=$1', [fixture.id]);
  const tables = ['friend_codes', 'friends', 'social_blocks', 'deletion_requests', 'demo_feedback', 'demo_errors', 'demo_survey', 'demo_events', 'resident_progress', 'tour_stamps', 'reports', 'game.player_photo', 'game.profile', 'game.settings', 'game.push_subscription', 'game.party_invite', 'v2_npc_rel_receipts', 'wallet_ledger', 'v2_needs'];
  const counts = await app.db.one('SELECT ' + tables.map((table, i) => `(SELECT count(*)::int FROM ${table}) AS n${i}`).join(','));
  const images = await fs.readdir(path.join(dir, 'feedback-images')).catch(e => { if (e.code === 'ENOENT') return []; throw e; });
  return { account: JSON.stringify(account), counts: tables.map((table, i) => [table, counts['n' + i]]), images: images.length };
}
const effects = (before, after, writes = []) => ({ changed: [...new Set([...(before.account !== after.account ? ['account_fields'] : []), ...after.counts.filter(([, n], i) => n !== before.counts[i][1]).map(([table]) => table), ...writes])].sort(order), imageWrites: after.images - before.images });

async function restoreFixture(app, adapter, fixture) {
  if (adapter.setup === 'friends') {
    await app.db.query('DELETE FROM social_blocks WHERE account_id=$1 OR target_id=$1', [fixture.id]);
    await app.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,1,'code') ON CONFLICT DO NOTHING", [fixture.id, fixture.peer]);
  }
  if (adapter.setup === 'friend_code') {
    await app.db.query('DELETE FROM friends WHERE account_id=$1 OR friend_id=$1', [fixture.id]);
    await app.db.query('UPDATE friend_codes SET used_at=NULL,used_by=NULL WHERE account_id=$1', [fixture.peer]);
  }
  if (adapter.setup === 'meet') await app.db.query('UPDATE meet_links SET revoked_at=NULL WHERE account_id=$1', [fixture.id]);
  if (adapter.template === '/v1/friends/code') await app.db.query('DELETE FROM friend_codes WHERE account_id=$1', [fixture.id]);
  if (adapter.template === '/v1/meet') await app.db.query('DELETE FROM meet_links WHERE account_id=$1', [fixture.id]);
}

function gap(row, reason, observed, adapter) {
  return { ...row, reason, observed, source: adapter.source,
    followUp: { owner: adapter.template === '/v1/feedback/image' ? 'NX101' : 'server-security', tag: adapter.template === '/v1/feedback/image' ? 'SEC-M1' : 'NX102-follow-up' } };
}

/** options: gapsPath/outPath, strictEmpty, seed, writeBaseline; test hooks are
 * additive extraFeatures, inventory/adapters and modes. Production FEATURES and
 * v2 directory discovery are always retained. Normal runs never write a baseline.
 */
export async function runRouteCensus(options = {}) {
  for (const name of ['strictEmpty', 'writeBaseline']) {
    if (options[name] !== undefined && typeof options[name] !== 'boolean') throw Error(name + '_must_be_boolean');
  }
  const seed = options.seed ?? 102;
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('seed_must_be_uint32');
  if (options.strictEmpty && options.writeBaseline) throw Error('strict_empty_cannot_write_baseline');
  if (Object.keys(options.configOverrides || {}).some(name => name !== 'PLAYTIME_MINOR_DAILY_S')) throw Error('unsafe_test_config_override');
  const gapsPath = options.gapsPath ?? DEFAULT_GAPS;
  const filename = async value => {
    const file = value instanceof URL ? fileURLToPath(value) : path.resolve(value);
    try { return await fs.realpath(file); }
    catch (error) { if (error.code !== 'ENOENT') throw error; return path.join(await fs.realpath(path.dirname(file)), path.basename(file)); }
  };
  if (options.outPath) {
    const output = await filename(options.outPath), baselines = await Promise.all([gapsPath, DEFAULT_GAPS].map(filename));
    if (baselines.includes(output)) throw Error('out_cannot_overwrite_baseline');
  }
  let baseline;
  if (options.strictEmpty || options.writeBaseline) baseline = { schemaVersion: 1, gaps: [] };
  else { baseline = options.baseline ?? await readJson(gapsPath); validateGapDocument(baseline, 'baseline'); }
  const inventory = options.inventory ?? (await readJson(new URL('routes.json', FIXTURES))).routes;
  const adapters = options.adapters ?? (await readJson(new URL('adapters.json', FIXTURES))).adapters;
  const modes = options.modes ?? ['off', 'on'];
  if (!Array.isArray(modes) || !modes.length || new Set(modes).size !== modes.length || modes.some(m => !['off', 'on'].includes(m))) throw Error('invalid_flag_modes');
  const result = { schemaVersion: 1, seed, configuration: [], inventory: [], controls: [], probes: [], exceptions: [], coverageErrors: [], currentGaps: [], newGaps: [], resolvedGaps: [], warnings: [] };
  const { bootTestServer } = await import('../test/helpers/client.mjs');
  const { FEATURES } = await import('../src/main.js');
  const { LIMITS } = await import('../src/game/ratelimit.js');
  const { vnDayKey } = await import('../../js/shared/safety.js');
  const { SPAWNS } = await import('../../js/shared/spawns.js');
  const { LIFE_POINTS } = await import('../../js/shared/life.js');
  const { default: sharp } = await import('sharp');
  const png = await sharp({ create: { width: 1, height: 1, channels: 4, background: { r: 40, g: 80, b: 120, alpha: 1 } } }).png().toBuffer();
  const image = 'data:image/webp;base64,' + (await sharp(png).webp().toBuffer()).toString('base64');
  const assets = { png, image, place: SPAWNS[0].id, lifePoint: LIFE_POINTS[0], npcId: (await readJson(path.join(ROOT, 'content/v2/npc_index.json'))).rows[0].id };
  let serial = 0, burstAddress = 0, requestSerial = 0;
  const started = performance.now();
  for (const mode of modes) {
    let server, dir, bootApp;
    const traces = new Map(), requestContext = new AsyncLocalStorage();
    const ownedStopHooks = [];
    const previousFlag = process.env.V2_ENABLED, previousVapid = process.env.HP_PLATFORM_VAPID_FILE;
    try {
      dir = await fs.mkdtemp(path.join(options.tmpRoot ?? fileURLToPath(FIXTURES), 'tmp-'));
      process.env.V2_ENABLED = mode === 'on' ? 'true' : 'false';
      process.env.HP_PLATFORM_VAPID_FILE = path.join(dir, 'test-vapid.json');
      const observe = ['nx102-observe', { register(app) {
        bootApp = app;
        const onStop = app.onStop; app.onStop = fn => { ownedStopHooks.push(fn); return onStop(fn); };
        observeMutations(app, traces);
        app.http.use(req => {
          const trace = traces.get(req.headers['x-nx102-census-id']);
          if (trace) { trace.ip = req.ip; requestContext.enterWith(trace); }
        });
      } }];
      const observeLimits = ['nx102-observe-limits', { register(app) {
        const service = app.get('ratelimit'), original = service.checkHttp;
        service.checkHttp = (name, bucketKey, opts) => {
          const value = original(name, bucketKey, opts);
          const trace = requestContext.getStore();
          trace?.limiterChecks.push({ name, bucket: bucketKey === trace.fixtureId ? 'account' : bucketKey === trace.expectedIp ? 'ip' : 'other', rejected: !!value });
          return value;
        };
      } }];
      server = await bootTestServer({ DATA_DIR: dir, TRUST_PROXY: 'cloudflare', NQ_BOARD_ENABLED: 'true', NQ_LOOK_ENABLED: 'true', NQ_CLASSPHOTO_ENABLED: 'true', NQ_ID_ENABLED: 'true', NQ_FLOWERS_ENABLED: 'true', HP_VOICE_ENABLED: 'false', QUEST3_ENABLED: 'true', GOOGLE_CLIENT_ID: 'nx102-local',
        ...(process.env.PLAYTIME_MINOR_DAILY_S === undefined ? {} : { PLAYTIME_MINOR_DAILY_S: process.env.PLAYTIME_MINOR_DAILY_S }),
        ...(options.configOverrides || {}) }, { features: [observe, ...FEATURES.flatMap(entry => entry[0] === 'game/ratelimit' ? [entry, observeLimits] : [entry]), ...(options.extraFeatures || [])],
        googleVerify: async idToken => ({ sub: idToken, aud: 'nx102-local', iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 3600 }) });
      const { app, game } = server;
      if (app.config.game.host !== '127.0.0.1' || app.config.admin.host !== '127.0.0.1') throw Error('non_loopback_test_server');
      observeBurstAuthentication(app, requestContext);
      result.configuration.push({ mode, V2_ENABLED: process.env.V2_ENABLED, trustProxy: app.config.trustProxy, minorDailyS: app.config.safety.minorDailyS,
        gameplayEnabled: app.config.quest3.enabled, dataDir: 'owned-mkdtemp', transport: app.ws.kind });
      const live = ['game', 'admin'].flatMap(listener => (listener === 'game' ? app.http : app.admin).routes.map(route => {
        const space = route.indexOf(' '); return { listener, method: route.slice(0, space), template: route.slice(space + 1) };
      }));
      const inventoryErrors = reconcile(mode, live, inventory, adapters);
      result.coverageErrors.push(...inventoryErrors);
      for (const row of live) {
        const spec = inventory.find(r => routeKey(r) === routeKey(row) && r.modes.includes(mode));
        result.inventory.push({ mode, ...row, ...(spec ? { classification: spec.classification, reason: spec.reason, source: spec.source } : {}) });
      }
      if (inventoryErrors.length) continue;
      const activeAdapters = adapters.filter(a => a.modes.includes(mode));
      // Seed changes traversal, never identity or evidence ordering. This also
      // catches hidden cross-case coupling without emitting random identifiers.
      const rotated = [...activeAdapters.slice(seed % activeAdapters.length), ...activeAdapters.slice(0, seed % activeAdapters.length)];
      for (const adapter of rotated) {
        if (performance.now() - started > 240000) throw Error('census_request_budget_exceeded');
        const route = { mode, method: adapter.method, template: adapter.template };
        const request = (fixture, probe, ip, capture = true, authBarrier = null) => withStreetHelpClock(app, fixture, async () => {
          fixture.live.lastAcceptT = Math.floor(app.nowMs());
          let target = adapter.template;
          for (const [name, value] of Object.entries(adapter.params)) target = target.replace(':' + name, encodeURIComponent(replace(value, fixture)));
          const url = new URL(target, game), headers = { 'cf-connecting-ip': ip };
          for (const [name, value] of Object.entries(adapter.query || {})) url.searchParams.set(name, replace(value, fixture));
          let body = replace(adapter.body, fixture);
          const absent = probe === 'missing' || probe === 'missing_query';
          if (!absent) {
            if (adapter.token === 'bearer') headers.authorization = 'Bearer ' + fixture.token;
            else if (adapter.token === 'json') body = { ...body, accessToken: fixture.token };
            else url.searchParams.set('accessToken', fixture.token);
          }
          if (probe === 'missing_query') {
            if (adapter.token === 'query') headers.authorization = 'Bearer ' + fixture.token;
            else { url.searchParams.set('accessToken', fixture.token); url.searchParams.set('token', fixture.token); }
          }
          let payload;
          if (!['GET', 'HEAD'].includes(adapter.method)) {
            if (adapter.body.raw === 'png') { headers['content-type'] = 'image/png'; payload = assets.png; }
            else { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
          }
          const before = capture ? await snapshot(app, dir, fixture) : null;
          const traceId = String(++requestSerial), trace = { fixtureId: fixture.id, expectedIp: ip, ip: null, limiterChecks: [], committedWrites: [], authBarrier };
          headers['x-nx102-census-id'] = traceId; traces.set(traceId, trace);
          try {
            const response = await fetch(url, { method: adapter.method, headers, body: payload, redirect: 'manual', signal: AbortSignal.timeout(4000) });
            const bytes = await response.arrayBuffer();
            let json = null;
            if (response.headers.get('content-type')?.includes('application/json')) { try { json = JSON.parse(Buffer.from(bytes).toString()); } catch { throw Error('invalid_response_json'); } }
            if (trace.ip !== ip) throw Error('proxy_ip_not_exercised');
            const after = capture ? await snapshot(app, dir, fixture) : null;
            let streetHelp;
            if (fixture.streetHelp && response.status === 200) {
              const submit = adapter.template.endsWith('/submit');
              const saved = await app.db.one('SELECT status,start_result,submit_result FROM v2_street_help WHERE account_id=$1 AND help_id=$2',
                [fixture.id, submit ? fixture.helpId : json?.helpId]);
              streetHelp = { replayed: json?.replayed === true, retained: !!saved && saved.status === (submit ? 'succeeded' : 'pending') &&
                assets.streetHelp.hash({ ...json, replayed: false }) === assets.streetHelp.hash(submit ? saved.submit_result : saved.start_result) };
            }
            return { status: response.status, code: typeof (json?.error ?? (json?.ok === false ? json.code : null)) === 'string' ? json.error ?? json.code : null,
              ...(trace.limiterChecks.length ? { limiterChecks: [...trace.limiterChecks] } : {}), committedWrites: [...trace.committedWrites],
              ...(streetHelp ? { streetHelp } : {}),
              ...(capture ? { effects: effects(before, after, trace.committedWrites) } : {}) };
          } finally {
            // A response rejected before auth (or an aborted request) must not
            // strand the rest of the batch at the authentication barrier.
            authBarrier?.arrive(trace);
            traces.delete(traceId);
          }
        });
        let control, policy;
        try {
          const fixture = await accountFixture(app, adapter, 'control', ++serial, assets, vnDayKey);
          let gatedControl;
          if (fixture.streetHelp) {
            const connection = fixture.live.conn; fixture.live.conn = null;
            try { gatedControl = await request(fixture, 'control', `10.102.${serial >> 8}.${serial % 256}`); }
            finally { fixture.live.conn = connection; }
            if (gatedControl.status !== 403 || gatedControl.code !== 'NO_SESSION' || gatedControl.effects.changed.length || gatedControl.effects.imageWrites) {
              throw Error('street_help_session_gate_failed');
            }
          }
          control = await request(fixture, 'control', `10.102.${serial >> 8}.${serial % 256}`);
          if (fixture.streetHelp) {
            if (control.status !== 200 || !control.streetHelp?.retained || control.streetHelp.replayed ||
                control.committedWrites.join(',') !== 'v2_street_help,v2_street_help_requests') throw Error('street_help_positive_control_failed');
            const replayControl = await request(fixture, 'control', `10.102.${serial >> 8}.${serial % 256}`);
            if (replayControl.status !== 200 || !replayControl.streetHelp?.retained || !replayControl.streetHelp.replayed ||
                replayControl.effects.changed.length || replayControl.effects.imageWrites) throw Error('street_help_replay_control_failed');
            control = { ...control, gatedControl, replayControl };
          }
          result.controls.push({ ...route, ...control });
          if (classifyRouteProbe('missing', control, { status: 401, code: 'unauthorized' }, adapter.businessCodes).reason === 'failed_positive_control') {
            result.coverageErrors.push(coverage('failed_positive_control', route, `${control.status}:${control.code}`)); continue;
          }
          policy = await limiterPolicy(adapter, LIMITS, app.config);
        } catch (error) { result.coverageErrors.push(coverage('adapter_setup_failure', route, problem(error))); continue; }
        for (const probe of PROBES.filter(p => p !== 'burst')) {
          const row = { ...route, probe };
          try {
            const fixture = await accountFixture(app, adapter, probe, ++serial, assets, vnDayKey);
            const response = await request(fixture, probe, `10.102.${serial >> 8}.${serial % 256}`);
            const verdict = classifyRouteProbe(probe, control, response, adapter.businessCodes);
            const exception = adapter.exceptions?.[probe];
            // An explicit expiry policy does not suppress auth failures, 5xx,
            // ambiguous controls, or side effects on a rejected request.
            if (exception && verdict.outcome === 'gap' && verdict.reason === 'accepted_past_auth') {
              result.exceptions.push({ ...row, ...exception, observed: response });
              result.probes.push({ ...row, outcome: 'policy_exception', fixture: fixture.evidence, control, observed: response });
            } else {
              result.probes.push({ ...row, ...verdict, fixture: fixture.evidence, control, observed: response });
              if (verdict.outcome === 'coverage_error') result.coverageErrors.push(coverage(verdict.reason, row, `${control.status}:${control.code} / ${response.status}:${response.code}`));
              if (verdict.outcome === 'gap') {
                const reason = probe === 'banned' && adapter.bannedPolicy ? 'intentional_banned_self_service' : verdict.reason;
                const item = gap(row, reason, response, adapter);
                if (reason === 'intentional_banned_self_service') item.policy = adapter.bannedPolicy;
                result.currentGaps.push(item);
              }
            }
          } catch (error) { result.coverageErrors.push(coverage('probe_setup_failure', row, problem(error))); }
        }
        const row = { ...route, probe: 'burst' };
        if (adapter.setup === 'street_help' && policy.kind === 'missing_limiter' && adapter.exceptions?.burst) {
          // This producer has no rate limiter and pays no awards. Its explicit
          // policy exception must prove bounded, write-free identical replay;
          // never label this as named rate protection or waive auth probes.
          try {
            const fixture = await accountFixture(app, adapter, 'burst', ++serial, assets, vnDayKey);
            const ip = `10.102.${serial >> 8}.${serial % 256}`, responses = [];
            for (let n = 0; n < 3; n++) responses.push(await request(fixture, 'burst', ip));
            if (responses.some((r, n) => r.status !== 200 || !r.streetHelp?.retained || r.streetHelp.replayed !== (n > 0) ||
                r.effects.imageWrites || (n ? r.effects.changed.length : r.committedWrites.join(',') !== 'v2_street_help,v2_street_help_requests'))) {
              throw Error('street_help_bounded_replay_failed');
            }
            const observed = { ...responses.at(-1), requests: responses.length, replays: responses.length - 1,
              replayWrites: [...new Set(responses.slice(1).flatMap(r => r.committedWrites))] };
            result.exceptions.push({ ...row, ...adapter.exceptions.burst, observed });
            result.probes.push({ ...row, outcome: 'policy_exception', policy, control: responses[0], observed });
          } catch (error) { result.coverageErrors.push(coverage('burst_setup_failure', row, problem(error))); }
          continue;
        }
        if (policy.kind === 'missing_limiter' || policy.burst + 2 > 150) {
          const reason = policy.kind === 'missing_limiter' ? 'missing_limiter' : 'burst_over_budget';
          result.currentGaps.push(gap(row, reason, { policy, requests: 0 }, adapter));
          result.probes.push({ ...row, outcome: 'gap', reason, policy, control, requests: 0 });
          continue;
        }
        try {
          if (++burstAddress > 254) throw Error('test_ip_pool_exhausted');
          const ip = '198.51.100.' + burstAddress;
          const fixture = await accountFixture(app, adapter, 'burst', ++serial, assets, vnDayKey);
          const before = await snapshot(app, dir, fixture);
          let first, last, count = 0, limitedAt = null, unrelated = false;
          const writes = new Set();
          const delivery = adapter.method === 'GET' ? 'concurrent' : 'sequential';
          if (delivery === 'concurrent') {
            // Admit the bounded read burst before slow business reads refill an
            // otherwise working bucket. Each response retains its own trace.
            await restoreFixture(app, adapter, fixture);
            const authBarrier = burstAuthBarrier(policy.burst + 2);
            let settled;
            try { settled = await Promise.allSettled(Array.from({ length: policy.burst + 2 }, () => request(fixture, 'burst', ip, false, authBarrier))); }
            finally { authBarrier.release(); }
            const failed = settled.find(r => r.status === 'rejected');
            if (failed) throw failed.reason;
            const responses = settled.map(r => r.value); count = responses.length;
            for (const response of responses) for (const table of response.committedWrites) writes.add(table);
            first = responses.find(r => classifyRouteProbe('missing', r, { status: 401, code: 'unauthorized' }, adapter.businessCodes).reason !== 'failed_positive_control') ?? responses[0];
            const limited = responses.findIndex(r => r.status === 429);
            limitedAt = limited < 0 ? null : limited + 1;
            const bad = responses.find(r => r.status >= 500 || AUTH_CODES.has(r.code));
            last = bad ?? (limited < 0 ? responses.at(-1) : responses[limited]);
            unrelated = responses.some(r => r.status === 429 && r.code !== 'rate_limited');
          } else {
            for (; count < policy.burst + 2; ) {
              await restoreFixture(app, adapter, fixture);
              last = await request(fixture, 'burst', ip, false); count++;
              for (const table of last.committedWrites) writes.add(table);
              first ??= last;
              if (last.status === 429) { limitedAt = count; unrelated = last.code !== 'rate_limited'; break; }
              if (last.status >= 500 || AUTH_CODES.has(last.code)) break;
            }
          }
          const after = await snapshot(app, dir, fixture), observed = { ...last, effects: effects(before, after, writes), requests: count, limitedAt, policy, delivery };
          let verdict = classifyRouteProbe('burst', first, last, adapter.businessCodes);
          if (last.status >= 500 || AUTH_CODES.has(last.code)) verdict = { outcome: 'coverage_error', reason: 'burst_setup_failure' };
          if (policy.name && limitedAt && !last.limiterChecks?.some(check => check.name === policy.name && check.bucket === policy.bucket && check.rejected)) unrelated = true;
          if (unrelated) verdict = { outcome: 'coverage_error', reason: 'unrelated_429' };
          if (verdict.outcome === 'coverage_error') result.coverageErrors.push(coverage(verdict.reason, row, `${first.status}:${first.code} / ${last.status}:${last.code}`));
          else if (verdict.outcome === 'gap') result.currentGaps.push(gap(row, verdict.reason, observed, adapter));
          result.probes.push({ ...row, ...verdict, control: first, observed, ip, policy });
        } catch (error) { result.coverageErrors.push(coverage('burst_setup_failure', row, problem(error))); }
      }
    } catch (error) { result.coverageErrors.push(coverage('boot_or_harness_failure', { mode }, problem(error))); }
    finally {
      try {
        if (server) await server.app.stop();
        else if (bootApp) for (const stop of ownedStopHooks.reverse()) {
          try { await stop(); } catch (error) { result.coverageErrors.push(coverage('cleanup_failure', { mode }, problem(error))); }
        }
      }
      finally {
        if (previousFlag === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = previousFlag;
        if (previousVapid === undefined) delete process.env.HP_PLATFORM_VAPID_FILE; else process.env.HP_PLATFORM_VAPID_FILE = previousVapid;
        if (dir) await fs.rm(dir, { recursive: true, force: true });
      }
    }
  }
  Object.assign(result, compareRouteGaps(sorted(result.currentGaps), baseline));
  result.ok = result.ok && result.coverageErrors.length === 0;
  result.inventory.sort((a, b) => order(`${a.mode} ${routeKey(a)}`, `${b.mode} ${routeKey(b)}`));
  for (const name of ['controls', 'probes', 'exceptions', 'coverageErrors']) result[name].sort((a, b) => order(key(a), key(b)));
  result.totals = { routes: result.inventory.length, playerRoutes: result.inventory.filter(r => r.classification === 'player-authenticated').length,
    controls: result.controls.length, probes: result.probes.length, exceptions: result.exceptions.length, coverageErrors: result.coverageErrors.length,
    currentGaps: result.currentGaps.length, newGaps: result.newGaps.length, resolvedGaps: result.resolvedGaps.length };
  if (options.writeBaseline) {
    if (result.coverageErrors.length) throw Error('coverage_errors_forbid_baseline_write');
    await fs.writeFile(gapsPath, '{"schemaVersion":1,"gaps":[\n' + sorted(result.currentGaps).map(row => JSON.stringify(row)).join(',\n') + '\n]}\n');
    result.wroteBaseline = true;
    result.ok = true;
  }
  if (options.outPath) await fs.writeFile(options.outPath, JSON.stringify(result, null, 2) + '\n');
  return result;
}

async function main(argv) {
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--strict-empty') options.strictEmpty = true;
    else if (arg === '--write-baseline') options.writeBaseline = true;
    else if (arg === '--gaps' || arg === '--out' || arg === '--seed') {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw Error('missing_cli_value ' + arg);
      const value = argv[++i]; options[arg === '--gaps' ? 'gapsPath' : arg === '--out' ? 'outPath' : 'seed'] = arg === '--seed' ? Number(value) : value;
    } else throw Error('unknown_cli_option ' + arg);
  }
  const result = await runRouteCensus(options);
  console.log('ROUTE_CENSUS ' + JSON.stringify({ ok: result.ok, ...result.totals }));
  for (const row of result.coverageErrors) console.error(`COVERAGE_ERROR ${row.code} ${key(row)} ${row.detail || ''}`);
  for (const row of result.newGaps) console.error(`NEW_GAP ${key(row)} ${row.reason}`);
  for (const row of result.staleResolvedGaps) console.error(`STALE_RESOLVED_GAP ${key(row)}`);
  for (const warning of result.warnings) console.warn(warning);
  process.exitCode = result.ok ? 0 : 1;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => { console.error('ROUTE_CENSUS_ERROR ' + problem(error)); process.exitCode = 1; });
}
