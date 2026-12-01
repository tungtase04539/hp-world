import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate, verifyMigrations, MIGRATIONS_DIR } from '../src/db/migrate.js';
import { startServer } from '../src/main.js';
import { testConfig } from './helpers/client.mjs';
import { createBus, createTimers, createServices } from '../src/app.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';
import * as session from '../src/game/session.js';
import * as sim from '../src/game/sim.js';
import * as persist from '../src/game/persist.js';
import { MODE } from '../../js/shared/constants.js';
import { decodeS2C } from '../../js/shared/codec.js';
import { SYS } from '../../js/shared/protocol.js';
import { EventEmitter } from 'node:events';
import { runTx } from '../src/db/db.js';

function temporary(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-j6-shutdown-'));
  return root;
}
async function fixture(t) {
  const dataDir = temporary(t);
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  await migrate(db);
  assert.deepEqual(await verifyMigrations(db), { applied: [], current: (await migrate(db)).current });
  const metrics = createMetrics({ processMetrics: false });
  const bus = createBus(nullLogger), timers = createTimers(nullLogger, metrics), hooks = [];
  let time = Date.parse('2026-10-30T16:59:50Z');
  const app = { ...createServices(), db, metrics, bus, timers, log: nullLogger,
    config: { dataDir, tickHz: 20, snapHz: 10, db: { schema: 'public' } },
    ws: { guard() {} }, nowMs: () => time, onStop: fn => hooks.push(fn) };
  await session.register(app);
  sim.register(app);
  t.after(async () => { timers.clearAll(); metrics.stop(); await db.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  return { app, file: path.join(dataDir, 'persist-rows.jsonl'), setTime: n => { time = n; },
    stop: async () => { bus.emit('stop'); for (const fn of hooks.toReversed()) await fn(); } };
}
async function seed(app, count = 3) {
  const ids = [];
  for (let i = 0; i < count; i++) {
    const { id } = await app.db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id");
    await app.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,$3,$2)', [id, 'J6_' + i, i]);
    const s = app.get('sessions').create(id);
    s.ready = true; s.dirty = true; s.playAcc = i + 2.4; s.idleAcc = 1;
    s.entity.setPose(i, i + 1, 2, 0, 0, MODE.WALK, 0);
    ids.push(id);
  }
  return ids;
}
async function totals(db, ids) {
  const rows = (await db.query('SELECT id, play_seconds, idle_seconds FROM accounts WHERE id = ANY($1::uuid[])', [ids])).rows;
  return ids.map(id => { const r = rows.find(r => r.id === id); return [Number(r.play_seconds), Number(r.idle_seconds)]; });
}
test('shutdown retries a throwing flush and writes N dirty sessions exactly once', async t => {
  const f = await fixture(t), ids = await seed(f.app);
  const sessions = f.app.get('sessions'), flush = sessions.flush.bind(sessions);
  let calls = 0;
  sessions.flush = () => ++calls <= 2 ? Promise.reject(new Error('injected flush failure')) : flush();
  await f.stop();
  assert.ok(calls >= 3 && calls <= 8);
  assert.deepEqual(await totals(f.app.db, ids), [[2, 1], [3, 1], [4, 1]]);
  assert.equal(fs.existsSync(f.file), false);
  assert.equal(sessions.stopped, true);
});
test('checked-out client error during shutdown reaches the 0600 spool and replays exactly once', async t => {
  const f = await fixture(t), ids = await seed(f.app, 2), db = f.app.db, tx = db.tx;
  const broken = new Error('Connection terminated unexpectedly'), clients = [];
  db.tx = fn => runTx({ async connect() {
    const client = new EventEmitter();
    client.query = async sql => {
      if (sql === 'BEGIN') return { rows: [] };
      setImmediate(() => client.emit('error', broken));
      return new Promise(() => {});
    };
    client.release = error => { assert.equal(error, broken); };
    clients.push(client);
    return client;
  } }, fn, { log: nullLogger });
  await f.stop();
  assert.ok(clients.length > 1 && clients.length <= 8);
  assert.ok(clients.every(client => client.listenerCount('error') === 0));
  if (process.platform !== 'win32') assert.equal(fs.statSync(f.file).mode & 0o777, 0o600);
  const saved = fs.readFileSync(f.file);
  db.tx = tx;
  await persist.replayPersistSpool(db, f.file);
  fs.writeFileSync(f.file, saved, { mode: 0o600 });
  await persist.replayPersistSpool(db, f.file);
  assert.deepEqual(await totals(db, ids), [[2, 1], [3, 1]]);
});
test('shutdown retries DB failures across VN midnight without merging different days', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), db = f.app.db;
  const tx = db.tx.bind(db);
  let calls = 0;
  db.tx = fn => ++calls <= 2 ? Promise.reject(new Error('injected database outage')) : tx(fn);
  await f.app.get('sessions').flush();
  f.setTime(Date.parse('2026-10-30T17:00:01Z'));
  // Advance the session's Vietnam day BEFORE injecting seconds earned on the new day.
  f.app.get('sessions').accountPlayTime();
  const s = f.app.get('sessions').get(ids[0]);
  s.playAcc = 5.2; s.dirty = true; s.entity.x = 8;
  await f.stop();
  assert.deepEqual(await totals(db, ids), [[7, 1]]);
  assert.deepEqual((await db.query('SELECT day,seconds FROM playtime_daily WHERE account_id=$1 ORDER BY day', ids)).rows,
    [{ day: '2026-10-30', seconds: 2 }, { day: '2026-10-31', seconds: 5 }]);
  assert.equal((await db.one('SELECT pos_x FROM characters WHERE account_id=$1', ids)).pos_x, 8);
});
test('lost COMMIT acknowledgement is retried without billing play or idle twice', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), db = f.app.db;
  const tx = db.tx.bind(db);
  let calls = 0;
  db.tx = async fn => { const result = await tx(fn); if (++calls === 1) throw new Error('lost COMMIT acknowledgement'); return result; };
  await f.app.get('sessions').flush();
  const s = f.app.get('sessions').get(ids[0]);
  s.playAcc = 5; s.dirty = true; s.entity.x = 9;
  await f.stop();
  assert.deepEqual(await totals(db, ids), [[7, 1]]);
  assert.equal((await db.one('SELECT pos_x FROM characters WHERE account_id=$1', ids)).pos_x, 9);
});
test('permanent failure is fsynced; healthy app replays before admission and repeated replay is harmless', async t => {
  const root = temporary(t), dataDir = path.join(root, 'data'), dbDir = path.join(root, 'db');
  const config = testConfig({ DATA_DIR: dataDir, PGLITE_DIR: dbDir, HP_VOICE_ENABLED: 'false' });
  const features = [['session', session], ['sim', sim]];
  let app;
  t.after(async () => { if (app) await app.stop(); fs.rmSync(root, { recursive: true, force: true }); });
  const start = extra => startServer({ config, log: nullLogger, ports: { game: 18060, admin: 18061 }, features: [...features, ...extra] });
  app = await start([]);
  const ids = await seed(app, 2), file = path.join(dataDir, 'persist-rows.jsonl');
  let failures = 0;
  app.db.tx = async () => { failures++; throw new Error('persistent database outage'); };
  await app.stop();
  assert.ok(failures > 1 && failures <= 8);
  assert.equal(fs.existsSync(file), true);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  const saved = fs.readFileSync(file, 'utf8');
  const malformed = JSON.parse(saved.trim()); malformed.rows[0].day = '2026-02-31';
  fs.appendFileSync(file, 'not-json\n' + JSON.stringify(malformed) + '\n');
  let observed = 0;
  const admissionCheck = ['before-listen', { register: async a => {
    assert.equal(a.ports.game, 0);
    assert.deepEqual(await totals(a.db, ids), [[2, 1], [3, 1]]);
    observed++;
  } }];
  app = await start([admissionCheck]);
  assert.equal(observed, 1);
  assert.equal(fs.existsSync(file), false);
  assert.equal(fs.readFileSync(file + '.quarantine', 'utf8').trim().split('\n').length, 2);
  await app.stop();
  // Model a crash after COMMIT but before unlink: the same spool appears on the next start.
  fs.writeFileSync(file, saved, { mode: 0o600 });
  app = await start([admissionCheck]);
  assert.equal(observed, 2);
  assert.equal(fs.existsSync(file), false);
});
test('stalled in-flight write is spooled within deadline; late COMMIT and replay do not duplicate it', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), db = f.app.db, sessions = f.app.get('sessions');
  const tx = db.tx.bind(db);
  let release, entered, timer;
  const gate = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { entered = resolve; });
  db.tx = async fn => { entered(); await gate; return tx(fn); };
  const inflight = sessions.flush();
  await started;
  sessions.get(ids[0]).playAcc = 3;
  const before = performance.now();
  try {
    await Promise.race([f.stop(), new Promise((_, reject) => {
      timer = setTimeout(() => { release(); reject(new Error('shutdown missed deadline')); }, 4000);
    })]);
    assert.ok(performance.now() - before < 2500);
    assert.equal(fs.existsSync(f.file), true);
  } finally { clearTimeout(timer); release(); await inflight; }
  db.tx = tx;
  await persist.replayPersistSpool(db, f.file);
  assert.deepEqual(await totals(db, ids), [[5, 1]]);
});
test('failed replay blocks session registration and retains the spool for the next start', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), tx = f.app.db.tx;
  f.app.db.tx = async () => { throw new Error('database unavailable'); };
  await f.stop();
  assert.equal(fs.existsSync(f.file), true);
  const startup = { ...f.app, ...createServices() };
  await assert.rejects(session.register(startup), /database unavailable/);
  assert.equal(startup.has('sessions'), false);
  assert.equal(fs.existsSync(f.file), true);
  f.app.db.tx = tx;
  await session.register(startup);
  assert.deepEqual(await totals(f.app.db, ids), [[2, 1]]);
});
test('migration 211 applies on top of the <=209 chain and on fresh fixture databases', async t => {
  const root = temporary(t), db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(async () => { await db.close(); fs.rmSync(root, { recursive: true, force: true }); });
  for (const name of fs.readdirSync(MIGRATIONS_DIR)) if (Number(name.slice(0, 3)) <= 209) fs.copyFileSync(path.join(MIGRATIONS_DIR, name), path.join(root, name));
  await migrate(db, { dir: root });
  fs.copyFileSync(path.join(MIGRATIONS_DIR, '211_robustness.sql'), path.join(root, '211_robustness.sql'));
  const applied = await migrate(db, { dir: root });
  assert.deepEqual(applied.applied, ['211_robustness.sql']);
  assert.equal((await migrate(db, { dir: root })).applied.length, 0);
  assert.ok(await db.one("SELECT 1 FROM information_schema.tables WHERE table_name='persist_writers'"));
});

