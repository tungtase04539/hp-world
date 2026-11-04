import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { startServer } from '../src/main.js';
import { loadConfig } from '../src/config.js';
import { nullLogger } from '../src/log.js';
import { createDb } from '../src/db/db.js';
import { migrate, MIGRATIONS_DIR } from '../src/db/migrate.js';
import { createMetrics } from '../src/metrics.js';
import * as session from '../src/game/session.js';
import * as sim from '../src/game/sim.js';
import { MODE } from '../../js/shared/constants.js';
import { Client, guest, joinTicket, sleep } from './core_util.mjs';

const ports = { game: 18060, admin: 18061 };
const features = [['game/session', session], ['game/sim', sim]];
const spoolName = 'persist-spool.jsonl';
const quarantineName = 'persist-quarantine.jsonl';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-j6-spool-'));
  t.after(() => {
    assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith('hp-j6-spool-'));
    fs.rmSync(root, { recursive: true, force: true });
  });
  return {
    root,
    data: path.join(root, 'data'),
    config: loadConfig({ env: {}, envFile: null, overrides: {
      NODE_ENV: 'test', PGLITE_DIR: path.join(root, 'db'), DATA_DIR: path.join(root, 'data'),
      TRANSPORT: 'ws', LOG_LEVEL: 'silent', HP_VOICE_ENABLED: 'false', INVITE_REQUIRED: 'false',
    } }),
  };
}

async function start(fixture, extra = []) {
  return startServer({ config: fixture.config, log: nullLogger, features: [...features, ...extra], ports });
}

async function seed(app) {
  const expected = [];
  for (let index = 0; index < 3; index++) {
    const account = await app.db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
    await app.db.query(`INSERT INTO characters (account_id, nickname, discriminator, display_name)
      VALUES ($1, $2, $3, $2)`, [account.id, `Fixture${index}`, index]);
    const current = app.get('sessions').create(account.id);
    current.entity.setPose(10 + index, 20 + index, 2, 0.1, 0, MODE.WALK, 0);
    current.ready = true;
    current.dirty = true;
    current.playAcc = 12 + index;
    current.idleAcc = 2 + index;
    expected.push({ id: account.id, play: 12 + index, idle: 2 + index, x: 10 + index });
  }
  return expected;
}

async function check(db, expected) {
  for (const row of expected) {
    const saved = await db.one(`SELECT a.play_seconds, a.idle_seconds, c.pos_x,
      (SELECT COALESCE(sum(seconds),0) FROM playtime_daily WHERE account_id=a.id) AS daily
      FROM accounts a JOIN characters c ON c.account_id=a.id WHERE a.id=$1`, [row.id]);
    assert.equal(Number(saved.play_seconds), row.play);
    assert.equal(Number(saved.idle_seconds), row.idle);
    assert.equal(Number(saved.daily), row.play);
    assert.equal(saved.pos_x, row.x);
  }
}

test('shutdown retries transient DB failure and saves every dirty session exactly once', async (t) => {
  const state = fixture(t);
  const app = await start(state);
  const expected = await seed(app);
  const tx = app.db.tx.bind(app.db);
  let attempts = 0;
  app.db.tx = async (work) => {
    if (++attempts <= 2) throw new Error('synthetic transient failure');
    return tx(work);
  };
  await app.stop('test');
  const restarted = await start(state);
  t.after(() => restarted.stop('test'));
  await check(restarted.db, expected);
  assert.ok(attempts >= 3);
  assert.equal(fs.existsSync(path.join(state.data, spoolName)), false);
});

