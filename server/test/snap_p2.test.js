// D2-6 — Snapshot P2 (DOT2_SPEC §2.3, WP D2-6). Field-delta UPDATE records behind SNAP_FLAG.DELTA_P2:
//   · codec: beginP2 sets the flag; a walking player's record is ≤ 5 B (slot + mask + dqx + dqz + ≤ 1 field);
//     |Δ| > 127 quantised → absolute record (mask bit 64); a record with nothing changed writes no bytes and still
//     returns true; a yaw-only record is 3 B; decodeS2C without a SnapState → UNSUPPORTED (old client), with one it
//     returns the same P1 float shape and keeps the per-slot table; KEYFRAME / LEAVE clear it;
//   · server: SNAP_DELTA on → a CAPS 7 connection gets P2, a CAPS 1 connection stays P1, both decode to the SAME
//     positions of a walking player; SNAP_DELTA off → never P2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {
  Writer, SnapshotBuilder, SnapState, encodeSnapshot, encodeHello, encodeReady, encodeAction, decodeS2C, DECODE_ERR,
} from '../../js/shared/codec.js';
import { S2C, SNAP_FLAG, PROTO_VERSION, ACTION, ACTION_RESULT, EVENT, CAPS } from '../../js/shared/protocol.js';
import { qPos, dqPos, qY, dqY, qYaw, dqYaw, qSpd, dqSpd } from '../../js/shared/quant.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { MODE } from '../../js/shared/constants.js';
import { World } from '../src/game/world.js';
import { AoiState, AoiFrame, aoiStep, levelParams } from '../src/game/aoi.js';
import { encodeFrame } from '../src/game/encoder.js';
import { bootCore, guest, joinTicket, connectPlayer, clk, sleep } from './core_util.mjs';

const OPERA = SPAWNS[0];
const CAPS_ALL = CAPS.SOCIAL1 | CAPS.SNAP2 | CAPS.CHANNELS;   // 7

function p2Builder(enters = []) {
  const w = new Writer(4096);
  const sb = new SnapshotBuilder(w);
  sb.beginP2(1, 0, qPos(0), qPos(0), qY(2), 0, 0);
  sb.enters();
  for (const e of enters) sb.enter(e.slot, e.netId, qPos(e.x), qPos(e.z), qY(e.y), qYaw(e.yaw), qSpd(e.spd), e.state || 0, null);
  sb.updates();
  return { sb, w };
}

test('P2: cờ DELTA_P2 + bản ghi đi bộ ≤ 5 B; giải mã có SnapState khớp đúng giá trị đã lượng tử hoá', () => {
  const { sb } = p2Builder([{ slot: 4, netId: 77, x: 10, z: 20, y: 2, yaw: 0.5, spd: 3 }]);
  const at = sb.size;
  // 0,15 m + 0,1 m + một trường yaw: slot + mask + dqx i8 + dqz i8 + qyaw = 5 byte
  assert.equal(sb.updateP2(4, qPos(10.15), qPos(20.1), qY(2), qYaw(0.6), qSpd(3), 0,
    qPos(10), qPos(20), qY(2), qYaw(0.5), qSpd(3), 0), true);
  assert.equal(sb.size - at, 5, 'bản ghi P2 cho người đi bộ ≤ 5 B');
  const bytes = sb.end();

  const st = new SnapState();
  const m = decodeS2C(bytes, st);
  assert.ok(!m.err, 'decode: ' + m.err);
  assert.equal(m.flags & SNAP_FLAG.DELTA_P2, SNAP_FLAG.DELTA_P2, 'beginP2 đặt cờ');
  assert.equal(m.enters[0].netId, 77);
  assert.deepEqual(m.updates, [{
    slot: 4, x: dqPos(qPos(10.15)), z: dqPos(qPos(20.1)), y: dqY(qY(2)), yaw: dqYaw(qYaw(0.6)),
    spd: dqSpd(qSpd(3)), state: 0,
  }], 'bản ghi P2 trả về CÙNG dạng P1 đã giải lượng tử hoá');
  assert.equal(st.has[4], 1);
  assert.equal(st.qx[4], qPos(10.15));
  assert.equal(st.qyaw[4], qYaw(0.6));

  // decodeS2C(buf, pool, st) — dạng 3 tham số như net_worker / bot dùng
  const st2 = new SnapState();
  assert.ok(!decodeS2C(bytes, {}, st2).err);
  assert.equal(st2.qx[4], qPos(10.15));

  // không có trạng thái (client Đợt 0/1) → UNSUPPORTED, đúng hợp đồng cũ
  assert.deepEqual(decodeS2C(bytes), DECODE_ERR.UNSUPPORTED);
});

