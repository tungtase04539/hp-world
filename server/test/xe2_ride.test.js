// XE V2 (chủ dự án 24/10/2026): ghế khách theo loại xe — máy chủ quyết ghế, khoảng cách, bạn bè/đồng ý, tuổi, kênh;
// tốc độ kiểm theo LOẠI xe (vmode). Chạy: node --test test/xe2_ride.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRide, seatsOf } from '../src/social/ride.js';
import { vehicleAllowed, createVehicles } from '../src/game/validate.js';
import { World } from '../src/game/world.js';
import { MODE, VMODE, SFLAG, SPEED, RIDE, SEATS, vmodeOf, seatFlags, seatOfFlags } from '../../js/shared/constants.js';
import { packState } from '../../js/shared/quant.js';
import { MoveCheck, MV, MCF } from '../../js/shared/move.js';
import { decodeS2C } from '../../js/shared/codec.js';
import { ACTION_RESULT, CAPS, EVENT, RIDE_KIND, RIDE_END } from '../../js/shared/protocol.js';

// ---- giàn giả: phiên + social tối thiểu --------------------------------------------------------------------------
function rig({ friends = [], blocked = [] } = {}) {
  const world = new World();
  const byNet = new Map();
  let t = 1_000_000;
  const sent = [];   // [session, {type, args}]
  const social = {
    send(s, bytes) { const m = decodeS2C(bytes); sent.push([s, m]); },
    blocked: (a, b) => blocked.some(([x, y]) => (x === a.accountId && y === b.accountId) || (x === b.accountId && y === a.accountId)),
    sessions: () => ({ byNetId: (n) => byNet.get(n) || null }),
  };
  const fr = { isFriend: async (a, b) => friends.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) };
  const R = createRide({ social, friends: fr, now: () => t });
  let nid = 1;
  function mk(id, { x = 0, z = 0, band = '18+', ch = 1, mode = MODE.WALK, flags = 0, caps = CAPS.SOCIAL1 | CAPS.RIDE } = {}) {
    const e = world.createEntity(id); e.channel = ch; e.setPose(x, z, 2, 0, 0, mode, flags); world.add(e);
    const s = { accountId: id, ageBand: band, channel: ch, state: 'active', conn: {}, caps, entity: e, vehicleRef: 0, lastAcceptT: t };
    e.session = s; e.netId = nid++; byNet.set(e.netId, s);
    return s;
  }
  const drive = (s, mode, flags = 0) => s.entity.setPose(s.entity.x, s.entity.z, 2, 0, 0, mode, flags);
  const evs = (s, kind) => sent.filter(([to, m]) => to === s && m.type === EVENT.RIDE && (kind == null || m.args[0] === kind)).map(([, m]) => m.args);
  return { R, mk, drive, evs, sent, world, adv: (ms) => { t += ms; }, now: () => t };
}

test('vmode: ô tô = MOTO + CARGO, xe đạp = CYCLO + CARGO; số ghế theo loại (đạp 0, máy 1, xích lô 1, ô tô 3, thuyền 3)', () => {
  assert.equal(vmodeOf(packState(MODE.MOTO, SFLAG.CARGO)), VMODE.CAR);
  assert.equal(vmodeOf(packState(MODE.CYCLO, SFLAG.CARGO)), VMODE.BIKE);
  assert.equal(vmodeOf(packState(MODE.MOTO, 0)), MODE.MOTO);
  assert.equal(vmodeOf(packState(MODE.BOAT, SFLAG.CARGO)), MODE.BOAT, 'CARGO chỉ đổi loại xe máy / xích lô');
  assert.deepEqual(SEATS, { bike: 0, motorbike: 1, cyclo: 1, car: 3, boat: 3 });
  const w = new World();
  const e = w.createEntity('x');
  for (const [m, f, n] of [[MODE.CYCLO, SFLAG.CARGO, 0], [MODE.MOTO, 0, 1], [MODE.CYCLO, 0, 1], [MODE.MOTO, SFLAG.CARGO, 3], [MODE.BOAT, 0, 3], [MODE.WALK, 0, 0], [MODE.PILLION, 0, 0]]) {
    e.setPose(0, 0, 2, 0, 0, m, f);
    assert.equal(seatsOf(e), n, `mode ${m} flags ${f}`);
  }
  for (let k = 0; k < 4; k++) assert.equal(seatOfFlags(seatFlags(k)), k);
});

