// Compact touch launcher for the existing map, chat and feedback surfaces.
import { icon } from './port-kit.js';
import { PUBLIC_SOLO } from '../solo.js';

export function initDevicePhone({ pState, releaseKeys }) {
  if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) return;
  const hud = document.getElementById('hud');
  if (!hud) return;
  const button = document.createElement('button');
  button.id = 'devicePhoneButton'; button.type = 'button'; button.className = 'pc-btn icon';
  button.setAttribute('aria-label', 'Điện thoại / Phone'); button.setAttribute('data-hud', '');
  button.append(icon('phone'));
  hud.append(button);
  const dialog = document.createElement('dialog');
  dialog.id = 'devicePhoneDialog'; dialog.className = 'pc-kit pc-dialog';
  dialog.setAttribute('aria-labelledby', 'devicePhoneTitle');
  const panel = document.createElement('div'); panel.className = 'pc-panel'; dialog.append(panel);
  const title = document.createElement('h2'); title.id = 'devicePhoneTitle'; title.textContent = 'Điện thoại / Phone'; panel.append(title);
  const actions = document.createElement('div'); actions.className = 'device-phone-actions'; panel.append(actions);
  function action(name, iconName, fn) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pc-btn';
    b.append(icon(iconName), document.createTextNode(name)); b.onclick = fn; actions.append(b); return b;
  }
  const close = () => dialog.close();
  action('Bản đồ / Map', 'map', () => { close(); document.getElementById('minimap')?.click(); });
  action('Tin nhắn / Chat', 'chat', () => { close(); document.getElementById('btnChat')?.click(); });
  if (!PUBLIC_SOLO) action('Góp ý / Feedback', 'feedback', () => { close(); document.getElementById('demoFeedbackButton')?.click(); });
  const mic = action('Giữ để thử mic / Hold to test mic', 'mic', () => {});
  const status = document.createElement('p'); status.className = 'pc-muted'; status.setAttribute('role', 'status');
  status.textContent = 'Thử mic trên máy này; âm thanh không được gửi. / Local mic test; audio is not sent.'; panel.append(status);
  action('Đóng / Close', 'close', close);
  let held = false, stream = null;
  function stop() { held = false; stream?.getTracks().forEach(t => t.stop()); stream = null; mic.removeAttribute('aria-pressed'); status.textContent = 'Mic đã tắt / Mic off'; }
  mic.addEventListener('pointerdown', async e => {
    e.preventDefault(); held = true; mic.setAttribute('aria-pressed', 'true');
    try { mic.setPointerCapture(e.pointerId); } catch { /* old Safari */ }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!held) { stop(); return; }
      status.textContent = 'Mic đang mở (chỉ thử tại máy) / Mic active (local test only)';
    } catch { held = false; mic.removeAttribute('aria-pressed'); status.textContent = 'Không mở được mic / Microphone unavailable'; }
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) mic.addEventListener(event, stop);
  dialog.addEventListener('close', () => { stop(); pState.phoneOpen = false; button.focus(); });
  document.body.append(dialog);
  button.onclick = () => { releaseKeys(); pState.phoneOpen = true; dialog.showModal(); };
}
