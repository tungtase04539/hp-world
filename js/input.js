// Bàn phím + joystick cảm ứng
// D1-14: phần JOYSTICK/NÚT cảm ứng đã giao cho js/ui/touch.js (joystick hiện tại chỗ chạm, nút ngữ cảnh,
// thanh ga/phanh). Tệp này giữ nguyên bàn phím + cờ input dùng chung, và mở các hàm đặt trục cho touch.js.
import { IS_MOBILE, HAS_TOUCH } from './device.js';
import { hudLayout, applyHUDLayout } from './ui/hud-layout.js';
export const input = {
  forward: 0, right: 0,      // -1..1 (đã gộp bàn phím + joystick)
  run: false,
  jump: false,               // edge-triggered, tiêu thụ bằng consumeJump()
  interact: false,           // edge-triggered, tiêu thụ bằng consumeInteract()
  escape: false,             // edge-triggered (Esc), tiêu thụ bằng consumeEscape()
  isTouch: false,
};

const keys = {};
const DEFAULT_BINDINGS = Object.freeze({forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',interact:'KeyE'});
let bindings = {...DEFAULT_BINDINGS};
export function setBindings(next = {}) {
  const merged={...DEFAULT_BINDINGS,...next};
  if (Object.values(merged).some(v=>typeof v!=='string'||!(/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter)$/.test(v))) || new Set(Object.values(merged)).size!==Object.values(merged).length) return false;
  bindings=merged;releaseKeys();return true;
}
// Local solo preferences share the display record; account hydration still calls setBindings directly.
export function saveBindings(next = {}) {
  if (!next || typeof next !== 'object' || Array.isArray(next) || Object.keys(next).some(k => !(k in DEFAULT_BINDINGS)) || !setBindings(next)) return false;
  try {
    const value = JSON.parse(localStorage.getItem('hp3d.ui3.display')) || {};
    localStorage.setItem('hp3d.ui3.display', JSON.stringify({ ...value, keys: { ...bindings } }));
  } catch {}
  return true;
}
export function loadSavedBindings() {
  try {
    const saved = JSON.parse(localStorage.getItem('hp3d.ui3.display'))?.keys;
    if (saved && typeof saved === 'object' && !Array.isArray(saved) && Object.keys(saved).every(k => k in DEFAULT_BINDINGS) && setBindings(saved)) return;
  } catch {}
  setBindings();
}
let joyX = 0, joyY = 0;      // trục joystick (x phải +, y lên +)
let throttle = 0;            // thanh ga/phanh khi lái xe (lên +, xuống −)
let autoRun = false;         // tự chạy: thả tay vẫn tiến đều
let vehicleInteract = false; // touch vehicle slot shares the interaction edge, with its own target
let _jumpAt = -1e9;
// Cú nhảy chỉ "sống" 250 ms: trước đây Space bấm lúc đang lái xe/mở bảng được GIỮ tới khi xuống xe/đóng bảng
// → nhân vật tự nhảy bất ngờ (kiểm toán 2026-10-04 §3.3). main.js còn chủ động xả cờ khi đang lái/mở modal.
const JUMP_TTL = 250;
const clamp1 = (v) => Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));

export function consumeInteract(withTarget = false) {
  const v = input.interact, target = vehicleInteract ? 'vehicle' : 'context';
  input.interact = false; vehicleInteract = false;
  return withTarget ? (v ? target : null) : v;
}
export function consumeJump() {
  const v = input.jump && performance.now() - _jumpAt < JUMP_TTL; input.jump = false; return v;
}
export function consumeEscape() {
  const v = input.escape; input.escape = false; return v;
}

// --- D1-14: touch.js đặt trục/ nút qua các hàm dưới đây (không sửa cờ input trực tiếp) ---
export function setJoystick(x, y) { joyX = clamp1(x); joyY = clamp1(y); recompute(); }
export function setThrottle(v) { throttle = clamp1(v); recompute(); }
export function setAutoRun(on) { autoRun = !!on; recompute(); }
export function isAutoRun() { return autoRun; }
export function pressJump() { input.jump = true; _jumpAt = performance.now(); }
export function pressInteract(vehicle = false) { input.interact = true; vehicleInteract = vehicle === true; }