test('P2: |Δ| lượng tử > 127 → bản ghi TUYỆT ĐỐI (bit 64); chỉ đổi yaw → 3 byte', () => {
  const { sb } = p2Builder([{ slot: 1, netId: 5, x: 0, z: 0, y: 0, yaw: 0, spd: 0 }]);
  let at = sb.size;
  assert.equal(sb.updateP2(1, qPos(50), qPos(0), qY(0), qYaw(0), qSpd(0), 0,
    qPos(20), qPos(0), qY(0), qYaw(0), qSpd(0), 0), true);          // Δqx = 600 đơn vị lượng tử
  assert.equal(sb.size - at, 6, 'slot + mask + qx u16 + qz u16 (tuyệt đối)');
  at = sb.size;
  assert.equal(sb.updateP2(1, qPos(50), qPos(0), qY(0), qYaw(0.4), qSpd(0), 0,
    qPos(50), qPos(0), qY(0), qYaw(0), qSpd(0), 0), true);          // chỉ yaw đổi
  assert.equal(sb.size - at, 3, 'slot + mask + qyaw');
  const bytes = sb.end();
  // phần UPDATE bắt đầu ngay sau header (17 B) + 1 bản ghi ENTER (19 B); mỗi bản ghi = slot, mask …
  const up0 = 17 + 19;
  assert.equal(bytes[up0], 1);
  assert.equal(bytes[up0 + 1], 64, 'bit 64 = vị trí tuyệt đối');
  assert.equal(bytes[up0 + 6 + 1], 8, 'bản ghi thứ hai chỉ có bit 8 (yaw)');
  const m = decodeS2C(bytes, new SnapState());
  assert.ok(!m.err, 'decode: ' + m.err);
  assert.deepEqual(m.updates.map((u) => [u.x, u.yaw]),
    [[dqPos(qPos(50)), dqYaw(qYaw(0))], [dqPos(qPos(50)), dqYaw(qYaw(0.4))]]);
});

test('P2: không trường nào đổi → 0 byte, trả true; bảng đầy 255 bản ghi → false', () => {
  const { sb } = p2Builder([{ slot: 2, netId: 8, x: 1, z: 2, y: 2, yaw: 1, spd: 4 }]);
  const same = [qPos(1), qPos(2), qY(2), qYaw(1), qSpd(4), 7];
  const at = sb.size;
  assert.equal(sb.updateP2(2, ...same, ...same), true, 'không đổi → true');
  assert.equal(sb.size, at, 'không đổi → không ghi byte nào');
  // 255 bản ghi là trần của u8
  const { sb: full } = p2Builder();
  let n = 0;
  while (n < 255 && full.updateP2(3, n, 0, 0, n & 255, 0, 0, 0, 0, 0, (n - 1) & 255, 0, 0)) n++;
  assert.equal(n, 255, 'đầy sau 255 bản ghi');
  assert.equal(full.updateP2(3, 9, 9, 9, 9, 9, 9, 0, 0, 0, 0, 0, 0), false, 'bản ghi 256 → false');
  full.end();
});

