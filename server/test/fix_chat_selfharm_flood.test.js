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

const shReports = async (acc) => (await db.query(`SELECT id, detail, hits, context FROM reports WHERE target_id = $1 AND source = 'filter' ORDER BY id`, [acc])).rows
  .filter((r) => /self_harm/.test(r.detail || ''));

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
