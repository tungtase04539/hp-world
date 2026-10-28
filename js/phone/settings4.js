import { appBody, node, group, action, toggle, choices } from './apps4-ui.js';
import { audioSettings, setDucking } from '../audio.js';
import { loadTimeMode, saveTimeMode } from '../game_time.js';
import { experienceOptions, setExperienceOption } from '../discover.js';
import { setLang } from '../i18n.js';

const KEY = 'hp3d.ui3.display';
let dispose = () => {};
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save(patch) { const value = { ...read(), ...patch }; try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {} return value; }
export function restoreDisplay() {
  const value = read();
  if (value.solid) window.hp3dTheme?.setSolid(true);
  if (value.reduceMotion) document.documentElement.dataset.pcMotion = 'reduce';
  if (value.textScale >= 1 && value.textScale <= 1.5) document.documentElement.style.setProperty('--pc-size-text-scale', value.textScale);
}
export function unmountSettings() { dispose(); dispose = () => {}; }
export function mountSettings(target, ctx) {
  unmountSettings();
  const host = appBody(target, 'settings'), en = ctx.lang === 'en', tr = (vi, english) => en ? english : vi;
  const theme = window.hp3dTheme;
  const appearance = group(host, tr('Giao diện', 'Appearance'));
  appearance.classList.remove('a4-group');
  const modes = choices(appearance, tr('Giao diện', 'Appearance'), [
    ['auto', tr('Tự động theo giờ game', 'Game clock'), 'clock'],
    ['day', tr('Ngày', 'Day'), 'sun-settings'], ['night', tr('Đêm', 'Night'), 'moon-settings'],
  ], theme?.getMode() || 'auto', mode => theme?.setMode(mode));
  const note = node(appearance, 'p', null, 'a4-note');
  const sync = () => {
    for (const input of modes.querySelectorAll('input')) input.checked = input.value === theme?.getMode();
    note.textContent = tr('Tự đổi lúc 18:00 và 05:30 giờ game. Bây giờ đang là ', 'Changes at 18:00 and 05:30 game time. Currently ') + (theme?.getTheme() === 'night' ? tr('Đêm.', 'Night.') : tr('Ngày.', 'Day.'));
  };
  sync(); window.addEventListener('hp3d:theme-change', sync);

  const mix = audioSettings();
  if (mix) {
    const audio = group(host, tr('Âm thanh', 'Audio'));
    for (const [key, vi, english] of [['master','Tổng','Master'],['music','Nhạc','Music'],['sfx','Hiệu ứng','Effects'],['voice','Giọng','Voice'],['ambience','Môi trường','Environment']]) {
      const label = node(audio, 'label', null, 'a4-audio-row'); node(label, 'span', tr(vi, english));
      const input = node(label, 'input'); input.type = 'range'; input.min = 0; input.max = 1; input.step = .05; input.value = mix[key]; input.dataset.audio = key;
      const output = node(label, 'output', Math.round(mix[key] * 100) + '%');
      input.oninput = () => { audioSettings({ [key]: +input.value }); output.textContent = Math.round(input.value * 100) + '%'; };
    }
    toggle(audio, tr('Tắt tiếng', 'Mute'), mix.muted, value => audioSettings({ muted: value })).dataset.audio = 'muted';
  }
  const graphics = group(host, tr('Đồ hoạ', 'Graphics'));
  action(graphics, tr('Chất lượng · mở cài đặt đồ hoạ', 'Quality · graphics settings'), () => document.getElementById('settingsDialog')?.showModal(), 'graphics');
  const controls = group(host, tr('Điều khiển', 'Controls'));
  action(controls, tr('Điều khiển · hướng dẫn phím', 'Controls · keyboard guide'), () => ctx.openApp('guide', { section: 'controls' }), 'keyboard');
  node(controls, 'p', tr('P: Điện thoại · M: Bản đồ · Esc: Lùi', 'P: Phone · M: Map · Esc: Back'), 'a4-note');
  toggle(controls, tr('Chỉ dẫn nhập môn', 'Tutorial hints'), ctx.game?.coach?.enabled !== false, value => ctx.game?.coach?.setEnabled(value)).dataset.coach = 'settings.coach';
  for (const [key, vi, english] of [['signs','Biển Trải nghiệm trong phố','Experience signs in the city'],['toasts','Gợi ý Trải nghiệm gần bạn','Nearby experience tips']]) toggle(controls, tr(vi, english), experienceOptions()[key], value => setExperienceOption(key, value));
  if (!ctx.solo && document.querySelector('[data-coach="social.settings"]')) action(controls, tr('Đổi phím & độ nhạy máy ảnh', 'Key bindings & camera sensitivity'), () => {
    document.querySelector('.pc-platform-launch')?.click(); document.querySelector('[data-coach="social.settings"]')?.click();
  }, 'settings');

  const display = group(host, tr('Chữ & hiển thị', 'Text & display')), value = read();
  const size = node(display, 'label', null, 'a4-audio-row'); node(size, 'span', tr('Cỡ chữ', 'Text size'));
  const scale = node(size, 'input'); scale.type = 'range'; scale.min = 1; scale.max = 1.5; scale.step = .1; scale.value = value.textScale || 1;
  const percentage = node(size, 'output', Math.round(scale.value * 100) + '%');
  scale.oninput = () => { save({ textScale: +scale.value }); document.documentElement.style.setProperty('--pc-size-text-scale', scale.value); percentage.textContent = Math.round(scale.value * 100) + '%'; };
  toggle(display, tr('Giảm hiệu ứng', 'Reduce motion'), !!value.reduceMotion || ctx.game?.cam?.reduceMotion === true, checked => {
    save({ reduceMotion: checked }); if (ctx.game?.cam) ctx.game.cam.reduceMotion = checked; document.documentElement.dataset.pcMotion = checked ? 'reduce' : 'normal';
  });
  toggle(display, tr('Nền đặc thay kính mờ', 'Solid panels instead of glass'), !!value.solid, checked => { save({ solid: checked }); theme?.setSolid(checked); });

  const clock = group(host, tr('Giờ trong phố', 'City clock'));
  const timeLabel = node(clock, 'label', tr('Chế độ giờ', 'Clock mode'), 'pc-field'), time = node(timeLabel, 'select', null, 'pc-input');
  for (const [id, vi, english] of [['vietnam','Giờ Việt Nam','Vietnam time'],['fast','Giờ game tăng tốc','Fast game time']]) { const option = node(time, 'option', tr(vi, english)); option.value = id; }
  time.value = loadTimeMode(); time.onchange = () => saveTimeMode(time.value);
  node(clock, 'p', tr('Giờ nhiệm vụ trực tuyến luôn theo giờ Việt Nam.', 'Online quest times always follow Vietnam time.'), 'a4-note');

  const account = group(host, tr('Tài khoản', 'Account'));
  const accountButton = document.getElementById('accountBtn');
  if (accountButton && !ctx.solo) action(account, tr('Mở tài khoản & liên kết', 'Account & linking'), () => accountButton.click(), 'identity');
  else node(account, 'p', ctx.solo ? tr('Đang chơi tại máy. Tiến trình được lưu trên thiết bị.', 'Playing locally. Progress is saved on this device.') : tr('Tài khoản được quản lý trong menu người chơi.', 'Manage your account in the player menu.'), 'a4-note');
  const language = group(host, tr('Ngôn ngữ', 'Language')); language.classList.remove('a4-group');
  choices(language, tr('Ngôn ngữ', 'Language'), [['vi','Tiếng Việt'],['en','English']], ctx.lang, next => { setLang(next); mountSettings(target, { ...ctx, lang: next }); });

  const micGroup = group(host, tr('Thử micro', 'Microphone test'));
  const mic = action(micGroup, tr('Giữ để thử mic', 'Hold to test mic'), () => {}, 'mic');
  const status = node(micGroup, 'p', tr('Chỉ thử tại máy; âm thanh không được gửi.', 'Local test; audio is not sent.'), 'a4-note');
  let held = false, stream, request = 0;
  const stop = () => { held = false; request++; stream?.getTracks().forEach(track => track.stop()); stream = null; setDucking(false, 'mic-test'); mic.setAttribute('aria-pressed', 'false'); status.textContent = tr('Chỉ thử tại máy; âm thanh không được gửi.', 'Local test; audio is not sent.'); };
  const start = async () => {
    if (held) return; held = true; const token = ++request;
    try {
      const next = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!held || token !== request) { next.getTracks().forEach(track => track.stop()); return; }
      stream = next; setDucking(true, 'mic-test'); mic.setAttribute('aria-pressed', 'true'); status.textContent = tr('Mic đang mở (chỉ tại máy)', 'Mic active (local only)');
    } catch { if (token !== request) return; stop(); status.textContent = tr('Không mở được mic', 'Microphone unavailable'); }
  };
  mic.onpointerdown = event => { event.preventDefault(); mic.setPointerCapture(event.pointerId); void start(); };
  for (const event of ['pointerup','pointercancel','lostpointercapture','blur']) mic.addEventListener(event, stop);
  mic.onkeydown = event => { if ([' ', 'Enter'].includes(event.key)) { event.preventDefault(); void start(); } };
  mic.onkeyup = event => { if ([' ', 'Enter'].includes(event.key)) { event.preventDefault(); stop(); } };
  dispose = () => { stop(); window.removeEventListener('hp3d:theme-change', sync); };
}
