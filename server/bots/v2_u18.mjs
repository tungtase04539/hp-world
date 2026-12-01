#!/usr/bin/env node
// Explicit, accelerated functional cohort. Imports start no server and create no files.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OWN = fileURLToPath(import.meta.url);
const LIMITS = Object.freeze({summaryBytes: 262144, summaryRows: 1024, captureBytes: 4194304,
  captureRows: 512, receipts: 128, boundaries: 64, shifts: 12, requests: 128, steps: 4000});
const sha = value => createHash('sha256').update(value).digest('hex');
const fail = code => { throw Error('nx112_' + code); };
const must = (condition, code) => { if (!condition) fail(code); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const safeCode = error => /^(?:nx112|i1g)_[a-z0-9_]+$/.test(error?.message ?? '') ? error.message : 'nx112_internal_failure';
const canonical = value => JSON.stringify(value, (_key, child) => child && typeof child === 'object' && !Array.isArray(child) ?
  Object.fromEntries(Object.entries(child).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : child);

function argumentsOf(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options) ||
      Object.keys(options).some(k => !['seed', 'runId', 'out', 'signal'].includes(k))) fail('argument');
  const {seed = 112, runId, out, signal} = options;
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff || typeof runId !== 'string' ||
      !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(runId) || typeof out !== 'string' || !out.trim() ||
      signal !== undefined && !(signal instanceof AbortSignal)) fail('argument');
  return {seed, runId, out: path.resolve(out), signal};
}

function identity() {
  const git = args => execFileSync('git', args, {cwd: ROOT, timeout: 60000, maxBuffer: 128 * 1024 * 1024});
  const headHash = git(['rev-parse', 'HEAD']).toString().trim();
  // A caller can retain its pre-edit HEAD across checkpoint commits. This is
  // identity metadata, never a server/config override. Source bytes must agree.
  const baseHash = process.env.NX112_BASE_HASH ?? headHash;
  must(/^[a-f0-9]{40}$/.test(baseHash) && /^[a-f0-9]{40}$/.test(headHash), 'source_identity');
  must(git(['cat-file', '-t', baseHash]).toString().trim() === 'commit', 'source_identity');
  must(git(['diff', '--name-only', baseHash, headHash, '--', 'server/src', 'js/shared', 'content']).length === 0, 'source_changed');
  const files = git(['ls-tree', '-rz', 'HEAD', '--', 'server/src', 'js/shared', 'content'])
    .toString().split('\0').filter(Boolean).map(line => {
      const [header, name] = line.split('\t'), [mode, type, blob] = header.split(' ');
      must(type === 'blob' && mode !== '120000', 'source_identity');
      return {name, blob};
    }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  const batch = execFileSync('git', ['cat-file', '--batch'], {cwd: ROOT, timeout: 60000,
    input: files.map(f => f.blob + '\n').join(''), maxBuffer: 128 * 1024 * 1024});
  const hash = createHash('sha256');
  let offset = 0;
  for (const file of files) {
    const end = batch.indexOf(10, offset), header = batch.subarray(offset, end).toString().split(' ');
    const length = Number(header[2]);
    must(end >= 0 && header[0] === file.blob && header[1] === 'blob' && Number.isSafeInteger(length), 'source_identity');
    const bytes = batch.subarray(end + 1, end + 1 + length);
    must(bytes.length === length, 'source_identity');
    hash.update(file.name).update('\0').update(String(length)).update('\0').update(bytes);
    offset = end + 1 + length + 1;
  }
  return {baseHash, headHash, sourceHash: hash.digest('hex'), controllerHash: sha(fs.readFileSync(OWN)),
    sourceScheme: 'nxz_source_v1', configScheme: 'nxz_config_v1', sourceFiles: files.length};
}

function configProjection(value, key = '') {
  if (Array.isArray(value)) return value.map(v => configProjection(v));
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort()
    .filter(k => !/secret|password|token|privatekey|credential/i.test(k) &&
      !/^(?:ports?|publicWsUrl)$/i.test(k) && !/Port$/.test(k))
    .map(k => [k, configProjection(value[k], k)]));
  if (typeof value === 'string' && /(?:path|file|dir|url)$/i.test(key) && value && value !== 'memory')
    return /pgliteDir/i.test(key) ? '<disk>' : '<path>';
  return value;
}

// An owned planner for the public offer.task only. Server seeds remain untouched.
function musicianPlan(task) {
  must(task?.jobId === 'nghe_si' && Array.isArray(task.stimuli) && task.completion, 'musician_task');
  return [...task.stimuli.map(beat => ({at: beat.targetAtMs, cue: beat.scheduledMs,
    kind: 'tap', payload: {beatId: beat.id, lane: beat.lane}})),
  {at: task.completion.targetAtMs, cue: task.completion.scheduledMs, kind: 'complete', payload: {}}];
}

async function until(predicate, code, timeout = 10000) {
  const deadline = performance.now() + timeout;
  while (!predicate()) {
    if (performance.now() >= deadline) fail(code);
    await sleep(10);
  }
}

