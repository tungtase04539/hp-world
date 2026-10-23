// node --import ./tests/net/register.mjs --test tests/net/snap_p2.test.mjs
// D2-6 — Snapshot P2 phía CLIENT (js/net/net_worker.js, DOT2_SPEC §2.3): worker giữ MỘT SnapState cho mỗi kết nối,
// giải mã SNAPSHOT có cờ DELTA_P2 thành cùng dạng tin gửi lên luồng chính (Float64Array, không thêm trường), và
// KEYFRAME xoá bảng slot — sau đó một bản ghi P2 cho slot cũ bị từ chối (decodeErrors) thay vì giao vị trí sai.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Writer, encodeWelcome, encodeSnapshot } from '../../js/shared/codec.js';
import { PROTO_VERSION, SNAP_FLAG } from '../../js/shared/protocol.js';
import { qPos, dqPos, qY, dqY, qYaw, dqYaw } from '../../js/shared/quant.js';

const SNAP_HDR = 11, ENTER_F = 9, UPD_F = 7;   // bố cục Float64Array của net_worker.onSnapshot

class FakeSocket {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.closed = null;
    this.onopen = this.onmessage = this.onerror = this.onclose = null;
    FakeSocket.instances.push(this);
  }
  open() { this.readyState = 1; if (this.onopen) this.onopen(); }
  deliver(bytes) { if (this.onmessage) this.onmessage({ data: bytes.slice().buffer }); }
  send(b) { this.sent.push(b); }
  close(code, reason) {
    this.readyState = 3;
    this.closed = { code, reason };
    if (this.onclose) this.onclose({ code });
  }
}

function patchGlobal(name, value) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, name);
  try {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, enumerable: desc ? desc.enumerable : true, value });
  } catch (e) {
    globalThis[name] = value;
  }
  return () => {
    if (desc) Object.defineProperty(globalThis, name, desc);
    else delete globalThis[name];
  };
}

async function harness(tag) {
  const outbox = [];
  FakeSocket.instances = [];
  const restoreSelf = patchGlobal('self', { postMessage(m, tr) { outbox.push(m); } });
  const restoreWS = patchGlobal('WebSocket', FakeSocket);
  const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;
  await import('../../js/net/net_worker.js?snap_p2=' + encodeURIComponent(tag));
  globalThis.setTimeout = () => 0;          // không chạy PING / watchdog trong test này
  globalThis.clearTimeout = () => {};
  function restore() {
    globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout;
    restoreSelf(); restoreWS();
  }
  return { outbox, restore, send: (m) => globalThis.self.onmessage({ data: m }), sockets: () => FakeSocket.instances };
}

function welcomeBytes(netId = 7) {
  const w = new Writer(2048);
  return encodeWelcome(w, {
    proto: PROTO_VERSION, netId, serverTime: 0, tickHz: 20, snapHz: 10, dayEpoch: 0, dayLength: 1440,
    resumeToken: new Uint8Array(16).fill(9),
    weather: { kind: 0, intensity: 0, windDir: 0, windSpeed: 0, seed: 1 },
    spawn: { x: 10, z: 20, yaw: 0 },
  }).slice();
}
const w = new Writer(4096);
const p2 = (m) => encodeSnapshot(w, { p2: true, ...m }).slice();
const snaps = (h) => h.outbox.filter((m) => m.t === 'snap');
const lastStats = (h) => { h.send({ t: 'stats' }); return h.outbox.filter((m) => m.t === 'stats').pop().st; };

