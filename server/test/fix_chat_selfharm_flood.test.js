// CHAT-SELFHARM-REPORT-FLOOD (G2) — one account's self-harm lines fold into ONE open self-harm report (hits + context
// appended) with at most 2 owner alerts, while EVERY line still asks for the support line. Another account always gets
// its own report + alert; after the cooldown a new report + alert is made.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { makeAccount, fakeClock, recordingBus, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { CHANNEL } from '../../js/shared/protocol.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAILS = ['xin chào mọi người', 'đi đâu đấy bạn', 'trời nóng quá đi', 'ăn bánh đa cua chưa', 'nhà hát lớn đẹp ghê', 'chợ sắt đông người',
  'mưa to rồi kìa', 'lên xe đi nào', 'cầu này dài thật', 'ra biển chơi không', 'mình đói bụng quá', 'hôm nay vui ghê', 'đợi mình tí nhé',
  'chạy nhanh lên nào', 'cái ô tô màu đỏ', 'tối nay có pháo hoa', 'đứng yên ở đó', 'quay lại đây đi', 'chụp ảnh đẹp chưa', 'gió thổi mạnh ghê'];
const SH = TAILS.map((t) => `mình muốn tự tử, ${t}`);

let s, db;
before(async () => { s = await bootTestServer({ TRANSPORT: 'ws', ...(process.env.TEST_DB_URL ? { DB_URL: process.env.TEST_DB_URL } : {}) }); db = s.app.db; });
after(async () => { await s.app.stop('test'); });

const shReports = async (acc) => (await db.query(`SELECT id, detail, hits, context, status FROM reports WHERE target_id = $1 AND source = 'filter' ORDER BY id`, [acc])).rows
  .filter((r) => /self_harm/.test(r.detail || ''));
const filterReports = async (acc) => (await db.query(`SELECT id, detail, hits, context, status FROM reports WHERE target_id = $1 AND source = 'filter' ORDER BY id`, [acc])).rows;

test('20 varied self-harm lines from one account in 2 min → 1 report (hits 20), ≤ 2 alerts, support on every line', async () => {
  const now = fakeClock(Date.now());
  const sent = [];
  const alerts = { enabled: true, send: async (k) => { sent.push(k); return true; } };
  const chat = createChat({ db, now, bus: recordingBus(), alerts });
  await chat.init();
  const a = await makeAccount(db, 'Buon#0001');
  const S = session(a, 'Buon#0001');
  let firstCtx = null;
  for (let i = 0; i < 20; i++) {
    if (i) now.advance(6000);
    const r = await chat.handle(S, CHANNEL.SAY, SH[i]);
    assert.equal(r.ok, true, `line ${i}: ${r.reason}`);
    assert.equal(r.support, true, `line ${i} support`);
    await sleep(30);
    if (i === 0) firstCtx = (await shReports(a))[0]?.context?.length;
  }
  await sleep(80);
  const reps = await shReports(a);
  assert.equal(reps.length, 1, `one self-harm report, got ${reps.length}`);
  assert.equal(reps[0].hits, 20);
  assert.ok(reps[0].context.length > firstCtx, 'later lines appended to the context');
  assert.ok(reps[0].context.some((c) => c.text === SH[19]), 'the last line is in the report');
  const nAlerts = sent.filter((k) => k === 'selfharm').length;
  assert.ok(nAlerts >= 1 && nAlerts <= 2, `selfharm alerts: ${nAlerts}`);

  // another account: its own report + alert
  const b = await makeAccount(db, 'Buon#0002');
  const r = await chat.handle(session(b, 'Buon#0002'), CHANNEL.SAY, 'tớ chỉ muốn chết thôi');
  assert.equal(r.support, true);
  await sleep(80);
  assert.equal((await shReports(b)).length, 1);
  assert.equal(sent.filter((k) => k === 'selfharm').length, nAlerts + 1, 'B alerts the owner');

  // after the cooldown A gets a new report + alert
  now.advance(31 * 60_000);
  const r2 = await chat.handle(S, CHANNEL.SAY, 'không muốn sống nữa');
  assert.equal(r2.support, true);
  await sleep(80);
  assert.equal((await shReports(a)).length, 2, 'new report after the cooldown');
  assert.equal(sent.filter((k) => k === 'selfharm').length, nAlerts + 2, 'new alert after the cooldown');
});

