import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { Client } from './core_util.mjs';
import { makeAccount } from './helpers/safety.mjs';
import { S2C, SYS, CLOSE, KICK_REASON } from '../../js/shared/protocol.js';
import { GW } from '../src/game/gateway.js';

let server, db, serial = 0;
before(async () => {
  server = await bootTestServer({ TRANSPORT: 'ws', INVITE_REQUIRED: 'false', HP_VOICE_ENABLED: 'false', DEMO_PUBLIC: 'false' },
    { ports: { game: 18000, admin: 18001 } });
  db = server.app.db;
});
after(() => server?.app.stop());

const isFinal = sql => sql.includes('FOR UPDATE') && sql.includes('FROM accounts');
const freshSql = 'SELECT status, age_band FROM accounts WHERE id = $1';

async function hello(t, change, { count = false, failFinal = false } = {}) {
  const id = await makeAccount(db, `Cuoi${++serial}#0001`);
  await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [id]);
  const ticket = server.app.get('tickets').issue(id);
  const originalOne = db.one, originalTx = db.tx;
  const passes = [];
  let changed = false;
  db.one = async (sql, args) => {
    if (isFinal(sql)) {
      passes.push([sql]);
      if (failFinal) throw new Error('fixture final read failure');
    }
    const row = await originalOne(sql, args);
    if (sql === freshSql && args[0] === id && !changed) {
      changed = true;
      await change?.(id);
    }
    return row;
  };
  // Also count the old J2 transaction's control statements and second SELECT.
  // This test must fail with 4 statements/pass on J2, not silently miss that path.
  db.tx = async fn => {
    const statements = ['BEGIN'];
    let final = false;
    const result = await originalTx(q => fn({ ...q, one: async (sql, args) => {
      statements.push(sql);
      if (isFinal(sql)) {
        final = true;
        if (failFinal) throw new Error('fixture final read failure');
      }
      return q.one(sql, args);
    } }));
    if (final) passes.push([...statements, 'COMMIT']);
    return result;
  };
  t.after(() => { db.one = originalOne; db.tx = originalTx; });
  const client = await Client.open(server.ws + '/play');
  t.after(() => client.terminate());
  client.hello(ticket.ticket);
  const message = await client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM, 5000);
  assert.equal(changed, true, 'mutation must commit after fresh and before final read');
  if (count) {
    assert.ok(passes.length > 0, 'observe the actual final-read stage');
    for (const statements of passes) {
      // J2F review (31/10): the row lock and the sanction read must stay two statements in one
      // transaction, so the sanction read takes its snapshot AFTER any lock wait (PostgreSQL
      // repro: j2_hello_final_lock_pg.test.js). A merged single SELECT misses a ban committed then.
      assert.equal(statements.length, 4, statements.join('\n'));
      assert.equal(statements[0], 'BEGIN');
      assert.match(statements[1], /FOR UPDATE/);
      assert.doesNotMatch(statements[1], /sanctions/);
      assert.match(statements[2], /permanent_ban/);
      assert.doesNotMatch(statements[2], /FOR UPDATE/);
      assert.equal(statements[3], 'COMMIT');
    }
  }
  return { id, client, message, passes };
}

for (const changedBand of [false, true]) test(`J2F: final read is a row lock then a separate sanction statement per pass, band changes=${changedBand}`, async t => {
  const r = await hello(t, changedBand ? id => db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [id]) : null, { count: true });
  assert.equal(r.message.op, S2C.WELCOME);
  assert.equal(r.passes.length, changedBand ? 2 : 1);
  assert.equal(server.app.get('sessions').get(r.id).ageBand, changedBand ? '14-15' : '16-17');
});

for (const state of ['missing', 'deleted', 'banned', 'u12']) test(`J2F: final account state ${state} keeps its refusal`, async t => {
  const r = await hello(t, async id => {
    if (state === 'missing') await db.query('DELETE FROM accounts WHERE id=$1', [id]);
    else if (state === 'u12') await db.query("UPDATE accounts SET age_band='u12' WHERE id=$1", [id]);
    else await db.query('UPDATE accounts SET status=$2, age_band=NULL WHERE id=$1', [id, state]);
  });
  assert.equal(r.message.op, S2C.SYSTEM);
  assert.equal(r.message.code, state === 'banned' ? SYS.BANNED : SYS.KICK);
  assert.equal(r.message.arg, state === 'banned' ? GW.BAN_FOREVER : state === 'u12' ? KICK_REASON.ADMIN : KICK_REASON.ACCOUNT_DELETED);
  assert.equal((await r.client.closedP).code, state === 'banned' ? CLOSE.BANNED : CLOSE.KICKED);
  assert.equal(server.app.get('sessions').get(r.id), null);
});