test('worker: KEYFRAME + ENTER, rồi P2 delta → tin "snap" giữ nguyên dạng và đúng vị trí', async () => {
  const h = await harness('basic');
  try {
    h.send({ t: 'connect', url: 'ws://test', ticket: 't1', tier: 0 });
    const s = h.sockets()[0];
    s.open();
    s.deliver(welcomeBytes());
    assert.ok(h.outbox.some((m) => m.t === 'status' && m.s === 'live'));

    s.deliver(p2({
      tick: 1, flags: SNAP_FLAG.KEYFRAME, self: { x: 0, z: 0, y: 0 },
      enters: [{ slot: 3, netId: 42, x: 10, z: 20, y: 2, yaw: 0.5, spd: 3, state: 0 }], updates: [],
    }));
    let list = snaps(h);
    assert.equal(list.length, 1);
    let buf = new Float64Array(list[0].buf);
    assert.deepEqual(Object.keys(list[0]).sort(), ['buf', 't'], 'không thêm trường cho luồng chính');
    assert.equal(buf[1] & SNAP_FLAG.DELTA_P2, SNAP_FLAG.DELTA_P2);
    assert.equal(buf[9], 1, 'một ENTER');
    let p = SNAP_HDR;
    assert.equal(buf[p], 42);
    assert.equal(buf[p + 1], dqPos(qPos(10)));
    assert.equal(buf[p + 3], dqY(qY(2)));

    // bản ghi P2 nhỏ: 0,5 m + 0,4 m + yaw — worker giải ra cùng vị trí đã lượng tử hoá
    s.deliver(p2({
      tick: 2, flags: 0, self: {},
      enters: [],
      updates: [{ slot: 3, x: 10.5, z: 20.4, y: 2, yaw: 0.6, spd: 3, state: 0, prev: { x: 10, z: 20, y: 2, yaw: 0.5, spd: 3, state: 0 } }],
    }));
    list = snaps(h);
    assert.equal(list.length, 2);
    buf = new Float64Array(list[1].buf);
    assert.equal(buf[10], 1, 'một UPDATE');
    p = SNAP_HDR + ENTER_F * 0 + UPD_F * 0;
    assert.equal(buf[p], 42);
    assert.equal(buf[p + 1], dqPos(qPos(10.5)));
    assert.equal(buf[p + 2], dqPos(qPos(20.4)));
    assert.equal(buf[p + 4], dqYaw(qYaw(0.6)));
    assert.equal(buf.length, SNAP_HDR + UPD_F);
    assert.equal(lastStats(h).decodeErrors, 0);
  } finally { h.restore(); }
});

test('worker: KEYFRAME xoá bảng → bản ghi P2 cho slot cũ bị từ chối, không giao vị trí sai', async () => {
  const h = await harness('reset');
  try {
    h.send({ t: 'connect', url: 'ws://test', ticket: 't2', tier: 0 });
    const s = h.sockets()[0];
    s.open();
    s.deliver(welcomeBytes());
    s.deliver(p2({
      tick: 1, flags: SNAP_FLAG.KEYFRAME, self: {},
      enters: [{ slot: 3, netId: 42, x: 10, z: 20, y: 2, yaw: 0, spd: 3, state: 0 }], updates: [],
    }));
    assert.equal(snaps(h).length, 1);
    // KEYFRAME mới không ENTER lại ai (máy chủ xoá bảng của nó) → bảng của client cũng xoá
    s.deliver(p2({ tick: 2, flags: SNAP_FLAG.KEYFRAME, self: {}, enters: [], updates: [] }));
    assert.equal(snaps(h).length, 2);
    // P2 cho slot 3 lúc này là lỗi (không có giá trị nền) → decodeErrors, KHÔNG có tin snap nào thêm
    s.deliver(p2({
      tick: 3, flags: 0, self: {}, enters: [],
      updates: [{ slot: 3, x: 11, z: 20, y: 2, yaw: 0, spd: 3, state: 0, prev: { x: 10, z: 20, y: 2, yaw: 0, spd: 3, state: 0 } }],
    }));
    assert.equal(snaps(h).length, 2, 'khung lỗi bị bỏ, không giao vị trí sai');
    const st = lastStats(h);
    assert.equal(st.decodeErrors, 1);
    // Opus (gộp sóng B): lệch bảng P2 → worker bỏ kết nối (watchdog rx) để RESUME nhận KEYFRAME mới, không đứng hình mãi
    assert.ok(s.closed, 'socket bị đóng để nối lại');

  } finally { h.restore(); }
});

test('worker: kết nối MỚI (socket mới) bắt đầu bảng P2 mới', async () => {
  const h = await harness('newconn');
  try {
    h.send({ t: 'connect', url: 'ws://test', ticket: 't3', tier: 0 });
    let s = h.sockets()[0];
    s.open();
    s.deliver(welcomeBytes());
    s.deliver(p2({
      tick: 1, flags: SNAP_FLAG.KEYFRAME, self: {},
      enters: [{ slot: 5, netId: 9, x: 1, z: 2, y: 2, yaw: 0, spd: 0, state: 0 }], updates: [],
    }));
    // rớt mạng rồi nối lại (không RESUME được → vé mới): socket mới
    h.send({ t: 'connect', url: 'ws://test', ticket: 't4', tier: 0 });
    s = h.sockets()[h.sockets().length - 1];
    s.open();
    s.deliver(welcomeBytes(8));
    const before = snaps(h).length;
    s.deliver(p2({
      tick: 2, flags: 0, self: {}, enters: [],
      updates: [{ slot: 5, x: 1.2, z: 2, y: 2, yaw: 0, spd: 0, state: 0, prev: { x: 1, z: 2, y: 2, yaw: 0, spd: 0, state: 0 } }],
    }));
    assert.equal(snaps(h).length, before, 'bảng của kết nối cũ không được dùng cho kết nối mới');
    assert.equal(lastStats(h).decodeErrors, 1);
  } finally { h.restore(); }
});
