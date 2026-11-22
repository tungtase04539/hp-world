// js/ui/touch.js — D1-14: điều khiển chạm thế hệ 2 (DOT1_SPEC §0.1 dòng "Điều khiển chạm thế hệ 2").
// - KHÔNG có lớp phủ trong suốt nửa trái. Một listener `pointerdown` (pointerType touch) ở pha BẮT trên
//   `document`: chạm rơi vào HUD (nút/ô nhập/tên người/menu/thẻ) → bỏ qua để HUD tự xử lý; chạm nửa trái →
//   joystick HIỆN NGAY CHỖ CHẠM (bán kính 60 px); chạm nửa phải → để đường pointer* sẵn có của main.js
//   xoay camera / chụm 2 ngón zoom.
// - Lean HUD: ngữ cảnh/còi 64 px, nhảy/xe 48 px. Trên xe, cần lái dùng trục ngang để rẽ,
//   trục dọc để ga/phanh; nhả về 0. Không có nút Chạy riêng.
// - Chống cử chỉ hệ thống: touch-action:none + preventDefault (css/touch.css) + chặn gesturestart/gesturechange
//   của Safari iOS (user-scalable=no bị bỏ qua → chụm 2 ngón trên HTML sẽ phóng cả trang).
// Khởi động ở `early` (đăng ký worldReady): chỉ cần DOM + input, không đợi ctx đầy đủ của thế giới.
import { HP_DRIVE2 } from '../drive2/flag.js';
import { driveStick } from './touchmath.js';
import { on } from '../gamehooks.js';
import { t, onLangChange } from '../i18n.js';
import {
  setJoystick, setThrottle, setAutoRun, isAutoRun, pressJump, pressInteract, showTouchUI,
} from '../input.js';
import { TOUCH, zoneOf, joyVector, autoRunStep, contextKey, contextHint, throttleFromSlider } from './touchmath.js';
import { icon } from '../ui3/icon.js';
import { readLeanPreferences, saveLeanPreferences, vehicleSlot } from './lean-hud-state.js';

// Đúng danh sách §D1-14: chạm vào các phần tử này KHÔNG BAO GIỜ thành joystick.
const SKIP = 'button, input, textarea, select, a, [data-hud], #chatBox, #chatForm, .menu, .card';
// HUD không phải nút (khung chat, bảng, thẻ…) — lấy hình chữ nhật ĐANG HIỆN ở mỗi lần chạm (rẻ, luôn mới).
// Vòng sửa 1: KHÔNG có #prompt (chỉ là nhãn — bấm bằng nút ngữ cảnh); #chatBox chỉ tính khi đang MỞ (khung đóng có
// pointer-events:none nhưng vẫn chiếm chỗ ngay trên vùng ngón cái trái → kéo ở đó từng xoay camera thay vì hiện joystick).
const HUD_IDS = ['topRight', 'questPanel', 'minimap', 'chatBox', 'dialogue', 'infoPanel',
  'minigame', 'helpModal', 'rotateHint', 'chatMenu', 'playersPanel', 'supportLine', 'toast', 'banner'];

let els = null;              // các phần tử DOM (null = chưa dựng xong / không có DOM)
let bound = false;
let mounted = false;
let game = null;
let nearbyVehicle = null;
let lastAction = null;
let slot = 'call';
let labelTimer = 0, runTimer = 0;
let lastKey = null;          // khoá i18n đang hiện trên nút ngữ cảnh
let lastHint = '';           // NQA34: nhãn hành động riêng của mục đang trong tầm ('' = dùng nhãn theo khoá)
let joyId = null, joyOx = 0, joyOy = 0;
let joySt = { since: 0, locked: false };
let joyFwd = 0;              // trục dọc cuối; timer tự chạy vẫn nhận ngón giữ yên không phát pointermove
let thrId = null, thrY0 = 0, thrH = 0;
let hideTimer = 0;

const domReady = () => typeof document !== 'undefined' && typeof document.getElementById === 'function';

function byId(id) { return domReady() ? document.getElementById(id) : null; }

