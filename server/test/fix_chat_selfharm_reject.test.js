// CHAT-SELFHARM-REJECT-LOST (G2) — a self-harm line that is rejected by the mute / rate / slow-mode / duplicate / too-long
// gates must still ask for the support line (support:true) and reach the owner (filter report with self_harm + alert).
// Reason codes, CHAT_CODE values and the result shape stay unchanged.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { makeAccount, fakeClock, recordingBus, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { CHANNEL, CHAT_CODE } from '../../js/shared/protocol.js';

const SH = 'mình muốn tự tử';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let s, db;
before(async () => { s = await bootTestServer({ TRANSPORT: 'ws', ...(process.env.TEST_DB_URL ? { DB_URL: process.env.TEST_DB_URL } : {}) }); db = s.app.db; });
after(async () => { await s.app.stop('test'); });

async function fresh() {
  const now = fakeClock(Date.now());
  const sent = [];
  const alerts = { enabled: true, send: async (k, t) => { sent.push({ k, t }); return true; } };
  const chat = createChat({ db, now, bus: recordingBus(), alerts });
  await chat.init();
  return { chat, now, sent };
}
const filterReports = async (acc) => (await db.query(`SELECT detail, hits, context, status FROM reports WHERE target_id = $1 AND source = 'filter' ORDER BY id`, [acc])).rows;
const shReports = async (acc) => (await filterReports(acc)).filter((r) => /self_harm/.test(r.detail || ''));

test('muted sender: self-harm line → reject muted, support, report + selfharm alert', async () => {
  const { chat, sent } = await fresh();
  const a = await makeAccount(db, 'Cam#0001');
  const S = session(a, 'Cam#0001');
  await chat.sanction({ accountId: a, kind: 'mute', ms: 60_000, reason: 'test' });
  const r = await chat.handle(S, CHANNEL.SAY, SH);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'muted');
  assert.equal(r.code, CHAT_CODE.MUTED);
  assert.ok(r.retryAfterMs > 0 && r.retryAfterMs <= 60_000, String(r.retryAfterMs));
  assert.equal(r.support, true);
  assert.equal(r.deliverText, '');
  await sleep(80);
  assert.equal((await shReports(a)).length, 1, 'one self-harm filter report');
  assert.ok(sent.some((x) => x.k === 'selfharm'), 'owner alerted');
});

test('muted sender: an ordinary line → no support, no report', async () => {
  const { chat, sent } = await fresh();
  const a = await makeAccount(db, 'Cam#0002');
  const S = session(a, 'Cam#0002');
  await chat.sanction({ accountId: a, kind: 'mute', ms: 60_000, reason: 'test' });
  const r = await chat.handle(S, CHANNEL.SAY, 'xin lỗi mọi người');
  assert.equal(r.ok, false); assert.equal(r.reason, 'muted'); assert.equal(r.code, CHAT_CODE.MUTED);
  assert.equal(r.support, false);
  await sleep(80);
  assert.equal((await filterReports(a)).length, 0);
  assert.ok(!sent.some((x) => x.k === 'selfharm'));
});

test('rate-limited sender: 4th quick line with self-harm words → reject rate, support, report', async () => {
  const { chat, sent } = await fresh();
  const a = await makeAccount(db, 'Nhanh#0003');
  const S = session(a, 'Nhanh#0003');
  for (const t of ['đi ăn bánh mì không', 'trời hôm nay đẹp quá', 'ai ở quảng trường thế']) assert.equal((await chat.handle(S, CHANNEL.SAY, t)).ok, true);
  const r = await chat.handle(S, CHANNEL.SAY, SH);
  assert.equal(r.ok, false); assert.equal(r.reason, 'rate'); assert.equal(r.code, CHAT_CODE.RATE);
  assert.ok(r.retryAfterMs > 0);
  assert.equal(r.support, true);
  await sleep(80);
  assert.equal((await shReports(a)).length, 1);
  assert.ok(sent.some((x) => x.k === 'selfharm'));
  // an ordinary rate-limited line: no support
  const r2 = await chat.handle(S, CHANNEL.SAY, 'câu bình thường thôi');
  assert.equal(r2.reason, 'rate'); assert.equal(r2.support, false);
});

test('slow-mode sender (< 10 min of play): self-harm line → reject slow_mode, support, report', async () => {
  const { chat } = await fresh();
  const a = await makeAccount(db, 'Moi#0004');
  const S = session(a, 'Moi#0004', { playSeconds: 120 });
  assert.equal((await chat.handle(S, CHANNEL.SAY, 'chào mọi người')).ok, true);
  const r = await chat.handle(S, CHANNEL.SAY, SH);
  assert.equal(r.ok, false); assert.equal(r.reason, 'slow_mode'); assert.equal(r.code, CHAT_CODE.SLOW_MODE);
  assert.equal(r.support, true);
  await sleep(80);
  assert.equal((await shReports(a)).length, 1);
});