test('P2: KEYFRAME xoá bảng slot, LEAVE bỏ slot; P2 cho slot lạ → UNSUPPORTED; prev thiếu → tuyệt đối', () => {
  const w = new Writer(4096);
  const st = new SnapState();
  const k1 = encodeSnapshot(w, {
    p2: true, tick: 1, flags: SNAP_FLAG.KEYFRAME, self: {},
    enters: [{ slot: 6, netId: 9, x: 1, z: 2, y: 2, yaw: 0, spd: 0, state: 0 }], updates: [],
  });
  assert.ok(!decodeS2C(k1, st).err);
  assert.equal(st.has[6], 1);
  const k2 = encodeSnapshot(w, { p2: true, tick: 2, flags: SNAP_FLAG.KEYFRAME, self: {}, enters: [], updates: [] });
  assert.ok(!decodeS2C(k2, st).err);
  assert.equal(st.has[6], 0, 'KEYFRAME xoá bảng');
  const bad = encodeSnapshot(w, {
    p2: true, tick: 3, self: {}, enters: [],
    updates: [{ slot: 6, x: 3, z: 3, y: 2, yaw: 0, spd: 0, state: 0, prev: { x: 1, z: 2, y: 2, yaw: 0, spd: 0, state: 0 } }],
  });
  assert.deepEqual(decodeS2C(bad, st), DECODE_ERR.UNSUPPORTED, 'slot không có trong bảng → UNSUPPORTED');

  // ENTER lại → có bảng; rồi LEAVE bỏ đúng slot đó
  const e = encodeSnapshot(w, {
    p2: true, tick: 4, self: {}, enters: [{ slot: 6, netId: 9, x: 1, z: 2, y: 2, yaw: 0, spd: 0, state: 0 }], updates: [],
  });
  assert.ok(!decodeS2C(e, st).err);
  const lv = encodeSnapshot(w, { p2: true, tick: 5, self: {}, leaves: [6], enters: [], updates: [] });
  assert.ok(!decodeS2C(lv, st).err);
  assert.equal(st.has[6], 0);

  // prev thiếu trong encodeSnapshot → bản ghi tuyệt đối (10 byte), vẫn giải mã đúng
  const st2 = new SnapState();
  const abs = encodeSnapshot(w, {
    p2: true, tick: 6, self: {}, enters: [{ slot: 2, netId: 3, x: 5, z: 6, y: 2, yaw: 0, spd: 0, state: 0 }],
    updates: [{ slot: 2, x: 7, z: 8, y: 3, yaw: 1, spd: 2, state: 1 }],
  });
  assert.equal(abs.length, 17 + 19 + 10, 'thiếu prev → tuyệt đối (10 B)');
  const m = decodeS2C(abs, st2);
  assert.ok(!m.err, 'decode: ' + m.err);
  assert.deepEqual([m.updates[0].x, m.updates[0].y, m.updates[0].yaw, m.updates[0].state],
    [dqPos(qPos(7)), dqY(qY(3)), dqYaw(qYaw(1)), 1]);
});

test('P2: một snapshot P1 cập nhật bảng, rồi P2 nối tiếp đúng giá trị P1 đã nhận', () => {
  const w = new Writer(4096);
  const st = new SnapState();
  const p1 = encodeSnapshot(w, {
    tick: 1, flags: SNAP_FLAG.KEYFRAME, self: {},
    enters: [{ slot: 2, netId: 3, x: 5, z: 6, y: 2, yaw: 0.2, spd: 1, state: 0 }],
    updates: [{ slot: 2, x: 5.5, z: 6.5, y: 2, yaw: 0.3, spd: 1, state: 0 }],
  });
  const m1 = decodeS2C(p1, st);
  assert.ok(!m1.err, 'decode: ' + m1.err);
  assert.equal(st.qx[2], qPos(5.5), 'P1 cũng cập nhật bảng');
  const { sb } = p2Builder();
  sb.updateP2(2, qPos(5.6), qPos(6.6), qY(2), qYaw(0.3), qSpd(1), 0,
    qPos(5.5), qPos(6.5), qY(2), qYaw(0.3), qSpd(1), 0);
  const m2 = decodeS2C(sb.end(), st);
  assert.ok(!m2.err, 'decode: ' + m2.err);
  assert.equal(m2.updates[0].x, dqPos(qPos(5.6)));
});

