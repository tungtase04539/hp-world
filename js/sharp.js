// ============ ĐỘ NÉT ĐIỆN THOẠI (GFX-P2, 18/11/2026) ============
// Điện thoại TIER 1 trước đây vẽ ở pixel ratio 1,0, không khử răng cưa, rồi trình duyệt phóng ~3 lần ⇒ mặt người,
// biển hiệu, mép nhà vỡ hạt. Đường "nét" = pixel ratio cao hơn (trần theo nền tảng + trần megapixel) + MSAA của
// framebuffer mặc định (cờ `antialias` lúc tạo context — không thêm render target, không thêm pass, không đổi shader).
// TIER 2/3, TIER 0 (GPU phần mềm), máy bàn yếu và máy bảng: KHÔNG đổi.
//
// LƯỚI AN TOÀN (bộ nhớ iOS là ràng buộc cứng):
//   1. boot_session.recover().killed (tab bị hệ điều hành giết lúc khởi động) ⇒ tắt hẳn cho máy đó (localStorage).
//   2. Dấu "đang chạy nét" trong sessionStorage: còn sót lại ở lượt nạp sau = tab chết khi đang HIỆN ⇒ tắt hẳn.
//      Ẩn tab/điều hướng bình thường (visibilitychange/pagehide) gỡ dấu, nên không tính oan.
//   3. Thích nghi: trung bình khung > SLOW_MS trong WINDOW_MS ⇒ hạ một nấc pixel ratio; nếu hạ mà không nhanh hơn
//      ≥ GAIN (máy nghẽn CPU) thì trả lại và khoá. Nấc đã hạ được nhớ TTL_MS.
//   4. ?sharp=0|1 ép tắt/bật để thử (thắng mọi thứ ở TIER ≤ 1); ?sharp=1.25 ép đúng pixel ratio; &sharpaa=0|1 ép MSAA.
// Module THUẦN: không import three/DOM — test bằng node (tests/sharp_policy.test.mjs).

// LOWEND1: parse the optional budgets once per subsystem. The default has no stored state.
export function smoothRequested(tier, part, search = globalThis.location?.search) {
  if ((tier !== 0 && tier !== 1) || !search) return false;
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const values = params.getAll?.('smooth') ?? [];
  return values.length === 1 && (values[0] === '1' || values[0] === part);
}

export const SHARP_KEY = 'hp3d.sharp.v1';        // localStorage: { off:true, why, at } hoặc { cap, at }
export const SHARP_RUN_KEY = 'hp3d.sharp.run';   // sessionStorage: '1' khi đường nét đang vẽ ở tab đang hiện
export const SHARP = Object.freeze({
  IOS_CAP: 1.5,          // trần pixel ratio trên iOS (WebKit thật: xem KNOWLEDGE "GFX-P2")
  ANDROID_CAP: 1.5,      // trần pixel ratio trên Android
  MAX_MP: 1.0,           // trần megapixel của drawing buffer (932×430 css × 1,5² = 0,90 MP)
  AA_MAX_CSS_MP: 0.62,   // MSAA chỉ cho màn cỡ điện thoại (css ≤ 0,62 MP); máy bảng không bật
  MIN_CSS_PX: 4e4, STEP: 0.25, WINDOW_MS: 5000, SLOW_MS: 40, GAIN: 0.93, GAP_MS: 250, SETTLE_MS: 8000, TTL_MS: 7 * 86400000,
});

const round2 = v => Math.round(v * 100) / 100;
const safeStore = name => { try { return globalThis[name] ?? null; } catch { return null; } };
const getParam = (params, key) => { try { return params?.get?.(key) ?? null; } catch { return null; } };

/** ?sharp=0|1|<1..2>, &sharpaa=0|1 → { force: null|false|true, pixelRatio: number|null, antialias: boolean|null } */
export function parseSharpParam(params) {
  const raw = getParam(params, 'sharp'), aaRaw = getParam(params, 'sharpaa');
  const antialias = aaRaw === '0' ? false : aaRaw === '1' ? true : null;
  if (raw === '0') return { force: false, pixelRatio: null, antialias: null };
  if (raw === '1') return { force: true, pixelRatio: null, antialias };
  if (raw !== null && raw !== '' && Number.isFinite(+raw) && +raw >= 1 && +raw <= 2) return { force: true, pixelRatio: round2(+raw), antialias };
  return { force: null, pixelRatio: null, antialias: null };
}

/** Nấc ngay dưới `pr` (không bao giờ dưới 1,0). */
export function stepDown(pr, step = SHARP.STEP) {
  const next = round2(pr - step);
  return next < 1.1 ? 1 : next;
}