function hudRects() {
  const out = [];
  const push = (el) => {
    if (!el || el.classList.contains('hidden') || typeof el.getBoundingClientRect !== 'function') return;
    // Fold transitions keep layout rectangles alive. Stop reserving touch space
    // immediately, including descendants and the hide-all HUD state.
    if (el.closest?.('.hidden, [hidden], [inert], [aria-hidden="true"], .is-folded .hud-body, .hud-away .hud-group')) return;
    if (el.id === 'chatBox' && !el.classList.contains('open')) return;
    const r = el.getBoundingClientRect();
    if (r && r.width > 0 && r.height > 0) out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  };
  for (const id of HUD_IDS) push(byId(id));
  // Tương lai: module Đợt 1 khác chỉ cần đánh dấu `data-hud` cho bảng của mình.
  if (typeof document.querySelectorAll === 'function') {
    let list = [];
    try { list = document.querySelectorAll('[data-hud]'); } catch (err) { list = []; }
    for (const el of list) push(el);
  }
  return out;
}

// Chạm vào phần tử HUD? (nút, ô nhập, tên người trong chat, menu, thẻ…)
function isUiTarget(target) {
  try { return !!(target && typeof target.closest === 'function' && target.closest(SKIP)); }
  catch (err) { return false; }
}

function ensureEls() {
  if (els) return true;
  if (!domReady()) return false;
  const joy = byId('joystick'), knob = byId('joyKnob'), ctx = byId('ctxBtn');
  const jump = byId('btnJumpT'), horn = byId('btnHorn'), thr = byId('throttle'), thrKnob = byId('throttleKnob');
  const badge = byId('autoRunBadge'), runText = byId('autoRunText'), buttons = byId('touchButtons');
  if (!joy || !knob || !ctx || !jump || !horn || !thr || !thrKnob || !badge || !runText || !buttons) return false;
  els = { joy, knob, ctx, jump, horn, thr, thrKnob, badge, runText };
  for (const [key, id] of [['ride', 'btnRideT']]) {
    const b = document.createElement('button'); b.type = 'button'; b.id = id;
    buttons.appendChild(b); els[key] = b;
  }
  for (const [key, name] of [['ctx', 'interact'], ['jump', 'jump'], ['horn', 'speaker'], ['ride', 'scooter']]) {
    els[key].textContent = ''; els[key].appendChild(icon(name));
    els[key].classList.add('u3-touch-action');
  }
  byId('joyRun').textContent = ''; byId('joyRun').appendChild(icon('run'));
  badge.firstElementChild.textContent = ''; badge.firstElementChild.appendChild(icon('run'));
  thr.tabIndex = 0; thr.setAttribute('aria-orientation', 'vertical');
  joy.classList.remove('hidden'); joy.classList.add('idle');
  joy.setAttribute('role', 'group');
  joy.setAttribute('aria-hidden', 'false');
  joy.setAttribute('aria-label', langText('Cần di chuyển: chạm nửa trái màn hình rồi kéo để đi, đẩy hết cỡ để chạy', 'Move: touch the left half and drag to walk; push fully to run'));
  byId('joyRun')?.setAttribute('aria-hidden', 'true');
  for (let direction = 0; direction < 4; direction++) {
    const arrow = document.createElement('span'); arrow.className = 'u3-joy-direction';
    arrow.dataset.direction = String(direction); arrow.setAttribute('aria-hidden', 'true'); arrow.appendChild(icon('chevron-right', { size: 16 })); joy.appendChild(arrow);
  }
  const chatBar = document.createElement('nav'); chatBar.className = 'u3-touch-chat';
  for (const [key, id, glyph] of [['chat', 'touchChatT', 'messages'], ['quick', 'touchQuickT', 'smile']]) {
    const button = document.createElement('button'); button.type = 'button'; button.id = id;
    button.appendChild(icon(glyph, { size: 20 })); chatBar.appendChild(button); els[key] = button;
  }
  els.chatText = document.createElement('span'); els.chat.appendChild(els.chatText);
  els.chatCount = document.createElement('small'); els.chatCount.hidden = true; els.chatCount.setAttribute('aria-hidden', 'true'); els.chat.appendChild(els.chatCount);
  els.quick.setAttribute('aria-haspopup', 'dialog'); els.quick.setAttribute('aria-controls', 'wheel'); els.quick.setAttribute('aria-expanded', 'false');
  byId('touchControls').appendChild(chatBar);
  const speed = document.createElement('span'); speed.id = 'touchSpeed'; speed.hidden = true;
  speed.setAttribute('aria-live', 'off');
  els.speedValue = document.createElement('strong'); const speedUnit = document.createElement('small'); speedUnit.textContent = 'km/h'; speed.append(els.speedValue, speedUnit);
  joy.appendChild(speed); els.speed = speed;
  bindUi();
  applyLabels();
  setMounted(mounted);
  return true;
}