test('fresh public migrations stop at 211 and a second run applies nothing', async t => {
  const f = await fixture(t);
  assert.deepEqual((await migrate(f.app.db)).applied, []);
  assert.deepEqual(await verifyMigrations(f.app.db), { applied: [], current: (await migrate(f.app.db)).current });
});

test('failed spool publication leaves the previous file intact and removes temporary game rows', t => {
  const dir = temporary(t), file = path.join(dir, 'persist-rows.jsonl');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const batch = { version: 1, writerId: '00000000-0000-0000-0000-000000000001', sequence: 1,
    rows: [{ accountId: '00000000-0000-0000-0000-000000000002', day: '2026-10-31', play: 2, idle: 1 }] };
  persist.writePersistSpool(file, [batch]);
  const previous = fs.readFileSync(file, 'utf8');
  t.mock.method(fs, 'fsyncSync', () => { throw Object.assign(new Error('injected fsync error'), { code: 'EIO' }); });
  assert.throws(() => persist.writePersistSpool(file, [{ ...batch, sequence: 2 }]), /injected fsync error/);
  assert.equal(fs.readFileSync(file, 'utf8'), previous);
  assert.deepEqual(fs.readdirSync(dir), ['persist-rows.jsonl']);
});

test('directory fsync I/O failure is surfaced instead of claiming a durable spool', { skip: process.platform === 'win32' }, t => {
  const dir = temporary(t), file = path.join(dir, 'persist-rows.jsonl'), sync = fs.fsyncSync;
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  t.mock.method(fs, 'fsyncSync', fd => {
    if (fs.fstatSync(fd).isDirectory()) throw Object.assign(new Error('injected directory sync error'), { code: 'EIO' });
    return sync(fd);
  });
  assert.throws(() => persist.writePersistSpool(file, []), /injected directory sync error/);
});