test('tốc độ theo loại: ô tô 13,5 m/s qua, xe máy 15 m/s và xe đạp 7 m/s bị chặn', () => {
  assert.ok(Math.abs(SPEED.car * 3.6 - 50) < 0.1 && Math.abs(SPEED.moto * 3.6 - 40) < 0.1 && Math.abs(SPEED.bike * 3.6 - 18) < 0.1);
  assert.ok(Math.abs(SPEED.cyclo * 3.6 - 12) < 0.1 && Math.abs(SPEED.boat * 3.6 - 25) < 0.1);
  const run = (vmode, v) => {
    const mc = new MoveCheck();
    mc.reset(0, 0, vmode, 0, false);
    let bad = 0;
    for (let i = 1; i <= 45; i++) {   // 3 s ở 15 Hz
      const ms = i * 66.7;
      const r = mc.check(Math.round(ms) & 0xffff, v * ms / 1000, 0, vmode, ms, MCF.VEHICLE_OK | MCF.SKIP_SURFACE);
      if (r !== MV.OK) bad++;
    }
    return bad;
  };
  assert.equal(run(VMODE.CAR, 13.5), 0, 'ô tô 13,5 m/s hợp lệ');
  assert.ok(run(MODE.MOTO, 15) > 0, 'xe máy 15 m/s vượt trần 40 km/h (dung sai cửa sổ ×1,2)');
  assert.ok(run(VMODE.CAR, 17.5) > 0, 'ô tô 17,5 m/s vượt trần 50 km/h');
  assert.equal(run(MODE.MOTO, 11), 0);
  assert.ok(run(VMODE.BIKE, 7) > 0, 'xe đạp 7 m/s vượt trần');
  assert.equal(run(VMODE.BIKE, 4.9), 0);
});

test('bạn bè lên xe ngay; khách đứng PILLION hợp lệ chỉ khi gần ĐÚNG tài xế của ghế', async () => {
  const g = rig({ friends: [['a', 'b']] });
  const d = g.mk('a', { x: 0 }), p = g.mk('b', { x: 2 }), other = g.mk('c', { x: 1 });
  g.drive(d, MODE.MOTO, SFLAG.CARGO);   // ô tô
  g.drive(other, MODE.MOTO, 0);
  assert.equal(await g.R.ask(p, { target: d.entity.netId }), ACTION_RESULT.OK);
  assert.deepEqual(g.evs(p, RIDE_KIND.SEATED)[0], [RIDE_KIND.SEATED, d.entity.netId, 0, VMODE.CAR]);
  assert.equal(g.evs(d, RIDE_KIND.JOINED).length, 1);
  assert.equal(p.ride.driver, d);
  const V = createVehicles();
  assert.equal(vehicleAllowed(V, g.world, p, MODE.PILLION, 0, g.now()), true);
  const q = g.mk('q', { x: 1.5 });   // không có ghế máy chủ → PILLION bị từ chối dù đứng sát người lái
  assert.equal(vehicleAllowed(V, g.world, q, MODE.PILLION, 0, g.now()), false);
  // khách tự xuống
  assert.equal(g.R.leave(p, { target: 0 }), ACTION_RESULT.OK);
  assert.equal(p.ride, null);
  assert.equal(g.evs(p, RIDE_KIND.LEFT)[0][3], RIDE_END.SELF);
});

test('người lạ: xin → tài xế đồng ý → ngồi; từ chối → nghỉ 60 s; hết hạn 10 s → EXPIRED', async () => {
  const g = rig();
  const d = g.mk('d', { x: 0 }), p = g.mk('p', { x: 3 }), p2 = g.mk('p2', { x: -3 });
  g.drive(d, MODE.BOAT, 0);
  assert.equal(await g.R.ask(p, { target: d.entity.netId }), ACTION_RESULT.OK);
  assert.equal(p.ride, undefined, 'người lạ chưa được ngồi');
  const ask = g.evs(d, RIDE_KIND.ASK)[0];
  assert.equal(ask[1], p.entity.netId);
  assert.equal(await g.R.answer(d, { target: ask[2], arg: 1 }), ACTION_RESULT.OK);
  assert.equal(p.ride.driver, d);
  // từ chối
  assert.equal(await g.R.ask(p2, { target: d.entity.netId }), ACTION_RESULT.OK);
  const a2 = g.evs(d, RIDE_KIND.ASK)[1];
  assert.equal(await g.R.answer(d, { target: a2[2], arg: 0 }), ACTION_RESULT.OK);
  assert.equal(g.evs(p2, RIDE_KIND.DECLINED).length, 1);
  g.adv(RIDE.ASK_GAP_S * 1000 + 1);
  assert.equal(await g.R.ask(p2, { target: d.entity.netId }), ACTION_RESULT.RATE, 'cặp bị từ chối nghỉ');
  g.adv(RIDE.DECLINE_COOL_S * 1000);
  assert.equal(await g.R.ask(p2, { target: d.entity.netId }), ACTION_RESULT.OK);
  g.adv(RIDE.ASK_TTL_S * 1000 + 1);
  g.R.sweep();
  assert.equal(g.evs(p2, RIDE_KIND.EXPIRED).length, 1);
  // tài xế mời khách xuống
  assert.equal(g.R.leave(d, { target: p.entity.netId }), ACTION_RESULT.OK);
  assert.equal(g.evs(p, RIDE_KIND.LEFT)[0][3], RIDE_END.DRIVER);
});

