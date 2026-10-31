// Host-only consistency probe. Run against the disposable local fixj2 PostgreSQL
// 17 hp_test database; PGlite has one execution stream and cannot model this wait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bootTestServer } from './helpers/client.mjs';
import { makeAccount } from './helpers/safety.mjs';
import { Client, sleep } from './core_util.mjs';
import { S2C, SYS, CLOSE } from '../../js/shared/protocol.js';

test('J2F [pg]: a ban committed while the final account lock waits must be observed',
  { skip: !process.env.TEST_DB_URL && 'requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks', timeout: 30000 }, async t => {
    const url = new URL(process.env.TEST_DB_URL);
    assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
    assert.equal(url.pathname, '/hp_test', 'only disposable fixtures');
    const dbPort = Number(url.port);
    assert.ok(dbPort >= 18000 && dbPort <= 18019, 'stay within the J2F port range');
    url.searchParams.set('application_name', 'fixj2_lock_probe');
    const ports = Array.from({ length: 20 }, (_, i) => 18000 + i).filter(p => p !== dbPort);
    const server = await bootTestServer({ TRANSPORT: 'ws', DB_DRIVER: 'pg', DB_URL: url.href,
      DB_POOL_MAX: '8', INVITE_REQUIRED: 'false', HP_VOICE_ENABLED: 'false', DEMO_PUBLIC: 'false' },
    { ports: { game: ports[0], admin: ports[1] } });
    let release = () => {}, blocker, client;
    t.after(async () => {
      release();
      await blocker?.catch(() => {});
      await client?.terminate();
      await server.app.stop();
    });
    const db = server.app.db;
    const id = await makeAccount(db, `Khoa${randomUUID().slice(0, 8)}#0001`);
    await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [id]);
    const ticket = server.app.get('tickets').issue(id);
    let entered;
    const inserted = new Promise(resolve => { entered = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    // The FK holds KEY SHARE on accounts until COMMIT, without changing status
    // or age_band. FOR UPDATE must wait. A timed ban does not update accounts.
    blocker = db.tx(async q => {
      await q.query(`INSERT INTO sanctions (account_id,kind,until,reason,source)
        VALUES ($1,'ban',now()+interval '60 seconds','lock probe','admin')`, [id]);
      entered();
      await gate;
    });
    await Promise.race([inserted, blocker.then(() => { throw new Error('blocker ended before the gate'); })]);
    client = await Client.open(server.ws + '/play');
    client.hello(ticket.ticket);
    let waiting = false;
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      const row = await db.one(`SELECT count(*)::int AS n FROM pg_stat_activity
        WHERE application_name='fixj2_lock_probe' AND wait_event_type='Lock' AND query LIKE '%FOR UPDATE%'`);
      if (row.n > 0) { waiting = true; break; }
      await sleep(50);
    }
    assert.equal(waiting, true, 'observe an actual final-read row-lock wait, not an assumed delay');
    release();
    await blocker;
    const reply = await client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM, 5000);
    assert.equal(reply.op, S2C.SYSTEM, 'the committed timed ban must prevent WELCOME');
    assert.equal(reply.code, SYS.BANNED);
    assert.equal((await client.closedP).code, CLOSE.BANNED);
    assert.equal(server.app.get('sessions').get(id), null);
  });