async function portClosed(port) {
  return new Promise(resolve => {
    const socket = net.connect({host: '127.0.0.1', port});
    socket.setTimeout(2000);
    socket.once('connect', () => { socket.destroy(); resolve(false); });
    socket.once('error', error => { socket.destroy(); resolve(error.code === 'ECONNREFUSED'); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
  });
}

function writeSummary(file, summary) {
  const rowCount = value => value && typeof value === 'object' ?
    (Array.isArray(value) ? value.length : 0) + Object.values(value).reduce((n, v) => n + rowCount(v), 0) : 0;
  must(rowCount(summary) <= LIMITS.summaryRows, 'summary_rows');
  const text = JSON.stringify(summary, null, 2) + '\n';
  must(Buffer.byteLength(text) <= LIMITS.summaryBytes, 'summary_bytes');
  must(!/Bearer |PRIVATE KEY|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i.test(text), 'summary_identity');
  fs.writeFileSync(file, text, {flag: 'wx', mode: 0o600});
}

/**
 * Two real authenticated actors, one normal server, serial HTTP operations.
 * options: {seed:uint32=112, runId, out, signal?:AbortSignal}.
 * NX112_BASE_HASH optionally pins a real, pre-edit commit with identical sources.
 * Returns the bounded <runId>_summary.json; throws on abort or any failed proof.
 * Existing evidence is never overwritten, appended to, resumed or removed.
 */
export async function runU18Cohort(options) {
  const o = argumentsOf(options);
  if (o.signal?.aborted) fail('aborted');
  const summaryPath = path.join(path.dirname(o.out), o.runId + '_summary.json');
  for (const file of [o.out, summaryPath]) {
    try { fs.lstatSync(file); fail('output_exists'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  fs.mkdirSync(path.dirname(o.out), {recursive: true});
  const begin = performance.now(), deadline = begin + 720000;
  const summary = {version: 1, status: 'NO-GO', runId: o.runId, seed: o.seed, aborted: false,
    identity: identity(), limits: LIMITS, serverErrors: 0, errorStages: [],
    cohorts: [{cohort: 'minor', ageBand: '16-17'}, {cohort: 'adult', ageBand: '18+'}],
    boundaries: [], shifts: [], http: {requests: 0, successfulReplays: 0, controls: {}},
    transport: {stateSamples: 0, minStateSpacingMs: null, unexpectedCloses: 0},
    clock: {domains: {jobs: 'app.nowMs', sessions: 'app.nowMs', playtime: 'app.nowMs',
      jwt: 'wall', talentAuthority: 'Date.now', joinTicket: 'wall', resumeDeadline: 'app.nowMs',
      wsHelloReadyDeadline: 'app.nowMs', wsRateBuckets: 'performance.now', wsIdle: 'real_timer',
      kickTimer: 'real_timer', ledgerCreatedAt: 'database_wall', jsonlTimeVn: 'Date.now',
      jsonlMonotonic: 'performance.now', joinResetAt: 'Date.now', joinRetryAfter: 'app.nowMs'},
    serverSeedsControlled: false, steps: 0, maxStepMs: 0, perStepChecks: 0, schedule: [], lastCheck: null},
    cleanup: {timersAfterStop: null, sessionsAfterStop: null, pendingAfterStop: null,
      clientsClosed: 0, captureClosed: false, portsClosed: false}};
  let local, app, capture, captureApi, finalFailure, finalResult, failure, phase = 'bootstrap', expectedKick = false, stopping = false;
  const actors = [], running = [], allClients = [];
  const check = () => {
    if (o.signal?.aborted) fail('aborted');
    if (performance.now() >= deadline) fail('deadline');
    must(summary.serverErrors === 0, 'server_errors');
    must(summary.transport.unexpectedCloses === 0, 'unexpected_close');
    for (const a of actors) if (a.c?.closed && !(a.cohort === 'minor' && expectedKick)) fail('unexpected_close');
  };
  const log = {child() { return this; }, isLevel: () => false, info() {}, debug() {}, trace() {}, warn() {},
    error() { summary.serverErrors++; if (summary.errorStages.length < 8) summary.errorStages.push(phase); },
    fatal() { this.error(); }};
  try {
    // Runtime imports are deliberately deferred until explicit invocation.
    const {bootTestServer, testConfig, getJson} = await import('../test/helpers/client.mjs');
    const {guest, connectPlayer, post} = await import('../test/core_util.mjs');
    const {fakeClock} = await import('../test/helpers/safety.mjs');
    const {FEATURES} = await import('../src/main.js');
    const {I1_FEATURES, whenI1Ready} = await import('../src/game/v2/integration/server.js');
    const {publicConfig} = await import('../src/config.js');
    const {createQuest3Store} = await import('../src/game/quest3_store.js');
    const {history} = await import('../src/game/jobs4/pay.js');
    const {createV2BotCapture, parseV2BotLine, V2_BOT_LOG_SCHEMA} = await import('./v2_scenarios.mjs');
    captureApi = {parseV2BotLine, V2_BOT_LOG_SCHEMA};
    const {jobXp, shiftPay, dailyCap, talentXpMul, u18Boost} = await import('../../js/shared/v2/econ.js');
    const {musicianPlugin} = await import('../../js/shared/v2/jobs/service/musician.js');
    const {gameTime, vnDay} = await import('../../js/shared/v2/clock.js');
    const {S2C, EVENT, PLAYTIME_KIND, SYS, KICK_REASON, CLOSE, ACTION, CAPS, PROTO_VERSION} = await import('../../js/shared/protocol.js');
    const {NET} = await import('../../js/shared/constants.js');
    const {GW} = await import('../src/game/gateway.js');
    const economy = JSON.parse(fs.readFileSync(new URL('../../content/v2/economy.json', import.meta.url), 'utf8'));
    const config = {...testConfig({INVITE_REQUIRED: 'false', TRANSPORT: 'ws'}), v2: {enabled: true}};
    const start = Date.parse(vnDay(Date.now()) + 'T23:00:00+07:00'), clock = fakeClock(start);
    summary.clock.startAtMs = start;
    summary.clock.wallStartMs = Date.now();
    summary.clock.deadlines = {jwtAccessS: 900, ticketTtlS: NET.TICKET_TTL_S,
      wsHelloS: NET.HELLO_TIMEOUT_S, wsReadyMs: GW.READY_TIMEOUT_MS, resumeS: NET.RESUME_S,
      kickGraceMs: config.safety.kickGraceMs};
    summary.policies = {u18: {...economy.u18}, minorDailyS: config.safety.minorDailyS,
      kickGraceMs: config.safety.kickGraceMs, playtimeEnforce: config.safety.playtimeEnforce,
      dailyCap: dailyCap(economy, 96 * 3600000)};
    must(config.safety.minorDailyS === 3600 && config.safety.kickGraceMs === 3000 &&
      config.safety.playtimeEnforce && economy.u18.firstMinutes === 30 && economy.u18.xpBonus === 0.5 &&
      economy.u18.dailyLimitMinutes === 60, 'policy_defaults');
    summary.identity.configHash = sha(JSON.stringify(configProjection(publicConfig(config))));
    const lifetime = {register(a) {
      a.onStop(async () => {
        if (!capture) return;
        try {
          finalResult = await capture.close({aborted: summary.aborted, serverErrors: summary.serverErrors,
            httpRequests: summary.http.requests, measurementMs: performance.now() - begin});
          summary.cleanup.captureClosed = true;
        } catch (error) { finalFailure = error; throw error; }
      });
    }};
    local = await bootTestServer({}, {config, log, features: [
      ['nx112_clock', {register(a) { a.nowMs = clock; }}], ['nx112_capture', lifetime], ...FEATURES,
    ]});
    app = local.app;
    const coordinator = await whenI1Ready(app), composition = await coordinator.jobs();
    for (const row of I1_FEATURES) for (const name of row.provides) must(app.has(name), 'feature_missing');
    summary.features = {allProvidesPresent: true, inventory: I1_FEATURES.map(row => ({name: row.name, provides: [...row.provides]}))};
    const sessions = app.get('sessions'), playtime = app.get('playtime');
    const opening = createQuest3Store(app.db), createdAt = start - 96 * 3600000;
    for (const row of summary.cohorts) {
      const auth = await guest(local, row.cohort === 'minor' ? 'NguoiTre' : 'NguoiLon', {ageBand: row.ageBand});
      await app.db.query('UPDATE accounts SET created_at=$2 WHERE id=$1', [auth.account.id, new Date(createdAt)]);
      await opening.grantStartMoney(auth.account.id);
      const fixture = await app.db.one(`SELECT
        (SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1) AS balance,
        (SELECT origin FROM v2_account WHERE account_id=$1) AS origin`, [auth.account.id]);
      must(Number(fixture.balance) === 150000 && fixture.origin === null, 'fixture_context');
      const player = await connectPlayer(local, 'Cohort', {auth});
      const a = {...row, auth, id: auth.account.id, c: player.c, expectedMs: 0,
        lastStateReal: null, lastActionReal: -Infinity, lastPingReal: -Infinity, reqId: 1};
      actors.push(a); allClients.push(a.c);
      await until(() => sessions.get(a.id)?.state === 'active', 'ready_timeout');
      must(sessions.get(a.id).ageBand === a.ageBand, 'authenticated_age');
      a.playtimeEvents = []; a.systemEvents = [];
      const {decodeS2C} = await import('../../js/shared/codec.js');
      a.c.ws.on('message', bytes => {
        const message = decodeS2C(bytes);
        if (message.op === S2C.EVENT && message.type === EVENT.PLAYTIME) {
          if (a.playtimeEvents.length < 16) a.playtimeEvents.push({kind: message.args[0], usedMin: message.args[1], limitMin: message.args[2]});
        }
        if (message.op === S2C.SYSTEM && [SYS.KICK, SYS.AUTH_FAILED].includes(message.code) && a.systemEvents.length < 8)
          a.systemEvents.push({code: message.code, arg: message.arg});
      });
      a.c.ws.on('close', code => {
        if (!stopping && !(a.cohort === 'minor' && expectedKick && code === CLOSE.KICKED &&
            a.systemEvents.some(message => message.code === SYS.KICK && message.arg === KICK_REASON.PLAYTIME)))
          summary.transport.unexpectedCloses++;
      });
    }
    const [minor, adult] = actors;
    check();
    capture = await createV2BotCapture({enabled: true, db: app.db, out: o.out,
      run: {runId: o.runId, seed: o.seed, baseHash: summary.identity.baseHash,
        sourceHash: summary.identity.sourceHash, configHash: summary.identity.configHash},
      actors: actors.map(a => ({accountId: a.id, cohort: a.cohort, u18: a.cohort === 'minor'})),
      jobGroups: {nghe_si: 'service'}, maxReceipts: LIMITS.receipts,
      detail: {mode: 'u18_twin', actors: 2, v2: 1, scenarioSeed: o.seed, serverSeedsControlled: false,
        solver: 'nx112_musician', captureEnabled: true}});
    for (const row of I1_FEATURES) await capture.recordFeature(row.name, [...row.provides]);
    summary.fixture = {openingBalance: 150000, setupBeforeCapture: true, accountAgeHours: 96,
      origin: null, groupSize: 1, rank: 'hoc_viec', ledgerClock: 'database_wall'};

    async function heartbeat() {
      check();
      const live = actors.filter(a => !a.c.closed);
      const wait = Math.max(0, ...live.map(a => a.lastStateReal === null ? 0 : 50 - (performance.now() - a.lastStateReal)));
      if (wait > 0) await sleep(Math.ceil(wait));
      check();
      for (const a of live) {
        const s = sessions.get(a.id);
        must(s?.state === 'active' && s.conn, 'inactive_client');
        const at = performance.now();
        if (a.lastStateReal !== null) {
          const spacing = at - a.lastStateReal;
          must(spacing >= 45, 'state_spacing');
          summary.transport.minStateSpacingMs = Math.min(summary.transport.minStateSpacingMs ?? Infinity, spacing);
        }
        a.c.state({x: s.entity.x, z: s.entity.z, y: s.entity.y, yaw: s.entity.yaw, corrEpoch: s.corrEpoch});
        a.lastStateReal = at; summary.transport.stateSamples++;
        if (at - a.lastActionReal >= 260) {
          const req = a.reqId++ & 65535;
          a.c.action(req, ACTION.CAPS, 0, CAPS.SOCIAL1 | CAPS.V2);
          await a.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === req);
          a.lastActionReal = at;
        }
        if (at - a.lastPingReal >= 650) { a.c.ping(Math.floor(at) >>> 0); a.lastPingReal = at; }
        // Client's diagnostic history/backlog otherwise grows with real snapshots.
        a.c.q = a.c.q.filter(m => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME ||
          m.op === S2C.SYSTEM && [SYS.KICK, SYS.AUTH_FAILED].includes(m.code));
        a.c.all.length = 0;
      }
    }

    async function used() {
      const values = {};
      for (const a of actors) values[a.cohort] = await playtime.usedTodayS(a.id);
      return values;
    }
    async function verifyUsed() {
      const actual = await used(), expected = Object.fromEntries(actors.map(a => [a.cohort, Math.floor(a.expectedMs / 1000)]));
      summary.clock.lastCheck = {atMs: clock(), usedTodayS: actual, expectedUsedTodayS: expected};
      summary.clock.perStepChecks += actors.length;
      must(actual.minor === expected.minor && actual.adult === expected.adult, 'used_today');
      return {actual, expected};
    }
    async function boundary(name) {
      must(summary.boundaries.length < LIMITS.boundaries, 'boundary_limit');
      const {actual, expected} = await verifyUsed();
      await sessions.flush();
      const durable = {};
      for (const a of actors) {
        const row = await app.db.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2::date', [a.id, vnDay(clock())]);
        durable[a.cohort] = Number(row?.seconds ?? 0);
      }
      must(durable.minor === expected.minor && durable.adult === expected.adult, 'persisted_playtime');
      summary.boundaries.push({name, atMs: clock(), vnDay: vnDay(clock()), usedTodayS: actual,
        expectedUsedTodayS: expected, persistedTodayS: durable, minorConnected: !minor.c.closed, adultConnected: !adult.c.closed});
    }
    function controlsThrough(next) {
      // No await while visiting virtual control instants: the session services
      // settle the enclosing <=5s attached interval once, at its end.
      const due = [];
      for (const r of running) {
        while (r.index < r.plan.length && r.acceptedAt + r.plan[r.index].at <= next) {
          due.push({r, intent: r.plan[r.index++]});
        }
      }
      due.sort((a, b) => a.r.acceptedAt + a.intent.at - b.r.acceptedAt - b.intent.at);
      for (const {r, intent} of due) {
        const at = r.acceptedAt + intent.at;
        must(at >= clock(), 'control_order');
        clock.set(at);
        const atMs = clock() - r.acceptedAt;
        r.events.push({atMs, reactionMs: atMs - intent.cue, kind: intent.kind, payload: {...intent.payload}});
      }
      clock.set(next);
    }
    async function advanceTo(target) {
      must(Number.isSafeInteger(target) && target >= clock(), 'clock_order');
      const from = clock(), initialSteps = summary.clock.steps;
      while (clock() < target) {
        await heartbeat();
        const before = clock(), next = Math.min(target, before + 5000), delta = next - before;
        controlsThrough(next);
        for (const a of actors) {
          if (vnDay(before) !== vnDay(next)) a.expectedMs = next - Date.parse(vnDay(next) + 'T00:00:00+07:00');
          else if (sessions.get(a.id)?.state === 'active') a.expectedMs += delta;
        }
        sessions.sweep();
        await playtime.tick();
        summary.clock.steps++;
        summary.clock.maxStepMs = Math.max(summary.clock.maxStepMs, delta);
        must(summary.clock.steps <= LIMITS.steps, 'step_limit');
        await verifyUsed();
      }
      summary.clock.schedule.push({phase, fromMs: from, toMs: target, steps: summary.clock.steps - initialSteps, mode: 'attached_intervals'});
    }

    async function request(a, route, body, {action, expected = 200, refusal = null} = {}) {
      check();
      must(summary.http.requests < LIMITS.requests, 'request_limit');
      const headers = {authorization: 'Bearer ' + a.auth.accessToken};
      const response = body === null ? await getJson(local.game + route, {headers}) : await post(local, route, body, headers);
      summary.http.requests++;
      await capture.recordAction(a.id, {action, job: route.includes('jobs4') ? 'nghe_si' : undefined,
        status: response.status, expectedRefusal: expected !== 200,
        refusal: response.body?.error ?? null, replay: response.body?.replay,
        valid: response.body?.valid, flags: response.body?.flags});
      must(response.status === expected, 'http_' + action);
      if (refusal) must(response.body?.error === refusal, 'refusal_' + action);
      return response.body;
    }
    async function acceptPair(label) {
      phase = label;
      const pair = [];
      for (const a of actors) {
        await heartbeat();
        const catalog = await request(a, '/v1/jobs4', null, {action: 'catalog'});
        const offer = catalog.jobs.find(row => row.jobId === 'nghe_si');
        must(offer?.available && offer.rank === 'hoc_viec' && offer.groupId === null, 'musician_offer');
        const accepted = await request(a, '/v1/jobs4/accept', {taskId: offer.taskId, reqId: a.reqId++}, {action: 'accept'});
        const stored = await app.db.one('SELECT seed,task,played_minutes_start,modifiers FROM v2_jobs4_task WHERE task_id=$1', [offer.taskId]);
        must(Number(stored.seed) === offer.seed && sha(canonical(stored.task)) === sha(canonical(offer.task)), 'issued_task');
        const weather = composition.weatherOf(clock());
        must(typeof weather.kind === 'string', 'weather_unbound');
        const h = await history(app.db, a.id, 'nghe_si', clock());
        const r = {a, phase: label, offer, acceptedAt: accepted.acceptedAt, plan: musicianPlan(offer.task), index: 0, events: [],
          playedStart: Number(stored.played_minutes_start), modifiers: stored.modifiers, h,
          gameHour: gameTime(clock()).hour + gameTime(clock()).minute / 60,
          weatherKind: weather.kind ?? weather.key, weather: {...weather}};
        running.push(r); pair.push(r);
      }
      must(pair[0].acceptedAt === pair[1].acceptedAt && pair[0].offer.minDurationS === pair[1].offer.minDurationS, 'matched_duration');
      must(JSON.stringify(pair[0].h) === JSON.stringify(pair[1].h) && JSON.stringify(pair[0].modifiers) === JSON.stringify(pair[1].modifiers), 'matched_context');
      return pair;
    }
    function intervalsFor(r, minutes) {
      if (r.a === adult) return [{minutes, u18Minute: null}];
      const end = r.acceptedAt + minutes * 60000, intervals = [];
      for (let cursor = r.acceptedAt; cursor < end;) {
        const midnight = Date.parse(vnDay(cursor) + 'T00:00:00+07:00') + 86400000;
        const next = Math.min(end, midnight);
        intervals.push({minutes: (next - cursor) / 60000, u18Minute: cursor === r.acceptedAt ? r.playedStart : 0});
        cursor = next;
      }
      return intervals;
    }
    async function finish(r) {
      await heartbeat();
      must(r.index === r.plan.length, 'incomplete_plan');
      const scored = musicianPlugin.score(r.events, r.offer.task);
      must(scored.valid && scored.flags.length === 0, 'musician_score');
      const body = {taskId: r.offer.taskId, reqId: r.a.reqId++, events: r.events};
      // payTask reads history at settlement, which can be a different VN day
      // from acceptance. Keep both observations rather than relabeling the old one.
      const finishedAtMs = clock(), settlementHistory = await history(app.db, r.a.id, 'nghe_si', finishedAtMs);
      const result = await request(r.a, '/v1/jobs4/finish', body, {action: 'finish'});
      must(result.valid && !result.replay && result.quality === scored.quality && result.flags.length === 0, 'job_valid');
      const durationS = (finishedAtMs - r.acceptedAt) / 1000, intervals = intervalsFor(r, result.verifiedMinutes);
      const expectedXp = Math.floor(intervals.reduce((n, i) => n + jobXp(economy, {
        minutes: i.minutes, quality: result.quality, u18Minute: i.u18Minute}), 0));
      const expectedMoney = shiftPay(economy, {rank: r.offer.rank, seconds: result.verifiedMinutes * 60,
        quality: result.quality, modifiers: r.modifiers, ...settlementHistory, dailyCap: summary.policies.dailyCap});
      const active = r.a === minor && intervals.some(i => i.minutes > 0 && u18Boost(economy, {playedMinutesToday: i.u18Minute}).active);
      must(result.jobXp === expectedXp && result.money === expectedMoney && result.money > 0, 'settlement');
      must(result.u18Active === active && result.talentXpMul === talentXpMul(economy, {u18Active: active}) && result.talentXpMul <= 2, 'talent_bonus');
      const persisted = await app.db.one('SELECT status,wage,job_xp,u18_active,played_minutes_start,active_seconds FROM v2_jobs4_task WHERE task_id=$1', [r.offer.taskId]);
      must(persisted.status === 'done' && Number(persisted.wage) === result.money && Number(persisted.job_xp) === result.jobXp &&
        persisted.u18_active === result.u18Active && Number(persisted.played_minutes_start) === r.playedStart, 'persisted_job');
      const beforeReplay = await funds(r.a);
      const replay = await request(r.a, '/v1/jobs4/finish', body, {action: 'finish_replay'});
      must(replay.replay && canonical({...replay, replay: false}) === canonical(result), 'replay_result');
      must(canonical(await funds(r.a)) === canonical(beforeReplay), 'replay_funds');
      const receipt = await app.db.one('SELECT count(*)::int AS rows FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2',
        [r.a.id, 'job4:' + r.offer.taskId]);
      must(receipt.rows === 1, 'replay_receipt');
      summary.http.successfulReplays++;
      must(summary.shifts.length < LIMITS.shifts, 'shift_limit');
      summary.shifts.push({phase: r.phase, cohort: r.a.cohort, seed: r.offer.seed,
        taskHash: sha(canonical(r.offer.task)), taskHashScheme: 'sorted_json_v1', eventsHash: sha(JSON.stringify(r.events)), events: r.events,
        rank: r.offer.rank, quality: result.quality, valid: result.valid, flags: result.flags,
        acceptedAtMs: r.acceptedAt, finishedAtMs, historyAtMs: finishedAtMs, acceptanceHistory: {...r.h}, durationS, intervals,
        playedMinutesStart: r.playedStart, jobXp: result.jobXp, expectedJobXp: expectedXp,
        money: result.money, expectedMoney, talentXpMul: result.talentXpMul, u18Active: result.u18Active,
        dailyCap: result.dailyCap, ...settlementHistory, modifiers: r.modifiers, gameHour: r.gameHour,
        weatherKind: r.weatherKind, weather: r.weather, groupSize: 1, origin: null});
      running.splice(running.indexOf(r), 1);
      await capture.scan();
      return result;
    }
    async function finishPair(pair) {
      const results = [];
      for (const r of pair) results.push(await finish(r));
      must(results[0].money === results[1].money && results[0].quality === results[1].quality, 'twin_money');
      const [minorShift, adultShift] = summary.shifts.slice(-2);
      must(minorShift.historyAtMs === adultShift.historyAtMs && minorShift.earnedToday === adultShift.earnedToday &&
        minorShift.minutesWorkedToday === adultShift.minutesWorkedToday, 'matched_settlement_history');
    }

    await boundary('start');
    let pair = await acceptPair('before_boost');
    await request(minor, '/v1/jobs4/finish', {taskId: pair[0].offer.taskId, reqId: minor.reqId++, events: []},
      {action: 'early_finish', expected: 403, refusal: 'not_eligible'});
    summary.http.controls.earlyFinish = 403;
    await request(minor, '/v1/jobs4/finish', {taskId: pair[0].offer.taskId, reqId: minor.reqId++, events: [], quality: 1.25},
      {action: 'score_claim', expected: 400, refusal: 'bad_request'});
    summary.http.controls.scoreClaim = 400;
    await request(minor, '/v1/jobs4/finish', {taskId: pair[1].offer.taskId, reqId: minor.reqId++, events: []},
      {action: 'foreign_finish', expected: 403, refusal: 'not_eligible'});
    summary.http.controls.foreignFinish = 403;
    const unauthorized = await getJson(local.game + '/v1/jobs4');
    summary.http.requests++; summary.http.controls.unauthenticated = unauthorized.status;
    must(unauthorized.status === 401, 'unauthenticated');
    await capture.recordAction(minor.id, {action: 'unauthenticated', job: 'nghe_si', status: 401, expectedRefusal: true, refusal: 'unauthorized'});
    await advanceTo(pair[0].acceptedAt + pair[0].offer.minDurationS * 1000);
    await finishPair(pair); await boundary('before_boost_end');

    phase = 'to_boost'; await advanceTo(start + 27 * 60000);
    pair = await acceptPair('cross_boost');
    await advanceTo(start + 30 * 60000 - 1000); await boundary('boost_just_before');
    await advanceTo(start + 30 * 60000); await boundary('boost_exact');
    await advanceTo(start + 30 * 60000 + 1000); await boundary('boost_just_after');
    await advanceTo(pair[0].acceptedAt + pair[0].offer.minDurationS * 1000); await finishPair(pair); await boundary('cross_boost_end');
    pair = await acceptPair('after_boost');
    await advanceTo(pair[0].acceptedAt + pair[0].offer.minDurationS * 1000); await finishPair(pair); await boundary('after_boost_end');

    phase = 'to_midnight'; await advanceTo(start + 58 * 60000);
    pair = await acceptPair('vn_midnight');
    const midnight = start + 60 * 60000;
    await advanceTo(midnight - 1000); await boundary('midnight_before');
    await advanceTo(midnight); await boundary('midnight_exact');
    await advanceTo(midnight + 1000); await boundary('midnight_after');
    await advanceTo(pair[0].acceptedAt + pair[0].offer.minDurationS * 1000); await finishPair(pair); await boundary('midnight_shift_end');

    phase = 'to_limit'; await advanceTo(midnight + 56 * 60000);
    pair = await acceptPair('limit_cross');
    const limitAt = midnight + 60 * 60000;
    await advanceTo(limitAt - 1000); await boundary('limit_just_before');
    must(!minor.c.closed && !adult.c.closed && !minor.playtimeEvents.some(m => m.kind === PLAYTIME_KIND.OVER), 'premature_over');
    expectedKick = true;
    const overStart = performance.now();
    await advanceTo(limitAt); await boundary('limit_exact');
    const over = await minor.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.PLAYTIME && m.args[0] === PLAYTIME_KIND.OVER);
    must(over.args[1] === 60 && over.args[2] === 60 && !minor.c.closed && !adult.c.closed, 'over_event');
    const limitRow = pair[0];
    async function funds(a) {
      const row = await app.db.one(`SELECT
        (SELECT count(*)::int FROM wallet_ledger WHERE account_id=$1) AS receipts,
        (SELECT COALESCE(sum(amount),0)::bigint FROM wallet_ledger WHERE account_id=$1) AS money,
        (SELECT COALESCE(sum(xp),0)::bigint FROM v2_job_xp WHERE account_id=$1) AS xp`, [a.id]);
      return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)]));
    }
    summary.limit = {overKind: over.args[0], overUsedMinutes: over.args[1], beforeRefusal: await funds(minor)};
    await advanceTo(pair[0].acceptedAt + pair[0].offer.minDurationS * 1000); await boundary('limit_after');
    const refusedBody = {taskId: limitRow.offer.taskId, reqId: minor.reqId++, events: limitRow.events};
    const refused = await request(minor, '/v1/jobs4/finish', refusedBody,
      {action: 'limit_finish', expected: 403, refusal: 'not_eligible'});
    const refusedReplay = await request(minor, '/v1/jobs4/finish', refusedBody,
      {action: 'limit_replay', expected: 403, refusal: 'not_eligible'});
    Object.assign(summary.limit, {finishStatus: 403, finishError: refused.error, replayStatus: 403,
      replayError: refusedReplay.error, afterRefusal: await funds(minor)});
    must(JSON.stringify(summary.limit.beforeRefusal) === JSON.stringify(summary.limit.afterRefusal), 'refused_funds');
    const refusedReceipt = await app.db.one(`SELECT count(*)::int AS rows,COALESCE(sum(amount),0)::int AS money
      FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2`, [minor.id, 'job4:' + limitRow.offer.taskId]);
    const refusedTask = await app.db.one('SELECT status,COALESCE(job_xp,0) AS xp FROM v2_jobs4_task WHERE task_id=$1', [limitRow.offer.taskId]);
    summary.limit.blockedTaskStatus = refusedTask.status;
    summary.limit.refusedReceipt = {rows: refusedReceipt.rows, money: refusedReceipt.money, xp: Number(refusedTask.xp)};
    must(refusedTask.status === 'accepted' && refusedReceipt.rows === 0 && Number(refusedTask.xp) === 0, 'refused_receipt');
    running.splice(running.indexOf(limitRow), 1);
    const adultPaid = await finish(pair[1]);
    summary.limit.adultFinishMoney = adultPaid.money;
    must(!minor.c.closed, 'early_grace_kick');
    await advanceTo(limitAt + 3000);
    // app clocks do not drive setTimeout. Observe the unmodified 3000ms REAL grace.
    await sleep(Math.max(0, 3050 - (performance.now() - overStart)));
    const kick = await minor.c.wait(m => m.op === S2C.SYSTEM && m.code === SYS.KICK, 8000);
    await until(() => minor.c.closed !== null, 'kick_close');
    Object.assign(summary.limit, {kickReason: kick.arg, closeCode: minor.c.closed.code,
      graceObservedMs: performance.now() - overStart, adultConnected: !adult.c.closed});
    must(kick.arg === KICK_REASON.PLAYTIME && minor.c.closed.code === CLOSE.KICKED && !adult.c.closed, 'playtime_kick');
    await boundary('grace_after');
    await request(adult, '/v1/jobs4', null, {action: 'adult_eligible'});
    summary.limit.adultEligible = !(await playtime.blocked(adult.id, '18+')).blocked;
    must(summary.limit.adultEligible, 'adult_eligibility');
    must(!adult.playtimeEvents.some(m => [PLAYTIME_KIND.WARN, PLAYTIME_KIND.OVER].includes(m.kind)) &&
      !adult.systemEvents.length, 'adult_playtime_events');
    summary.limit.events = {minor: [...minor.playtimeEvents], adult: [...adult.playtimeEvents]};
    await boundary('adult_past_limit');

    async function join(a, expected, action) {
      const body = await request(a, '/v1/join', {accessToken: a.auth.accessToken, proto: PROTO_VERSION, tier: 2},
        {action, expected, refusal: expected === 403 ? 'playtime_over' : null});
      return {status: expected, ...(expected === 403 ? {error: body.error, retryAfterS: body.retryAfterS, resetAt: body.resetAt} : {})};
    }
    summary.reset = {before: await join(minor, 403, 'join_refused')};
    const nextMidnight = midnight + 86400000;
    // Calendar positioning is NOT played-time evidence. The still-attached
    // adult gets only the session service's suspension cap, independently checked.
    phase = 'calendar_position'; await heartbeat();
    const gapFrom = clock(); clock.set(nextMidnight - 1);
    adult.expectedMs += 5000;
    sessions.sweep(); await playtime.tick(); await verifyUsed();
    summary.clock.schedule.push({phase, fromMs: gapFrom, toMs: clock(), mode: 'calendar_only',
      playedCreditS: {minor: 0, adult: 5}, claimedAsPlayed: false});
    await boundary('join_last_refusal');
    summary.reset.lastBefore = await join(minor, 403, 'join_last_refusal');
    must(summary.reset.lastBefore.retryAfterS === 1, 'join_deadline');
    phase = 'join_midnight'; await advanceTo(nextMidnight); await boundary('join_midnight');
    summary.reset.atMidnight = await join(minor, 200, 'join_reset');
    const rejoined = await connectPlayer(local, 'Cohort', {auth: minor.auth});
    minor.c = rejoined.c; allClients.push(minor.c); minor.lastStateReal = null;
    minor.c.ws.on('close', () => { if (!stopping) summary.transport.unexpectedCloses++; });
    minor.lastActionReal = -Infinity; minor.lastPingReal = -Infinity;
    await until(() => sessions.get(minor.id)?.state === 'active', 'rejoin_ready');
    expectedKick = false;
    summary.reset.usedAfterReconnect = await playtime.usedTodayS(minor.id);
    must(summary.reset.usedAfterReconnect === 0 && !adult.c.closed, 'reset_reconnect');
    await boundary('reset_rejoined');
    summary.talentCap = [0, 75, 150].map(groupBonusPct => ({groupBonusPct,
      multiplier: talentXpMul(economy, {groupBonusPct, u18Active: true})}));
    must(summary.talentCap.every(row => row.multiplier <= 2), 'talent_cap');
    await capture.scan();
    check();
    summary.status = 'GO';
    summary.clock.wallEndMs = Date.now();
    summary.clock.endAtMs = clock();
    // Capture rows are checked after the final stop scan as well.
    summary.logs = {schemaVersion: V2_BOT_LOG_SCHEMA.version};
    summary.identity.harnessHash = sha(fs.readFileSync(new URL('./v2_scenarios.mjs', import.meta.url)));
    summary.stopOrder = ['producers', 'capture', 'database'];
  } catch (error) {
    failure = error;
    summary.status = 'NO-GO';
    summary.aborted = safeCode(error) === 'nx112_aborted';
    summary.failure = safeCode(error); summary.failurePhase = phase;
  } finally {
    phase = 'stop';
    stopping = true;
    // Stop the normal producers first. The first registered stop-hook owner
    // closes capture last, while the DB is still alive. main swallows hook errors.
    if (app) {
      for (const a of actors) {
        // A normal server retains limbo objects for reconnect. This controller
        // owns these accounts and ends them explicitly before its final drain.
        try {
          await a.c.close();
          const s = app.get('sessions').get(a.id);
          if (s) app.get('sessions').end(s, 'nx112_stop');
        } catch (error) { failure ??= error; }
      }
      try { await app.stop('nx112_complete'); } catch (error) { failure ??= error; }
      for (const c of allClients) {
        try { await c.terminate(); } catch (error) { failure ??= error; }
        for (const waiter of c.waiters) clearTimeout(waiter.t);
        c.waiters.length = 0; c.q.length = 0; c.all.length = 0;
      }
      summary.cleanup.timersAfterStop = app.timers.count;
      summary.cleanup.sessionsAfterStop = app.get('sessions').load();
      summary.cleanup.pendingAfterStop = app.get('gateway').stats().pending;
      summary.cleanup.resumeTokensAfterStop = app.get('resume').size;
      summary.cleanup.v2SubscribersAfterStop = app.get('v2bus').size();
      summary.cleanup.clientsClosed = actors.filter(a => a.c.closed !== null).length;
      summary.cleanup.portsClosed = await portClosed(app.ports.game) && await portClosed(app.ports.admin);
      if (finalFailure) {
        // Never lose i1g_reconciliation (or a writer failure) inside app.stop.
        failure = finalFailure; summary.captureFailure = safeCode(finalFailure);
      }
      if (!failure && (summary.serverErrors || app.timers.count || app.get('sessions').load() ||
          summary.cleanup.pendingAfterStop || summary.cleanup.resumeTokensAfterStop || summary.cleanup.v2SubscribersAfterStop ||
          !summary.cleanup.portsClosed || !finalResult?.reconciliation?.ok))
        failure = Error('nx112_cleanup');
    }
    if (fs.existsSync(o.out)) {
      try {
        const stat = fs.statSync(o.out);
        must(stat.size <= LIMITS.captureBytes, 'capture_bytes');
        const {parseV2BotLine, V2_BOT_LOG_SCHEMA} = captureApi ?? await import('./v2_scenarios.mjs');
        const lines = fs.readFileSync(o.out, 'utf8').trimEnd().split('\n').filter(Boolean);
        must(lines.length <= LIMITS.captureRows, 'capture_rows');
        const rows = lines.map(parseV2BotLine);
        must(rows.every((row, i) => row.sequence === i), 'capture_sequence');
        summary.logs = {schemaVersion: V2_BOT_LOG_SCHEMA.version, rows: rows.length, bytes: stat.size,
          sha256: sha(fs.readFileSync(o.out)), allParsed: true};
        summary.reconciliations = rows.filter(row => row.kind === 'reconciliation').map(row => ({cohort: row.cohort, ...row.detail}));
        const receipts = rows.filter(row => ['wallet', 'passive'].includes(row.kind));
        must(new Set(receipts.map(row => row.receipt)).size === receipts.length, 'duplicate_receipt');
        for (const reconciliation of rows.filter(row => row.kind === 'reconciliation')) {
          const wallet = rows.filter(row => row.kind === 'wallet' && row.actor === reconciliation.actor);
          must(wallet.length === reconciliation.detail.walletRows &&
            wallet.reduce((n, row) => n + row.net, 0) === Number(reconciliation.detail.walletNet), 'actor_reconciliation');
        }
        if (!failure) must(summary.reconciliations.length === 2 && summary.reconciliations.every(row => row.ok) &&
          rows.at(-1)?.kind === 'stop' && rows.at(-1).detail.reconciliationOk, 'reconciliation');
      } catch (error) { failure ??= error; }
    }
    if (failure) {
      summary.status = 'NO-GO'; summary.failure = safeCode(failure);
    }
    summary.measurementMs = performance.now() - begin;
    try { writeSummary(summaryPath, summary); } catch (error) { failure ??= error; }
    running.length = 0;
    for (const a of actors) { a.auth = null; a.id = null; }
  }
  if (failure) throw Error(safeCode(failure));
  return summary;
}

function cliOptions(argv) {
  const options = {}, names = {seed: 'seed', 'run-id': 'runId', out: 'out'};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i]?.slice(2), key = names[name];
    if (!argv[i]?.startsWith('--') || !key || Object.hasOwn(options, key) ||
        !argv[i + 1] || argv[i + 1].startsWith('--')) fail('argument');
    options[key] = argv[++i];
  }
  if (Object.keys(options).length !== 3) fail('argument');
  options.seed = Number(options.seed);
  return options;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const controller = new AbortController(), abort = () => controller.abort();
  process.once('SIGINT', abort); process.once('SIGTERM', abort);
  try {
    const summary = await runU18Cohort({...cliOptions(process.argv.slice(2)), signal: controller.signal});
    process.stdout.write(JSON.stringify({ok: true, runId: summary.runId, status: summary.status,
      rows: summary.logs.rows, serverErrors: summary.serverErrors}) + '\n');
  } catch (error) {
    process.stderr.write(JSON.stringify({ok: false, error: safeCode(error)}) + '\n'); process.exitCode = 1;
  } finally { process.off('SIGINT', abort); process.off('SIGTERM', abort); }
}
