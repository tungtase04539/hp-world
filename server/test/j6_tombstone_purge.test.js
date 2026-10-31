import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate, MIGRATIONS_DIR } from '../src/db/migrate.js';
import { createServices } from '../src/app.js';
import { testConfig } from './helpers/client.mjs';
import { register, purgeTombstones } from '../src/admin/purge.js';
import { flushRows } from '../src/game/persist.js';

const quote = s => `"${s.replaceAll('"', '""')}"`;
async function fixture(t, days = '30') {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const logs = [], events = new Map(), timers = [];
  const app = { ...createServices(), db,
    config: testConfig({ TOMBSTONE_PURGE_DAYS: days, HP_VOICE_ENABLED: 'false' }),
    log: Object.fromEntries(['info', 'warn', 'error'].map(level => [level, (message, counts) => logs.push({ level, message, counts })])),
    bus: { on: (name, fn) => events.set(name, fn) },
    timers: { every: (ms, name, fn) => { timers.push({ ms, name, fn }); return () => {}; } },
  };
  register(app);
  return { app, db, logs, events, timers, run: () => app.get('tombstonePurge').run() };
}

async function account(db, name, { age = 40, status = 'deleted' } = {}) {
  const { id } = await db.one(`INSERT INTO accounts(kind,status,deleted_at)
    VALUES('guest',$1,now()-($2::integer * interval '1 day')) RETURNING id`, [status, age]);
  await db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1,$2)', [id, name]);
  await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,current_date,3)', [id]);
  return id;
}

async function report(db, target, { status = 'actioned', days = 40, reporter = null } = {}) {
  return (await db.one(`INSERT INTO reports(target_id,reporter_id,status,resolved_at)
    VALUES($1,$2,$3,now()-($4::integer * interval '1 day')) RETURNING id`, [target, reporter, status, days])).id;
}

// Discover every account FK, including cross-schema and future tables. Do not maintain a hand-picked allowlist.
async function fkRows(db, id) {
  const refs = (await db.query(`
    SELECT fk.table_schema, fk.table_name, fk.column_name, rc.delete_rule
      FROM information_schema.referential_constraints rc
      JOIN information_schema.key_column_usage fk
        ON (fk.constraint_catalog,fk.constraint_schema,fk.constraint_name) =
           (rc.constraint_catalog,rc.constraint_schema,rc.constraint_name)
      JOIN information_schema.key_column_usage pk
        ON (pk.constraint_catalog,pk.constraint_schema,pk.constraint_name) =
           (rc.unique_constraint_catalog,rc.unique_constraint_schema,rc.unique_constraint_name)
       AND pk.ordinal_position=fk.position_in_unique_constraint
     WHERE pk.table_schema='public' AND pk.table_name='accounts' AND pk.column_name='id'
     ORDER BY fk.table_schema,fk.table_name,fk.column_name`)).rows;
  assert.ok(refs.length >= 113, 'scan includes the whole existing migration chain');
  return Promise.all(refs.map(async r => ({ ...r, n: Number((await db.one(
    `SELECT count(*) AS n FROM ${quote(r.table_schema)}.${quote(r.table_name)} WHERE ${quote(r.column_name)}=$1`, [id])).n) })));
}

test('unset/zero tombstone retention never queries or schedules a deletion', async () => {
  for (const overrides of [{}, { TOMBSTONE_PURGE_DAYS: '0' }]) {
    const config = testConfig(overrides);
    assert.equal(config.retention.tombstoneDays, 0);
    let start;
    const app = { ...createServices(), config,
      db: { tx() { assert.fail('disabled purge touched the DB'); } },
      timers: { every() { assert.fail('disabled purge scheduled a timer'); } },
      bus: { on: (event, fn) => { if (event === 'start') start = fn; } },
    };
    register(app);
    start();
    assert.equal((await app.get('tombstonePurge').run()).purged, 0);
  }
});