test('permanent failure leaves a durable spool, replayed before feature admission with corrupt lines quarantined', async (t) => {
  const state = fixture(t);
  const app = await start(state);
  const expected = await seed(app);
  app.db.tx = async () => { throw new Error('synthetic permanent failure'); };
  await app.stop('test');
  const spool = path.join(state.data, spoolName);
  assert.ok(fs.existsSync(spool), 'shutdown must persist pending rows');
  if (process.platform !== 'win32') assert.equal(fs.statSync(spool).mode & 0o077, 0);
  const valid = fs.readFileSync(spool, 'utf8');
  assert.ok(valid.trim());
  fs.writeFileSync(path.join(state.data, '.persist-12345678-1234-1234-1234-123456789abc.tmp'), valid, { mode: 0o600 });
  fs.appendFileSync(spool, `${valid}{not valid json}\n`);
  const failReplay = { register(next) { next.db.tx = async () => { throw new Error('synthetic replay failure'); }; } };
  await assert.rejects(startServer({ config: state.config, log: nullLogger, ports,
    features: [['failing-replay', failReplay], ...features] }), /synthetic replay failure/);
  assert.ok(fs.existsSync(spool), 'failed replay must not remove the spool');
  let checkedBeforeListen = false;
  const probe = { async register(next) { await check(next.db, expected); checkedBeforeListen = true; } };
  const restarted = await start(state, [['replay-probe', probe]]);
  t.after(() => restarted.stop('test'));
  assert.equal(checkedBeforeListen, true);
  await check(restarted.db, expected);
  assert.equal(fs.existsSync(spool), false);
  assert.equal(fs.existsSync(path.join(state.data, '.persist-12345678-1234-1234-1234-123456789abc.tmp')), false);
  assert.match(fs.readFileSync(path.join(state.data, quarantineName), 'utf8'), /not valid json/);
});

test('a hung DB call is spooled within the deadline and replays without double billing', async (t) => {
  const state = fixture(t);
  const app = await start(state);
  const expected = await seed(app);
  let finish;
  app.db.tx = () => new Promise((resolve) => { finish = resolve; });
  let timeout;
  const stopped = await Promise.race([app.stop('test').then(() => true),
    new Promise((resolve) => { timeout = setTimeout(() => resolve(false), 20000); })]);
  clearTimeout(timeout);
  if (!stopped) finish?.();
  assert.ok(stopped, 'stop must finish while the write never resolves');
  const spool = path.join(state.data, spoolName);
  assert.ok(fs.existsSync(spool));
  const restarted = await start(state);
  t.after(() => restarted.stop('test'));
  await check(restarted.db, expected);
  assert.equal(fs.existsSync(spool), false);
});

test('an acknowledgement lost after COMMIT does not add the same seconds twice', async (t) => {
  const state = fixture(t);
  const app = await start(state);
  const expected = await seed(app);
  const tx = app.db.tx.bind(app.db);
  let attempts = 0;
  app.db.tx = async (work) => {
    const result = await tx(work);
    if (++attempts === 1) throw new Error('synthetic lost commit acknowledgement');
    return result;
  };
  await app.stop('test');
  const restarted = await start(state);
  t.after(() => restarted.stop('test'));
  await check(restarted.db, expected);
  assert.ok(attempts >= 2);
});

test('retry across Vietnam midnight filters a committed batch and keeps the latest position', async (t) => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const account = await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
  await db.query(`INSERT INTO characters (account_id, nickname, discriminator, display_name)
    VALUES ($1, 'Fixture', 1, 'Fixture')`, [account.id]);
  let clock = Date.parse('2026-10-28T16:59:00Z');
  const manager = session.createSessions({ db, now: () => clock, metrics: createMetrics({ processMetrics: false }),
    log: nullLogger, bus: { emit() {} } });
  const current = manager.create(account.id);
  current.ready = true;
  current.entity.setPose(1, 2, 2, 0, 0, MODE.WALK, 0);
  current.dirty = true; current.playAcc = 10;
  const tx = db.tx.bind(db);
  let calls = 0;
  db.tx = async (work) => {
    const result = await tx(work);
    if (++calls === 1) throw new Error('synthetic lost acknowledgement');
    return result;
  };
  await manager.flush();
  clock = Date.parse('2026-10-28T17:01:00Z');
  manager.accountPlayTime();
  current.entity.setPose(8, 9, 2, 0, 0, MODE.WALK, 0);
  current.dirty = true; current.playAcc = 7;
  await manager.flush();
  const daily = (await db.query('SELECT day::text, seconds FROM playtime_daily WHERE account_id=$1 ORDER BY day', [account.id])).rows;
  assert.deepEqual(daily, [{ day: '2026-10-28', seconds: 10 }, { day: '2026-10-29', seconds: 7 }]);
  assert.equal(Number((await db.one('SELECT play_seconds FROM accounts WHERE id=$1', [account.id])).play_seconds), 17);
  assert.equal((await db.one('SELECT pos_x FROM characters WHERE account_id=$1', [account.id])).pos_x, 8);
});