test('an toàn trẻ em: người lớn không chở trẻ lạ (lời xin câm → EXPIRED, không lộ tuổi); bạn bè thì được', async () => {
  const g = rig({ friends: [['adult2', 'kid2']] });
  const d = g.mk('adult', { x: 0 }), kid = g.mk('kid', { x: 2, band: '14-15' });
  g.drive(d, MODE.MOTO, 0);
  assert.equal(await g.R.ask(kid, { target: d.entity.netId }), ACTION_RESULT.OK, 'trả lời giống hệt lời xin thường');
  assert.equal(g.evs(d, RIDE_KIND.ASK).length, 0, 'tài xế người lớn không nhận lời xin của trẻ lạ');
  g.adv(RIDE.ASK_TTL_S * 1000 + 1); g.R.sweep();
  assert.equal(g.evs(kid, RIDE_KIND.EXPIRED).length, 1);
  // trẻ lái, người lớn lạ xin → cũng câm
  const kd = g.mk('kidd', { x: 50, band: '16-17' }), ad = g.mk('ad', { x: 52 });
  g.drive(kd, MODE.MOTO, 0);
  assert.equal(await g.R.ask(ad, { target: kd.entity.netId }), ACTION_RESULT.OK);
  assert.equal(g.evs(kd, RIDE_KIND.ASK).length, 0);
  // nhóm tuổi chưa khai (NULL) = đóng
  const nul = g.mk('nul', { x: 1, band: null });
  g.adv(10_000);
  assert.equal(await g.R.ask(nul, { target: d.entity.netId }), ACTION_RESULT.OK);
  assert.equal(g.evs(d, RIDE_KIND.ASK).length, 0);
  // trẻ cùng nhóm tuổi lạ nhau: xin được (tài xế vẫn phải đồng ý)
  const k1 = g.mk('k1', { x: 100, band: '14-15' }), k2 = g.mk('k2', { x: 102, band: '14-15' });
  g.drive(k1, MODE.CYCLO, 0);
  await g.R.ask(k2, { target: k1.entity.netId });
  assert.equal(g.evs(k1, RIDE_KIND.ASK).length, 1);
  // bạn bè người lớn ↔ trẻ: lên ngay
  const a2 = g.mk('adult2', { x: 200 }), c2 = g.mk('kid2', { x: 201, band: '12-13' });
  g.drive(a2, MODE.MOTO, SFLAG.CARGO);
  assert.equal(await g.R.ask(c2, { target: a2.entity.netId }), ACTION_RESULT.OK);
  assert.equal(c2.ride && c2.ride.driver, a2);
});

test('kênh, khoảng cách, chặn, hết ghế, xe đạp 0 ghế, tài xế xuống xe → khách xuống', async () => {
  const g = rig({ friends: [['d', 'a'], ['d', 'b'], ['d', 'c'], ['m', 'x']], blocked: [['d', 'z']] });
  const d = g.mk('d', { x: 0 });
  g.drive(d, MODE.MOTO, 0);   // xe máy: 1 ghế
  const a = g.mk('a', { x: 1 }), b = g.mk('b', { x: -1 }), far = g.mk('c', { x: RIDE.ASK_R + 1 });
  const ch2 = g.mk('x2', { x: 1, ch: 2 }), z = g.mk('z', { x: 1 });
  assert.equal(await g.R.ask(far, { target: d.entity.netId }), ACTION_RESULT.TOO_FAR);
  assert.equal(await g.R.ask(ch2, { target: d.entity.netId }), ACTION_RESULT.TOO_FAR, 'kênh khác = như ngoài tầm');
  assert.equal(await g.R.ask(z, { target: d.entity.netId }), ACTION_RESULT.DENIED);
  assert.equal(await g.R.ask(a, { target: d.entity.netId }), ACTION_RESULT.OK);
  assert.equal(await g.R.ask(b, { target: d.entity.netId }), ACTION_RESULT.BUSY, 'xe máy chỉ 1 ghế');
  const m = g.mk('m', { x: 300 }), x = g.mk('x', { x: 301 });
  g.drive(m, MODE.CYCLO, SFLAG.CARGO);   // xe đạp
  assert.equal(await g.R.ask(x, { target: m.entity.netId }), ACTION_RESULT.INVALID, 'xe đạp không chở');
  // tài xế xuống xe → khách xuống (DISMOUNT)
  g.drive(d, MODE.WALK, 0);
  g.R.onState(d);
  assert.equal(a.ride, null);
  assert.equal(g.evs(a, RIDE_KIND.LEFT)[0][3], RIDE_END.DISMOUNT);
  // khách rời mạng → tài xế biết (GONE OFFLINE)
  g.drive(d, MODE.MOTO, SFLAG.CARGO);
  await g.R.ask(b, { target: d.entity.netId });
  g.R.onLeave(b);
  assert.equal(g.evs(d, RIDE_KIND.GONE).at(-1)[3], RIDE_END.OFFLINE);
});