test('J2F: deletion during the changed-band budget await still wins over age mismatch', async t => {
  const playtime = server.app.get('playtime'), blocked = playtime.blocked;
  let changePending = false;
  playtime.blocked = async (id, band) => {
    if (changePending) {
      changePending = false;
      await db.query("UPDATE accounts SET status='deleted', age_band=NULL WHERE id=$1", [id]);
    }
    return blocked(id, band);
  };
  t.after(() => { playtime.blocked = blocked; });
  const r = await hello(t, async id => {
    await db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [id]);
    changePending = true;
  });
  assert.equal(r.passes.length, 2);
  assert.equal(r.message.op, S2C.SYSTEM);
  assert.equal(r.message.code, SYS.KICK);
  assert.equal(r.message.arg, KICK_REASON.ACCOUNT_DELETED);
  assert.equal((await r.client.closedP).code, CLOSE.KICKED);
  assert.equal(server.app.get('sessions').get(r.id), null);
});

test('J2F: repeated band changes keep the four-pass bound and fail closed', async t => {
  const playtime = server.app.get('playtime'), blocked = playtime.blocked;
  let changing = false, rechecks = 0;
  playtime.blocked = async (id, band) => {
    if (changing) {
      rechecks++;
      await db.query('UPDATE accounts SET age_band=$2 WHERE id=$1', [id, band === '14-15' ? '16-17' : '14-15']);
    }
    return blocked(id, band);
  };
  t.after(() => { playtime.blocked = blocked; });
  const r = await hello(t, async id => {
    await db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [id]);
    changing = true;
  });
  assert.equal(rechecks, 4);
  assert.equal(r.passes.length, 5);
  assert.equal(r.message.op, S2C.SYSTEM);
  assert.equal(r.message.code, SYS.BACKOFF);
  assert.equal((await r.client.closedP).code, CLOSE.GOING_AWAY);
  assert.equal(server.app.get('sessions').get(r.id), null);
});

const sanctionCases = [
  ['timed ban', 'ban', 'future', false, true], ['permanent ban', 'ban', null, false, true],
  ['expired ban', 'ban', 'past', false, false], ['revoked permanent ban', 'ban', null, true, false],
  ['mute', 'mute', null, false, false], ['shadow', 'shadow', 'future', false, false],
  ['expired mute', 'mute', 'past', false, false], ['warn', 'warn', null, false, false],
];
for (const [name, kind, until, revoked, ban] of sanctionCases) test(`J2F: final read preserves ${name}`, async t => {
  const started = Date.now() - 1000;
  const r = await hello(t, id => db.query(`INSERT INTO sanctions (account_id,kind,starts_at,until,revoked_at)
    VALUES ($1,$2,$3,$4,$5)`, [id, kind, new Date(started), until ? new Date(Date.now() + (until === 'future' ? 60000 : -60000)) : null,
    revoked ? new Date() : null]));
  if (ban) {
    assert.equal(r.message.op, S2C.SYSTEM);
    assert.equal(r.message.code, SYS.BANNED);
    if (until) assert.ok(r.message.arg > 0 && r.message.arg <= 60);
    else assert.equal(r.message.arg, GW.BAN_FOREVER);
    assert.equal((await r.client.closedP).code, CLOSE.BANNED);
    assert.equal(server.app.get('sessions').get(r.id), null);
  } else {
    assert.equal(r.message.op, S2C.WELCOME);
    assert.equal(server.app.get('sessions').get(r.id).lastSanctionMs, revoked || kind === 'warn' ? 0 : started);
  }
});

test('J2F: final SQL failure is BACKOFF, never attach', async t => {
  const r = await hello(t, null, { failFinal: true });
  assert.equal(r.message.op, S2C.SYSTEM);
  assert.equal(r.message.code, SYS.BACKOFF);
  assert.equal((await r.client.closedP).code, CLOSE.GOING_AWAY);
  assert.equal(server.app.get('sessions').get(r.id), null);
});