let rideTimer = 0, ridePointer = null;
function cancelRideHold() {
  clearTimeout(rideTimer); ridePointer = null;
}
function bindUi() {
  if (bound) return;
  bound = true;
  // --- Joystick: bắt ở pha bắt trên document; HUD và nửa phải do đường cũ xử lý ---
  document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: false });
  window.addEventListener('pointermove', onPointerMove, { capture: true, passive: false });
  window.addEventListener('pointerup', onPointerEnd, true);
  window.addEventListener('pointercancel', onPointerEnd, true);
  // touchmove phải non-passive + preventDefault khi đang kéo joystick/ga (không cho trang cuộn theo ngón).
  document.addEventListener('touchmove', (e) => {
    if (joyId !== null || thrId !== null) e.preventDefault();
  }, { passive: false });
  // Safari iOS bỏ qua user-scalable=no: chặn phóng to cả trang bằng 2 ngón.
  for (const ev of ['gesturestart', 'gesturechange']) {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelGestures(); });
  window.addEventListener('blur', cancelGestures);
  window.addEventListener('resize', cancelGestures);
  document.addEventListener('hp3d:phone-open', cancelGestures);
  document.addEventListener('hp3d:wheel-open', cancelGestures);
  byId('touchControls').addEventListener('keydown', e => {
    if (['Enter', ' '].includes(e.key) && e.target.closest?.('button')) e.stopPropagation();
  });

  // Buttons must activate on pointerdown so a second finger can keep steering/throttling.
  // Keep click for keyboard/programmatic activation, suppressing the synthetic click
  // that follows a pointer press so each action fires exactly once.
  const suppressed = new WeakSet();
  const press = (el, act, enabled = () => true) => {
    el.addEventListener('pointerdown', e => {
      if (!enabled()) return;
      firstLabel(el); e.preventDefault(); suppressed.add(el);
      if (HP_DRIVE2 && mounted && el === els.ride && e.pointerType === 'touch') {
        if (ridePointer !== null) return;
        ridePointer = e.pointerId;
        el.setPointerCapture?.(e.pointerId);
        rideTimer = setTimeout(() => { if (mounted && slot === 'leave') act(); }, 300);
      } else act();
    }, { passive: false });
    el.addEventListener('pointercancel', () => { suppressed.delete(el); });
    el.addEventListener('click', e => {
      if (suppressed.has(el)) {
        suppressed.delete(el);
        if (e.detail !== 0) return;
      }
      if (enabled()) { firstLabel(el); act(); }
    });
  };
  const endRide = e => { if (e.pointerId === ridePointer) cancelRideHold(); };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) els.ride.addEventListener(event,endRide);
  press(els.ctx, pressInteract, () => !els.ctx.disabled);
  press(els.jump, pressJump);
  press(els.horn, pressJump);
  press(els.ride, () => { if (slot === 'call') byId('btnMoto')?.click(); else pressInteract(true); });
  els.chat.addEventListener('click', () => {
    cancelGestures();
    document.dispatchEvent(new CustomEvent('hp:hud-open', { detail: 'bottom' }));
    byId('btnChat')?.click();
  });
  els.quick.addEventListener('click', async () => { cancelGestures(); (await import('./wheel.js')).openWheel(); });
  els.thr.addEventListener('pointerdown', onThrottleDown, { passive: false });
  els.thr.addEventListener('keydown', (e) => {
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End', ' '].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const f = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    thrH = els.thr.getBoundingClientRect().height || (window.innerHeight || 600) * .4;
    setThrottle(f); setThrKnob(f);
  });
  for (const ev of ['keyup', 'blur']) els.thr.addEventListener(ev, () => { setThrottle(0); setThrKnob(0); });
}

function cancelGestures() {
  cancelRideHold();
  clearTimeout(runTimer);
  joyId = thrId = null; joyFwd = 0;
  setJoystick(0, 0); setThrottle(0); cancelAutoRun();
  if (els) { setKnob(0, 0); setThrKnob(0); hideJoystick(); }
}

