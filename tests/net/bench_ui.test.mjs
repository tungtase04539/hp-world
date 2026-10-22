// tests/net/bench_ui.test.mjs — D1-21: ghế đá phía client (hàm thuần + luồng Ngồi/Đứng dậy/kênh chat).
//   node --import ./tests/net/register.mjs --test tests/net/bench_ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCHES, benchSeatWorld } from '../../js/shared/benches.js';
import { pickSeat, seatPose, benchChannels, BENCH_RADIUS, init } from '../../js/ui/bench.js';
import { interactions, pose, emit } from '../../js/gamehooks.js';
import { t } from '../../js/i18n.js';

test('pickSeat: chỗ trống gần nhất trong 2,5 m, bỏ qua chỗ BUSY, ngoài bán kính → null', () => {
  assert.equal(BENCH_RADIUS, 2.5);
  const p1 = benchSeatWorld(0, 1);
  const r = pickSeat(p1.x, p1.z, null);
  assert.equal(r.i, 0); assert.equal(r.seat, 1); assert.ok(r.d < 1e-9);
  const r2 = pickSeat(p1.x, p1.z, new Set(['0:1']));
  assert.ok(r2 && r2.i === 0 && r2.seat !== 1 && r2.d <= BENCH_RADIUS);
  const all = new Set();
  BENCHES.forEach((b, i) => b.seats.forEach((_, k) => all.add(i + ':' + k)));
  assert.equal(pickSeat(p1.x, p1.z, all), null);
  const yaw = BENCHES[0].yaw;   // ra xa 2,6 m theo pháp tuyến của hàng ghế (local +Z)
  assert.equal(pickSeat(p1.x + 2.6 * Math.sin(yaw), p1.z + 2.6 * Math.cos(yaw), null), null);
  assert.equal(pickSeat(NaN, 0, null), null);
});

test('seatPose: đúng toạ độ, cao độ mặt ghế (đá 0,5 m / ghế đẩu 0,42 m), hướng nhìn', () => {
  const gy = 3;
  for (let i = 0; i < BENCHES.length; i++) {
    const b = BENCHES[i];
    for (let k = 0; k < b.seats.length; k++) {
      const w = benchSeatWorld(i, k), p = seatPose(i, k, gy);
      assert.ok(p, `ghế ${i} chỗ ${k}`);
      assert.equal(p.x, w.x); assert.equal(p.z, w.z);
      assert.ok(Math.abs(p.y - (gy + (b.kind === 'tea' ? 0.42 : 0.5) - 0.86)) < 1e-9);
      if (b.kind === 'tea') {
        const s = b.seats[k];
        assert.ok(Math.abs(p.yaw - (b.yaw + Math.atan2(-s[0], -s[1]))) < 1e-9);
        const L = Math.hypot(s[0], s[1]), c = Math.cos(b.yaw), sn = Math.sin(b.yaw);
        const dx = (-s[0] / L) * c + (-s[1] / L) * sn;   // hướng local → thế giới
        const dz = -(-s[0] / L) * sn + (-s[1] / L) * c;
        assert.ok(Math.abs(Math.sin(p.yaw) - dx) < 1e-9, 'nhìn về tâm bàn (x)');
        assert.ok(Math.abs(Math.cos(p.yaw) - dz) < 1e-9, 'nhìn về tâm bàn (z)');
      } else assert.equal(p.yaw, b.yaw);
    }
  }
  assert.equal(seatPose(0, 99, 0), null);
  assert.equal(seatPose(999, 0, 0), null);
  assert.ok(Number.isFinite(seatPose(0, 0).y), 'thiếu groundY → 0');
});

test('benchChannels: thêm/bớt đúng, giữ kênh WP khác, freeHere chọn kênh ghế trước', () => {
  const base = [{ id: 'say', label: '' }, { id: 'dm', label: 'Riêng' }];
  const a = benchChannels(base, true);
  assert.deepEqual(a.map((c) => c.id), ['bench', 'say', 'dm']);
  assert.equal(a[0].label, t('chanBench'));
  assert.deepEqual(benchChannels(base, false).map((c) => c.id), ['say', 'dm', 'bench']);
  assert.deepEqual(benchChannels([{ id: 'bench', label: 'x' }, { id: 'say' }], true).map((c) => c.id), ['bench', 'say']);
  assert.deepEqual(base.map((c) => c.id), ['say', 'dm'], 'không sửa mảng của người gọi');
});

function fakeCtx(over = {}) {
  return {
    pState: { pos: { x: 0, y: 3, z: 0 }, mounted: null },
    surfaceY: () => 3,
    input: { forward: 0, right: 0 },
    ui: { toasts: [], toast(text) { this.toasts.push(text); } },
    net: null,
    ...over,
  };
}

