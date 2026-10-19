// CHAT-REPORT-ANCHOR (G2) — a player report's chatRef is only an anchor (marked line + window centre) when it is the
// TARGET's own line and fresh; otherwise it is ignored: no mark, window = now, centred on the target's latest line.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { makeAccount, fakeClock, recordingBus, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { CHANNEL, REPORT_CODE, REPORT_REASON } from '../../js/shared/protocol.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let s, db;
before(async () => { s = await bootTestServer({ TRANSPORT: 'ws', ...(process.env.TEST_DB_URL ? { DB_URL: process.env.TEST_DB_URL } : {}) }); db = s.app.db; });
after(async () => { await s.app.stop('test'); });

let sceneN = 0;
async function scene() {
  const now = fakeClock(Date.now());
  const chat = createChat({ db, now, bus: recordingBus(), alerts: { enabled: true, send: async () => true } });
  await chat.init();
  const tag = 1000 + (++sceneN);
  const T = await makeAccount(db, `Dich#${tag}`);
  const X = await makeAccount(db, `Ba#${tag}`);
  const reps = [];
  for (let i = 0; i < 4; i++) reps.push(await makeAccount(db, `Bao${i}#${tag}`));
  const ST = session(T, `Dich#${tag}`, { x: 100, z: 100 });
  const SX = session(X, `Ba#${tag}`, { x: 500, z: 500 });
  const SR = reps.map((id, i) => session(id, `Bao${i}#${tag}`, { x: 900, z: 900 + i * 5 }));
  const say = async (S, text) => { now.advance(2100); const r = await chat.handle(S, CHANNEL.SAY, text); assert.equal(r.ok, true, text); return r.ref; };
  const oldRef = await say(ST, 'câu cũ từ hai tiếng trước');
  now.advance(2 * 60 * 60_000);
  const rRef = await say(SR[0], 'mày là đồ ngốc nghếch');
  const xRef = await say(SX, 'ai đi chợ sắt không');
  const t1 = await say(ST, 'đi đâu đấy bạn ơi');
  const t2 = await say(ST, 'mình đang ở cầu rào');
  return { chat, now, T, X, reps, SR, oldRef, rRef, xRef, t1, t2 };
}
const lastPlayerReport = async (rep, target) => db.one(`SELECT context, chat_ref FROM reports WHERE source = 'player' AND reporter_id = $1 AND target_id = $2 ORDER BY id DESC LIMIT 1`, [rep, target]);
function assertNoForeignMark(ctx, T) {
  for (const l of ctx) if (l.mark) assert.equal(l.accountId, T, `marked line belongs to ${l.accountId}, not the target`);
}

test("the reporter's own line as chatRef → not marked; window centred on the target's recent lines", async () => {
  const { chat, T, reps, SR, rRef, t2 } = await scene();
  assert.equal((await chat.report(SR[0], T, REPORT_REASON.HARASSMENT, rRef)).code, REPORT_CODE.OK);
  const rep = await lastPlayerReport(reps[0], T);
  assertNoForeignMark(rep.context, T);
  assert.ok(!rep.context.some((l) => l.mark), 'no mark at all');
  assert.ok(rep.context.some((l) => l.ref === t2 && l.accountId === T), "target's latest line is in the context");
});

test("a third party's line as chatRef → not marked, the third party's far-away line is not in the context", async () => {
  const { chat, T, X, reps, SR, xRef, t2 } = await scene();
  assert.equal((await chat.report(SR[1], T, REPORT_REASON.HARASSMENT, xRef)).code, REPORT_CODE.OK);
  const rep = await lastPlayerReport(reps[1], T);
  assertNoForeignMark(rep.context, T);
  assert.ok(!rep.context.some((l) => l.accountId === X), 'third party (500 m away from the target) not in the context');
  assert.ok(rep.context.some((l) => l.ref === t2 && l.accountId === T));
});

test("a 2-hour-old target line as chatRef → not marked; the window is now (target's fresh lines included)", async () => {
  const { chat, T, reps, SR, oldRef, t1, t2 } = await scene();
  assert.equal((await chat.report(SR[2], T, REPORT_REASON.HARASSMENT, oldRef)).code, REPORT_CODE.OK);
  const rep = await lastPlayerReport(reps[2], T);
  assert.ok(!rep.context.some((l) => l.mark), 'stale anchor is not marked');
  assert.ok(rep.context.some((l) => l.ref === t2) && rep.context.some((l) => l.ref === t1), 'fresh target lines included');
  assert.ok(!rep.context.some((l) => l.ref === oldRef), 'the 2 h old line is outside the window');
});

test("the target's own fresh line as chatRef → that line is marked (unchanged)", async () => {
  const { chat, T, reps, SR, t1 } = await scene();
  assert.equal((await chat.report(SR[3], T, REPORT_REASON.HARASSMENT, t1)).code, REPORT_CODE.OK);
  const rep = await lastPlayerReport(reps[3], T);
  const marked = rep.context.filter((l) => l.mark);
  assert.equal(marked.length, 1); assert.equal(marked[0].ref, t1); assert.equal(marked[0].accountId, T);
  assert.equal(Number(rep.chat_ref), t1);
});

test('filter-flag reports still mark the flagged line of the target', async () => {
  const now = fakeClock(Date.now());
  const chat = createChat({ db, now, bus: recordingBus() });
  await chat.init();
  const a = await makeAccount(db, 'Hoi#0099');
  const r = await chat.handle(session(a, 'Hoi#0099', { x: 10, z: 10 }), CHANNEL.SAY, 'em bao nhiêu tuổi');
  assert.equal(r.flagged, true);
  await sleep(80);
  const row = await db.one(`SELECT context FROM reports WHERE source = 'filter' AND target_id = $1`, [a]);
  assert.ok(row.context.some((l) => l.mark && l.ref === r.ref && l.accountId === a));
});