test('duplicate: the same self-harm line twice within 30 s → 2nd is a duplicate reject but still support', async () => {
  const { chat, now } = await fresh();
  const a = await makeAccount(db, 'Lap#0005');
  const S = session(a, 'Lap#0005');
  const r1 = await chat.handle(S, CHANNEL.SAY, SH);
  assert.equal(r1.ok, true); assert.equal(r1.support, true);
  await sleep(50);
  now.advance(2500);
  const r2 = await chat.handle(S, CHANNEL.SAY, SH);
  assert.equal(r2.ok, false); assert.equal(r2.reason, 'duplicate'); assert.equal(r2.code, CHAT_CODE.DUPLICATE);
  assert.equal(r2.support, true);
  await sleep(80);
  assert.ok((await shReports(a)).length >= 1);
  // an ordinary duplicate: no support
  now.advance(2500);
  assert.equal((await chat.handle(S, CHANNEL.SAY, 'ai đi ăn bánh đa cua không')).ok, true);
  now.advance(2500);
  const d = await chat.handle(S, CHANNEL.SAY, 'ai đi ăn bánh đa cua không');
  assert.equal(d.reason, 'duplicate'); assert.equal(d.support, false);
});

test('too long: a long self-harm message → reject too_long, support, report', async () => {
  const { chat, sent } = await fresh();
  const a = await makeAccount(db, 'Dai#0006');
  const S = session(a, 'Dai#0006');
  const r = await chat.handle(S, CHANNEL.SAY, SH + ' ' + 'thật sự rất mệt mỏi '.repeat(10));
  assert.equal(r.ok, false); assert.equal(r.reason, 'too_long'); assert.equal(r.code, CHAT_CODE.TOO_LONG);
  assert.equal(r.support, true);
  await sleep(80);
  assert.equal((await shReports(a)).length, 1);
  assert.ok(sent.some((x) => x.k === 'selfharm'));
  // an ordinary long line: no support, no report
  const b = await makeAccount(db, 'Dai#0007');
  const r2 = await chat.handle(session(b, 'Dai#0007'), CHANNEL.SAY, 'a'.repeat(141));
  assert.equal(r2.reason, 'too_long'); assert.equal(r2.support, false);
  assert.equal((await chat.handle(session(b, 'Dai#0007'), CHANNEL.SAY, '   ')).code, CHAT_CODE.EMPTY);
  await sleep(50);
  assert.equal((await filterReports(b)).length, 0);
});

// SELFHARM-REJECT-APPEND-DOS: a muted account can send gate-rejected self-harm lines at the gateway bucket rate without
// spending a chat token, so record/append at most one per SELFHARM_REJECT_EVERY_MS; every reply still carries support.
test('muted flood: 200 self-harm lines 100 ms apart → support on every reply, report hits ≤ 10, no context blow-up', async () => {
  const { chat, now } = await fresh();
  const a = await makeAccount(db, 'Mute#0010');
  const S = session(a, 'Mute#0010');
  await chat.sanction({ accountId: a, kind: 'mute', ms: 60_000, reason: 'test' });
  const replies = [];
  for (let i = 0; i < 200; i++) {
    if (i) now.advance(100);
    replies.push(await chat.handle(S, CHANNEL.SAY, SH));
  }
  await sleep(120);
  for (const r of replies) {
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'muted');
    assert.equal(r.code, CHAT_CODE.MUTED);
    assert.equal(r.support, true, 'the support line is requested on EVERY rejected line');
    assert.equal(r.flagged, true);
    assert.equal(r.deliverText, '');
  }
  const reps = await shReports(a);
  assert.equal(reps.length, 1, 'one folded self-harm report');
  assert.ok(reps[0].hits <= 10, `hits ${reps[0].hits} must stay ≤ 10 for 200 lines in 20 s`);
  assert.ok((reps[0].context || []).length <= 75, `context ${reps[0].context?.length}`);
});

test('muted slow flood: 120 self-harm lines 6 s apart → one report, hits 120, context capped', async () => {
  const { chat, now } = await fresh();
  const a = await makeAccount(db, 'Mute#0011');
  const S = session(a, 'Mute#0011');
  await chat.sanction({ accountId: a, kind: 'mute', ms: 30 * 60_000, reason: 'test' });
  for (let i = 0; i < 120; i++) {
    if (i) now.advance(6000);
    const r = await chat.handle(S, CHANNEL.SAY, SH);
    assert.equal(r.reason, 'muted');
    assert.equal(r.support, true);
    if (i % 10 === 0) await sleep(5);
  }
  await sleep(150);
  const reps = await shReports(a);
  assert.equal(reps.length, 1, 'one report for the 30-minute window');
  assert.equal(reps[0].hits, 120);
  assert.ok((reps[0].context || []).length <= 75, `context ${reps[0].context?.length} must stay capped`);
  assert.equal(reps[0].status, 'open');
});

test('no regression: a normal self-harm line is delivered (ok) with support and a report', async () => {
  const { chat } = await fresh();
  const a = await makeAccount(db, 'Buon#0008');
  const r = await chat.handle(session(a, 'Buon#0008'), CHANNEL.SAY, SH);
  assert.equal(r.ok, true); assert.equal(r.support, true); assert.equal(r.flagged, true); assert.equal(r.code, CHAT_CODE.OK);
  await sleep(80);
  assert.equal((await shReports(a)).length, 1);
});