test('một mình: Ngồi ngay, tư thế đúng, đẩy cần/Đứng dậy → thôi ngồi', () => {
  const ctx = fakeCtx();
  const w = benchSeatWorld(0, 1);
  ctx.pState.pos = { x: w.x, y: 3, z: w.z };
  init(ctx);
  const item = interactions(ctx.pState.pos, ctx).find((x) => x.kind === 'bench');
  assert.ok(item, 'phải có mục Ngồi');
  assert.equal(item.label, t('ctxSit'));
  assert.ok(item.d <= BENCH_RADIUS);
  item.run(ctx);
  const p = pose(ctx);
  assert.ok(p && p.sit === true);
  assert.equal(p.x, w.x); assert.equal(p.z, w.z);
  assert.ok(Math.abs(p.y - (3 + 0.5 - 0.86)) < 1e-9);
  const stand = interactions(ctx.pState.pos, ctx).find((x) => x.kind === 'stand');
  assert.ok(stand); assert.equal(stand.label, t('ctxStand')); assert.equal(stand.d, 0);
  stand.run(ctx);
  assert.equal(pose(ctx), null);
  // ngồi lại rồi đi bộ → tự đứng
  interactions(ctx.pState.pos, ctx).find((x) => x.kind === 'bench').run(ctx);
  assert.ok(pose(ctx));
  emit('frame', 0.016, 0, { ...ctx, input: { forward: 1, right: 0 } });
  assert.equal(pose(ctx), null);
});

test('online: SIT/STAND qua máy chủ, kênh Ghế đá, BUSY/TOO_FAR, onSend', async () => {
  const subs = {}, calls = [], sent = [];
  let nextCode = 0;
  const chat = {
    _ch: [{ id: 'say', label: '' }, { id: 'dm', label: 'Riêng' }],
    _sys: [],
    channels() { return this._ch.map((c) => ({ ...c })); },
    setChannels(l) { this._ch = l.map((c) => ({ ...c })); },
    channel() { return this._ch[0] && this._ch[0].id; },
    setChannel(id) { const i = this._ch.findIndex((c) => c.id === id); if (i > 0) this._ch.unshift(this._ch.splice(i, 1)[0]); return i >= 0; },
    system(s) { this._sys.push(s); },
    onSend(fn) { this._send = fn; return () => {}; },
  };
  const net = {
    online: true,
    chat: () => chat,
    social: {
      enabled: () => true,
      on: (e, f) => { subs[e] = f; },
      action: (type, target, arg) => { calls.push([type, target, arg]); return Promise.resolve(nextCode); },
      nameOf: () => 'Lan',
      sendBench: (text) => { sent.push(text); return true; },
    },
  };
  const ctx = fakeCtx({ net });
  const w = benchSeatWorld(1, 2);
  ctx.pState.pos = { x: w.x, y: 3, z: w.z };
  init(ctx);
  const item = interactions(ctx.pState.pos, ctx).find((x) => x.kind === 'bench');
  assert.ok(item);
  item.run(ctx);
  // Máy chủ phát SEATED TRƯỚC ACTION_RESULT (server/src/social/bench.js:101)
  subs.bench({ kind: 1, benchIdx: 1, seat: 2, freeHere: true, netId: 0 });
  assert.deepEqual(calls[0], [22, 2, 2]);
  await Promise.resolve(); await Promise.resolve();
  const p = pose(ctx);
  assert.ok(p && p.sit === true);
  assert.equal(p.x, w.x); assert.equal(p.z, w.z);
  emit('frame', 0.016, 0, ctx);
  assert.deepEqual(chat._ch.map((c) => c.id), ['bench', 'say', 'dm']);
  assert.deepEqual(chat._sys, [t('benchFree')]);
  assert.equal(chat._send('bench', 'chào'), true);
  assert.deepEqual(sent, ['chào']);
  assert.equal(chat._send('say', 'chào'), undefined);
  subs.bench({ kind: 3, benchIdx: 1, seat: 3, freeHere: true, netId: 7 });
  assert.ok(ctx.ui.toasts.at(-1).includes('Lan'));
  subs.bench({ kind: 2, benchIdx: 1, seat: 2, freeHere: false, netId: 0 });
  assert.equal(pose(ctx), null);
  assert.deepEqual(chat._ch.map((c) => c.id), ['say', 'dm']);
  assert.equal(calls.length, 1, 'LEFT của máy chủ không gửi STAND');
  // BUSY → toast, không ngồi
  nextCode = 2;
  interactions(ctx.pState.pos, ctx).find((x) => x.kind === 'bench').run(ctx);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(pose(ctx), null);
  assert.equal(ctx.ui.toasts.at(-1), t('benchBusy'));
  // TOO_FAR → câu "lại gần hơn"
  nextCode = 6;
  const w2 = benchSeatWorld(3, 0);
  ctx.pState.pos = { x: w2.x, y: 3, z: w2.z };
  interactions(ctx.pState.pos, ctx).find((x) => x.kind === 'bench').run(ctx);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(pose(ctx), null);
  assert.equal(ctx.ui.toasts.at(-1), t('actRes_6'));
});