export function readSharpState(storage, now = Date.now()) {
  let saved; try { saved = JSON.parse(storage?.getItem(SHARP_KEY) || 'null'); } catch { saved = null; }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
  if (saved.off === true) return { off: true, why: typeof saved.why === 'string' ? saved.why : 'kill' };
  if (typeof saved.cap === 'number' && saved.cap >= 1 && saved.cap <= 2 && typeof saved.at === 'number'
    && saved.at <= now && now - saved.at < SHARP.TTL_MS) return { cap: saved.cap };
  return {};
}

/**
 * Chính sách thuần. Trả { on, pixelRatio, antialias, cap, reason }.
 * `on:false` ⇒ pixelRatio 1, antialias false = đúng đường cũ của TIER ≤ 1 (TIER ≥ 2 không đọc pixelRatio này).
 */
export function sharpPolicy({ tier, isMobile = false, isIOS = false, dpr = 1, cssW = 0, cssH = 0, params = null,
  saved = {}, killed = false, battery = false, iosOptIn = false } = {}) {
  const off = reason => ({ on: false, pixelRatio: 1, antialias: false, cap: 1, level: 1, reason });
  if (!(tier <= 1)) return off('tier');
  const url = parseSharpParam(params);
  if (url.force === false) return off('url-off');
  const cssMP = Math.max(1, cssW * cssH) / 1e6;
  const platformCap = isIOS ? SHARP.IOS_CAP : SHARP.ANDROID_CAP;
  const mpCap = Math.sqrt(SHARP.MAX_MP / cssMP);
  if (url.force === true) {
    const pixelRatio = url.pixelRatio ?? Math.max(1, round2(Math.min(dpr || 1, platformCap, mpCap)));
    return { on: true, pixelRatio, antialias: url.antialias ?? true, cap: pixelRatio, level: url.pixelRatio ?? Math.max(1, round2(Math.min(dpr || 1, platformCap))), reason: 'url-on' };
  }
  if (smoothRequested(tier, 'pixels', params)) {
    if (tier === 0) return { on: true, pixelRatio: .625, antialias: false, cap: .625, level: .625, reason: 'smooth-software' };
    return off('smooth-pixels');
  }
  if (tier <= 0) return off('software');
  if (!isMobile) return off('desktop');
  if (killed || saved.off) return off('kill');
  if (battery) return off('battery');
  if (isIOS && iosOptIn) return off('ios-opt-in');   // 18/11: iOS chưa đo trên máy thật ⇒ chỉ bật khi ?sharp=1 (main.js truyền iosOptIn:true); Android bật mặc định
  if (!(cssW * cssH >= SHARP.MIN_CSS_PX)) return off('no-viewport');   // trang nạp khi chưa có khung nhìn: không đoán cỡ màn
  if (saved.cap <= 1) return off('adaptive-off');   // đã hạ hết nấc và lần nào cũng nhanh hơn ⇒ GPU yếu: về hẳn đường cũ (thử lại sau TTL)
  const cap = Math.min(platformCap, saved.cap ?? Infinity);
  const pixelRatio = Math.max(1, round2(Math.min(dpr || 1, cap, mpCap)));
  const antialias = cssMP <= SHARP.AA_MAX_CSS_MP;
  if (pixelRatio < 1.05 && !antialias) return off('large-screen');
  return { on: true, pixelRatio, antialias, cap, level: Math.max(1, round2(Math.min(dpr || 1, cap))), reason: saved.cap ? 'adaptive-cap' : 'default' };
}

/**
 * Bộ điều khiển lúc chạy. `apply(pr)` đổi pixel ratio của renderer (main.js setPR).
 * recovery: boot_session.recover(); storage: localStorage; session: sessionStorage.
 */