// Hiện điều khiển cảm ứng (body.touch đẩy khung chat ra khỏi vùng joystick trên tablet — css/style.css).
export function showTouchUI() {
  input.isTouch = true;
  const layout = applyHUDLayout(hudLayout());
  // `body.touch` means the lean touch HUD. A touch laptop gets controls after
  // a real touch, but keeps the PC HUD geometry (`touch-pc`) and never enters
  // the phone/tablet layout.
  document.body.classList.toggle('touch', layout.kind !== 'pc');
  const tc = document.getElementById('touchControls');
  if (tc) tc.classList.remove('hidden');
}

// A touch laptop shares the PC geometry. Reveal the touch controls only while
// the user is actually using a finger, and hand the canvas back to the mouse
// or keyboard as soon as either becomes the last input modality.
function hideTouchUIOnPCInput(event) {
  if (!input.isTouch || hudLayout().kind !== 'pc' || event?.pointerType === 'touch') return;
  document.getElementById('touchControls')?.classList.add('hidden');
  document.body.classList.remove('touch');
  input.isTouch = false;
}

function recompute() {
  let f = 0, r = 0;
  if (keys[bindings.forward] || keys['ArrowUp']) f += 1;
  if (keys[bindings.back] || keys['ArrowDown']) f -= 1;
  if (keys[bindings.right] || keys['ArrowRight']) r += 1;
  if (keys[bindings.left] || keys['ArrowLeft']) r -= 1;
  f += joyY + throttle; r += joyX;
  if (autoRun) f += 1;      // tự chạy: thả tay vẫn tiến (chạm lại nửa trái = touch.js tắt cờ này)
  input.forward = Math.max(-1, Math.min(1, f));
  input.right = Math.max(-1, Math.min(1, r));
  input.run = !!(keys['ShiftLeft'] || keys['ShiftRight']) || autoRun || Math.hypot(joyX, joyY) > 0.85;
}

// Phím gõ vào ô nhập (ô chat, biệt danh…) không được điều khiển nhân vật
const typing = (e) => { const t = e.target; return !!document.querySelector('#demoFeedbackDialog[open]') || t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };

// MP-2 C1: phím mở chat (T hoặc /). Enter đang là TƯƠNG TÁC nên không dùng để mở chat. main/net đăng ký callback;
// callback trả true = đã mở chat (phím bị nuốt: ký tự '/' hay 't' không lọt vào ô nhập vừa focus).
let _chatKeyCb = null;
export function onChatKey(fn) { _chatKeyCb = fn; }
// Thả mọi phím đang giữ (mở ô chat khi đang giữ W → nhân vật không được tự chạy tiếp; D1-14: cả tự chạy/ga).
export function releaseKeys() {
  for (const k in keys) keys[k] = false;
  joyX = 0; joyY = 0; throttle = 0; autoRun = false;
  recompute();
  input.jump = false; input.interact = false; vehicleInteract = false;
}

// Run after the input state used by releaseKeys has been initialized.
loadSavedBindings();

export function initInput() {
  window.addEventListener('keydown',hideTouchUIOnPCInput,{capture:true});
  window.addEventListener('pointermove',hideTouchUIOnPCInput,{capture:true,passive:true});
  window.addEventListener('keydown', (e) => {
    if (e.repeat || typing(e)) return;
    hideTouchUIOnPCInput(e);
    if (_chatKeyCb && (e.code === 'KeyT' || e.code === 'Slash') && !e.ctrlKey && !e.altKey && !e.metaKey) {
      let used = false;
      try { used = _chatKeyCb(e); } catch (err) { used = false; }
      if (used) { e.preventDefault(); return; }
    }
    keys[e.code] = true;
    if (e.code === bindings.jump) { pressJump(); e.preventDefault(); }
    if (e.code === bindings.interact || e.code === 'Enter') input.interact = true;
    if (e.code === 'Escape') input.escape = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    recompute();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; recompute(); });
  window.addEventListener('pointerdown', hideTouchUIOnPCInput, {capture:true, passive:true});
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; recompute(); });

  // D1-14: joystick/nút cảm ứng do js/ui/touch.js dựng và điều khiển. Ở đây chỉ bật UI cảm ứng.
  // Hiện điều khiển cảm ứng khi CON TRỎ CHÍNH là ngón tay (điện thoại/tablet). Laptop có màn cảm ứng nhưng
  // dùng chuột: chỉ hiện khi có touchstart THẬT (joystick từng che góc màn laptop + prompt E thành ✦).
  const coarsePrimary = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches);
  if (IS_MOBILE || coarsePrimary) showTouchUI();
  else if (HAS_TOUCH) window.addEventListener('touchstart', showTouchUI, { passive: true });
}