test('P2 + AOI: 120 người đi lại, MỌI snapshot P2 ≤ 1.100 B và giải mã được bằng bảng của client', () => {
  const world = new World();
  const self = world.createEntity('self');
  self.setPose(0, 0, 2, 0, 0, MODE.WALK, 0);
  world.add(self);
  const ents = [];
  for (let i = 0; i < 120; i++) {
    const e = world.createEntity('a' + i);
    const a = (i / 120) * Math.PI * 2, d = 5 + (i % 40);
    e.setPose(Math.cos(a) * d, Math.sin(a) * d, 2, a, 3, MODE.WALK, 0);
    world.add(e); ents.push(e);
  }
  const st = new AoiState(), frame = new AoiFrame(), sb = new SnapshotBuilder(new Writer(8192));
  const dec = new SnapState();
  let p2Seen = 0, maxBytes = 0;
  for (let k = 0; k < 40; k++) {
    for (const e of ents) { e.setPose(e.x + 0.2, e.z + 0.05, 2, e.yaw, 3, MODE.WALK, 0); world.relocate(e); }
    st.p2 = true;                                     // sim.js sets this from s.caps & CAPS.SNAP2
    aoiStep(world, self, st, levelParams(0), frame);
    const bytes = encodeFrame(sb, k, self, 0, 0, frame, false, true);
    maxBytes = Math.max(maxBytes, bytes.length);
    assert.ok(bytes.length <= 1100, `snapshot ${k}: ${bytes.length} B`);
    const m = decodeS2C(bytes, dec);
    assert.ok(!m.err, `snapshot ${k} P2 không giải mã được: ${m.err}`);
    if (m.flags & SNAP_FLAG.DELTA_P2) p2Seen++;
  }
  assert.equal(p2Seen, 40, 'mọi snapshot đều là P2');
  assert.ok(maxBytes > 17 + 9, 'có bản ghi thật');
});

// ---- server: a P1 and a P2 observer see the same player ---------------------------------------------
class StateClient {
  constructor(ws) {
    this.ws = ws; this.w = new Writer(1024); this.q = []; this.waiters = []; this.seq = 0;
    this.st = new SnapState();
    this.errs = []; this.all = []; this.snaps = []; this.nP2 = 0; this.maxLen = 0;
    ws.on('message', (data) => {
      const m = decodeS2C(data, this.st);   // no pool: the queue keeps decoded messages, a pooled object would be reused
      if (m.err) { this.errs.push(m.err); return; }
      m._len = data.length;
      this.all.push(m);
      if (m.op === S2C.SNAPSHOT) { this.snaps.push(m); if (m.flags & SNAP_FLAG.DELTA_P2) this.nP2++; if (m._len > this.maxLen) this.maxLen = m._len; }
      for (let i = 0; i < this.waiters.length; i++) {
        const wt = this.waiters[i];
        if (wt.pred(m)) { this.waiters.splice(i, 1); clearTimeout(wt.t); wt.resolve(m); return; }
      }
      this.q.push(m);
    });
  }
  static open(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url, { perMessageDeflate: false });
      ws.binaryType = 'nodebuffer';
      const c = new StateClient(ws);
      ws.once('open', () => resolve(c));
      ws.once('error', reject);
    });
  }
  wait(pred, ms = 4000) {
    const i = this.q.findIndex(pred);
    if (i >= 0) return Promise.resolve(this.q.splice(i, 1)[0]);
    return new Promise((resolve, reject) => {
      const wt = { pred, resolve, t: setTimeout(() => { this.waiters.splice(this.waiters.indexOf(wt), 1); reject(new Error('wait timeout')); }, ms) };
      this.waiters.push(wt);
    });
  }
  op(op) { return this.wait(predOp(op)); }
  hello(ticket) { this.ws.send(encodeHello(this.w, { ticket, proto: PROTO_VERSION, tier: 2 })); }
  ready() { this.ws.send(encodeReady(this.w)); }
  action(reqId, type, target = 0, arg = 0) { this.ws.send(encodeAction(this.w, reqId, type, target, arg)); }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}