export function createSharp({ tier, isMobile = false, isIOS = false, dpr = 1, cssW = 0, cssH = 0, params = null,
  battery = false, iosOptIn = false, recovery = null, storage = safeStore('localStorage'), session = safeStore('sessionStorage'), now = Date.now, adaptive = true } = {}) {
  const read = (s, key) => { try { return s?.getItem(key) ?? null; } catch { return null; } };
  const write = (s, key, value) => { try { s?.setItem(key, value); } catch {} };
  const remove = (s, key) => { try { s?.removeItem(key); } catch {} };
  const phone = tier === 1 && isMobile;
  const url = parseSharpParam(params);
  // Lượt trước chết khi đường nét đang vẽ ở tab đang hiện, hoặc boot_session báo bị giết ⇒ tắt hẳn cho máy này.
  const runKilled = phone && read(session, SHARP_RUN_KEY) === '1';
  remove(session, SHARP_RUN_KEY);
  const killed = phone && (recovery?.killed === true || runKilled);
  if (killed) write(storage, SHARP_KEY, JSON.stringify({ off: true, why: runKilled ? 'run-kill' : 'boot-kill', at: now() }));
  const saved = phone ? readSharpState(storage, now()) : {};
  const policy = sharpPolicy({ tier, isMobile, isIOS, dpr, cssW, cssH, params, saved, killed, battery, iosOptIn });
  const base = policy.pixelRatio, exact = url.pixelRatio !== null;   // ?sharp=<số>: đúng con số, không kẹp megapixel
  let level = policy.level, area = Math.max(1, cssW * cssH), current = base, apply = null, marked = false, batteryOn = !!battery, locked = false, pending = null;
  const fitted = () => exact ? level : Math.max(1, round2(Math.min(level, Math.sqrt(SHARP.MAX_MP * 1e6 / area))));
  let winStart = null, last = null, frames = 0, holdUntil = 0, drops = 0;
  const adapt = adaptive && policy.on && url.pixelRatio === null;
  const resetWindow = () => { winStart = last = null; frames = 0; };
  function mark(visible) {
    if (!policy.on || url.force === true) return;   // ép bằng URL là phép thử: không tính kill
    if (visible && (current > 1 || policy.antialias)) { if (!marked) { marked = true; write(session, SHARP_RUN_KEY, '1'); } }
    else if (marked) { marked = false; remove(session, SHARP_RUN_KEY); }
  }
  function set(next) {
    level = next; const pr = policy.reason === 'smooth-software' ? base : batteryOn ? 1 : fitted();
    if (pr === current) return;
    current = pr; apply?.(pr); resetWindow();
  }
  /** Gọi mỗi khung ĐÃ VẼ. busy: đang tải/hiện model (không đo). Trả pixel ratio hiện tại. */
  function frame(ts, busy = false, hidden = false) {
    if (!policy.on) return current;
    mark(!hidden);
    if (!adapt || batteryOn || (!pending && (locked || current <= 1))) return current;
    if (busy || hidden || ts < holdUntil) { resetWindow(); return current; }
    if (last !== null && (ts - last > SHARP.GAP_MS || ts < last)) { resetWindow(); return current; }
    if (winStart === null) { winStart = last = ts; frames = 0; return current; }
    last = ts; frames++;
    if (ts - winStart < SHARP.WINDOW_MS) return current;
    const avg = (ts - winStart) / frames;
    resetWindow();
    if (pending) {
      // Hạ mà không nhanh hơn ⇒ nghẽn CPU: trả lại độ nét và thôi không hạ nữa.
      if (avg > pending.avg * SHARP.GAIN) { locked = true; const back = pending.from; pending = null; set(back); return current; }
      pending = null; drops++;
      write(storage, SHARP_KEY, JSON.stringify({ cap: level, at: now() }));
    }
    if (avg > SHARP.SLOW_MS && current > 1 && !locked) { pending = { avg, from: level }; set(stepDown(current)); }
    return current;
  }
  return {
    ...policy, base, url: url.force, killed, runKilled,
    get current() { return current; }, get locked() { return locked; }, get drops() { return drops; },
    /** main.js gọi sau khi có setPR; áp ngay pixel ratio khởi động. */
    bind(fn, ts = 0) { apply = fn; holdUntil = ts + SHARP.SETTLE_MS; fn(current); },
    hold(ts) { holdUntil = Math.max(holdUntil, ts + SHARP.SETTLE_MS); resetWindow(); },
    frame,
    /** Chế độ tiết kiệm pin bật lúc chạy: về 1,0 (MSAA của context giữ nguyên — không đổi được sau khi tạo). */
    setBattery(on) {
      if (!policy.on || url.force === true || batteryOn === !!on) return;
      batteryOn = !!on; pending = null; set(level);
    },
    /** Khung nhìn đổi cỡ (xoay máy, mở máy gập): giữ drawing buffer ≤ MAX_MP. MSAA của context không đổi được, nên trần megapixel là thứ chặn bộ nhớ. */
    resize(w, h) { if (!policy.on || !(w * h > 0)) return; area = w * h; set(level); },
    /** Mất context WebGL khi tab đang hiện = GPU hết bộ nhớ: tắt hẳn cho máy này (có hiệu lực từ lượt nạp sau). */
    contextLost(hidden = false) {
      if (!policy.on || url.force === true || hidden || !phone) return false;
      write(storage, SHARP_KEY, JSON.stringify({ off: true, why: 'context-lost', at: now() }));
      return true;
    },
    /** Tab ẩn/rời trang: gỡ dấu để lượt nạp sau không coi là bị giết. */
    visible(on) { mark(!!on); if (!on) resetWindow(); },
    describe: () => ({ on: policy.on, reason: policy.reason, pixelRatio: current, base, antialias: policy.antialias, cap: policy.cap,
      killed, runKilled, locked, drops, pending: !!pending, battery: batteryOn }),
  };
}
