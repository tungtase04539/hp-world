// node --import ./tests/net/register.mjs --test tests/net/rx_watchdog.test.mjs
// NET-NO-PONG-WATCHDOG (js/net/net_worker.js): đường half-open (Wi-Fi/4G rớt không FIN/RST) không làm socket close nên
// trước đây worker PING mãi vào khoảng không, HUD vẫn 'online' và không RESUME. Test chạy worker thật với WebSocket +
// đồng hồ + setTimeout giả (không chờ 5 s thật):
//   · im lặng > RX_TIMEOUT_MS khi live → đóng socket bằng mã cục bộ, onLost → status 'wait' → hẹn giờ → 'resuming';
//   · mọi khung VÀO (kể cả SNAPSHOT) gia hạn watchdog;
//   · khoảng lặng WELCOME (phase 'hello') không bị tính;
//   · tab nền nhưng frame vẫn tới đều → không bao giờ cắt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Writer, encodeWelcome, encodeSnapshot } from '../../js/shared/codec.js';
import { PROTO_VERSION } from '../../js/shared/protocol.js';

const RX_TIMEOUT_CODE = 4000;    // mã đóng CỤC BỘ của watchdog (js/net/net_worker.js: RX_TIMEOUT_CODE)

class FakeSocket {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;          // CONNECTING
    this.sent = [];
    this.closed = null;
    this.onopen = this.onmessage = this.onerror = this.onclose = null;
    FakeSocket.instances.push(this);
  }
  open() { this.readyState = 1; if (this.onopen) this.onopen(); }
  deliver(bytes) { if (this.onmessage) this.onmessage({ data: bytes.slice().buffer }); }   // ArrayBuffer đúng độ dài
  send(b) { this.sent.push(b); }
  close(code, reason) {
    this.readyState = 3;          // CLOSED
    this.closed = { code, reason };
    if (this.onclose) this.onclose({ code });
  }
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
function snapshotBytes(tick) {
  const w = new Writer(2048);
  return encodeSnapshot(w, { tick, flags: 0, self: { x: 0, z: 0, y: 0 }, leaves: [], enters: [], updates: [] }).slice();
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

// Worker thật + đồng hồ/timers giả. `now` chỉ tăng khi test gọi advance() → không phụ thuộc thời gian thật.
async function harness(tag) {
  const outbox = [];
  let now = 0;
  let seq = 0;
  const timers = [];

  FakeSocket.instances = [];
  const restoreSelf = patchGlobal('self', { postMessage(m, tr) { outbox.push(m); } });
  const restoreWS = patchGlobal('WebSocket', FakeSocket);

  // performance.now() giả (giữ timeOrigin thật — watchdog chỉ so hiệu, không so mốc tuyệt đối)
  const perf = globalThis.performance;
  const ownNow = Object.getOwnPropertyDescriptor(perf, 'now');
  let restorePerf;
  try {
    Object.defineProperty(perf, 'now', { configurable: true, writable: true, value: () => now });
    restorePerf = () => { if (ownNow) Object.defineProperty(perf, 'now', ownNow); else delete perf.now; };
  } catch (e) {
    restorePerf = patchGlobal('performance', { timeOrigin: 0, now: () => now });
  }

  const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;

  await import('../../js/net/net_worker.js?rx_watchdog=' + encodeURIComponent(tag));

  // setTimeout/clearTimeout giả: chạy đúng thứ tự, chỉ khi advance()
  globalThis.setTimeout = (fn, ms = 0) => { const id = ++seq; timers.push({ id, at: now + Math.max(0, Number(ms) || 0), fn }); return id; };
  globalThis.clearTimeout = (id) => { const i = timers.findIndex((x) => x.id === id); if (i >= 0) timers.splice(i, 1); };

  function advance(ms) {
    const target = now + ms;
    for (;;) {
      let best = -1;
      for (let i = 0; i < timers.length; i++) {
        const t = timers[i];
        if (t.at <= target && (best < 0 || t.at < timers[best].at || (t.at === timers[best].at && t.id < timers[best].id))) best = i;
      }
      if (best < 0) break;
      const t = timers.splice(best, 1)[0];
      now = t.at;
      t.fn();
    }
    now = target;
  }

  function restore() {
    globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout;
    restorePerf(); restoreSelf(); restoreWS();
  }

  return {
    outbox, advance, restore,
    get now() { return now; },
    send: (m) => globalThis.self.onmessage({ data: m }),
    statuses: () => outbox.filter((m) => m.t === 'status'),
    statusSeq: () => outbox.filter((m) => m.t === 'status').map((m) => m.s),
    sockets: () => FakeSocket.instances,
  };
}

test('live im lặng > RX_TIMEOUT_MS → đóng cục bộ, onLost → wait → resuming (RESUME như close thật)', async () => {
  const h = await harness('timeout');
  try {
    h.send({ t: 'connect', url: 'ws://test', ticket: 'ticket-1', tier: 0 });
    assert.equal(h.sockets().length, 1, 'connect mở đúng 1 socket');
    const s1 = h.sockets()[0];

    // Khoảng lặng WELCOME: socket mở nhưng chưa WELCOME (phase 'hello') — watchdog KHÔNG được cắt.
    h.advance(4000);
    s1.open();
    h.advance(6000);
    assert.equal(s1.closed, null, 'chưa live thì không có watchdog');
    assert.ok(h.statusSeq().includes('connecting'));

    s1.deliver(welcomeBytes());
    assert.ok(h.statusSeq().includes('live'), 'WELCOME → live');

    // Live nhưng không có khung vào quá hạn → đường half-open. Trước khi sửa: không có gì xảy ra.
    h.advance(5600);
    assert.ok(s1.closed, 'im lặng quá RX_TIMEOUT_MS phải đóng socket');
    assert.equal(s1.closed.code, RX_TIMEOUT_CODE, 'đóng bằng mã CỤC BỘ, không phải mã máy chủ');
    const waits = h.statuses().filter((m) => m.s === 'wait');
    assert.equal(waits.length, 1, 'onLost → status wait (đường nối lại)');
    assert.equal(waits[0].code, RX_TIMEOUT_CODE);
    assert.ok(!h.outbox.some((m) => m.t === 'needTicket'), 'còn resumeToken trong 60 s → RESUME, không xin vé mới');

    // Hết backoff → mở socket MỚI ở phase 'resuming' (đúng đường resume cũ, không phải đường riêng).
    h.advance(2100);
    assert.equal(h.sockets().length, 2, 'phải thử nối lại');
    assert.equal(h.sockets()[1].url, 'ws://test');
    assert.ok(h.statusSeq().includes('resuming'), 'status resuming như close thật');
  } finally { h.restore(); }
});

test('mọi khung VÀO gia hạn watchdog: background nhưng frame còn tới thì không cắt', async () => {
  const h = await harness('keepalive');
  try {
    h.send({ t: 'connect', url: 'ws://test', ticket: 'ticket-2', tier: 0 });
    const s = h.sockets()[0];
    s.open();
    s.deliver(welcomeBytes());
    assert.ok(h.statusSeq().includes('live'));

    // 24 s, snapshot mỗi 2 s (< RX_TIMEOUT_MS) — như tab nền vẫn nhận frame: watchdog không được cắt lần nào.
    for (let i = 0; i < 12; i++) { h.advance(2000); s.deliver(snapshotBytes(i + 1)); }
    assert.equal(s.closed, null, 'frame đều đặn → đường còn sống');
    assert.equal(h.sockets().length, 1, 'không nối lại');
    assert.ok(!h.statusSeq().includes('wait'));

    // Ngắt frame: sau hạn, watchdog vẫn hoạt động (không bị "tắt" bởi lần gia hạn trước).
    h.advance(5600);
    assert.ok(s.closed, 'ngắt frame → watchdog cắt như ca 1');
    assert.equal(s.closed.code, RX_TIMEOUT_CODE);
  } finally { h.restore(); }
});