test('disk error keeps the queue available for a later shutdown attempt', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), sessions = f.app.get('sessions');
  const open = fs.openSync;
  const mock = t.mock.method(fs, 'openSync', (...args) => {
    if (String(args[0]).startsWith(f.file + '.tmp-')) throw new Error('injected disk unavailable');
    return open(...args);
  });
  await assert.rejects(sessions.shutdown({ file: f.file, deadlineMs: 0 }), /injected disk unavailable/);
  assert.notEqual(sessions.stopped, true);
  mock.mock.restore();
  await sessions.shutdown({ file: f.file, deadlineMs: 0 });
  assert.equal(sessions.stopped, true);
  await persist.replayPersistSpool(f.app.db, f.file);
  assert.deepEqual(await totals(f.app.db, ids), [[2, 1]]);
});

test('partial replay and reordered duplicate batches commit each account/day once, with newest pose', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), accountId = ids[0];
  const writerId = '00000000-0000-0000-0000-000000000001';
  const batch = (sequence, day, play) => ({ version: 1, writerId, sequence,
    rows: [{ accountId, day, play, idle: 1, x: sequence, z: 0, y: 2, yaw: 0, cell: 0 }] });
  const b1 = batch(1, '2026-10-30', 2), b2 = batch(2, '2026-10-30', 3), b3 = batch(3, '2026-10-31', 4);
  persist.writePersistSpool(f.file, [b3, b1, b2, b2]);
  const tx = f.app.db.tx.bind(f.app.db);
  let calls = 0;
  f.app.db.tx = fn => ++calls === 2 ? Promise.reject(new Error('replay interrupted')) : tx(fn);
  await assert.rejects(persist.replayPersistSpool(f.app.db, f.file), /replay interrupted/);
  assert.equal(fs.existsSync(f.file), true);
  assert.deepEqual(await totals(f.app.db, ids), [[2, 1]]);
  f.app.db.tx = tx;
  await persist.replayPersistSpool(f.app.db, f.file);
  assert.deepEqual(await totals(f.app.db, ids), [[9, 3]]);
  assert.deepEqual((await f.app.db.query('SELECT day,seconds FROM playtime_daily WHERE account_id=$1 ORDER BY day', ids)).rows,
    [{ day: '2026-10-30', seconds: 5 }, { day: '2026-10-31', seconds: 4 }]);
  assert.equal((await f.app.db.one('SELECT pos_x FROM characters WHERE account_id=$1', ids)).pos_x, 3);
  assert.equal(fs.existsSync(f.file), false);
});

