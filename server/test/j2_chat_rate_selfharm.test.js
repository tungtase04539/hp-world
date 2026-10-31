import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Writer, encodeChat, decodeS2C } from '../../js/shared/codec.js';
import { S2C, EVENT, CHAT_CODE, CHANNEL } from '../../js/shared/protocol.js';

// Count the real filter and private report path without adding production test hooks.
const calls = { filter: 0, report: 0 };
const counter = Symbol.for('j2.chat.calls');
globalThis[counter] = calls;
const hook = registerHooks({ load(url, context, next) {
  const result = next(url, context);
  const needles = url.endsWith('/js/shared/textfilter.js')
    ? ['export function analyzeChat(text, opts = {}) {', 'filter']
    : url.endsWith('/server/src/chat/index.js')
      ? ['async function selfHarmReport(session, line, f, t, retried = false) {', 'report'] : null;
  if (!needles) return result;
  const source = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString('utf8');
  assert.ok(source.includes(needles[0]), 'instrumentation must reach the real safety function');
  return { ...result, source: source.replace(needles[0], `${needles[0]} globalThis[Symbol.for('j2.chat.calls')].${needles[1]}++;`) };
} });
const { bootTestServer } = await import('./helpers/client.mjs');
const { connectPlayer, sleep } = await import('./core_util.mjs');
const { GW } = await import('../src/game/gateway.js');
hook.deregister();

let server;
before(async () => {
  server = await bootTestServer({ TRANSPORT: 'ws', INVITE_REQUIRED: 'false', HP_VOICE_ENABLED: 'false' },
    { ports: { game: 18000, admin: 18001 } });
});
after(async () => { await server?.app.stop(); delete globalThis[counter]; });

async function player(t, name) {
  const p = await connectPlayer(server, name);
  t.after(() => p.c.terminate());
  p.c.ping(1);
  await p.c.op(S2C.PONG);
  const session = server.app.get('sessions').get(p.account.id);
  assert.equal(session.state, 'active');
  session.bChat.rate = 0;
  while (session.bChat.take()) { /* exhaust the real bucket */ }
  return { ...p, session };
}

test('J2: gateway rate rejection still sends support and reports self-harm once, never broadcasts', async t => {
  const sender = await player(t, 'NguoiGui'), peer = await player(t, 'NguoiNhan');
  const alerts = server.app.get('alerts');
  const alert = t.mock.method(alerts, 'send', async () => true);
  const beforeReport = calls.report, beforeFilter = calls.filter;
  sender.c.chat('mình muốn tự tử');
  const rejected = await sender.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED);
  assert.equal(rejected.args[0], CHAT_CODE.RATE);
  await sender.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.SUPPORT_LINE, 1000);
  for (let i = 0; i < 100 && !alert.mock.calls.some(c => c.arguments[0] === 'selfharm'); i++) await sleep(10);
  assert.equal(calls.filter - beforeFilter, 1, 'one bounded filter evaluation');
  assert.equal(calls.report - beforeReport, 1, 'selfHarmReport is reached exactly once');
  assert.equal(alert.mock.calls.filter(c => c.arguments[0] === 'selfharm').length, 1);
  const reports = (await server.app.db.query('SELECT detail, hits FROM reports WHERE target_id=$1', [sender.account.id])).rows;
  assert.equal(reports.length, 1);
  assert.match(reports[0].detail, /self_harm/);
  assert.equal(reports[0].hits, 1);
  for (const p of [sender, peer]) assert.equal(p.c.all.some(m => m.op === S2C.CHAT), false, 'no chat broadcast or self-copy');
});

test('J2: 1000 dropped self-harm lines cannot make the filter exceed its safety bucket', async t => {
  const sender = await player(t, 'NguoiGuiHai');
  const beforeFilter = calls.filter, beforeReport = calls.report;
  const conn = sender.session.conn, handlers = server.app.get('gateway').handlers;
  const packet = encodeChat(new Writer(1024), CHANNEL.SAY, 'mình muốn tự tử');
  const clock = t.mock.method(performance, 'now', () => 1000);
  try {
    for (let i = 0; i < 1000; i++) handlers.message(conn, packet, true);
  } finally { clock.mock.restore(); }
  // This also fails on the base, where the gateway calls the filter zero times.
  assert.ok(calls.filter > beforeFilter, 'at least the first dropped safety line is analysed');
  assert.equal(calls.filter - beforeFilter, GW.CHAT_SUPPORT_BURST);
  await sleep(150);
  assert.equal(calls.report - beforeReport, 1, 'existing report-write cooldown still bounds moderation I/O');
  assert.equal(sender.c.all.some(m => m.op === S2C.CHAT), false);
});

