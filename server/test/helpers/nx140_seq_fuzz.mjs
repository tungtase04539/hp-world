// NX140: bounded protocol-order experiments over real loopback HTTP and /play.
// This module is also its child entry; importing it never starts a server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as nextTurn, setTimeout as delay } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import {
  Writer, encode, decodeC2S, decodeS2C,
} from '../../../js/shared/codec.js';
import {
  C2S, S2C, OP_NAMES, PROTO_VERSION, CLOSE, SYS, AUTH_REASON,
  ACTION, ACTION_RESULT, CAPS, EVENT, CHANNEL, CHAT_CODE, REPORT_CODE, REPORT_REASON,
} from '../../../js/shared/protocol.js';
import { RATE, NET, MODE } from '../../../js/shared/constants.js';
import { QUICK_PHRASES } from '../../../js/shared/quickchat.js';

const MiB = 1024 * 1024;
const TRIGGER = 0x140fa17;
const CHILD_RUNTIME_ARGS = Object.freeze(['--expose-gc', '--max-old-space-size=128',
  '--max-semi-space-size=4', '--v8-pool-size=1', '--wasm-num-compilation-tasks=1', '--liftoff-only']);
const families = Object.freeze([
  'state-before-hello', 'ready-before-hello', 'hello-while-auth',
  'hello-after-welcome', 'hello-after-ready', 'ready-duplicates',
  'close-auth-reconnect', 'resume-replay', 'resume-flood',
  'state-flood', 'action-flood', 'ping-flood', 'chat-flood', 'report-flood', 'seeded-interleave',
]);
export const SEQUENCE_FUZZ_BOUNDS = Object.freeze({
  seed: 0x1405eed, families, casesPerBatch: families.length,
  warmupBatches: 1, repeatedBatches: 3, simultaneousClients: 4,
  floodFrames: 640, maxFramesPerCase: 1024, maxFrames: 20000,
  maxActions: 24000,
  payloadBytes: NET.MAX_C2S_BYTES, waitMs: 2500, caseMs: 8000,
  childMs: 120000, runMs: 170000, cleanupMs: 10000, minimizeAttempts: 6,
  childRssBytes: 1024 * MiB, retainedHeapBytes: 64 * MiB,
  childRuntimeArgs: CHILD_RUNTIME_ARGS,
});

function rng(seed) {
  let s = seed >>> 0;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2 ** 32; };
}

function planFor(seed) {
  const random = rng(seed || 1), order = [...families];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map(name => ({ name, nonce: Math.floor(random() * 0x10000000),
    phrase: Math.floor(random() * 12), readyCount: 12 + Math.floor(random() * 8) }));
}

function check(ok, code) {
  if (!ok) throw Object.assign(new Error(code), { nx140Code: code });
}

async function bounded(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error(label), { nx140Code: label })), ms);
    })]);
  } finally { clearTimeout(timer); }
}

async function until(predicate, label, ms = SEQUENCE_FUZZ_BOUNDS.waitMs) {
  const end = performance.now() + ms;
  while (!predicate()) {
    check(performance.now() < end, label);
    await delay(5);
  }
}

// Export only known markers/error categories, never arbitrary exception text,
// stacks, HTTP bodies, account identifiers, tickets or credential bytes.
const ENV_ERROR_CODES = new Set(['ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND', 'ERR_REQUIRE_ESM', 'ENOENT', 'EADDRINUSE', 'EACCES']);
function safeError(error) {
  const text = String(error?.message ?? error);
  return {
    kind: error?.name || 'Error',
    code: error?.nx140Code || 'unexpected-error',
    // allow-listed Node/OS error code so env faults (missing package) are distinguishable from protocol faults
    envCode: ENV_ERROR_CODES.has(error?.code) ? error.code : null,
    marker: ['NX140_INJECTED_THROW', 'NX140_INJECTED_REJECTION'].find(m => text.includes(m)) || null,
  };
}

async function launch(options, directory, deadline) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const child = spawn(process.execPath, [...CHILD_RUNTIME_ARGS, fileURLToPath(import.meta.url),
    '--nx140-child', JSON.stringify({ ...options, directory })], {
    env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true,
  });
  let result, checkpoint, stdoutBytes = 0, stderrBytes = 0, timedOut = false, spawnError;
  // Keep only lengths for arbitrary process output: even an unexpected dependency
  // diagnostic cannot put authentication material in the evidence.
  child.stdout.on('data', bytes => { stdoutBytes += bytes.length; });
  child.stderr.on('data', bytes => { stderrBytes += bytes.length; });
  child.on('message', message => {
    if (message?.type === 'result') result = message.result;
    if (message?.type === 'checkpoint') checkpoint = message.value;
  });
  child.on('error', error => { spawnError = safeError(error); });
  let killTimer;
  const timeout = setTimeout(() => {
    timedOut = true;
    child.kill('SIGTERM');
    killTimer = setTimeout(() => child.kill('SIGKILL'), 2000);
  }, Math.max(1, Math.min(SEQUENCE_FUZZ_BOUNDS.childMs, deadline - performance.now())));
  let exited;
  try {
    exited = await new Promise(resolve => child.once('close', (exitCode, signal) => resolve({ exitCode, signal })));
  } finally {
    clearTimeout(timeout); clearTimeout(killTimer);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }
  result ||= { ok: false, failure: { code: spawnError ? 'child-spawn' : 'child-no-result', checkpoint },
    faults: { handlerThrows: 0, unhandledRejections: 0, uncaughtExceptions: 0, markers: [] } };
  result.child = { ...exited, timedOut, stdoutBytes, stderrBytes, spawnError,
    runtime: { node: process.version, arch: process.arch, args: CHILD_RUNTIME_ARGS } };
  if (exited.exitCode !== 0 || exited.signal || timedOut || stderrBytes || spawnError) result.ok = false;
  return result;
}

/** Run one isolated child, optionally verify/minimize a failing sequence.
 * All destinations and policy/resource limits are fixed here, not caller URLs.
 * Returned evidence contains symbolic credentials; live credentials stay in child memory.
 */
