// Fresh HELLOs after a restart: real WebSockets, cold admission caches, pool 8, fixture accounts only.
// node tools/qa/j2_hello_storm.mjs --port 18001 --clients 100 --pool 8 [--out result.json]
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import { performance } from 'node:perf_hooks';
import { startServer } from '../../server/src/main.js';
import { testConfig } from '../../server/test/helpers/client.mjs';
import { Client } from '../../server/test/core_util.mjs';
import { nullLogger } from '../../server/src/log.js';
import { C2S, S2C } from '../../js/shared/protocol.js';

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i += 2) {
  if (!['--port', '--clients', '--pool', '--out', '--driver'].includes(args[i]) || !args[i + 1]) throw new Error('Unknown or incomplete argument');
  opts[args[i].slice(2)] = args[i + 1];
}
const port = Number(opts.port || 18001), count = Number(opts.clients || 100), pool = Number(opts.pool || 8);
if (!Number.isInteger(port) || port < 18000 || port > 18019 || !Number.isInteger(count) || count < 1 || count > 1000 ||
    !Number.isInteger(pool) || pool < 1 || pool > 100) throw new Error('Invalid port/client/pool limits');
if (opts.driver && !['pg', 'pglite'].includes(opts.driver)) throw new Error('driver must be pg or pglite');
const ports = Array.from({ length: 20 }, (_, i) => 18000 + i).filter(p => p !== port);
const adminPort = ports[0], dbPort = ports[1];
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = path.resolve(opts.out || path.join(process.env.J2_RESULTS || path.join(os.tmpdir(), 'hp-world-j2'), 'j2_hello_storm.json'));
const scope = new AsyncLocalStorage();
const samples = [], clients = [], queryCounts = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const quantile = (values, q) => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * q) - 1)];
const stats = values => ({ p50: quantile(values, 0.5), p95: quantile(values, 0.95), max: Math.max(...values) });
async function hostLoad() {
  const read = () => os.cpus().map(cpu => ({ idle: cpu.times.idle, total: Object.values(cpu.times).reduce((a, b) => a + b, 0) }));
  const first = read(), began = performance.now();
  await sleep(1000);
  const last = read();
  const idle = last.reduce((sum, cpu, i) => sum + cpu.idle - first[i].idle, 0);
  const total = last.reduce((sum, cpu, i) => sum + cpu.total - first[i].total, 0);
  return { at: new Date().toISOString(), sampleMs: performance.now() - began,
    busyPercent: total ? 100 * (1 - idle / total) : null, logicalCpus: last.length,
    availableParallelism: os.availableParallelism(), loadAverage: os.loadavg() };
}
function query(sql) {
  const sample = scope.getStore();
  if (!sample || sample.done) return;
  sample.roundTrips++;
  const key = String(typeof sql === 'string' ? sql : sql.text).replace(/\s+/g, ' ').trim();
  queryCounts.set(key, (queryCounts.get(key) || 0) + 1);
}

