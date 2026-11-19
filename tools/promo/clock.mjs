// tools/promo/clock.mjs — ĐỒNG HỒ ẢO cho quay trailer offline (PROMO1). Hàm installPromoClock TỰ CHỨA (không tham chiếu gì
// ngoài tham số) vì Playwright tuần tự hoá nó bằng toString(): context.addInitScript(installPromoClock, opts) — chạy TRƯỚC mọi
// mã của game. Kiểm thử trong "cửa sổ giả": tests/promo1_clock.test.mjs gọi installPromoClock(opts, fakeWindow).
//
// Game lấy thời gian ở đâu (js/main.js @ ad62ae942): animate(ts) do requestAnimationFrame gọi (dòng 1197–1198); frameDue() dùng
// ts của rAF (1200, js/frame_cap.js); dt = THREE.Timer.update() → performance.now() (976, 1205–1207, kẹp 0,05 s); đèn tín hiệu
// = Date.now() (1217); nhiều nhịp nền (cull 0,5 s, quét instance 2 s) cũng theo performance.now().
//
// Hai chế độ:
//   'free'    (mặc định, lúc nạp trang + lúc chạy bước chuẩn bị): rAF vẫn theo màn hình thật, nhưng có bơm dự phòng bằng
//             setInterval ⇒ tab bị ẩn/bị bóp rAF vẫn chạy. performance.now thật; Date = thật + độ lệch epoch (nếu đặt).
//   'stepped' (sau engage()): KHÔNG khung hình nào tự chạy. Mỗi step() = đúng 1 nhịp: performance.now và Date tiến đúng
//             1000/fps ms, hẹn giờ ảo tới hạn chạy theo thứ tự hạn, rồi mọi callback rAF đang chờ chạy đúng 1 lần (FIFO) với
//             ts = performance.now ảo. Thời gian render thật dài bao nhiêu cũng không ảnh hưởng mô phỏng.
// simDt (giây): dt mô phỏng của nhịp hiện tại — runtime.mjs vá THREE.Timer.prototype.getDelta để trả giá trị này
//   (hold = 0: đứng mô phỏng trong lúc chờ asset; warm/record = 1/fps).
// rebase(): nhảy đồng hồ ảo TỚI một mốc cố định (chỉ tiến, không lùi) + reseed(): gieo lại Math.random ⇒ từ khung "warm" đầu
//   tiên, chuỗi performance.now / Date.now / Math.random giống nhau giữa các lần chạy.
export function installPromoClock(opts, win) {
  win = win || globalThis;
  const o = Object.assign({ epochMs: null, seed: null, timers: true, forceVisible: true, cssAnimations: true, freePumpMs: 50 }, opts || {});
  const perf = win.performance, doc = win.document, NativeDate = win.Date;
  const nNow = perf.now.bind(perf), nDateNow = NativeDate.now.bind(NativeDate);
  const nRaf = win.requestAnimationFrame ? win.requestAnimationFrame.bind(win) : null;
  const nCaf = win.cancelAnimationFrame ? win.cancelAnimationFrame.bind(win) : null;
  const nSetTimeout = win.setTimeout.bind(win), nClearTimeout = win.clearTimeout.bind(win);
  const nSetInterval = win.setInterval.bind(win), nClearInterval = win.clearInterval.bind(win);
  const nRandom = win.Math.random.bind(win.Math);

  let mode = 'free', fps = 60, stepMs = 1000 / 60;
  let vBase = 0, vTicks = 0, vNow = 0;                 // perf ảo = vBase + vTicks·stepMs (nhân, không cộng dồn ⇒ không trôi số thực)
  let wallOffset = o.epochMs == null ? 0 : o.epochMs - nDateNow();   // Date = perf-liên-tục + độ lệch
  let wallBase = 0, wallAtBase = 0;                    // stepped: Date = wallAtBase + (vNow − wallBase)
  let simDt = 0, frames = 0, steps = 0, lastFree = nNow();
  const rafQ = [];                                     // [{id, fn}] theo thứ tự đăng ký
  let rafId = 0, nativeRaf = 0;
  const vt = new Map();                                // hẹn giờ ảo: id → {id, due, fn, args, every}
  let vtId = 1e9, draining = false;
  const anims = new WeakMap();
  const errors = [];

  const perfNow = () => (mode === 'stepped' ? vNow : nNow());
  const wallNow = () => (mode === 'stepped' ? wallAtBase + (vNow - wallBase) : nDateNow() + wallOffset);
  try { Object.defineProperty(perf, 'now', { value: perfNow, configurable: true, writable: true }); } catch (e) { perf.now = perfNow; }

  class PromoDate extends NativeDate {
    constructor(...a) { if (a.length) super(...a); else super(wallNow()); }
    static now() { return wallNow(); }
  }
  win.Date = PromoDate;

  // ----- Math.random có hạt giống (LCG như tools/qa/launch.mjs) -----
  let rs = 0, seeded = false;
  const reseed = (seed) => { if (seed == null) { seeded = false; win.Math.random = nRandom; return; } rs = seed >>> 0; seeded = true; win.Math.random = () => { rs = (Math.imul(1664525, rs) + 1013904223) >>> 0; return rs / 4294967296; }; };
  if (o.seed != null) reseed(o.seed);

  // ----- rAF: luôn qua hàng đợi riêng -----
  const runRaf = (ts) => {
    const batch = rafQ.splice(0, rafQ.length);
    for (const e of batch) { try { e.fn(ts); } catch (err) { errors.push(String(err && err.stack || err).slice(0, 400)); } }
    frames++;
    return batch.length;
  };
  const freePump = (ts) => { nativeRaf = 0; if (mode !== 'free') return; lastFree = nNow(); runRaf(typeof ts === 'number' ? ts : lastFree); arm(); };
  const arm = () => { if (mode === 'free' && rafQ.length && !nativeRaf && nRaf) nativeRaf = nRaf(freePump); };
  win.requestAnimationFrame = (fn) => { const id = ++rafId; rafQ.push({ id, fn }); arm(); return id; };
  win.cancelAnimationFrame = (id) => { const i = rafQ.findIndex((e) => e.id === id); if (i >= 0) rafQ.splice(i, 1); };
  // bơm dự phòng: tab ẩn / cửa sổ bị che ⇒ rAF thật đứng; sau freePumpMs không có nhịp thì tự bơm
  const watchdog = nSetInterval(() => {
    if (mode !== 'free' || !rafQ.length) return;
    const t = nNow();
    if (t - lastFree >= o.freePumpMs) { if (nativeRaf && nCaf) { nCaf(nativeRaf); nativeRaf = 0; } lastFree = t; runRaf(t); arm(); }
  }, Math.max(4, o.freePumpMs / 3));

  // ----- hẹn giờ: 'free' = thật; 'stepped' = ảo (tới hạn theo perf ảo). Hạn ≤ hiện tại chạy ngay ở tác vụ kế (không chờ step) -----
  const fireDue = (limit) => {
    let n = 0;
    for (let guard = 0; guard < 10000; guard++) {
      let best = null;
      for (const t of vt.values()) if (t.due <= limit && (!best || t.due < best.due || (t.due === best.due && t.id < best.id))) best = t;
      if (!best) break;
      if (best.every != null) best.due += Math.max(1, best.every); else vt.delete(best.id);
      try { best.fn(...best.args); } catch (err) { errors.push(String(err && err.stack || err).slice(0, 400)); }
      n++;
    }
    return n;
  };
  const drainSoon = () => { if (draining) return; draining = true; nSetTimeout(() => { draining = false; if (mode === 'stepped') fireDue(vNow); }, 0); };
  if (o.timers) {
    const mk = (every) => (fn, delay, ...args) => {
      if (mode !== 'stepped' || typeof fn !== 'function') return every ? nSetInterval(fn, delay, ...args) : nSetTimeout(fn, delay, ...args);
      const d = Math.max(0, +delay || 0), id = ++vtId;
      vt.set(id, { id, due: vNow + (every ? Math.max(1, d) : d), fn, args, every: every ? d : null });
      if (!every && d === 0) drainSoon();
      return id;
    };
    const clr = (native) => (id) => { if (vt.delete(id)) return; native(id); };
    win.setTimeout = mk(false); win.setInterval = mk(true);
    win.clearTimeout = clr(nClearTimeout); win.clearInterval = clr(nClearInterval);
  }

  // ----- luôn "đang hiển thị": Timer của three, bootSession, âm thanh, đá cầu… không tự dừng khi cửa sổ bị che -----
  if (o.forceVisible && doc) {
    try {
      Object.defineProperty(doc, 'hidden', { get: () => false, configurable: true });
      Object.defineProperty(doc, 'visibilityState', { get: () => 'visible', configurable: true });
      doc.hasFocus = () => true;
      const stop = (e) => { e.stopImmediatePropagation(); };
      doc.addEventListener('visibilitychange', stop, true);
      win.addEventListener && win.addEventListener('blur', stop, true);
    } catch (e) { errors.push('forceVisible: ' + e.message); }
  }

  // ----- CSS animation/transition (chỉ cần cho cảnh chụp cả trang có HUD): tạm dừng rồi tự đẩy currentTime mỗi step -----
  const stepAnimations = (ms) => {
    if (!o.cssAnimations || !doc || typeof doc.getAnimations !== 'function') return 0;
    let n = 0;
    for (const a of doc.getAnimations()) {
      try {
        let t = anims.get(a);
        if (t === undefined) { t = Number(a.currentTime) || 0; if (a.playState !== 'finished') a.pause(); }
        t += ms * (a.playbackRate || 1);
        anims.set(a, t);
        const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : Infinity;
        if (Number.isFinite(end) && t >= end) a.finish(); else a.currentTime = t;
        n++;
      } catch (e) { /* animation đã huỷ */ }
    }
    return n;
  };

  const api = {
    get mode() { return mode; }, get fps() { return fps; }, get simDt() { return mode === 'stepped' ? simDt : null; },
    get frames() { return frames; }, get steps() { return steps; }, get pendingRaf() { return rafQ.length; }, get pendingTimers() { return vt.size; },
    get seeded() { return seeded; }, errors,
    now: perfNow, wallNow, nativeNow: nNow, nativeDateNow: nDateNow,
    nativeSetTimeout: nSetTimeout, nativeRaf: nRaf,
    // Chuyển sang chế độ bước: perf ảo nối tiếp perf thật (không lùi), Date nối tiếp Date hiện hành.
    engage(f = 60) {
      if (!(f >= 20 && f <= 60)) throw new RangeError('fps phải trong 20–60 (dt game kẹp 0,05 s; trần khung 60)');
      if (mode === 'stepped') { if (f !== fps) throw new Error('đã engage với fps khác'); return api.state(); }
      const w = wallNow();
      fps = f; stepMs = 1000 / f; vBase = nNow(); vTicks = 0; vNow = vBase; wallBase = vNow; wallAtBase = w; simDt = 0;
      if (nativeRaf && nCaf) { nCaf(nativeRaf); nativeRaf = 0; }
      mode = 'stepped';
      return api.state();
    },
    // Một nhịp. sim=false ⇒ simDt = 0 (giữ mô phỏng đứng nếu runtime đã vá Timer). Trả số callback rAF đã chạy.
    step({ sim = true } = {}) {
      if (mode !== 'stepped') throw new Error('step() cần engage() trước');
      vTicks++; vNow = vBase + vTicks * stepMs; simDt = sim ? stepMs / 1000 : 0; steps++;
      const timers = fireDue(vNow), css = stepAnimations(stepMs), callbacks = runRaf(vNow);
      return { callbacks, timers, css, now: vNow, wall: wallNow(), simDt };
    },
    // Nhảy TỚI mốc cố định (chỉ tiến). perfMs/wallMs bỏ trống ⇒ giữ nguyên trục đó.
    rebase({ perfMs = null, wallMs = null } = {}) {
      if (mode !== 'stepped') throw new Error('rebase() cần engage() trước');
      const w = wallNow();
      if (perfMs != null) { if (perfMs < vNow) throw new RangeError(`rebase lùi performance.now (${perfMs} < ${vNow})`); vBase = perfMs; vTicks = 0; vNow = perfMs; }
      if (wallMs != null && wallMs < w) throw new RangeError(`rebase lùi Date.now (${wallMs} < ${w})`);
      wallBase = vNow; wallAtBase = wallMs != null ? wallMs : w;
      for (const t of vt.values()) if (t.due < vNow) t.due = vNow;   // hẹn giờ đang chờ không bị "quá hạn hàng giờ" sau cú nhảy
      return api.state();
    },
    reseed,
    // Trả lại chế độ tự chạy (perf thật). Hẹn giờ ảo còn lại chuyển thành hẹn giờ thật với thời gian còn lại.
    release() {
      if (mode !== 'stepped') return api.state();
      const w = wallNow();
      mode = 'free'; wallOffset = w - nDateNow(); simDt = 0; lastFree = nNow();
      for (const t of [...vt.values()]) { vt.delete(t.id); const left = Math.max(0, t.due - vNow); if (t.every != null) nSetInterval(t.fn, t.every, ...t.args); else nSetTimeout(t.fn, left, ...t.args); }
      arm();
      return api.state();
    },
    state() { return { mode, fps, perf: perfNow(), wall: wallNow(), frames, steps, pendingRaf: rafQ.length, pendingTimers: vt.size, seeded, errors: errors.length }; },
    dispose() { nClearInterval(watchdog); },
  };
  win.__promoClock = api;
  return api;
}

// Mốc cố định tiếp theo ≥ value theo bội của `quantum` (dùng cho rebase tất định).
export function nextMark(value, quantum) { return Math.ceil((value + 1) / quantum) * quantum; }