const predOp = (op) => (m) => m.op === op;
const actionOk = (reqId) => (m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === reqId;

// slot table of a decoder (P1 and P2 updates are both absolute floats once decoded)
function mirror(snaps) {
  const slots = new Map();
  for (const m of snaps) {
    if (m.flags & SNAP_FLAG.KEYFRAME) slots.clear();
    for (const s of m.leaves) slots.delete(s);
    for (const e of m.enters) slots.set(e.slot, { ...e });
    for (const u of m.updates) Object.assign(slots.get(u.slot), u);
  }
  return slots;
}

async function placed(s, nick, x, z) {
  const g = await guest(s, nick);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}
async function observer(s, nick, x, z, caps) {
  const g = await placed(s, nick, x, z);
  const j = await joinTicket(s, g.accessToken);
  assert.equal(j.status, 200);
  const c = await StateClient.open(s.ws + '/play');
  c.hello(j.body.ticket);
  await c.op(S2C.WELCOME);
  await c.op(S2C.WORLD);
  c.ready();
  if (caps) {
    c.action(1, ACTION.CAPS, 0, caps);
    assert.equal((await c.wait(actionOk(1))).args[1], ACTION_RESULT.OK);
  }
  return c;
}

test('máy chủ: CAPS 7 → P2, CAPS 1 → P1, cả hai giải mã ra CÙNG vị trí của người đi bộ', async () => {
  const s = await bootCore();
  try {
    const W = await connectPlayer(s, 'DiBo', { auth: await placed(s, 'DiBo', OPERA.x + 10, OPERA.z) });
    const A = await observer(s, 'AnhBa', OPERA.x, OPERA.z, CAPS_ALL);
    const B = await observer(s, 'BinhBa', OPERA.x + 2, OPERA.z, CAPS.SOCIAL1);
    await sleep(300);
    const t0 = clk();
    for (let i = 1; i <= 8; i++) { W.c.state({ clientMs: t0 + i * 66, x: OPERA.x + 10 + i * 0.2, z: OPERA.z }); await sleep(66); }
    await sleep(350);
    assert.equal(W.c.all.filter((m) => m.op === S2C.CORRECT).length, 0, 'người đi bộ trung thực không bị CORRECT');
    assert.deepEqual(A.errs, [], 'CAPS 7 giải mã 0 lỗi');
    assert.ok(A.nP2 > 0, 'CAPS 7 phải nhận được bản ghi P2');
    const p1 = B.all.filter((m) => m.op === S2C.SNAPSHOT);
    assert.ok(p1.length > 0);
    assert.ok(p1.every((m) => (m.flags & SNAP_FLAG.DELTA_P2) === 0), 'CAPS 1 KHÔNG BAO GIỜ nhận P2');
    const a = [...mirror(A.snaps).values()].find((e) => e.netId === W.welcome.netId);
    const b = [...mirror(p1).values()].find((e) => e.netId === W.welcome.netId);
    assert.ok(a && b, 'cả hai thấy người đi bộ');
    assert.equal(a.x, b.x, 'cùng x sau khi giải mã');
    assert.equal(a.z, b.z);
    assert.equal(a.x, dqPos(qPos(OPERA.x + 10 + 8 * 0.2)), 'đúng vị trí cuối');
    assert.ok(A.maxLen <= 1100, `snapshot P2 ≤ 1.100 B (${A.maxLen})`);
  } finally { await s.app.stop(); }
});

test('SNAP_DELTA=false: kết nối CAPS 7 vẫn chỉ nhận P1 tuyệt đối', async () => {
  const s = await bootCore({ SNAP_DELTA: 'false' });
  try {
    const W = await connectPlayer(s, 'EmUt', { auth: await placed(s, 'EmUt', OPERA.x + 10, OPERA.z) });
    const A = await observer(s, 'GonGang', OPERA.x, OPERA.z, CAPS_ALL);
    await sleep(300);
    const t0 = clk();
    for (let i = 1; i <= 6; i++) { W.c.state({ clientMs: t0 + i * 66, x: OPERA.x + 10 + i * 0.2, z: OPERA.z }); await sleep(66); }
    await sleep(300);
    assert.deepEqual(A.errs, []);
    assert.equal(A.nP2, 0, 'SNAP_DELTA=false → không bao giờ P2');
    assert.ok(A.snaps.length > 0);
    assert.ok(A.snaps.every((m) => (m.flags & SNAP_FLAG.DELTA_P2) === 0));
    const a = [...mirror(A.snaps).values()].find((e) => e.netId === W.welcome.netId);
    assert.ok(a);
    assert.equal(a.x, dqPos(qPos(OPERA.x + 10 + 6 * 0.2)));
  } finally { await s.app.stop(); }
});
