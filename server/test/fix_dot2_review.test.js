// Đợt 2 — sửa sau phản biện (review/findings.md F1, F2): kênh game (§0.1 "Kênh") phải cách ly cả ở hai chỗ còn sót.
//   F1: PILLION chỉ tìm người lái trong lưới của CHÍNH kênh người ngồi sau.
//   F2: chat_log ghi cột chan (migration 063), nên dòng đã rơi khỏi vòng đệm RAM vẫn mang kênh khi làm mốc báo cáo:
//       ngữ cảnh không trộn dòng SAY của kênh khác ở cùng toạ độ, và ảnh chụp ghi dòng thuộc kênh nào.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';
import { makeAccount, fakeClock, recordingBus, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { vehicleAllowed, createVehicles } from '../src/game/validate.js';
import { World } from '../src/game/world.js';
import { MODE } from '../../js/shared/constants.js';
import { CHANNEL, REPORT_CODE, REPORT_REASON } from '../../js/shared/protocol.js';

test('F1: PILLION on channel 2 finds a channel-2 driver, never an invisible channel-1 driver', () => {
  const world = new World();
  const vehicles = createVehicles();
  const now = 100_000;
  const mk = (id, x, mode, ch) => {
    const e = world.createEntity(id); e.channel = ch; e.setPose(x, 0, 2, 0, mode === MODE.MOTO ? 10 : 0, mode, 0); world.add(e);
    e.session = { entity: e, lastAcceptT: now - 50, vehicleRef: 0, channel: ch };
    return e;
  };
  const d2 = mk('d2', 0, MODE.MOTO, 2);
  const p2 = mk('p2', 0.5, MODE.WALK, 2);
  p2.session.ride = { driver: d2.session, seat: 0 };   // XE V2: PILLION needs the server's seat
  assert.equal(vehicleAllowed(vehicles, world, p2.session, MODE.PILLION, 0, now), true, 'same-channel driver next to the passenger');

  const w1 = new World();
  const d1 = w1.createEntity('d1'); d1.channel = 1; d1.setPose(0, 0, 2, 0, 10, MODE.MOTO, 0); w1.add(d1);
  d1.session = { lastAcceptT: now - 50 };
  const q = w1.createEntity('q'); q.channel = 2; q.setPose(0.5, 0, 2, 0, 0, MODE.WALK, 0); w1.add(q);
  d1.session.entity = d1;
  const qs = { entity: q, lastAcceptT: now - 50, vehicleRef: 0, channel: 2, ride: { driver: d1.session, seat: 0 } };
  assert.equal(vehicleAllowed(vehicles, w1, qs, MODE.PILLION, 0, now), false, 'a channel-1 driver is invisible to channel 2');
});

let s, db;
before(async () => { s = await bootTestServer({ TRANSPORT: 'ws', ...(process.env.TEST_DB_URL ? { DB_URL: process.env.TEST_DB_URL } : {}) }); db = s.app.db; });
after(async () => { await s.app.stop('test'); });

test('F2: a report anchored on a chat_log row (ring empty) keeps the game channel of every SAY line', async () => {
  const now = fakeClock(Date.now());
  const chat = createChat({ db, now, bus: recordingBus() });
  await chat.init();
  const tag = 7300 + Math.floor(Math.random() * 600);
  const T = await makeAccount(db, `Kenh#${tag}`);
  const X = await makeAccount(db, `Khac#${tag}`);
  const R = await makeAccount(db, `Bao#${tag}`);
  const ST = session(T, `Kenh#${tag}`, { x: 100, z: 100, channel: 2, netId: 11 });
  const SX = session(X, `Khac#${tag}`, { x: 101, z: 100, channel: 1, netId: 12 });   // same spot, channel 1
  const SR = session(R, `Bao#${tag}`, { x: 105, z: 100, channel: 2, netId: 13 });
  const say = async (S, text) => { now.advance(2100); const r = await chat.handle(S, CHANNEL.SAY, text); assert.equal(r.ok, true, text); return r.ref; };
  const xRef = await say(SX, 'bên kênh một nói chuyện này');
  const tRef = await say(ST, 'mình đang ở nhà hát lớn');
  await chat.flush();
  const row = await db.one('SELECT chan FROM chat_log WHERE ref = $1 AND account_id = $2', [tRef, T]);
  assert.equal(Number(row.chan), 2, 'chat_log.chan written');

  // a fresh chat service = the ring no longer holds the lines; the anchor comes from chat_log
  const chat2 = createChat({ db, now, bus: recordingBus() });
  await chat2.init();
  assert.equal((await chat2.report(SR, T, REPORT_REASON.HARASSMENT, tRef)).code, REPORT_CODE.OK);
  const rep = await db.one(`SELECT context FROM reports WHERE source = 'player' AND reporter_id = $1 AND target_id = $2 ORDER BY id DESC LIMIT 1`, [R, T]);
  const marked = rep.context.filter((l) => l.mark);
  assert.equal(marked.length, 1); assert.equal(marked[0].ref, tRef); assert.equal(marked[0].chan, 2, 'snapshot records the channel');
  assert.ok(!rep.context.some((l) => l.ref === xRef || l.accountId === X), 'a channel-1 SAY line at the same spot is not context');
});