test('J2: dropped ordinary chat and addresses never enter the support report path', async t => {
  const sender = await player(t, 'NguoiGuiBa');
  const beforeReport = calls.report;
  for (const line of ['chào mọi người', 'nhà tớ ở 7 anh dũng']) {
    sender.c.chat(line);
    const rejected = await sender.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED);
    assert.equal(rejected.args[0], CHAT_CODE.RATE);
  }
  await sleep(100);
  assert.equal(calls.report, beforeReport);
  assert.equal(sender.c.all.some(m => m.op === S2C.EVENT && m.type === EVENT.SUPPORT_LINE), false);
  assert.equal(sender.c.all.some(m => m.op === S2C.CHAT), false);
});

test('J2F: ordinary dropped lines cannot drain the next self-harm support token', async t => {
  const sender = await player(t, 'NguoiGuiBon'), peer = await player(t, 'NguoiNhanBon');
  const alert = t.mock.method(server.app.get('alerts'), 'send', async () => true);
  const beforeFilter = calls.filter, beforeReport = calls.report;
  for (const line of ['haha', 'chán quá', 'chào mọi người']) {
    sender.c.chat(line);
    const rejected = await sender.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED);
    assert.equal(rejected.args[0], CHAT_CODE.RATE);
  }
  sender.c.chat('mình muốn tự tử');
  const rejected = await sender.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED);
  assert.equal(rejected.args[0], CHAT_CODE.RATE);
  await sender.c.wait(m => m.op === S2C.EVENT && m.type === EVENT.SUPPORT_LINE, 1000);
  await sleep(150);
  assert.equal(calls.filter - beforeFilter, 1);
  assert.equal(calls.report - beforeReport, 1);
  assert.equal(alert.mock.calls.filter(c => c.arguments[0] === 'selfharm').length, 1);
  for (const p of [sender, peer]) assert.equal(p.c.all.some(m => m.op === S2C.CHAT), false);
});

test('J2F: 1000 ordinary dropped lines do not run the full filter or spend support tokens', async t => {
  const sender = await player(t, 'NguoiGuiNam');
  const beforeFilter = calls.filter, beforeReport = calls.report;
  const handlers = server.app.get('gateway').handlers, conn = sender.session.conn;
  const lines = ['haha', 'chán quá', 'chào mọi người', 'mình đang chơi', 'nhà có 3 anh lớn'];
  const packets = lines.map(text => encodeChat(new Writer(1024), CHANNEL.SAY, text));
  const send = t.mock.method(conn, 'send', () => true);
  const clock = t.mock.method(performance, 'now', () => 1000);
  try {
    for (let i = 0; i < 1000; i++) handlers.message(conn, packets[i % packets.length], true);
  } finally { clock.mock.restore(); }
  assert.equal(calls.filter, beforeFilter);
  assert.equal(calls.report, beforeReport);
  const replies = send.mock.calls.map(({ arguments: [bytes] }) => decodeS2C(bytes));
  // The independent abuse guard closes the connection at 501 drops. Later
  // packets are ignored; every processed CHAT still gets RATE, never support/SAY.
  const rejected = replies.filter(m => m.op === S2C.EVENT);
  assert.equal(rejected.length, 501);
  for (const message of rejected) {
    assert.equal(message.type, EVENT.CHAT_REJECTED);
    assert.equal(message.args[0], CHAT_CODE.RATE);
  }
  assert.equal(replies.some(m => m.op === S2C.CHAT), false);
  assert.equal(sender.session.bChatSupport, undefined, 'ordinary drops never allocate or spend the support bucket');
  await sleep(150);
});