test('purge removes expired tombstones and all FK references, preserving SET NULL owners and logging only counts', async t => {
  const f = await fixture(t), { db } = f;
  const old = await account(db, 'j6-old'), peer = await account(db, 'j6-peer', { status: 'active' });
  const reportId = await report(db, old);
  await db.query("INSERT INTO sanctions(account_id,kind,until,report_id) VALUES($1,'ban',now()-interval '1 day',$2)", [old, reportId]);
  await db.query("INSERT INTO sanctions(account_id,kind,revoked_at) VALUES($1,'mute',now())", [old]);
  await db.query("INSERT INTO deletion_requests(account_id,status,done_at,done_by) VALUES($1,'done',now(),'fixture')", [old]);
  // New tables exercise the same FK machinery without changing purge's implementation.
  await db.exec(`CREATE TABLE j6_owned (id integer PRIMARY KEY, account_id uuid REFERENCES accounts(id) ON DELETE CASCADE);
    CREATE TABLE j6_child (id integer PRIMARY KEY, parent_id integer REFERENCES j6_owned(id) ON DELETE CASCADE);
    CREATE TABLE j6_reference (account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
      related_id uuid REFERENCES accounts(id) ON DELETE SET NULL, value text NOT NULL);`);
  await db.query('INSERT INTO j6_owned VALUES(1,$1)', [old]);
  await db.query('INSERT INTO j6_child VALUES(1,1)');
  await db.query("INSERT INTO j6_reference VALUES($1,$2,'keep peer data')", [peer, old]);
  const party = (await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [old])).id;
  await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [old, party]);
  await db.query("INSERT INTO game.party_invite(party_id,from_id,to_id,expires_at) VALUES($1,$2,$3,now()+interval '1 day')", [party, peer, old]);
  const before = await fkRows(db, old);
  assert.ok(before.some(r => r.table_name === 'reports' && r.n === 1));
  const first = await f.run();
  assert.equal(first.purged, 1);
  assert.equal(first.reports, 1);
  assert.equal(first.sanctions, 2);
  assert.equal(first.deletionRequests, 1);
  assert.equal(await db.one('SELECT 1 FROM accounts WHERE id=$1', [old]), null);
  for (const row of await fkRows(db, old)) assert.equal(row.n, 0, `${row.table_schema}.${row.table_name}.${row.column_name}`);
  assert.equal((await db.one('SELECT count(*) AS n FROM j6_child')).n, 0);
  assert.deepEqual(await db.one('SELECT related_id,value FROM j6_reference WHERE account_id=$1', [peer]),
    { related_id: null, value: 'keep peer data' });
  assert.ok(await db.one('SELECT 1 FROM characters WHERE account_id=$1', [peer]));
  assert.equal((await f.run()).purged, 0, 'idempotent');
  assert.equal(f.logs.length, 2);
  for (const entry of f.logs) {
    assert.ok(Object.values(entry.counts).every(Number.isInteger));
    assert.doesNotMatch(JSON.stringify(entry), new RegExp(`${old}|${peer}|j6-old|j6-peer`));
  }
});

test('open reports in either direction, recently closed or undated reports, and recent tombstones are held', async t => {
  const { db, run } = await fixture(t);
  const recent = await account(db, 'j6-recent', { age: 10 });
  const open = await account(db, 'j6-open');
  await report(db, open, { status: 'open', days: null });
  const peer = await account(db, 'j6-peer', { status: 'active' });
  const reporter = await account(db, 'j6-reporter');
  await report(db, peer, { status: 'open', reporter, days: null });
  const closed = await account(db, 'j6-closed');
  await report(db, closed, { days: 5 });
  const undated = await account(db, 'j6-undated');
  await report(db, undated, { days: null });
  const noDeletionDate = await account(db, 'j6-no-date');
  await db.query('UPDATE accounts SET deleted_at=NULL WHERE id=$1', [noDeletionDate]);
  assert.equal((await run()).purged, 0);
  for (const id of [recent, open, reporter, closed, undated, noDeletionDate, peer])
    assert.ok(await db.one('SELECT 1 FROM accounts WHERE id=$1', [id]));
  await db.query("UPDATE reports SET status='dismissed',resolved_at=now()-interval '31 days'");
  assert.equal((await run()).purged, 4, 'closed reports eventually release the hold');
});