test('migration upgrades the previously applied chain and is idempotent', async (t) => {
  const state = fixture(t);
  const old = path.join(state.root, 'old-migrations');
  fs.cpSync(MIGRATIONS_DIR, old, { recursive: true, filter: (source) => !path.basename(source).startsWith('213_') });
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db, { dir: old });
  const upgrade = await migrate(db);
  assert.ok(upgrade.applied.includes('213_persist_flush_watermarks.sql'));
  assert.deepEqual((await migrate(db)).applied, []);
  assert.equal((await db.one(`SELECT count(*)::int AS n FROM information_schema.tables
    WHERE table_schema=current_schema() AND table_name='persist_flush_watermarks'`)).n, 1);
});

test('a repaired earlier spool batch can be replayed after a later batch without duplicates', async (t) => {
  const state = fixture(t);
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const persistence = await import('../src/game/persist.js');
  assert.equal(typeof persistence.writePersistSpool, 'function', 'durable replay API exists');
  const account = await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
  await db.query(`INSERT INTO characters (account_id,nickname,discriminator,display_name)
    VALUES ($1,'Fixture',1,'Fixture')`, [account.id]);
  const other = await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
  await db.query(`INSERT INTO characters (account_id,nickname,discriminator,display_name)
    VALUES ($1,'Other',2,'Other')`, [other.id]);
  const writerId = crypto.randomUUID();
  const batch = (sequence, play) => ({ writerId, sequence, rows: [
    { accountId: account.id, day: '2026-10-28', play, idle: 0, x: sequence, z: 0, y: 0, yaw: 0, cell: null },
    ...(sequence === 1 ? [{ accountId: other.id, day: '2026-10-28', play: 0, idle: 0,
      x: 3, z: 0, y: 0, yaw: 0, cell: null }] : []),
  ] });
  persistence.writePersistSpool(state.data, [batch(2, 7)]);
  await persistence.replayPersistSpool(db, state.data, nullLogger);
  for (let repeat = 0; repeat < 2; repeat++) {
    persistence.writePersistSpool(state.data, [batch(1, 10)]);
    await persistence.replayPersistSpool(db, state.data, nullLogger);
  }
  assert.equal(Number((await db.one('SELECT play_seconds FROM accounts WHERE id=$1', [account.id])).play_seconds), 17);
  assert.equal((await db.one('SELECT pos_x FROM characters WHERE account_id=$1', [account.id])).pos_x, 2);
  assert.equal((await db.one('SELECT pos_x FROM characters WHERE account_id=$1', [other.id])).pos_x, 3);
});

test('a fully fsynced temporary spool survives a publication collision and is replayed', async (t) => {
  const state = fixture(t);
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const persistence = await import('../src/game/persist.js');
  assert.equal(typeof persistence.writePersistSpool, 'function');
  const account = await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
  const writerId = crypto.randomUUID();
  const batch = (sequence, play) => ({ writerId, sequence, rows: [{ accountId: account.id, day: '2026-10-28', play, idle: 0 }] });
  persistence.writePersistSpool(state.data, [batch(1, 10)]);
  assert.throws(() => persistence.writePersistSpool(state.data, [batch(2, 7)]), (error) => error.code === 'EEXIST');
  assert.equal(fs.readdirSync(state.data).filter((name) => name.endsWith('.tmp')).length, 1);
  await persistence.replayPersistSpool(db, state.data, nullLogger);
  assert.equal(Number((await db.one('SELECT play_seconds FROM accounts WHERE id=$1', [account.id])).play_seconds), 17);
  assert.deepEqual(fs.readdirSync(state.data), []);
});

