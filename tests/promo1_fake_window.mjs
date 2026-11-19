// PROMO1 — "cửa sổ giả" cho kiểm thử Node của tools/promo/clock.mjs và runtime.mjs: đồng hồ thật giả lập (advance), rAF theo
// vsync giả (vsync), hẹn giờ gốc, document tối thiểu. Không phải tệp test (không có hậu tố .test.mjs).
export function fakeWindow({ realStart = 1000, epoch = Date.UTC(2026, 0, 1) } = {}) {
  let real = realStart, tid = 0, rid = 0;
  const timers = new Map(), rafs = new Map(), docListeners = [], animations = [];
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(FakeDate.now()); }
    static now() { return epoch + real; }
  }
  const win = {
    Math: { random: () => 0.5 },
    performance: { now: () => real, timeOrigin: epoch },
    Date: FakeDate,
    requestAnimationFrame: (fn) => { rafs.set(++rid, fn); return rid; },
    cancelAnimationFrame: (id) => { rafs.delete(id); },
    setTimeout: (fn, d = 0, ...args) => { timers.set(++tid, { fn, due: real + Math.max(0, d), args }); return tid; },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: (fn, d = 0, ...args) => { timers.set(++tid, { fn, due: real + Math.max(1, d), every: Math.max(1, d), args }); return tid; },
    clearInterval: (id) => { timers.delete(id); },
    addEventListener() {},
    devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    document: {
      hidden: true, visibilityState: 'hidden',
      addEventListener: (type, fn, capture) => { docListeners.push({ type, fn, capture }); },
      getAnimations: () => animations,
    },
  };
  // điều khiển từ test
  win.t = {
    get real() { return real; }, timers, rafs, docListeners, animations,
    // thời gian thật trôi: chạy hẹn giờ gốc tới hạn theo thứ tự
    advance(ms) {
      const end = real + ms;
      for (let guard = 0; guard < 100000; guard++) {
        let best = null, bestId = 0;
        for (const [id, t] of timers) if (t.due <= end && (!best || t.due < best.due)) { best = t; bestId = id; }
        if (!best) break;
        real = Math.max(real, best.due);
        if (best.every) best.due += best.every; else timers.delete(bestId);
        best.fn(...best.args);
      }
      real = end;
    },
    // một nhịp màn hình thật: chạy mọi callback rAF gốc đang chờ
    vsync() { const batch = [...rafs.values()]; rafs.clear(); for (const fn of batch) fn(real); return batch.length; },
  };
  return win;
}