let app, composeFile, tempDir, composeOwned = false, result;
const docker = args => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 });
try {
  let driver = opts.driver || 'pg';
  if (driver === 'pg') {
    const available = spawnSync('docker', ['image', 'inspect', 'postgres:17', '--format', '{{.Id}}'],
      { encoding: 'utf8', timeout: 15000, windowsHide: true });
    if (available.status !== 0) {
      if (opts.driver === 'pg') throw new Error('Local Docker/Postgres 17 is unavailable');
      driver = 'pglite';
    } else {
      // Never take over a compose project that another run already owns.
      if (docker(['ps', '-aq', '--filter', 'label=com.docker.compose.project=fixj2']).trim()) throw new Error('Compose project fixj2 is already in use');
      tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fixj2-'));
      composeFile = path.join(tempDir, 'compose.yml');
      await fs.writeFile(composeFile, `services:\n  pg:\n    image: postgres:17\n    environment:\n      POSTGRES_USER: hp\n      POSTGRES_DB: hp_test\n      POSTGRES_HOST_AUTH_METHOD: trust\n    ports:\n      - "127.0.0.1:${dbPort}:5432"\n    tmpfs:\n      - /var/lib/postgresql/data\n    healthcheck:\n      test: ["CMD-SHELL", "pg_isready -U hp -d hp_test"]\n      interval: 1s\n      timeout: 3s\n      retries: 60\n`);
      composeOwned = true;
      docker(['compose', '-p', 'fixj2', '-f', composeFile, 'up', '-d', '--wait']);
    }
  }
  const config = testConfig({ TRANSPORT: 'ws', DB_DRIVER: driver, DB_POOL_MAX: String(pool),
    ...(driver === 'pg' ? { DB_URL: `postgres://hp@127.0.0.1:${dbPort}/hp_test?application_name=fixj2_hello` } : {}),
    DEMO_PUBLIC: 'true', INVITE_REQUIRED: 'false', HP_VOICE_ENABLED: 'false', CAPACITY: String(Math.max(500, count)) });
  app = await startServer({ config, log: nullLogger, ports: { game: port, admin: adminPort } });
  const fixture = Array.from({ length: count }, (_, i) => ({ id: crypto.randomUUID(), name: `KhachJ2${i}` }));
  await app.db.tx(async q => {
    await q.query(`INSERT INTO accounts (id,kind,age_band,play_seconds,created_at,last_play_at)
      SELECT id::uuid,'guest','16-17',3600,now()-interval '2 days',now() FROM jsonb_to_recordset($1::jsonb) AS x(id text,name text)`, [JSON.stringify(fixture)]);
    await q.query(`INSERT INTO characters (account_id,nickname,discriminator,display_name)
      SELECT id::uuid,name,1,name||'#0001' FROM jsonb_to_recordset($1::jsonb) AS x(id text,name text)`, [JSON.stringify(fixture)]);
  });
  const version = (await app.db.one('SELECT version() AS version')).version;
  let delayMs = 0, simulatedPoolPeak = 0;
  if (driver === 'pg') {
    // Establish all pool connections before timing; HELLO/playtime/trust caches are still cold.
    await Promise.all(Array.from({ length: pool }, () => app.db.one('SELECT pg_sleep(0.02)')));
    // Count at the DB facade: pg pool dispatch can inherit the releasing caller's async context.
    // Each facade operation is one statement; db.tx adds the driver's BEGIN and COMMIT/ROLLBACK.
    const original = Object.fromEntries(['one', 'query', 'exec', 'tx'].map(key => [key, app.db[key].bind(app.db)]));
    const wrap = db => Object.fromEntries(['one', 'query', 'exec'].map(key => [key, (sql, ...rest) => {
      query(sql); return db[key](sql, ...rest);
    }]));
    Object.assign(app.db, wrap(original));
    app.db.tx = async fn => {
      query('BEGIN');
      try { const value = await original.tx(q => fn(wrap(q))); query('COMMIT'); return value; }
      catch (error) { query('ROLLBACK'); throw error; }
    };
  } else {
    delayMs = 100;
    let active = 0;
    const waiting = [];
    async function permit(fn) {
      if (active >= pool) await new Promise(resolve => waiting.push(resolve));
      else active++;
      simulatedPoolPeak = Math.max(simulatedPoolPeak, active);
      try { return await fn(); } finally { if (waiting.length) waiting.shift()(); else active--; }
    }
    const step = async (sql, fn, countQuery = true) => { if (countQuery) query(sql); await sleep(delayMs); return fn(); };
    const wrap = db => Object.fromEntries(['one', 'query', 'exec'].map(key => [key, (sql, ...rest) => step(sql, () => db[key](sql, ...rest))]));
    const original = Object.fromEntries(['one', 'query', 'exec', 'tx'].map(key => [key, app.db[key].bind(app.db)]));
    for (const key of ['one', 'query', 'exec']) app.db[key] = (sql, ...rest) => {
      // Count at submission, like pg's facade, not after a pool slot is granted.
      // Otherwise asynchronous trust writes queued before WELCOME disappear.
      query(sql);
      return permit(() => step(sql, () => original[key](sql, ...rest), false));
    };
    app.db.tx = fn => permit(() => original.tx(async q => {
      await step('BEGIN', () => {});
      try { const value = await fn(wrap(q)); await step('COMMIT', () => {}); return value; }
      catch (error) { await step('ROLLBACK', () => {}); throw error; }
    }));
  }
  const handlers = app.get('gateway').handlers, originalMessage = handlers.message;
  // Fixtures are fresh sessions: mark the point after ALL awaited admission
  // statements, before create/attach starts asynchronous trust persistence.
  const sessions = app.get('sessions'), originalCreate = sessions.create;
  sessions.create = function (...args) {
    const sample = scope.getStore();
    if (sample) sample.awaitedRoundTrips = sample.roundTrips;
    return originalCreate.apply(this, args);
  };
  handlers.message = function (conn, packet, ...rest) {
    if (new Uint8Array(packet.buffer || packet, packet.byteOffset || 0, packet.byteLength)[0] !== C2S.HELLO) return originalMessage.call(this, conn, packet, ...rest);
    const sample = { roundTrips: 0, done: false, serverMs: null }, began = performance.now();
    samples.push(sample);
    const send = conn.send.bind(conn);
    conn.send = (data, ...args) => {
      if (data[0] === S2C.WELCOME && !sample.done) { sample.serverMs = performance.now() - began; sample.done = true; }
      return send(data, ...args);
    };
    return scope.run(sample, () => originalMessage.call(this, conn, packet, ...rest));
  };
  const opened = await Promise.all(fixture.map(async () => {
    const client = await Client.open(`ws://127.0.0.1:${port}/play`);
    clients.push(client);
    return client;
  }));
  const loadBefore = await hostLoad();
  // Leave a reviewable preflight record and let the caller wait for an idle
  // host. PGlite is a scheduling model, never a local-Postgres acceptance run.
  if (driver === 'pg' && loadBefore.busyPercent > 25) {
    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.writeFile(out, JSON.stringify({ driver, loadBefore, refused: 'host CPU > 25%; wait for idle and rerun' }, null, 2) + '\n');
    throw new Error(`Host CPU ${loadBefore.busyPercent.toFixed(1)}% busy; wait for idle and rerun`);
  }
  const issued = fixture.map(row => {
    const ticket = app.get('tickets').issue(row.id, 2);
    app.get('queue').reserve(ticket.nonce, row.id, ticket.exp);
    return ticket.ticket;
  });
  const wallStart = performance.now();
  const latencies = await Promise.all(opened.map(async (client, i) => {
    const started = performance.now();
    const reply = client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM, 120000);
    client.hello(issued[i]);
    const message = await reply;
    if (message.op !== S2C.WELCOME) throw new Error(`HELLO refused: SYSTEM ${message.code}`);
    return performance.now() - started;
  }));
  if (samples.length !== count || samples.some(s => !s.done)) throw new Error('Incomplete server-side WELCOME samples');
  const elapsed = performance.now() - wallStart;
  const roundTrips = samples.map(s => s.roundTrips);
  const awaited = samples.map(s => s.awaitedRoundTrips);
  if (awaited.some(n => !Number.isInteger(n))) throw new Error('Missing admission statement boundary');
  const statements = Math.max(...awaited);
  result = { at: new Date().toISOString(), revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    baseSourceOverlay: process.env.J2_BASE === '1', driver, version, clients: count, poolMax: config.db.poolMax,
    loadBefore, sourceRevision: process.env.J2_SOURCE_REVISION || null,
    workingTreeChanges: execFileSync('git', ['diff', '--name-only'], { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(Boolean),
    delayPerQueryMs: delayMs, ...(driver === 'pglite' ? { simulatedPoolPeak, limitation: 'PGlite serializes execution; the 8-slot admission pool and 100ms/query RTT are simulated.' } : {}),
    latencyDefinition: 'client HELLO send to WELCOME receipt; all sockets open before concurrent HELLO; fresh sessions after restart; no READY',
    roundTripDefinition: 'SQL issued during admission before WELCOME, including BEGIN/COMMIT and asynchronous trust writes; not all are sequential awaits',
    poolState: 'connections established, admission caches cold', welcomeMs: stats(latencies), serverMs: stats(samples.map(s => s.serverMs)),
    dbRoundTripsPerHello: { ...stats(roundTrips), mean: roundTrips.reduce((a, b) => a + b, 0) / count, total: roundTrips.reduce((a, b) => a + b, 0) },
    awaitedDbRoundTripsPerHello: stats(awaited),
    modelFloor: { rttMs: 100, sequentialStatements: statements, singleHelloMs: statements * 100,
      allClientsWorkMs: awaited.reduce((a, b) => a + b, 0) * 100 / pool,
      p95WorkLowerBoundMs: Math.ceil(count * 0.95) * Math.min(...awaited) * 100 / pool,
      fixedWaveP95Ms: Math.ceil(Math.ceil(count * 0.95) / pool) * statements * 100,
      fixedWaveMaxMs: Math.ceil(count / pool) * statements * 100,
      note: 'Work bound assumes ideal concurrency; fixed waves are a scheduling example. Neither includes DB/JS work or PGlite transaction serialization.' },
    queries: [...queryCounts].map(([sql, total]) => ({ sql, total, perHello: total / count })),
    elapsedMs: elapsed, clientWelcomeMs: latencies, admissionSamples: samples, thresholdMet: quantile(latencies, 0.95) <= 1000 };
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, JSON.stringify(result, null, 2) + '\n');
  console.log(`${driver}, clients=${count}, pool=${pool}, injected RTT=${delayMs} ms/query`);
  console.log(`WELCOME ms: p50=${result.welcomeMs.p50.toFixed(2)} p95=${result.welcomeMs.p95.toFixed(2)} max=${result.welcomeMs.max.toFixed(2)}`);
  console.log(`DB round trips/HELLO: mean=${result.dbRoundTripsPerHello.mean.toFixed(2)} p50=${result.dbRoundTripsPerHello.p50} p95=${result.dbRoundTripsPerHello.p95} max=${result.dbRoundTripsPerHello.max} (includes BEGIN/COMMIT)`);
  console.log(`JSON: ${out}`);
} finally {
  await Promise.all(clients.map(client => client.terminate()));
  try { await app?.stop('j2 storm complete'); }
  finally {
    if (composeOwned) docker(['compose', '-p', 'fixj2', '-f', composeFile, 'down', '--volumes']);
    if (tempDir && path.dirname(path.resolve(tempDir)) === path.resolve(os.tmpdir()) && path.basename(tempDir).startsWith('fixj2-')) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}
