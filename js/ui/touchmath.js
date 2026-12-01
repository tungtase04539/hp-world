// js/ui/touchmath.js — D1-14: toán THUẦN cho điều khiển chạm thế hệ 2.
// Không DOM, không three → `node --test` nạp được; js/ui/touch.js dùng lại đúng các hàm dưới đây.
// Hằng số theo DOT1_SPEC §0.1 dòng "Điều khiển chạm thế hệ 2" (bán kính 60 px, vùng chết 0,12, chạy > 0,85,
// tự chạy khi đẩy lên ≥ 0,9 trong 1 s, mọi vùng chạm ≥ 48 px CSS).

export const TOUCH = Object.freeze({
  JOY_R: 60,        // bán kính joystick (px CSS)
  DEAD: 0.12,       // vùng chết: |vectơ| < 0,12 → 0
  RUN: 0.85,        // đẩy > 0,85 = chạy
  AUTORUN_FWD: 0.9, // ngưỡng "đẩy lên" để tự chạy
  AUTORUN_MS: 1000, // giữ đủ lâu (ms) → khoá tự chạy
  MIN_TARGET: 48,   // vùng chạm tối thiểu (px CSS ≈ 48 dp)
  CTX_SIZE: 72,     // nút ngữ cảnh
  JUMP_SIZE: 56,    // nút nhảy / còi
  TOP_BAR: 64,      // dải HUD trên cùng: chạm vào đây không bao giờ là joystick
});

// Chia vùng chạm. `hudRects` = các hình chữ nhật HUD ĐANG HIỆN ({left, top, right, bottom}); biên tính là TRONG.
// 'ui'  = dải trên cùng hoặc rơi vào HUD → để HUD tự xử lý (không bao giờ thành joystick)
// 'joy' = nửa trái → joystick tại chỗ chạm
// 'cam' = nửa phải → đường pointer* sẵn có của main.js (xoay camera / chụm 2 ngón zoom)
export function zoneOf(x, y, vw, vh, hudRects = []) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'ui';   // dữ liệu lạ: đóng (coi như HUD)
  if (y < TOUCH.TOP_BAR) return 'ui';
  if (Array.isArray(hudRects)) {
    for (const r of hudRects) {
      if (!r) continue;
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return 'ui';
    }
  }
  return x < vw / 2 ? 'joy' : 'cam';
}

// Vectơ joystick từ điểm chạm gốc (ox, oy) tới ngón hiện tại (px, py). y LÊN = +. Kẹp trong đường tròn đơn vị.
// |vectơ| < DEAD → tất cả 0 (tránh rung tay). run = đẩy > RUN.
export function joyVector(ox, oy, px, py, R = TOUCH.JOY_R) {
  const r = Number.isFinite(R) && R > 0 ? R : TOUCH.JOY_R;
  let x = (px - ox) / r, y = -(py - oy) / r;
  let mag = Math.hypot(x, y);
  if (!(mag >= TOUCH.DEAD)) return { x: 0, y: 0, mag: 0, run: false };
  if (mag > 1) { x /= mag; y /= mag; mag = 1; }
  return { x, y, mag, run: mag > TOUCH.RUN };
}

