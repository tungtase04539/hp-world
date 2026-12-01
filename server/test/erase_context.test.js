// D0-15 fix round — erase and report snapshots (findings S-1 / S-2).
// A report context is a server-side snapshot of the chat around the reported moment. It can hold lines of the account
// being erased: its own lines in a report it sent (who 'reporter'), and bystander lines in a report between two other
// players. Erasing must leave an anonymous placeholder in exactly those places, keep a report ABOUT the erased account
// untouched (the other player's safety record, spec D0-15), and clear the filter's automatic reports about it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore } from './core_util.mjs';
import { makeAccount, recordingBus, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { eraseAccount } from '../src/admin/erase.js';
import { CHANNEL, REPORT_REASON, REPORT_CODE } from '../../js/shared/protocol.js';

function eraseHarness(db, chat) {
  return { db, log: { warn() {}, info() {}, error() {} }, has: (n) => n === 'chat', get: () => chat };
}

test('S-1/S-2: erase redacts the erased account’s lines in every context, keeps reports ABOUT it, clears filter reports', async () => {
  const s = await bootCore();
  const db = s.app.db;
  try {
    const A = await makeAccount(db, 'BiXoa#3001');
    const B = await makeAccount(db, 'Dich#3002');
    const C = await makeAccount(db, 'BaoCao#3003');
    let t = Date.now();
    const now = () => t;
    now.advance = (ms) => { t += ms; };
    const chat = createChat({ db, bus: recordingBus(), now });
    await chat.init();

    const SA = session(A, 'BiXoa#3001', { x: 0, z: 0 });
    const SB = session(B, 'Dich#3002', { x: 0, z: 0 });
    const SC = session(C, 'BaoCao#3003', { x: 0, z: 0 });
    const aLine = await chat.handle(SA, CHANNEL.SAY, 'chào buổi sáng cả nhà');
    const bLine = await chat.handle(SB, CHANNEL.SAY, 'hôm nay trời đẹp ghê');
    const cLine = await chat.handle(SC, CHANNEL.SAY, 'mình cũng thấy thế');
    assert.equal(aLine.ok && bLine.ok && cLine.ok, true);

    // A reports B: the snapshot has A's own line (who 'reporter')
    const r1 = await chat.report(SA, B, REPORT_REASON.HARASSMENT, bLine.ref);
    assert.equal(r1.code, REPORT_CODE.OK);
    now.advance(11_000);
    // C reports B: A's line is only a bystander in that snapshot
    const r2 = await chat.report(SC, B, REPORT_REASON.SPAM, bLine.ref);
    assert.equal(r2.code, REPORT_CODE.OK);
    now.advance(11_000);
    // C reports A: this report is ABOUT the erased account and must stay exactly as it is
    const r3 = await chat.report(SC, A, REPORT_REASON.OTHER, aLine.ref);
    assert.equal(r3.code, REPORT_CODE.OK);

    const read = async (id) => (await db.one('SELECT * FROM reports WHERE id = $1', [id]));
    const aboutBefore = await read(r3.reportId);
    assert.equal(aboutBefore.context.length, 3, 'A, B and C lines are all in the snapshot');

    const out = await eraseAccount(eraseHarness(db, chat), A, { actor: 'token' });

    assert.equal(out.reportsAsReporter, 1, 'the report A sent');
    assert.equal(out.contextRedacted, 2, 'the report A sent + the bystander report');
    assert.equal(out.filterReportsCleared, 0);

    const byA = await read(r1.reportId);
    assert.equal(byA.reporter_id, null);
    assert.equal(byA.reporter_name, null);
    assert.equal(byA.reporter_ip, null);
    assert.equal(byA.context.length, 3, 'order and length survive');
    const aEl = byA.context.find((e) => e.name === 'người chơi đã xoá');
    assert.ok(aEl, 'A’s own line is the redacted one');
    assert.equal(aEl.erased, true);
    assert.equal(aEl.text, '[đã xoá]');
    assert.equal(aEl.who, 'reporter', 'who / ref / at are kept so the evidence order does not move');
    assert.equal(Object.hasOwn(aEl, 'accountId'), false);
    assert.equal(Object.hasOwn(aEl, 'raw'), false);
    assert.equal(Object.hasOwn(aEl, 'reasons'), false);
    assert.ok(byA.context.some((e) => e.accountId === B && e.text === 'hôm nay trời đẹp ghê'), 'B’s line is untouched');
    assert.ok(byA.context.some((e) => e.accountId === C && e.text === 'mình cũng thấy thế'), 'C’s line is untouched');

    const byC = await read(r2.reportId);
    assert.equal(byC.context.length, 3);
    const bystander = byC.context.find((e) => e.erased === true);
    assert.ok(bystander, 'A appears only as a bystander here and is still redacted');
    assert.equal(bystander.text, '[đã xoá]');
    assert.equal(Object.hasOwn(bystander, 'accountId'), false);
    assert.ok(byC.context.some((e) => e.accountId === B), 'the target line stays');

    const aboutAfter = await read(r3.reportId);
    assert.deepEqual(aboutAfter.context, aboutBefore.context, 'a report ABOUT the erased account keeps its context');
    assert.equal(aboutAfter.target_name, aboutBefore.target_name);

    const left = await db.one(`SELECT count(*)::int AS n FROM reports
      WHERE id IN ($1, $2) AND EXISTS (SELECT 1 FROM jsonb_array_elements(context) e WHERE e->>'accountId' = $3)`,
    [r1.reportId, r2.reportId, A]);
    assert.equal(left.n, 0, 'no context of those reports names the erased account');
  } finally { await s.app.stop('test'); }
});

test('S-2: a filter report about the erased account loses its nickname and its own blocked line', async () => {
  const s = await bootCore();
  const db = s.app.db;
  try {
    const A = await makeAccount(db, 'TreBiXoa#3004');
    const at = new Date().toISOString();
    const ctx = JSON.stringify([
      { ref: 5, at, name: 'TreBiXoa#3004', accountId: A, text: 'nhà con ở số 12 đường XYZ', action: 'block', who: 'target', mark: true },
    ]);
    // Đợt 1 (spec §0 luật 11): an OPEN filter report is held as evidence (erase_hold.test.js); the Đợt 0 purge applies
    // to a report that has been handled — 'actioned' here.
    const rep = await db.one(`INSERT INTO reports (source, target_id, target_name, reason, detail, context, status)
      VALUES ('filter', $1, 'TreBiXoa#3004', 0, 'self_harm,address', $2::jsonb, 'actioned') RETURNING id`, [A, ctx]);
    const chat = createChat({ db: null });
    const out = await eraseAccount(eraseHarness(db, chat), A, {});
    assert.equal(out.filterReportsCleared, 1);
    const row = await db.one('SELECT context, target_name, purged_at FROM reports WHERE id = $1', [rep.id]);
    assert.deepEqual(row.context, [], 'the snapshot built from the child’s own line is gone');
    assert.equal(row.target_name, null, 'the nickname is gone');
    assert.ok(row.purged_at, 'purged_at is stamped');
    // idempotent: erasing again changes nothing and reports the same zero
    const again = await eraseAccount(eraseHarness(db, chat), A, {});
    assert.equal(again.filterReportsCleared, 0);
    assert.equal(again.contextRedacted, 0);
  } finally { await s.app.stop('test'); }
});