export async function runGatewaySequenceFuzz(options = {}) {
  const seed = options.seed ?? SEQUENCE_FUZZ_BOUNDS.seed;
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'seed must be a uint32');
  assert.ok([undefined, 'throw', 'reject'].includes(options.inject), 'unsupported injection');
  const root = options.evidenceDir || process.env.NX140_EVIDENCE_DIR || tmpdir();
  const directory = await mkdtemp(path.join(root, 'nx140-'));
  const config = { seed, inject: options.inject };
  if (options.replay) {
    assert.ok(families.includes(options.replay.caseName) || options.replay.caseName === 'fault-probe', 'unsupported replay family');
    assert.ok(!options.replay.omit || (Array.isArray(options.replay.omit) && options.replay.omit.every(n => Number.isInteger(n) && n >= 0 && n < SEQUENCE_FUZZ_BOUNDS.maxActions)), 'invalid replay omissions');
    config.onlyCase = options.replay.caseName;
    config.probeOnly = options.replay.caseName === 'fault-probe';
    config.omit = options.replay.omit;
  }
  const deadline = performance.now() + SEQUENCE_FUZZ_BOUNDS.runMs;
  const result = await launch(config, directory, deadline);
  const attempts = [];
  if (!result.ok && (families.includes(result.failure?.caseName) || result.failure?.caseName === 'fault-probe')) {
    // Authentication and setup are retained. Reduce only transmitted frames, and
    // accept a deletion only when it reproduces the SAME failure category.
    const probe = result.failure.caseName === 'fault-probe';
    let omitted = [], candidates = result.failure.frames?.map(f => f.local) || [];
    const signature = r => JSON.stringify([r.failure?.code, r.faults?.markers]);
    const wanted = signature(result);
    let verified = false, minimal = false;
    if (probe) {
      const control = await launch({ ...config, probeOnly: true, omit: candidates }, directory, deadline);
      attempts.push({ omitted: candidates, ok: control.ok, failure: control.failure, child: control.child,
        faults: control.faults, canary: control.canary, memory: control.memory, cleanup: control.cleanup });
      verified = control.ok && candidates.length === 1;
      minimal = verified;
    } else {
      const replay = { ...config, onlyCase: result.failure.caseName, probeOnly: false };
      const confirmation = await launch(replay, directory, deadline);
      attempts.push({ omitted, sameFailure: signature(confirmation) === wanted, child: confirmation.child });
      verified = signature(confirmation) === wanted;
      if (verified) {
        for (let chunk = Math.max(1, Math.ceil(candidates.length / 2));
          chunk >= 1 && attempts.length < SEQUENCE_FUZZ_BOUNDS.minimizeAttempts && performance.now() + 5000 < deadline; chunk = Math.floor(chunk / 2)) {
          for (let i = 0; i < candidates.length && attempts.length < SEQUENCE_FUZZ_BOUNDS.minimizeAttempts && performance.now() + 5000 < deadline; i += chunk) {
            const remove = candidates.slice(i, i + chunk), trial = [...omitted, ...remove];
            const r = await launch({ ...replay, omit: trial }, directory, deadline);
            const sameFailure = signature(r) === wanted;
            attempts.push({ omitted: trial, sameFailure, child: r.child });
            if (sameFailure) { omitted = trial; candidates = candidates.filter(n => !remove.includes(n)); i -= chunk; }
          }
          if (chunk === 1) minimal = attempts.length < SEQUENCE_FUZZ_BOUNDS.minimizeAttempts;
        }
      }
    }
    result.minimizedReplay = {
      seed, caseName: result.failure.caseName, verified, oneMinimal: minimal,
      frames: result.failure.frames?.filter(f => !omitted.includes(f.local)),
      omitted, attempts, setup: 'fresh real HTTP guest/join and authenticated canary; symbolic credentials',
    };
  }
  result.evidenceDirectory = directory;
  await writeFile(path.join(directory, 'trace.json.gz'), gzipSync(JSON.stringify({ trace: result.trace, observations: result.observations })));
  await writeFile(path.join(directory, 'result.json'), JSON.stringify({ ...result,
    trace: 'trace.json.gz', observations: 'trace.json.gz' }, null, 2) + '\n');
  return result;
}