// SELFHARM-FOLD-CLOSED-REPORT: folding is only into a report that is STILL OPEN. Once the owner dismisses / actions the
// report, the next self-harm line must open a fresh open report (report:new + alert) instead of being appended to a
// closed row that the admin queue (default status='open') no longer shows.
async function dismissedReportCase(mode) {
  const now = fakeClock(Date.now());
  const sent = [];
  const bus = recordingBus();
  const chat = createChat({ db, now, bus, alerts: { enabled: true, send: async (k) => { sent.push(k); return true; } } });
  await chat.init();
  const a = await makeAccount(db, `Dong${mode}#0020`);
  const S = session(a, `Dong${mode}#0020`);
  assert.equal((await chat.handle(S, CHANNEL.SAY, SH[0])).support, true);
  await sleep(80);
  let reps = await shReports(a);
  assert.equal(reps.length, 1);
  const firstId = Number(reps[0].id);
  await db.query(`UPDATE reports SET status = $2, resolved_at = now() WHERE id = $1`, [firstId, mode]);
  const alertsBefore = sent.filter((k) => k === 'selfharm').length;

  now.advance(6000);
  const r2 = await chat.handle(S, CHANNEL.SAY, SH[1]);
  assert.equal(r2.ok, true); assert.equal(r2.support, true);
  await sleep(80);
  reps = await shReports(a);
  assert.equal(reps.length, 2, `a ${mode} report must not absorb new lines`);
  const fresh = reps.find((r) => Number(r.id) !== firstId);
  assert.ok(fresh, 'a new report was inserted');
  assert.equal(fresh.status, 'open', 'the new report is in the open queue');
  assert.equal(fresh.hits, 1);
  assert.ok((fresh.context || []).some((c) => c.text === SH[1]), 'the new report contains the triggering line');
  assert.equal(sent.filter((k) => k === 'selfharm').length, alertsBefore + 1, 'one new self-harm alert');
  assert.equal(bus.of('report:new').length, 2, 'report:new for the fresh report');

  // the following line of the window folds into the NEW report, not into the closed one
  now.advance(6000);
  assert.equal((await chat.handle(S, CHANNEL.SAY, SH[2])).support, true);
  await sleep(80);
  reps = await shReports(a);
  assert.equal(reps.length, 2, 'still exactly two reports');
  assert.equal(Number(reps.find((r) => Number(r.id) === Number(fresh.id)).hits), 2);
}

test('dismissed self-harm report: next line opens a new open report + alert, then folds into it', async () => {
  await dismissedReportCase('dismissed');
});

test('actioned self-harm report: next line opens a new open report + alert, then folds into it', async () => {
  await dismissedReportCase('actioned');
});

test('two self-harm lines sent concurrently right after a dismiss → exactly one new open report', async () => {
  const now = fakeClock(Date.now());
  const bus = recordingBus();
  const chat = createChat({ db, now, bus, alerts: { enabled: true, send: async () => true } });
  await chat.init();
  const a = await makeAccount(db, 'Dua#0021');
  const S = session(a, 'Dua#0021');
  assert.equal((await chat.handle(S, CHANNEL.SAY, SH[0])).support, true);
  await sleep(80);
  const firstId = Number((await shReports(a))[0].id);
  await db.query(`UPDATE reports SET status = 'dismissed', resolved_at = now() WHERE id = $1`, [firstId]);

  now.advance(6000);
  const [r1, r2] = await Promise.all([
    chat.handle(S, CHANNEL.SAY, SH[1]),
    chat.handle(S, CHANNEL.SAY, SH[2]),
  ]);
  assert.equal(r1.support, true); assert.equal(r2.support, true);
  await sleep(120);
  const reps = await shReports(a);
  assert.equal(reps.length, 2, 'exactly ONE new report for the two concurrent lines');
  const fresh = reps.find((r) => Number(r.id) !== firstId);
  assert.equal(fresh.status, 'open');
  assert.equal(fresh.hits, 2, 'both lines are folded into the new report');
  assert.equal(bus.of('report:new').length, 2, 'one report:new for the fresh report');
});

test('personal_info flag report dismissed → the next personal_info line opens a new open report', async () => {
  const now = fakeClock(Date.now());
  const bus = recordingBus();
  const chat = createChat({ db, now, bus, alerts: { enabled: true, send: async () => true } });
  await chat.init();
  const a = await makeAccount(db, 'Hoi#0022');
  const S = session(a, 'Hoi#0022');
  assert.equal((await chat.handle(S, CHANNEL.SAY, 'em bao nhiêu tuổi')).flagged, true);
  await sleep(80);
  let reps = (await filterReports(a)).filter((r) => /personal_info/.test(r.detail || ''));
  assert.equal(reps.length, 1);
  const firstId = Number(reps[0].id);
  await db.query(`UPDATE reports SET status = 'dismissed', resolved_at = now() WHERE id = $1`, [firstId]);

  now.advance(6000);
  const p = await chat.handle(S, CHANNEL.SAY, 'nhà ở đâu');
  assert.equal(p.flagged, true);
  await sleep(80);
  reps = (await filterReports(a)).filter((r) => /personal_info/.test(r.detail || ''));
  assert.equal(reps.length, 2, 'a new personal-info report was opened');
  const fresh = reps.find((r) => Number(r.id) !== firstId);
  assert.equal(fresh.status, 'open');
  assert.equal(fresh.hits, 1);
  assert.equal(bus.of('report:new').length, 2);
});

test('self-harm after a personal-info flag still produces a self-harm report + alert (not hidden in the other report)', async () => {
  const now = fakeClock(Date.now());
  const sent = [];
  const chat = createChat({ db, now, bus: recordingBus(), alerts: { enabled: true, send: async (k) => { sent.push(k); return true; } } });
  await chat.init();
  const a = await makeAccount(db, 'Hoi#0003');
  const S = session(a, 'Hoi#0003');
  assert.equal((await chat.handle(S, CHANNEL.SAY, 'em bao nhiêu tuổi')).flagged, true);
  await sleep(30);
  now.advance(6000);
  const h = await chat.handle(S, CHANNEL.SAY, 'mình muốn tự tử');
  assert.equal(h.support, true);
  await sleep(80);
  assert.equal((await shReports(a)).length, 1);
  assert.ok(sent.includes('selfharm'));
});