// ---------- Joystick ----------
function showJoystick(x, y) {
  clearTimeout(hideTimer);
  els.joy.classList.remove('hidden', 'fade', 'idle');
  els.joy.style.left = x + 'px';
  els.joy.style.top = y + 'px';
  setKnob(0, 0);
}
function setKnob(dx, dy) {
  els.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
function hideJoystick() {
  clearTimeout(hideTimer);
  els.joy.classList.add('fade');
  hideTimer = setTimeout(() => {
    els.joy.classList.add('idle');
    els.joy.style.left = ''; els.joy.style.top = '';
    els.joy.classList.remove('fade', 'locked');
  }, 150);
}

const driveAxes = { x: 0, y: 0, steer: 0, throttle: 0 };
function applyJoy(px, py) {
  if (joyId === null) return;
  if (mounted && HP_DRIVE2) {
    driveStick(joyOx, joyOy, px, py, driveAxes);
    setKnob(driveAxes.x * TOUCH.JOY_R, -driveAxes.y * TOUCH.JOY_R);
    setJoystick(driveAxes.steer, 0);
    setThrottle(driveAxes.throttle);
    return;
  }
  const v = joyVector(joyOx, joyOy, px, py);
  if (mounted) {                                        // trên xe: trục ngang CHỈ lái
    setKnob(v.x * TOUCH.JOY_R, -v.y * TOUCH.JOY_R);
    setJoystick(v.x, 0);
    setThrottle(v.y);
    return;
  }
  setKnob(v.x * TOUCH.JOY_R, -v.y * TOUCH.JOY_R);
  setJoystick(v.x, v.y);
  joyFwd = v.y;
  tickAutoRun();
}
// Kiểm ngay khi kéo rồi hẹn đúng hạn 1 s; không đăng ký vào vòng render.
function tickAutoRun() {
  if (joyId === null || mounted || !els) return;
  autoRunStep(joySt, joyFwd, performance.now());
  // The hold has engaged autorun already, even while this finger keeps steering.
  // Pulling back clears both the latch and the input flag immediately.
  if (isAutoRun() !== joySt.locked) setAutoRun(joySt.locked);
  if (els.joy.classList.contains('locked') !== joySt.locked) els.joy.classList.toggle('locked', joySt.locked);
  clearTimeout(runTimer);
  if (joyFwd >= TOUCH.AUTORUN_FWD && !joySt.locked) runTimer = setTimeout(tickAutoRun, Math.max(1, TOUCH.AUTORUN_MS - (performance.now() - joySt.since)));
}

function cancelAutoRun() {
  joySt.locked = false;
  joySt.since = 0;
  setAutoRun(false);
  if (els) { els.joy.classList.remove('locked'); setBadge(false); }
}
function setBadge(onNow) {
  if (!els) return;
  els.badge.classList.toggle('hidden', !onNow);
  if (onNow) els.runText.textContent = t('autoRunOn');
}

function onPointerDown(e) {
  if (e.pointerType !== 'touch') return;               // chuột/bút: đường cũ
  const vw = window.innerWidth || 0, vh = window.innerHeight || 0;
  // Chạm lại NỬA TRÁI = thôi tự chạy (kể cả khi rơi vào HUD: chat/báo cáo/chặn vẫn nhận chạm bình thường).
  if (e.clientX < vw / 2) cancelAutoRun();
  if (isUiTarget(e.target)) return;                    // HUD tự xử lý (chat, báo cáo/chặn vẫn chạm được)
  if (!ensureEls()) return;
  if (zoneOf(e.clientX, e.clientY, vw, vh, hudRects()) !== 'joy') return;   // 'cam' để main.js xoay camera
  if (joyId !== null) return;                          // đã có ngón đang giữ joystick
  showTouchUI();
  joyId = e.pointerId;
  joyOx = e.clientX; joyOy = e.clientY;
  joySt = { since: 0, locked: false };
  showJoystick(joyOx, joyOy);
  applyJoy(joyOx, joyOy);                              // hiệu lực ngay (≤ 2 khung sau touchstart)
  try {
    const cap = e.target && e.target.setPointerCapture ? e.target : document.documentElement;
    if (cap && cap.setPointerCapture) cap.setPointerCapture(e.pointerId);
  } catch (err) { /* trình duyệt cũ: vẫn chạy nhờ listener document */ }
  // Chặn canvas (và mọi listener phía sau) nhận ngón này → camera không xoay theo joystick.
  e.preventDefault();
  e.stopPropagation();
}

function onPointerMove(e) {
  if (e.pointerId === joyId) { e.preventDefault(); applyJoy(e.clientX, e.clientY); return; }
  if (e.pointerId === thrId) { e.preventDefault(); applyThrottle(e.clientY); }
}

function endJoy(e) {
  if (e.pointerId !== joyId) return;
  tickAutoRun();
  joyId = null; joyFwd = 0;
  clearTimeout(runTimer);
  if (mounted) setThrottle(0);
  setKnob(0, 0);
  if (!mounted && joySt.locked) {
    // Đã khoá tự chạy: thả tay vẫn chạy đều; chạm lại nửa trái để dừng.
    setJoystick(0, 0);
    setAutoRun(true);
    setBadge(true);
  } else {
    setJoystick(0, 0);
    joySt.locked = false;
    joySt.since = 0;
    els.joy.classList.remove('locked');
  }
  hideJoystick();
}

// ---------- Thanh ga / phanh (trên xe) ----------
function onThrottleDown(e) {
  if (!ensureEls()) return;
  e.preventDefault();
  e.stopPropagation();
  const r = els.thr.getBoundingClientRect();
  thrId = e.pointerId;
  thrY0 = e.clientY;
  thrH = r && r.height > 0 ? r.height : Math.round((window.innerHeight || 600) * 0.4);
  setThrottle(0);
  setThrKnob(0);
  try { if (els.thr.setPointerCapture) els.thr.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
}
function setThrKnob(f) {
  // f > 0 = ga: núm lên; f < 0 = phanh: núm xuống.
  const max = Math.max(1, thrH / 2 - 26);
  els.thrKnob.style.transform = `translate(calc(-50% + 0px), calc(-50% - ${f * max}px))`;
  els.thr.setAttribute('aria-valuenow', String(f));
}
function applyThrottle(py) {
  const f = throttleFromSlider(py - thrY0, thrH);
  setThrottle(f);
  setThrKnob(f);
}
function endThrottle(e) {
  if (e.pointerId !== thrId) return;
  thrId = null;
  setThrottle(0);
  if (els) setThrKnob(0);
}

function onPointerEnd(e) {
  if (e.type === 'pointercancel' && (e.pointerId === joyId || e.pointerId === thrId)) { cancelGestures(); return; }
  endJoy(e); endThrottle(e);
}

// ---------- Trạng thái lên/xuống xe ----------
function setMounted(v) {
  if (mounted !== !!v) cancelGestures();
  mounted = !!v;
  if (mounted) { cancelAutoRun(); setJoystick(0, 0); setThrottle(0); }
  else setThrottle(0);
  if (!els) return;
  byId('touchControls').classList.toggle('u3-mounted', mounted);
  els.ride.classList.remove('hidden');
  els.jump.classList.toggle('hidden', mounted);
  els.horn.classList.toggle('hidden', !mounted);
  // The same stick steers and controls throttle/brake. Keep the legacy slider
  // controller available for keyboard access, without a second touch surface.
  els.thr.classList.add('hidden');
  els.speed.hidden = !mounted;
  slot = vehicleSlot(mounted, nearbyVehicle || lastAction);
  applyLabels();
  if (mounted) { els.thrKnob.style.transform = 'translate(-50%, -50%)'; }
}

// ---------- Nút ngữ cảnh + nhãn i18n ----------
function onPrompt(act) {
  const key = contextKey(act), hint = contextHint(act);
  const nextSlot = vehicleSlot(mounted, nearbyVehicle || act);
  lastAction = act;
  if (key === lastKey && nextSlot === slot && hint === lastHint) return;
  slot = nextSlot;
  lastKey = key;
  lastHint = hint;
  applyLabels();
}

function applyLabels() {
  if (!els) return;
  const label = (el, value) => { el.title = value; el.setAttribute('aria-label', value); el.dataset.label = value; };
  label(els.chat, langText('Trò chuyện', 'Chat'));
  label(els.quick, langText('Câu nói nhanh và động tác', 'Quick phrases and gestures'));
  els.chatText.textContent = '';
  label(els.chat, langText('Trò chuyện · giữ để mở câu nói nhanh', 'Chat · hold for quick phrases'));
  label(els.ride, slot === 'leave' ? (HP_DRIVE2 ? langText('Giữ để xuống xe', 'Hold to dismount') : langText('Xuống xe', 'Dismount')) : slot === 'enter' ? langText('Lên xe', 'Mount') : langText('Gọi xe', 'Call vehicle'));
  els.ride.dataset.vehicleState = slot;
  label(els.jump, t('touchJump')); label(els.horn, t('touchHorn'));
  els.jump.title = t('touchJump');
  els.jump.setAttribute('aria-label', t('touchJump'));
  els.horn.title = t('touchHorn');
  els.horn.setAttribute('aria-label', t('touchHorn'));
  els.thr.title = t('touchThrottle');
  els.thr.setAttribute('aria-label', t('touchThrottle'));
  const showContext = !!lastKey && !mounted && !['mount', 'dismount'].includes(lastAction?.kind);
  els.ctx.classList.toggle('hidden', !showContext); els.ctx.disabled = !showContext;
  label(els.ctx, lastHint || (lastKey ? t(lastKey) : langText('Tương tác', 'Interact')));
  // NQA34: nhãn hành động cụ thể nằm ngay trên nút tay (css/lean-hud.css) chừng nào mục đó còn trong tầm.
  if (lastHint && showContext) els.ctx.dataset.hint = lastHint; else delete els.ctx.dataset.hint;
  els.joy.setAttribute('aria-label', mounted ? langText('Cần lái: chạm nửa trái, đẩy lên để ga, kéo xuống để phanh, kéo ngang để rẽ', 'Steer: touch the left half; push up to accelerate, down to brake, sideways to turn') : langText('Cần di chuyển: chạm nửa trái màn hình rồi kéo để đi, đẩy hết cỡ để chạy', 'Move: touch the left half and drag to walk; push fully to run'));
  if (!els.badge.classList.contains('hidden')) els.runText.textContent = t('autoRunOn');
}

function firstLabel(button) {
  const prefs = readLeanPreferences(), key = button.id + (button === els.ride ? ':' + slot : '');
  if (prefs.seen.includes(key)) return;
  prefs.seen.push(key); saveLeanPreferences(prefs);
  for (const el of [els.ctx, els.jump, els.horn, els.ride]) el.classList.remove('lean-first-label');
  button.dataset.firstLabel = button.dataset.label;
  button.classList.add('lean-first-label');
  clearTimeout(labelTimer); labelTimer = setTimeout(() => button.classList.remove('lean-first-label'), 2400);
}

function langText(vi, en) { return document.documentElement.lang === 'en' ? en : vi; }

function syncBadge() {
  if (els && !els.unread && typeof MutationObserver !== 'undefined') {
    const source = document.querySelector('#hud-bottom > .hud-toggle > small');
    if (source) {
      els.unread = source;
      const sync = () => { const value = source.textContent.trim(); if (els.chatCount.textContent !== value) els.chatCount.textContent = value; if (els.chatCount.hidden !== !value) els.chatCount.hidden = !value; };
      new MutationObserver(sync).observe(source, { childList: true, characterData: true, subtree: true }); sync();
    }
  }
  // releaseKeys (mở chat / đóng bảng) tắt cờ tự chạy bên input.js → ẩn huy hiệu theo.
  if (els && isAutoRun() === false && !els.badge.classList.contains('hidden')) setBadge(false);
}

function setup(ctx) {
  if (ctx?.pState) game = ctx;
  if (!ensureEls()) return;
  setMounted(mounted);
  syncBadge();
}

// `early` chạy lúc màn tiêu đề: đăng ký móc; thế giới xong mới dựng phần điều khiển.
export function early() {
  if (!domReady()) return;
  on('worldReady', setup);
  on('mount', setMounted);
  on('prompt', onPrompt);
  // No per-frame DOM work: prompts/mounts are edge driven; slow UI values have
  // one presentation timer, independent of renderer frames.
  const timer = setInterval(() => {
    if (!els || !document.body.classList.contains('touch') || document.hidden) return;
    syncBadge();
    const v = game?.pState?.mounted, speed = String(Math.round(Math.abs(v?.vel || 0) * 3.6));
    if (v && els.speedValue.textContent !== speed) els.speedValue.textContent = speed;
    const nextVehicle = !mounted && game?.touchVehicleAction?.() || null;
    if (nearbyVehicle?.v !== nextVehicle?.v) {
      nearbyVehicle = nextVehicle;
      const nextSlot = vehicleSlot(mounted, nearbyVehicle || lastAction);
      if (slot !== nextSlot) { slot = nextSlot; applyLabels(); }
    }
    const moving = Math.abs(v?.vel || 0) > .2 || Math.hypot(game?.input?.forward || 0, game?.input?.right || 0) > 0;
    const controls = byId('touchControls');
    if (controls.classList.contains('lean-moving') !== moving) controls.classList.toggle('lean-moving', moving);
  }, 250);
  timer.unref?.();
  onLangChange(applyLabels);
}

// `init` rỗng có chủ ý: D1-14 khởi động ở `early` (điều khiển chạm chỉ cần DOM + input, không cần ctx thế giới).
// Giữ đúng hợp đồng khung §2.9 (js/dot1.js gọi cả `early` và `init`).
export function init() {}
