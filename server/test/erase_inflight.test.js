// D0-15 fix round — finding S-3: a report INSERT that is already in flight when the owner erases the account must not
// commit the reporter's identity (and chat lines) after the anonymising UPDATE. report() refuses an erased reporter
// twice (entry + right before the INSERT) AND the INSERT itself is atomic: INSERT … SELECT … WHERE NOT EXISTS
// (SELECT 1 FROM accounts WHERE id = reporter AND status = 'deleted'), so a report whose row is only written after the
// tombstone commits inserts nothing and answers UNKNOWN_TARGET, exactly like a missing target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore } from './core_util.mjs';
import { makeAccount, recordingBus, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { eraseAccount } from '../src/admin/erase.js';
import { CHANNEL, REPORT_REASON, REPORT_CODE } from '../../js/shared/protocol.js';

test('S-3: a report() held at its INSERT while the account is erased writes no row and keeps no identity', async () => {
  const s = await bootCore();
  const db = s.app.db;
  try {
    const target = await makeAccount(db, 'Dich#3101');
    const reporter = await makeAccount(db, 'NguoiBao#3102');
    let t = Date.now();
    const now = () => t;
    now.advance = (ms) => { t += ms; };

    // Gate the reports INSERT: the statement is handed to the database only after `release()`, i.e. it is "in flight"
    // exactly across the erase transaction (the pre-INSERT `gone` check has already passed).
    let hit, release;
    const hitP = new Promise((r) => { hit = r; });
    const relP = new Promise((r) => { release = r; });
    let armed = false, gated = false;
    const gdb = new Proxy(db, {
      get(dbTarget, key) {
        if (key === 'one') {
          return async (sql, params) => {
            if (armed && !gated && /INSERT INTO reports/i.test(sql)) { gated = true; hit(); await relP; }
            return dbTarget.one(sql, params);
          };
        }
        const v = dbTarget[key];
        return typeof v === 'function' ? v.bind(dbTarget) : v;
      },
    });
    const chat = createChat({ db: gdb, bus: recordingBus(), now });
    await chat.init();

    const ST = session(target, 'Dich#3101', { x: 0, z: 0 });
    const SR = session(reporter, 'NguoiBao#3102', { x: 1, z: 0 });
    const targetLine = await chat.handle(ST, CHANNEL.SAY, 'xin chào mọi người');
    const reporterLine = await chat.handle(SR, CHANNEL.SAY, 'mình thấy bạn ấy nói vậy');
    assert.equal(targetLine.ok, true);
    assert.equal(reporterLine.ok, true);

    armed = true;
    const pending = chat.report(SR, target, REPORT_REASON.HARASSMENT, targetLine.ref);
    await hitP;   // the INSERT is queued, the reporter still exists at this instant

    const fakeApp = { db, log: { warn() {}, info() {}, error() {} }, has: (n) => n === 'chat', get: () => chat };
    const out = await eraseAccount(fakeApp, reporter, { actor: 'token' });
    assert.equal(out.reportsAsReporter, 0, 'the in-flight row did not exist for the first transaction');
    release();

    const res = await pending;
    assert.equal(res.ok, false);
    assert.equal(res.code, REPORT_CODE.UNKNOWN_TARGET, 'an erased reporter is answered like an unknown target');

    const rows = (await db.query(`SELECT reporter_id, reporter_name FROM reports WHERE reporter_id = $1 OR reporter_name = $2`,
      [reporter, 'NguoiBao#3102'])).rows;
    assert.equal(rows.length, 0, 'no report row keeps the erased reporter id or name');
    assert.equal((await db.query('SELECT count(*)::int AS n FROM reports WHERE target_id = $1', [target])).rows[0].n, 0);
    // the tombstone really is there and the chat line was not resurrected either
    assert.equal((await db.one('SELECT status FROM accounts WHERE id = $1', [reporter])).status, 'deleted');
    assert.equal((await db.query('SELECT count(*)::int AS n FROM chat_log WHERE account_id = $1', [reporter])).rows[0].n, 0);
  } finally { await s.app.stop('test'); }
});