async function childRun(options) {
  const bounds = SEQUENCE_FUZZ_BOUNDS, plan = planFor(options.seed);
  const result = {
    ok: false, seed: options.seed, bounds, plan,
    planDigest: createHash('sha256').update(JSON.stringify(plan)).digest('hex'),
    frames: { generated: 0, decoded: 0, maxBytes: 0, bytes: 0, byOpcode: {} },
    faults: { handlerThrows: 0, unhandledRejections: 0, uncaughtExceptions: 0, loggerErrors: 0, markers: [], records: [] },
    cases: [], trace: [], observations: [], maxClients: 0,
    canary: { pongs: 0, actionAcks: 0, failures: 0, maxRttMs: 0, snapshots: 0 },
    memory: { gcPolicy: 'explicit GC after warmup and each cleaned batch', samples: [], cleaned: [], maxRssBytes: 0, osMaxRssBytes: 0 },
    cleanup: { dbClosed: false },
  };
  let server, app, current, canary, gate, background, canaryInFlight, canaryNext = 0;
  let clientNumber = 0, accountNumber = 0, received = 0;
  const clients = new Set(), connections = new Map(), accountAliases = new Map();
  const pendingDb = new Set(), pendingMessages = new Set();
  const started = performance.now();
  const reportFault = (kind, error) => {
    result.faults[kind]++;
    const safe = safeError(error);
    if (safe.marker && !result.faults.markers.includes(safe.marker)) result.faults.markers.push(safe.marker);
    result.faults.records.push({ event: kind, ...safe });
  };
  const onRejection = error => reportFault('unhandledRejections', error);
  const onException = error => reportFault('uncaughtExceptions', error);
  process.on('unhandledRejection', onRejection);
  process.on('uncaughtException', onException);
  const step = (action, fields = {}) => {
    const backgroundAction = canary && fields.client === canary.name;
    const entry = { index: result.trace.length, caseName: current?.name || 'setup',
      batch: current?.batch ?? -1, local: current && !backgroundAction ? current.next++ : -1, action, ...fields };
    result.trace.push(entry);
    check(result.trace.length <= bounds.maxActions, 'action-budget');
    return entry;
  };
  const counter = name => app.metrics.get(name)?.get() || 0;
  const policies = () => ({ invalid: counter('ws_play_decode_errors_total'), rate: counter('rate_dropped_total'),
    rateKicks: app.metrics.get('kicks_total')?.get({ reason: 'rate' }) || 0,
    joins: counter('session_join_total'), ...app.get('gateway').stats() });
  const live = () => [...clients].filter(c => !c.closed).length;
  const invariant = () => {
    const S = app.get('sessions'), seen = new Set();
    for (const s of S.byAccount.values()) {
      check(!seen.has(s.accountId), 'unique-session-per-account'); seen.add(s.accountId);
      check([...S.world.byNetId.values()].filter(e => e.accountId === s.accountId).length === 1, 'unique-avatar-per-account');
      if (s.state === 'active') check(s.conn && s.conn.data.session === s && !s.conn.closed, 'active-session-owns-connection');
    }
    for (const conn of connections.values()) {
      const s = conn.data?.session;
      if (s && !conn.closed) check(S.get(s.accountId) === s && s.conn === conn, 'no-concurrent-session-attachments');
    }
    check(live() <= bounds.simultaneousClients && app.ws.connections <= bounds.simultaneousClients, 'client-ceiling');
    result.maxClients = Math.max(result.maxClients, live(), app.ws.connections);
  };
  const sample = (label, gc = false) => {
    if (gc) { check(typeof global.gc === 'function', 'explicit-gc-unavailable'); global.gc(); }
    const memory = process.memoryUsage(), S = app.get('sessions');
    const row = { label, elapsedMs: Math.round(performance.now() - started), rss: memory.rss, heapUsed: memory.heapUsed,
      external: memory.external, arrayBuffers: memory.arrayBuffers,
      osMaxRssKiB: process.resourceUsage().maxRSS,
      connections: app.ws.connections, sessions: S.load(), active: S.count(), avatars: S.world.byNetId.size,
      timers: app.timers.count, pendingAuth: app.get('gateway').stats().pending,
      resources: process.getActiveResourcesInfo().reduce((out, type) => { out[type] = (out[type] || 0) + 1; return out; }, {}) };
    result.memory.samples.push(row);
    result.memory.maxRssBytes = Math.max(result.memory.maxRssBytes, row.rss);
    result.memory.osMaxRssBytes = Math.max(result.memory.osMaxRssBytes, row.osMaxRssKiB * 1024);
    // Preserve a baseline breach while completing protocol diagnostics. It is
    // still a failure at the end; the engineering cap is never raised to pass.
    if (row.rss > bounds.childRssBytes || row.osMaxRssKiB * 1024 > bounds.childRssBytes) {
      (result.memory.capBreaches ||= []).push({ label, rss: row.rss, osMaxRssBytes: row.osMaxRssKiB * 1024 });
    }
    return row;
  };

  class Peer {
    constructor(ws, name) {
      this.ws = ws; this.name = name; this.closed = null; this.queue = []; this.waiters = new Set(); this.sent = 0;
      clients.add(this);
      ws.on('message', bytes => {
        const m = decodeS2C(bytes);
        if (m.err) { this.decodeError = true; return; }
        if (this === canary && m.op === S2C.SNAPSHOT) result.canary.snapshots++;
        // WELCOME credential bytes live only in this in-memory queue.
        this.queue.push(m);
        check(this.queue.length < 4096, 'peer-backlog-ceiling');
        for (const waiter of [...this.waiters]) waiter();
      });
      ws.on('close', (code) => {
        this.closed = { code };
        step('closed', { client: name, code });
        for (const waiter of [...this.waiters]) waiter();
      });
      ws.on('error', () => { this.socketErrors = (this.socketErrors || 0) + 1; });
    }
    async wait(predicate, label) {
      let wake;
      const changed = new Promise(resolve => { wake = resolve; });
      const scan = () => {
        const i = this.queue.findIndex(predicate);
        if (i >= 0 || this.closed) wake();
      };
      this.waiters.add(scan);
      try {
        scan();
        await bounded(changed, bounds.waitMs, label);
        const i = this.queue.findIndex(predicate);
        check(i >= 0, label + '-closed');
        return this.queue.splice(i, 1)[0];
      } finally { this.waiters.delete(scan); }
    }
    op(op) { return this.wait(m => m.op === op, 'wait-' + OP_NAMES[op]); }
    async close(terminate = false) {
      if (!this.closed) {
        step(terminate ? 'terminate' : 'close', { client: this.name });
        if (terminate) this.ws.terminate(); else this.ws.close(CLOSE.NORMAL);
        await until(() => this.closed, 'peer-close');
      }
    }
    async closedAs(code) {
      await until(() => this.closed, 'policy-close');
      check(this.closed.code === code, 'close-code-' + code);
    }
    send(message, symbolic = {}) {
      if (current?.deadline) check(performance.now() < current.deadline, 'case-operation-deadline');
      check(!this.closed && this.ws.readyState === 1, 'send-open-socket');
      check(this.ws.listenerCount('message') > 0 && this.ws.listenerCount('close') > 0, 'listeners-before-send');
      const bytes = encode(new Writer(bounds.payloadBytes), message).slice();
      result.frames.generated++;
      const decoded = decodeC2S(bytes);
      check(!decoded.err && decoded.op === message.op, 'generated-frame-decodes');
      result.frames.decoded++;
      result.frames.bytes += bytes.length;
      result.frames.maxBytes = Math.max(result.frames.maxBytes, bytes.length);
      result.frames.byOpcode[OP_NAMES[message.op]] = (result.frames.byOpcode[OP_NAMES[message.op]] || 0) + 1;
      check(bytes.length <= bounds.payloadBytes && result.frames.generated <= bounds.maxFrames, 'frame-budgets');
      const { ticket, resumeToken, ...safe } = message;
      const entry = step('send', { client: this.name, op: message.op, opcode: OP_NAMES[message.op], bytes: bytes.length,
        message: { ...safe, ...(ticket ? { ticket: '$http-join' } : {}),
          ...(resumeToken ? { resumeToken: symbolic.resume || '$last-welcome' } : {}) }, ...symbolic });
      if (current && this !== canary) {
        current.frames.push(entry);
        check(current.frames.length <= bounds.maxFramesPerCase, 'case-frame-ceiling');
      }
      if (options.omit?.includes(entry.local) && current?.name === (options.onlyCase || 'fault-probe')) return;
      this.ws.send(bytes, error => { if (error) this.sendErrors = (this.sendErrors || 0) + 1; });
      this.sent++;
    }
  }

  async function open(name = 'client-' + ++clientNumber) {
    check(live() < bounds.simultaneousClients, 'open-client-ceiling');
    const { default: WebSocket } = await import('ws');
    const ws = new WebSocket(server.ws + '/play', { perMessageDeflate: false });
    const c = new Peer(ws, name);
    step('open', { client: name });
    const opened = new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', () => reject(Object.assign(new Error('ws-open'), { nx140Code: 'ws-open' })));
      ws.once('unexpected-response', () => reject(Object.assign(new Error('ws-upgrade'), { nx140Code: 'ws-upgrade' })));
    });
    try { await bounded(opened, bounds.waitMs, 'ws-open-deadline'); }
    catch (error) { ws.terminate(); throw error; }
    invariant();
    return c;
  }
  async function http(endpoint, body) {
    check(new URL(server.game).hostname === '127.0.0.1', 'http-loopback');
    const response = await fetch(server.game + endpoint, { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      redirect: 'error', signal: AbortSignal.timeout(bounds.waitMs) });
    const value = await response.json();
    check(response.status === 200, 'http-' + endpoint + '-' + response.status);
    return value;
  }
  async function account() {
    const alias = 'account-' + ++accountNumber;
    const invitation = await app.get('invites').createBatch({ count: 1, uses: 1, days: 1,
      batch: 'nx140_fixture', actor: 'nx140_fixture' });
    check(invitation.codes.length === 1, 'fixture-invitation-issued');
    step('fixture-invitation', { account: alias, uses: 1 });
    const auth = await http('/v1/auth/guest', { nickname: 'Khach' + accountNumber,
      deviceId: 'nx140_device_' + options.seed + '_' + accountNumber, ageBand: '18+', inviteCode: invitation.codes[0] });
    check(auth.account?.id && auth.accessToken, 'http-auth-issued');
    accountAliases.set(auth.account.id, alias);
    step('http-guest', { account: alias });
    return auth;
  }
  async function ticket(auth) {
    const joined = await http('/v1/join', { accessToken: auth.accessToken, proto: PROTO_VERSION, tier: 2 });
    check(typeof joined.ticket === 'string' && joined.ticket.length > 0, 'http-ticket-issued');
    step('http-join', { account: accountAliases.get(auth.account.id) });
    return joined.ticket;
  }
  function hello(c, value, resume = null, symbol) {
    c.send({ op: C2S.HELLO, proto: PROTO_VERSION, tier: 2, worldVersion: 0,
      ticket: value, resumeToken: resume }, symbol ? { resume: symbol } : {});
  }
  async function admit(auth, ready = true) {
    const value = await ticket(auth), c = await open();
    hello(c, value);
    const welcome = await c.op(S2C.WELCOME);
    await c.op(S2C.WORLD);
    const s = app.get('sessions').get(auth.account.id);
    check(s && s.state === 'welcomed' && !s.entity.inWorld && !s.active, 'welcome-before-active');
    check(s.entity.netId === welcome.netId, 'welcome-real-session');
    if (ready) {
      c.send({ op: C2S.READY });
      await until(() => s.state === 'active', 'ready-active');
    }
    return { c, welcome, s };
  }
  async function fence(c, time = current?.nonce || 1) {
    const response = c.wait(m => m.op === S2C.PONG && m.clientTime === time, 'ping-fence');
    c.send({ op: C2S.PING, clientTime: time });
    await response;
  }
  async function probeCanary() {
    if (canaryInFlight) return canaryInFlight;
    canaryInFlight = (async () => {
      const wait = canaryNext - performance.now();
      if (wait > 0) await delay(wait);
      const t = performance.now(), serial = 0x40000000 + result.canary.pongs;
      canaryNext = t + 550; // RATE.PING is 2/s, burst 4; the canary stays below it.
      try {
        await fence(canary, serial);
        result.canary.pongs++;
        result.canary.maxRttMs = Math.max(result.canary.maxRttMs, performance.now() - t);
        check(!canary.decodeError && !canary.closed, 'canary-connected');
        // A bounded client backlog is deliberate; snapshots need no PII in evidence.
        canary.queue = canary.queue.filter(m => m.op === S2C.PONG || (m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT));
      } catch (error) { result.canary.failures++; throw error; }
    })();
    try { return await canaryInFlight; } finally { canaryInFlight = null; }
  }
  async function actionProbeCanary() {
    const reqId = 0x6000 + result.canary.actionAcks;
    const ack = canary.wait(m => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === reqId, 'canary-during-flood');
    canary.send({ op: C2S.ACTION, reqId, type: ACTION.CAPS, target: 0, arg: CAPS.SOCIAL1 });
    const response = await ack;
    check(response.args[1] === ACTION_RESULT.OK && !canary.closed, 'canary-action-accepted');
    result.canary.actionAcks++;
  }
  function state(s, nonce = 1, seq = 1, offset = 0) {
    return { op: C2S.STATE, seq, clientMs: nonce & 0xffff, x: s?.entity.x + offset || 0,
      z: s?.entity.z || 0, y: s?.entity.y || 2, yaw: 0, vx: 0, vz: 0,
      state: MODE.WALK, corrEpoch: s?.corrEpoch || 0, vehicleRef: 0 };
  }
  function authGate(auth) {
    let enter, release;
    const entered = new Promise(resolve => { enter = resolve; });
    const held = new Promise(resolve => { release = resolve; });
    gate = { accountId: auth.account.id, entered, enter, held, release, used: false };
    return gate;
  }
  async function settle() {
    await bounded(Promise.all([...pendingDb, ...pendingMessages]), bounds.waitMs, 'async-work-settled');
    await nextTurn(); await nextTurn();
  }
  async function clean(keepCanary = true) {
    gate?.release(); gate = null;
    for (const c of clients) if (!keepCanary || c !== canary) await c.close(true);
    await until(() => app.ws.connections === (keepCanary ? 1 : 0), 'transport-cleaned');
    await settle();
    const S = app.get('sessions');
    // Explicitly end the real admitted accounts after socket close; this is
    // lifetime cleanup, after policy assertions, not an authentication shortcut.
    for (const s of [...S.byAccount.values()]) if (!keepCanary || s !== canary.session) S.end(s, 'nx140_cleanup');
    await S.flush(); await S.flushing; await settle();
    invariant();
    check(S.load() === (keepCanary ? 1 : 0) && S.world.byNetId.size === S.load(), 'sessions-cleaned');
    check(app.get('gateway').stats().pending === 0, 'preauth-cleaned');
    for (const c of [...clients]) if (c !== canary || !keepCanary) { c.queue.length = 0; clients.delete(c); }
  }

  async function exercise(item) {
    const { name, nonce } = item;
    const S = app.get('sessions');
    if (name === 'state-before-hello' || name === 'ready-before-hello') {
      const c = await open(), before = S.world.byNetId.size, invalid = policies().invalid;
      const poses = () => [...S.world.byNetId.values()].map(e => [e.netId, e.x, e.z, e.y]);
      const beforePoses = poses();
      c.send(name === 'state-before-hello' ? state(null, nonce) : { op: C2S.READY });
      await c.closedAs(CLOSE.POLICY);
      check(S.load() === 1 && S.count() === 1 && S.world.byNetId.size === before, 'preauth-no-session-or-movement');
      check(JSON.stringify(beforePoses) === JSON.stringify(poses()), 'preauth-world-unmoved');
      check(policies().invalid === invalid + 1, 'preauth-invalid-counter');
      return;
    }
    if (name === 'fault-probe') {
      const c = await open();
      c.send({ op: C2S.PING, clientTime: TRIGGER });
      if (c.sent) await c.op(S2C.PONG);
      await settle();
      return;
    }
    const auth = await account();
    if (name === 'hello-while-auth' || name === 'close-auth-reconnect') {
      const value = await ticket(auth), c = await open(), held = authGate(auth);
      hello(c, value);
      await bounded(held.entered, bounds.waitMs, 'auth-barrier-entered');
      check(!S.get(auth.account.id), 'auth-pending-no-session');
      if (name === 'hello-while-auth') hello(c, value);
      c.send(state(null, nonce)); c.send({ op: C2S.READY });
      await fence(c);
      const conn = connections.get(c.name);
      check(conn.data.st === 'auth' && !conn.data.session, 'auth-still-pending');
      check(conn.data.bad === (name === 'hello-while-auth' ? 1 : 0), 'pending-duplicate-counted');
      check(S.count() === 1 && S.world.byNetId.size === 1, 'pending-no-avatar');
      if (name === 'close-auth-reconnect') {
        await c.close(); held.release(); await settle(); gate = null;
        check(!S.get(auth.account.id), 'closed-auth-no-ghost');
        await admit(auth);
      } else {
        held.release(); gate = null;
        await c.op(S2C.WELCOME); await c.op(S2C.WORLD);
        const s = S.get(auth.account.id);
        check(s.state === 'welcomed' && !s.entity.inWorld && s.lastSeq === -1, 'auth-order-state-ignored');
        c.send({ op: C2S.READY });
        await until(() => s.state === 'active', 'pending-ready-active');
        for (let i = 1; i < RATE.BAD_MSG_CLOSE; i++) hello(c, value);
        await c.closedAs(CLOSE.POLICY);
        check(S.get(auth.account.id) === s && S.load() === 2, 'pending-hello-unique-session');
      }
      return;
    }
    if (['hello-after-welcome', 'hello-after-ready', 'ready-duplicates'].includes(name)) {
      const { c, s } = await admit(auth, name === 'hello-after-ready');
      const joinCount = policies().joins, pos = [s.entity.x, s.entity.z];
      if (name !== 'hello-after-ready') {
        c.send(state(s, nonce, 71, 20));
        await fence(c);
        check(s.lastSeq === -1 && !s.entity.inWorld && s.state === 'welcomed', 'pre-ready-state-ignored');
        check(s.entity.x === pos[0] && s.entity.z === pos[1], 'pre-ready-no-movement');
      }
      if (name === 'ready-duplicates') {
        for (let i = 0; i < item.readyCount; i++) c.send({ op: C2S.READY });
        await fence(c, nonce + 1);
        check(s.state === 'active' && S.get(auth.account.id) === s && S.load() === 2, 'duplicate-ready-idempotent');
        check(policies().joins === joinCount + 1, 'duplicate-ready-activates-once');
        check(c.queue.filter(m => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE).length === 1, 'duplicate-ready-chat-mode-once');
      } else {
        const value = await ticket(auth); // a real fresh ticket still cannot authorize a second HELLO on this socket
        const invalid = policies().invalid;
        for (let i = 0; i < RATE.BAD_MSG_CLOSE; i++) hello(c, value);
        await c.closedAs(CLOSE.POLICY);
        check(policies().invalid === invalid + RATE.BAD_MSG_CLOSE, 'duplicate-hello-invalid-threshold');
        check(S.get(auth.account.id) === s && S.load() === 2, 'duplicate-hello-unique-session');
      }
      return;
    }
    const { c, s, welcome } = await admit(auth);
    if (name === 'resume-replay') {
      const a = await open(), b = await open();
      hello(a, '', welcome.resumeToken, '$initial-welcome');
      hello(b, '', welcome.resumeToken, '$initial-welcome');
      const outcome = peer => peer.wait(m => m.op === S2C.WELCOME || (m.op === S2C.SYSTEM && m.code === SYS.AUTH_FAILED), 'resume-race-outcome');
      const replies = await Promise.all([outcome(a), outcome(b)]);
      check(replies.filter(m => m.op === S2C.WELCOME).length === 1, 'resume-single-winner');
      const winner = replies[0].op === S2C.WELCOME ? a : b, loser = winner === a ? b : a;
      const rotated = replies.find(m => m.op === S2C.WELCOME);
      check(replies.find(m => m.op !== S2C.WELCOME).arg === AUTH_REASON.BAD_RESUME, 'resume-replay-auth-reason');
      await loser.closedAs(CLOSE.AUTH); await c.closedAs(CLOSE.DUPLICATE);
      check(rotated.netId === welcome.netId && S.get(auth.account.id) === s && S.load() === 2, 'resume-same-avatar');
      invariant();
      await winner.close();
      await until(() => s.state === 'limbo', 'resume-limbo');
      const fresh = await open(); hello(fresh, '', rotated.resumeToken, '$rotated-welcome');
      const resumed = await fresh.op(S2C.WELCOME);
      const signal = await fresh.wait(m => m.op === S2C.SYSTEM && m.code === SYS.RESUMED, 'resume-system');
      check(signal.arg === resumed.netId && resumed.netId === welcome.netId && s.state === 'active', 'resume-after-close-same-avatar');
      return;
    }
    if (name === 'resume-flood') {
      const { LIMITS } = await import('../../src/game/ratelimit.js');
      let peer = c, credential = welcome.resumeToken, limited = 0, resumed = 0;
      for (let i = 0; i < LIMITS.helloAccount[1] + 3; i++) {
        await peer.close();
        peer = await open(); hello(peer, '', credential, '$latest-issued-welcome');
        const reply = await peer.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM, 'resume-flood-outcome');
        if (reply.op === S2C.WELCOME) {
          credential = reply.resumeToken; resumed++;
          check(reply.netId === welcome.netId, 'resume-flood-same-avatar');
        } else if (reply.code === SYS.BACKOFF) {
          await peer.closedAs(CLOSE.RATE); limited++;
        } else {
          check(reply.code === SYS.AUTH_FAILED && reply.arg === AUTH_REASON.BAD_RESUME, 'resume-flood-consumed-credential');
          await peer.closedAs(CLOSE.AUTH);
        }
        invariant();
        check(S.get(auth.account.id) === s && S.load() === 2, 'resume-flood-no-extra-session');
      }
      check(limited > 0 && resumed > 0, 'resume-account-rate-observed');
      current.resume = { resumed, limited, attempts: LIMITS.helloAccount[1] + 3 };
      return;
    }
    const mixed = name === 'seeded-interleave';
    const opcode = { 'state-flood': C2S.STATE, 'action-flood': C2S.ACTION, 'ping-flood': C2S.PING,
      'chat-flood': C2S.CHAT, 'report-flood': C2S.REPORT }[name];
    check(opcode || mixed, 'known-family');
    let target;
    if (opcode === C2S.CHAT || mixed) {
      const delivered = c.op(S2C.CHAT);
      c.send({ op: C2S.CHAT, channel: CHANNEL.SAY, text: QUICK_PHRASES[item.phrase].vi });
      await delivered; // prove applicable preset chat really reached the production handler
    }
    if (opcode === C2S.REPORT || mixed) {
      target = await admit(await account());
      const ack = c.wait(m => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT, 'report-first-result');
      c.send({ op: C2S.REPORT, targetNetId: target.welcome.netId, reason: REPORT_REASON.SPAM, chatRef: 0 });
      check((await ack).args[0] === REPORT_CODE.OK, 'applicable-report-accepted');
    }
    const before = policies(), observed = received, attackerObserved = () => result.observations.filter(row => row.client === c.name && row.op === opcode).length;
    const attackerBefore = attackerObserved();
    const random = rng(item.nonce), mixedOpcodes = [C2S.STATE, C2S.ACTION, C2S.PING, C2S.CHAT, C2S.REPORT, C2S.READY];
    const operationCounts = {};
    for (let i = 0; i < bounds.floodFrames; i++) {
      if (i === 80) {
        await until(() => mixed ? received >= observed + 80 : attackerObserved() >= attackerBefore + 80, 'flood-first-burst-processed');
        check(opcode === C2S.REPORT || policies().rate > before.rate, 'first-burst-limited');
        await actionProbeCanary();
        current.canaryDuringFlood = { afterFrames: 80, beforeRemainingFrames: bounds.floodFrames - 80,
          actionAcks: result.canary.actionAcks, rateDrops: policies().rate - before.rate };
      }
      const op = mixed ? mixedOpcodes[Math.floor(random() * mixedOpcodes.length)] : opcode;
      operationCounts[OP_NAMES[op]] = (operationCounts[OP_NAMES[op]] || 0) + 1;
      const m = op === C2S.STATE ? state(s, nonce, i) : op === C2S.ACTION
        ? { op, reqId: i, type: ACTION.CAPS, target: 0, arg: CAPS.SOCIAL1 }
        : op === C2S.PING ? { op, clientTime: nonce + i }
        : op === C2S.CHAT ? { op, channel: CHANNEL.SAY, text: QUICK_PHRASES[(item.phrase + i) % 12].vi }
        : op === C2S.REPORT ? { op, targetNetId: target.welcome.netId, reason: REPORT_REASON.SPAM, chatRef: 0 }
        : { op: C2S.READY };
      c.send(m);
    }
    if (mixed) {
      await until(() => received >= observed + bounds.floodFrames || c.closed, 'mixed-flood-processed');
      check(policies().rate > before.rate, 'mixed-rate-drops-observed');
      if (c.closed) {
        check(c.closed.code === CLOSE.RATE && s.state === 'closed', 'mixed-rate-kick-policy');
      } else check(s.state === 'active' && s.rateDrops <= 500, 'mixed-limited-active-session');
      check(c.queue.some(m => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT && m.args[0] === REPORT_CODE.RATE), 'mixed-report-rate-observed');
      check(c.queue.some(m => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED && m.args[0] === CHAT_CODE.RATE), 'mixed-chat-rate-observed');
      current.operationCounts = operationCounts;
    } else if (opcode === C2S.REPORT) {
      await until(() => received >= observed + bounds.floodFrames, 'report-flood-processed');
      await until(() => c.queue.filter(m => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT && m.args[0] === REPORT_CODE.RATE).length >= bounds.floodFrames - 1, 'report-rate-replies');
      const rows = await app.db.one("SELECT count(*)::int AS n FROM reports WHERE reporter_id=$1 AND source='player'", [auth.account.id]);
      check(Number(rows.n) === 1 && !c.closed && s.state === 'active', 'report-flood-bounded-durable-writes');
      current.reportRateReplies = c.queue.filter(m => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT && m.args[0] === REPORT_CODE.RATE).length;
    } else {
      await c.closedAs(CLOSE.RATE);
      check(c.queue.some(m => m.op === S2C.SYSTEM && m.code === SYS.BACKOFF), 'rate-backoff-observed');
      check(policies().rate >= before.rate + 501 && policies().rateKicks === before.rateKicks + 1, 'sustained-rate-kick-counter');
      check(!S.get(auth.account.id) && s.state === 'closed', 'rate-kick-ends-session');
      if (opcode === C2S.CHAT) check(c.queue.some(m => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED && m.args[0] === CHAT_CODE.RATE), 'chat-rate-reply');
    }
    current.bucket = { rate: mixed ? RATE : RATE[OP_NAMES[opcode]], sent: bounds.floodFrames, before, after: policies() };
  }

  try {
    const [{ bootTestServer }, { FEATURES }, { createLogger }] = await Promise.all([
      import('./client.mjs'), import('../../src/main.js'), import('../../src/log.js'),
    ]);
    const stream = { write(line) {
      const record = JSON.parse(line);
      result.faults.loggerErrors++;
      if (record.msg === 'websocket handler threw') reportFault('handlerThrows', record.err);
      else result.faults.records.push({ kind: 'logger', message: record.msg, ...safeError(record.err) });
    } };
    const log = createLogger({ level: 'error', stream });
    const wrapper = { register(application) {
      app = application;
      const originalOne = app.db.one.bind(app.db);
      app.db.one = (...args) => {
        const work = (async () => {
          const value = await originalOne(...args);
          if (gate && !gate.used && args[1]?.[0] === gate.accountId && /FROM accounts a LEFT JOIN characters c/.test(args[0])) {
            const held = gate; held.used = true; held.enter(); await held.held;
          }
          return value;
        })();
        pendingDb.add(work);
        work.then(() => pendingDb.delete(work), () => pendingDb.delete(work));
        return work;
      };
      // Observe/await real async chat and report work, without replacing outcomes.
      const realChat = app.get('chat');
      for (const key of ['handle', 'report']) {
        const fn = realChat[key].bind(realChat);
        realChat[key] = (...args) => {
          const work = Promise.resolve(fn(...args));
          pendingMessages.add(work);
          work.then(() => pendingMessages.delete(work), () => pendingMessages.delete(work));
          return work;
        };
      }
      const route = app.ws.route;
      app.ws.route = (pathname, handlers) => {
        if (pathname !== '/play') return route(pathname, handlers);
        route(pathname, { ...handlers,
          open(conn) {
            // The next client name is attached by open() before upgrade completes.
            const peer = [...clients].find(c => !c.serverId && !c.closed);
            check(peer, 'server-peer-correspondence'); peer.serverId = conn.id;
            connections.set(peer.name, conn);
            handlers.open(conn);
          },
          message(conn, bytes, binary) {
            const m = decodeC2S(bytes), before = conn.data.st;
            received++;
            // This wrapper never replaces the production body on clean runs.
            const output = handlers.message(conn, bytes, binary);
            result.observations.push({ order: received, caseName: current?.name, batch: current?.batch,
              client: [...connections].find(([, c]) => c === conn)?.[0], op: m.op,
              before, after: conn.data.st, bad: conn.data.bad,
              state: conn.data.session?.state || null, rateDrops: conn.data.session?.rateDrops || 0 });
            if (options.inject && m.op === C2S.PING && m.clientTime === TRIGGER) {
              if (options.inject === 'throw') throw new Error('NX140_INJECTED_THROW');
              return Promise.reject(new Error('NX140_INJECTED_REJECTION'));
            }
            return output;
          },
          close(conn, ...args) {
            handlers.close(conn, ...args);
            for (const [name, c] of connections) if (c === conn) connections.delete(name);
          },
        });
      };
      // Observe the actual close, including failures, after all production stop hooks.
      const closeDb = app.db.close.bind(app.db);
      app.db.close = async () => { await closeDb(); result.cleanup.dbClosed = true; };
    } };
    const features = [...FEATURES], index = features.findIndex(([name]) => name === 'game/gateway');
    check(index > 0, 'gateway-feature-present');
    features.splice(index, 0, ['test/nx140-observer', wrapper]);
    const { GW } = await import('../../src/game/gateway.js');
    check(bounds.caseMs < GW.READY_TIMEOUT_MS && bounds.waitMs < NET.HELLO_TIMEOUT_S * 1000, 'waits-below-policy-timeouts');
    result.policy = { GW, RATE, CLOSE, sustainedRateDropsToKick: 501 };
    const data = path.join(options.directory, 'server-data');
    server = await bootTestServer({ TRANSPORT: 'ws', DATA_DIR: data }, { log, features });
    check(app.config.inviteRequired === true, 'production-invitation-default');
    result.setup = { transport: app.ws.kind, featureCount: features.length, productionFeatures: FEATURES.length,
      overrides: { TRANSPORT: 'ws', PGLITE_DIR: 'memory', DATA_DIR: '$scratch' },
      authBarrier: 'real loadPlayer query completes, then test barrier holds its result',
      authentication: 'real one-use invitation service, HTTP guest and join; actual WELCOME credentials; no verifier/session stubs' };
    sample('boot');
    sample('boot-gc', true);
    const healthy = await admit(await account());
    canary = healthy.c; canary.session = healthy.s;
    await probeCanary();
    background = setInterval(() => {
      probeCanary().catch(error => { result.backgroundFailure = safeError(error); });
    }, 650);
    current = { name: 'fault-probe', batch: -1, nonce: TRIGGER, next: 0, frames: [] };
    await exercise(current); await settle();
    await probeCanary();
    if (result.faults.handlerThrows || result.faults.unhandledRejections || result.faults.uncaughtExceptions) {
      throw Object.assign(new Error('observed-process-fault'), { nx140Code: 'observed-process-fault' });
    }
    await clean();
    if (!options.probeOnly) {
      for (let batch = 0; batch <= bounds.repeatedBatches; batch++) {
        for (const item of plan.filter(p => !options.onlyCase || options.onlyCase === p.name)) {
          current = { ...item, batch, next: 0, frames: [], before: policies() };
          const t = performance.now();
          current.deadline = t + bounds.caseMs;
          // A case deadline is checked at every send and wait as well as here;
          // timeout is a failure, never evidence of enforcement.
          await bounded(exercise(current), bounds.caseMs, 'case-deadline-' + item.name);
          await probeCanary();
          await clean();
          invariant();
          check(!result.backgroundFailure && result.canary.failures === 0, 'canary-survives-case');
          check(result.faults.loggerErrors === 0 && result.faults.unhandledRejections === 0 && result.faults.uncaughtExceptions === 0, 'no-process-faults');
          current.ok = true; current.elapsedMs = Math.round(performance.now() - t); current.after = policies();
          result.cases.push({ ...current, frames: current.frames.map(entry => entry.index) });
          sample('case-' + batch + '-' + item.name);
          process.send?.({ type: 'checkpoint', value: { seed: options.seed, batch, caseName: item.name,
            generated: result.frames.generated, policies: current.after } });
        }
        const row = sample(batch === 0 ? 'warmup-cleaned' : 'batch-' + batch + '-cleaned', true);
        result.memory.cleaned.push(row);
        check(row.sessions === 1 && row.connections === 1 && row.active === 1 && row.pendingAuth === 0, 'batch-lifetime-cleaned');
        // Startup purge timers expire at 10 s. Retained timer growth is forbidden;
        // the production one-shot jobs are allowed to finish during these batches.
        check(row.timers <= result.memory.cleaned[0].timers, 'batch-timers-no-growth');
        const response = await fetch(server.game + '/healthz', { redirect: 'error', signal: AbortSignal.timeout(bounds.waitMs) });
        const health = await response.json();
        check(response.status === 200 && health.ok === true && health.ccu === 1, 'server-health-after-batch');
        (result.health ||= []).push({ batch, ok: health.ok, connections: health.ccu });
        if (options.onlyCase) break;
      }
      const heaps = result.memory.cleaned.map(s => s.heapUsed);
      result.memory.retainedHeapGrowthBytes = Math.max(0, ...heaps.map(n => n - heaps[0]));
      check(result.memory.retainedHeapGrowthBytes <= bounds.retainedHeapBytes, 'retained-heap-ceiling');
    }
    if (result.memory.capBreaches?.length) throw Object.assign(new Error('child-rss-ceiling'), {
      nx140Code: 'child-rss-ceiling', nx140Case: 'resource-baseline',
    });
    result.ok = true;
  } catch (error) {
    result.failure = { ...safeError(error), caseName: error.nx140Case || current?.name, batch: current?.batch,
      frames: error.nx140Case ? [] : current?.frames,
      actions: error.nx140Case ? [] : result.trace.filter(row => row.caseName === current?.name && row.batch === current?.batch) };
    if (error.nx140Case) result.minimizedReplay = { verified: false, frames: [],
      reason: 'resource baseline/cap failure; inspect pre-client boot samples, not a protocol crash witness' };
  } finally {
    clearInterval(background);
    try {
      if (canaryInFlight) await canaryInFlight;
      if (app && server) await bounded(clean(false), bounds.cleanupMs, 'cleanup-deadline');
    } catch (error) { result.ok = false; result.cleanup.error = safeError(error); }
    try {
      if (server) await bounded(server.app.stop('nx140'), bounds.cleanupMs, 'server-stop-deadline');
    } catch (error) { result.ok = false; result.cleanup.stopError = safeError(error); }
    for (const c of clients) if (!c.closed) c.ws.terminate();
    if (app) Object.assign(result.cleanup, { connections: app.ws.connections,
      sessions: app.has('sessions') ? app.get('sessions').load() : null, timers: app.timers.count });
    await nextTurn(); await nextTurn();
    if (result.faults.handlerThrows || result.faults.unhandledRejections || result.faults.uncaughtExceptions || result.faults.loggerErrors) result.ok = false;
    process.off('unhandledRejection', onRejection); process.off('uncaughtException', onException);
    await rm(path.join(options.directory, 'server-data'), { recursive: true, force: true });
  }
  result.elapsedMs = Math.round(performance.now() - started);
  result.operations = { actions: result.trace.length, frames: result.frames.generated,
    caseFramesByBatch: Array.from({ length: bounds.repeatedBatches + 1 }, (_, batch) =>
      result.cases.filter(c => c.batch === batch).reduce((n, c) => n + c.frames.length, 0)) };
  return result;
}

// The allowlisted helper is the portable child entry. There is no generated
// executable fixture, dependency install, public socket, or shell command.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  check(process.argv[2] === '--nx140-child', 'child-entry-argument');
  const options = JSON.parse(process.argv[3]);
  const result = await childRun(options);
  if (process.send) await new Promise(resolve => process.send({ type: 'result', result }, resolve));
  else process.stdout.write(JSON.stringify(result) + '\n');
  process.exitCode = result.ok ? 0 : 1;
  process.disconnect?.();
}
