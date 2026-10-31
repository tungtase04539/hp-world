import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { Client } from './core_util.mjs';
import { makeAccount } from './helpers/safety.mjs';
import { nullLogger } from '../src/log.js';
import { S2C, SYS, KICK_REASON, CLOSE } from '../../js/shared/protocol.js';

for (const finalBand of ['13-15', '14-15']) for (const publicDemo of [true, false]) {
  test(`J2: final HELLO band 16-17 -> ${finalBand}, demo.public=${publicDemo}`, async t => {
    const errors = [];
    const log = { ...nullLogger, child() { return this; }, error(message, fields) { errors.push(`${message}: ${fields?.err?.message}`); } };
    const server = await bootTestServer({ TRANSPORT: 'ws', INVITE_REQUIRED: 'false', HP_VOICE_ENABLED: 'false', DEMO_PUBLIC: String(publicDemo) },
      { ports: { game: 18000, admin: 18001 }, log });
    t.after(() => server.app.stop());
    const accountId = await makeAccount(server.app.db, 'KhachTuoi#0001');
    await server.app.db.query("UPDATE accounts SET age_band = '16-17' WHERE id = $1", [accountId]);
    const ticket = server.app.get('tickets').issue(accountId);
    const db = server.app.db, original = db.one.bind(db), originalTx = db.tx.bind(db);
    let changes = 0;
    // The task's literal 13-15 is not a schema band (12-13/14-15 are). Test that read-boundary value too,
    // while also exercising a real committed 14-15 downgrade without changing the schema constraint.
    const finalRow = row => changes && finalBand === '13-15' && row?.age_band === '14-15'
      ? { ...row, age_band: finalBand } : row;
    db.tx = fn => originalTx(q => fn({ ...q, one: async (...args) => finalRow(await q.one(...args)) }));
    db.one = async (sql, args) => {
      const row = await original(sql, args);
      if (sql === 'SELECT status, age_band FROM accounts WHERE id = $1' && args[0] === accountId && !changes) {
        assert.equal(row.age_band, '16-17');
        await db.query("UPDATE accounts SET age_band = '14-15' WHERE id = $1", args);
        changes++;
      }
      return finalRow(row);
    };
    t.after(() => { db.one = original; db.tx = originalTx; });
    const client = await Client.open(server.ws + '/play');
    t.after(() => client.terminate());
    client.hello(ticket.ticket);
    const message = await client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM);
    assert.equal(changes, 1, `the band change commits between the fresh and final account reads (op=${message.op}, code=${message.code}; ${errors.join('; ')})`);
    if (publicDemo) {
      assert.equal(message.op, S2C.SYSTEM, 'under-16 public demo must not receive WELCOME');
      assert.equal(message.code, SYS.KICK);
      assert.equal(message.arg, KICK_REASON.ADMIN);
      assert.equal((await client.closedP).code, CLOSE.KICKED);
      assert.equal(server.app.get('sessions').get(accountId), null, 'no attach');
      assert.equal(client.all.some(m => m.op === S2C.WELCOME), false);
    } else {
      assert.equal(message.op, S2C.WELCOME);
      assert.equal(server.app.get('sessions').get(accountId).ageBand, finalBand);
    }
  });
}