// Máy trạng thái tự chạy. st = {since, locked}; SỬA TẠI CHỖ và trả lại st.
// - fwd ≥ AUTORUN_FWD liên tục ≥ AUTORUN_MS → locked = true.
// - fwd < 0 (kéo lùi) → mở khoá.
// - fwd < ngưỡng nhưng ≥ 0: đồng hồ đếm lại (giữ nguyên khoá đã có — chỉ kéo lùi mới mở).
// Dùng WeakSet để phân biệt "chưa bắt đầu" với mốc thời gian 0 (test hay bắt đầu ở nowMs = 0).
const AR_STARTED = new WeakSet();
export function autoRunStep(st, fwd, nowMs) {
  if (!st || typeof st !== 'object') return st;
  const now = Number.isFinite(nowMs) ? nowMs : 0;
  const f = Number.isFinite(fwd) ? fwd : 0;
  if (f < 0) {
    st.locked = false;
    st.since = 0;
    AR_STARTED.delete(st);
    return st;
  }
  if (f < TOUCH.AUTORUN_FWD) {
    st.since = 0;
    AR_STARTED.delete(st);
    return st;
  }
  if (!AR_STARTED.has(st)) {
    AR_STARTED.add(st);
    // Người gọi đặt sẵn mốc > 0 (test) thì tôn trọng; còn 0/thiếu = bắt đầu từ bây giờ.
    if (!(st.since > 0)) st.since = now;
  }
  if (!st.locked && Number.isFinite(st.since) && now - st.since >= TOUCH.AUTORUN_MS) st.locked = true;
  return st;
}

// Khoá i18n của nút ngữ cảnh theo mục tương tác gần nhất. null = không có gì → ẩn nút.
export function contextKey(act) {
  if (!act || typeof act !== 'object') return null;
  const kind = act.kind;
  if (kind === 'dismount') return 'ctxDismount';
  if (kind === 'mount') {
    const type = (act.v && act.v.type) || act.type;
    if (type === 'boat') return 'ctxBoat';
    if (type === 'cyclo') return 'ctxCyclo';
    return 'ctxMount';
  }
  if (kind === 'npc') return 'ctxTalk';
  if (kind === 'info') return 'ctxRead';
  if (kind === 'bench') return 'ctxSit';
  if (kind === 'stand') return 'ctxStand';
  return 'ctxUse';
}

// NQA34: nhãn hành động riêng của mục tương tác (provider tự đặt `short`, vd. "Nhận hoa", "Đánh trống").
// HUD gọn trên điện thoại ẩn dòng prompt nên nút tay hiện nhãn này thay cho chữ "Dùng" chung chung.
// Chỉ nhận chuỗi thuần ngắn (≤ 20 ký tự, không thẻ HTML); còn lại → '' = giữ nhãn theo contextKey.
export function contextHint(act) {
  const value = act && typeof act === 'object' && typeof act.short === 'string' ? act.short.trim() : '';
  return value && [...value].length <= 20 && !/[<>]/.test(value) ? value : '';
}

// Thanh ga/phanh dọc: kéo LÊN (dy âm) = ga 0..1, kéo XUỐNG = phanh 0..−1.
// |dy| < 0,08·H → 0; tuyến tính tới ±1 ở |dy| = 0,4·H; kẹp ngoài đó.
export function throttleFromSlider(dy, H) {
  if (!Number.isFinite(dy) || !Number.isFinite(H) || H <= 0) return 0;
  const a = Math.abs(dy), dead = 0.08 * H, span = 0.32 * H;
  if (a < dead) return 0;
  const f = Math.min(1, Math.max(0, (a - dead) / span));
  const out = dy < 0 ? f : -f;
  return out === 0 ? 0 : out;   // tránh -0 (deepStrictEqual phân biệt -0 với 0)
}

// Mounted stick. The knob follows the thumb; throttle is neutral only at rest or on release.
export function driveStick(ox, oy, px, py, out) {
  const x = Math.max(-1, Math.min(1, (px - ox) / TOUCH.JOY_R));
  const y = Math.max(-1, Math.min(1, (oy - py) / TOUCH.JOY_R));
  out.x = x; out.y = y;
  out.steer = Math.abs(x) <= .10 ? 0 : x * Math.sqrt(Math.abs(x));
  out.throttle = y < -.35 ? y : out.steer || Math.abs(y) > .20 ? 1 : 0;
  return out;
}

// Until the drag starts, x/y are the original touch position, not the previous event.
export function driveDrag(pointer, dx, dy) {
  return pointer.dragging || (pointer.dragging = dx * dx + dy * dy >= 64);
}