test('active and scheduled sanctions hold; expired/revoked sanctions and instantaneous warnings do not', async t => {
  const { db, run } = await fixture(t);
  const cases = [
    { name: 'permanent', kind: 'ban', until: null, starts: -40, revoked: false, keep: true },
    { name: 'mute', kind: 'mute', until: 1, starts: -40, revoked: false, keep: true },
    { name: 'shadow', kind: 'shadow', until: 1, starts: -40, revoked: false, keep: true },
    { name: 'scheduled', kind: 'ban', until: 10, starts: 1, revoked: false, keep: true },
    { name: 'expired', kind: 'ban', until: -1, starts: -40, revoked: false, keep: false },
    { name: 'revoked', kind: 'ban', until: null, starts: -40, revoked: true, keep: false },
    { name: 'warn', kind: 'warn', until: null, starts: -40, revoked: false, keep: false },
    { name: 'kick', kind: 'kick', until: null, starts: -40, revoked: false, keep: false },
  ];
  for (const c of cases) {
    c.id = await account(db, `j6-${c.name}`);
    await db.query(`INSERT INTO sanctions(account_id,kind,until,starts_at,revoked_at)
      VALUES($1,$2,now()+($3::integer*interval '1 day'),now()+($4::integer*interval '1 day'),CASE WHEN $5 THEN now() END)`,
    [c.id, c.kind, c.until, c.starts, c.revoked]);
  }
  assert.equal((await run()).purged, 4);
  for (const c of cases) assert.equal(!!await db.one('SELECT 1 FROM accounts WHERE id=$1', [c.id]), c.keep, c.name);
});

test('registered job runs at startup and every six hours; scheduled errors never log DB details', async t => {
  const f = await fixture(t);
  await account(f.db, 'j6-startup');
  await f.events.get('start')();
  await f.run();
  assert.equal((await f.db.one("SELECT count(*) AS n FROM accounts WHERE status='deleted'")).n, 0);
  assert.equal(f.timers.length, 1);
  assert.equal(f.timers[0].ms, 6 * 3600 * 1000);
  f.db.tx = async () => { throw new Error('DB detail with fixture-name and fixture-id'); };
  await f.timers[0].fn();
  assert.equal(f.logs.at(-1).level, 'error');
  assert.ok(Object.values(f.logs.at(-1).counts).every(Number.isInteger));
  assert.doesNotMatch(JSON.stringify(f.logs), /fixture-name|fixture-id/);
});

test('invalid retention supplied by an adapter cannot enable purge', async () => {
  for (const days of [NaN, Infinity, -1, 0.5]) {
    const result = await purgeTombstones({ config: { retention: { tombstoneDays: days } },
      db: { tx() { assert.fail('invalid retention touched the DB'); } } });
    assert.equal(result.purged, 0);
  }
});

test('migration 212 upgrades the complete imported chain without changing migration 211', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-j6-migration-'));
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(async () => { await db.close(); fs.rmSync(root, { recursive: true, force: true }); });
  for (const name of fs.readdirSync(MIGRATIONS_DIR)) if (Number(name.slice(0, 3)) <= 211)
    fs.copyFileSync(path.join(MIGRATIONS_DIR, name), path.join(root, name));
  await migrate(db, { dir: root });
  const receipt = await db.one('SELECT checksum FROM schema_migrations WHERE version=211');
  assert.equal((await db.one(`SELECT count(*) AS n FROM pg_constraint
    WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')`)).n, 3);
  assert.deepEqual((await migrate(db)).applied, ['212_tombstone_fks.sql']);
  assert.equal((await migrate(db)).applied.length, 0);
  assert.deepEqual(await db.one('SELECT checksum FROM schema_migrations WHERE version=211'), receipt);
  assert.equal((await db.one(`SELECT count(*) AS n FROM pg_constraint
    WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')`)).n, 0);
});

test('fresh game schema migrations support persistence receipts and purge under the restricted runtime role', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await db.exec(`CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game;
    SET search_path=game,pg_catalog,pg_temp;`);
  db.schema = 'game';
  await migrate(db);
  await db.exec('SET ROLE hp_game');
  const id = await account(db, 'j6-role', { status: 'active' });
  const rows = [{ accountId: id, day: '2026-10-31', play: 5, idle: 2 }];
  const options = { batches: [{ version: 1, writerId: '00000000-0000-0000-0000-000000000001', sequence: 1, rows }] };
  await flushRows(db, rows, Date.now(), options);
  await flushRows(db, rows, Date.now(), options);
  assert.equal((await db.one('SELECT play_seconds FROM accounts WHERE id=$1', [id])).play_seconds, 5);
  await db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]);
  assert.equal((await purgeTombstones({ db, config: { db: { schema: 'game' }, retention: { tombstoneDays: 30 } } })).purged, 1);
  assert.equal(await db.one('SELECT 1 FROM accounts WHERE id=$1', [id]), null);
  assert.equal((await db.one('SELECT count(*) AS n FROM persist_writers')).n, 1, 'non-personal writer receipt survives erasure');
});