test('stop invalidates a HELLO already waiting on DB before sessions are frozen', async (t) => {
  const state = fixture(t);
  const app = await startServer({ config: state.config, log: nullLogger, ports });
  t.after(() => app.stop('test'));
  const server = { app, game: `http://127.0.0.1:${ports.game}`, ws: `ws://127.0.0.1:${ports.game}` };
  const player = await guest(server, 'StopRace');
  const ticket = await joinTicket(server, player.accessToken);
  const tx = app.db.tx.bind(app.db);
  let release, parked;
  const waiting = new Promise((resolve) => { parked = resolve; });
  const gate = new Promise((resolve) => { release = resolve; });
  t.after(() => { release(); app.db.tx = tx; });
  app.db.tx = async (work) => {
    if (String(work).includes('FOR UPDATE') && String(work).includes('permanent_ban')) { parked(); await gate; }
    return tx(work);
  };
  const connectionsSeen = [];
  app.bus.on('conn:open', ({ conn }) => connectionsSeen.push(conn));
  const client = await Client.open(server.ws + '/play');
  client.hello(ticket.body.ticket);
  await waiting;
  let closedAtStop;
  app.bus.on('stop', () => { closedAtStop = connectionsSeen.length === 1 && connectionsSeen[0].closed; });
  const stopping = app.stop('test');
  release();
  await stopping;
  await sleep(20);
  assert.equal(closedAtStop, true, 'pending HELLO cannot attach after shutdown begins');
  assert.equal(app.get('sessions').get(player.account.id), null);
  await client.closedP;
  assert.equal(app.ws.connections, 0, 'terminated pending sockets leave the transport connection set');
});

test('shutdown closes an unresponsive pre-HELLO socket without leaking it', async (t) => {
  const state = fixture(t);
  const app = await startServer({ config: state.config, log: nullLogger, ports });
  t.after(() => app.stop('test'));
  const client = await Client.open(`ws://127.0.0.1:${ports.game}/play`);
  t.after(() => client.ws.terminate());
  client.ws._socket.pause();
  let timeout;
  const stopped = await Promise.race([app.stop('test').then(() => true),
    new Promise((resolve) => { timeout = setTimeout(() => resolve(false), 10000); })]);
  clearTimeout(timeout);
  assert.ok(stopped, 'shutdown does not wait indefinitely for a close handshake');
  assert.equal(app.ws.connections, 0);
});

test('an ambiguous older batch cannot replace a newer committed position on retry', async (t) => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const account = await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
  await db.query(`INSERT INTO characters (account_id,nickname,discriminator,display_name)
    VALUES ($1,'Fixture',1,'Fixture')`, [account.id]);
  const manager = session.createSessions({ db, metrics: createMetrics({ processMetrics: false }),
    log: nullLogger, bus: { emit() {} } });
  const current = manager.create(account.id);
  current.ready = true;
  current.entity.setPose(1, 2, 2, 0, 0, MODE.WALK, 0);
  current.dirty = true; current.playAcc = 10;
  const tx = db.tx.bind(db);
  let attempts = 0, release, parked;
  const waiting = new Promise((resolve) => { parked = resolve; });
  const gate = new Promise((resolve) => { release = resolve; });
  db.tx = async (work) => {
    if (++attempts === 1) {
      await tx(work);
      parked();
      await gate;
      throw new Error('synthetic lost first acknowledgement');
    }
    if (attempts === 2) {
      const result = await tx(work);
      throw new Error('synthetic lost newer acknowledgement');
    }
    return tx(work);
  };
  const first = manager.flush();
  await waiting;
  current.entity.setPose(8, 9, 2, 0, 0, MODE.WALK, 0);
  current.dirty = true; current.playAcc = 7;
  const second = manager.flush();
  release();
  await first;
  await second;
  await manager.flush();
  const saved = await db.one('SELECT c.pos_x,a.play_seconds FROM characters c JOIN accounts a ON a.id=c.account_id WHERE a.id=$1', [account.id]);
  assert.equal(saved.pos_x, 8);
  assert.equal(Number(saved.play_seconds), 17);
});