test('shutdown settles active time once and does not bill retry/backoff time', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), sessions = f.app.get('sessions');
  const s = sessions.get(ids[0]);
  s.conn = { send() { return 1; }, close() { sessions.toLimbo(s); } };
  sessions.activate(s);
  f.setTime(Date.parse('2026-10-30T16:59:50.700Z'));
  const tx = f.app.db.tx.bind(f.app.db);
  let calls = 0;
  f.app.db.tx = fn => {
    f.setTime(Date.parse('2026-10-30T17:00:10Z'));
    return ++calls <= 2 ? Promise.reject(new Error('outage during shutdown')) : tx(fn);
  };
  await f.stop();
  assert.deepEqual(await totals(f.app.db, ids), [[3, 1]]);
  assert.deepEqual((await f.app.db.query('SELECT day,seconds FROM playtime_daily WHERE account_id=$1', ids)).rows,
    [{ day: '2026-10-30', seconds: 3 }]);
});

test('shutdown starts saving at the stop event even when a later feature stop hook stalls', async t => {
  const f = await fixture(t);
  await seed(f.app, 1);
  f.app.db.tx = async () => { throw new Error('database unavailable'); };
  let release;
  const slowHook = new Promise(resolve => { release = resolve; });
  f.app.onStop(() => slowHook);
  const stopping = f.stop();
  try {
    await new Promise(resolve => setTimeout(resolve, 2000));
    assert.equal(fs.existsSync(f.file), true, 'durable save must not wait behind unrelated stop hooks');
  } finally { release(); await stopping; }
});

test('early shutdown disconnect still delivers BACKOFF before closing the socket', async t => {
  const f = await fixture(t), ids = await seed(f.app, 1), messages = [];
  f.app.get('sessions').get(ids[0]).conn = {
    send: bytes => { messages.push(decodeS2C(bytes)); return 1; },
    close: () => { messages.push('closed'); },
  };
  await f.stop();
  assert.equal(messages[0].code, SYS.BACKOFF);
  assert.ok(messages[0].arg >= 1000);
  assert.equal(messages[1], 'closed');
});

test('valid JSON with values PostgreSQL cannot store is quarantined before persistence', async t => {
  const dir = temporary(t), file = path.join(dir, 'persist-rows.jsonl');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const row = { accountId: '00000000-0000-0000-0000-000000000002', day: '2026-10-31', play: 2, idle: 1 };
  const batch = rows => ({ version: 1, writerId: '00000000-0000-0000-0000-000000000001', sequence: 1, rows });
  fs.writeFileSync(file, [
    batch([{ ...row, day: '0000-01-01' }]),
    batch([{ ...row, x: 1e100, z: 0, y: 0, yaw: 0, cell: 0 }]),
  ].map(b => JSON.stringify(b) + '\n').join(''), { mode: 0o600 });
  const db = { tx() { assert.fail('invalid SQL values reached persistence instead of quarantine'); } };
  assert.deepEqual(await persist.replayPersistSpool(db, file), { batches: 0, rows: 0, corrupt: 2 });
  assert.equal(fs.existsSync(file), false);
  assert.equal(fs.readFileSync(file + '.quarantine', 'utf8').trim().split('\n').length, 2);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file + '.quarantine').mode & 0o777, 0o600);
});
