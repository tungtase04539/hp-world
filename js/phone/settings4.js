import { saveBindings } from '../input.js';
import { appBody, node, group, action, toggle, choices } from './apps4-ui.js';
import { audioSettings, setDucking } from '../audio.js';
import { loadTimeMode, saveTimeMode, phoClockCopy } from '../game_time.js';
import { icon } from '../ui3/icon.js';
import { experienceOptions, setExperienceOption } from '../discover.js';
import { setLang } from '../i18n.js';
import { readLeanPreferences, saveLeanPreferences } from '../ui/lean-hud-state.js';

const KEY = 'hp3d.ui3.display';
let dispose = () => {};
// Readable key caption; the raw KeyboardEvent.code stays what is stored.
const keyLabel=c=>/^Key[A-Z]$/.test(c)?c.slice(3):/^Digitd$/.test(c)?c.slice(5):({ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Space:'Cách'})[c]||c;
const DEFAULT_KEYS = Object.freeze({forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',interact:'KeyE'});
const colorMode = value => ['normal','red-green','blue-yellow'].includes(value) ? value : 'normal';
const cameraSensitivity = value => Math.max(.2, Math.min(3, Number.isFinite(Number(value)) ? Number(value) : 1));
function storedKeys() {
  const saved = read().keys;
  const keys = { ...DEFAULT_KEYS, ...(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}) };
  return Object.keys(keys).length === 6 && Object.values(keys).every(v => /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter)$/.test(v)) && new Set(Object.values(keys)).size === 6 ? keys : { ...DEFAULT_KEYS };
}
// Host boot hook: applyStoredCamera(cam), after creating gameCtx. No global camera lookup.
export function applyStoredCamera(cam) {
  if (!cam) return;
  const value = read();
  if (typeof value.cameraSensitivity === 'number' && Number.isFinite(value.cameraSensitivity)) cam.sensitivity = cameraSensitivity(value.cameraSensitivity);
  if (typeof value.invertCamera === 'boolean') cam.invert = value.invertCamera;
}
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save(patch) { const value = { ...read(), ...patch }; try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {} return value; }
const GRAPHICS_KEY = 'hp3d.graphics.v1';
function readFlashSettings() { try { return JSON.parse(localStorage.getItem(GRAPHICS_KEY) || '{}') || {}; } catch { return {}; } }
// Kept local so settings can mount independently of the graphics startup path.
function reducedFlashPreference() {
  const saved = readFlashSettings();
  if (typeof saved.reducedFlash === 'boolean') return saved.reducedFlash;
  const local = read();
  const motion = Object.hasOwn(local, 'reduceMotion') ? local.reduceMotion === true
    : typeof document !== 'undefined' && document?.documentElement?.dataset?.pcMotion === 'reduce';
  let os = false;
  try { os = typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)')?.matches === true; } catch {}
  return motion || os;
}
function notifyReducedFlash(reducedFlash) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new CustomEvent('hp-graphics-change', { detail: { reducedFlash } }));
}
function saveReducedFlash(reducedFlash) {
  try { localStorage.setItem(GRAPHICS_KEY, JSON.stringify({ ...readFlashSettings(), reducedFlash })); } catch {}
  notifyReducedFlash(reducedFlash);
}
export function restoreDisplay() {
  const value = read();
  document.documentElement.dataset.pcColor = colorMode(value.colorVision);
  document.documentElement.dataset.pcSubtitle = value.largeSubtitles === true ? 'large' : 'normal';
  if (value.solid) window.hp3dTheme?.setSolid(true);
  if (value.reduceMotion) document.documentElement.dataset.pcMotion = 'reduce';
  if (value.textScale >= 1 && value.textScale <= 1.5) document.documentElement.style.setProperty('--pc-size-text-scale', value.textScale);
}
export function unmountSettings() { dispose(); dispose = () => {}; }
export function mountSettings(target, ctx) {
  unmountSettings();
  const host = appBody(target, 'settings'), en = ctx.lang === 'en', tr = (vi, english) => en ? english : vi;
  const theme = window.hp3dTheme;
  if (ctx.solo) applyStoredCamera(ctx.game?.cam);
  const pho = ctx.game?.dayNight?.mode === 'pho';
  let clockTimer;
  if (pho) {
    const city = node(host, 'div', null, 'a4-card'); city.dataset.phoClock = '';
    const row = node(city, 'div'); row.style.cssText = 'display:flex;align-items:center;gap:var(--space-3)';
    const well = node(row, 'div'); well.style.cssText = 'display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:var(--radius-key)'; well.dataset.phoClockWell = ''; well.append(icon('clock'));
    const copy = node(row, 'div'); copy.style.cssText = 'flex:1;min-width:0';
    const heading = node(copy, 'div'); heading.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:var(--space-2)';
    const title = node(heading, 'strong'); title.style.cssText = 'font-size:16px;line-height:22px;font-weight:600';
    const value = node(heading, 'span'); value.dataset.phoClockValue = ''; value.style.cssText = 'font-family:var(--font-data);font-size:22px';
    const line2 = node(copy, 'p', null, 'a4-note'); line2.dataset.phoClockLine2 = '';
    const more = node(city, 'button', tr('Giờ phố là gì?', 'What is city time?'), 'u3-button a4-inline-link'); more.type = 'button'; more.style.marginTop = 'var(--space-2)'; more.setAttribute('aria-expanded', 'false');
    const info = node(city, 'p', null, 'a4-note'); info.id = 'settingsPhoClockInfo'; info.hidden = true; more.setAttribute('aria-controls', info.id);
    more.onclick = () => { info.hidden = !info.hidden; more.setAttribute('aria-expanded', String(!info.hidden)); };
    const refresh = () => {
      const text = phoClockCopy(ctx.game.dayNight.clockNow(), ctx.game.dayNight.gameClock, { lang: ctx.lang, solo: ctx.solo });
      const preview = ctx.game.dayNight.clockOverridden, hours = ctx.game.dayNight.hours, hh = Math.floor(hours) % 24, mm = Math.floor((hours - Math.floor(hours)) * 60);
      title.textContent = text.title; info.textContent = text.info;
      value.textContent = preview ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` : text.value;
      line2.textContent = preview ? tr('Giờ xem thử (QA), không theo giờ phố thật', 'Preview time (QA), not real city time') : text.line2;
    };
    refresh(); clockTimer = setInterval(refresh, 1000);
  }
  const appearance = group(host, tr('Giao diện', 'Appearance'));
  appearance.classList.remove('a4-group');
  const modes = choices(appearance, tr('Giao diện', 'Appearance'), [
    ['auto', tr(pho ? 'Tự động theo giờ phố' : 'Tự động theo giờ game', pho ? 'City time' : 'Game clock'), 'theme-auto'],
    ['day', tr('Ngày', 'Day'), 'sun-settings'], ['night', tr('Đêm', 'Night'), 'moon-settings'],
  ], theme?.getMode() || 'auto', mode => theme?.setMode(mode));
  modes.classList.add('a4-theme-choices');
  const note = node(appearance, 'p', null, 'a4-note');
  const sync = () => {
    for (const input of modes.querySelectorAll('input')) input.checked = input.value === theme?.getMode();
    note.textContent = (pho ? tr('Giao diện tự đổi quanh lúc trời tối và trời sáng. Bây giờ đang là ', 'Theme switches around dusk and dawn. Currently ') : tr('Tự đổi lúc 18:00 và 05:30 giờ game. Bây giờ đang là ', 'Changes at 18:00 and 05:30 game time. Currently ')) + (theme?.getTheme() === 'night' ? tr('Đêm.', 'Night.') : tr('Ngày.', 'Day.'));
  };
  sync(); window.addEventListener('hp3d:theme-change', sync);
  ctx.shell?.setHeader?.({action:{label:tr('Cẩm nang · điều khiển','Guide · controls'),icon:'guide',onClick:()=>ctx.openApp('guide',{section:'controls'})}});
  const row=(parent,title,detail,run,glyph)=>{const button=action(parent,'',run,glyph);button.classList.add('a4-settings-row');const text=node(button,'span',null,'a4-settings-copy');node(text,'strong',title);if(detail)node(text,'small',detail);return button;};

  const mix = audioSettings();
  if (mix) {
    const audio = group(host, tr('Âm thanh', 'Audio'));
    for (const [key, vi, english] of [['master','Tổng','Master'],['music','Nhạc','Music'],['sfx','Hiệu ứng','Effects'],['voice','Giọng','Voice'],['ambience','Môi trường','Environment']]) {
      const label = node(audio, 'label', null, 'a4-audio-row'); node(label, 'span', tr(vi, english));
      const input = node(label, 'input'); input.type = 'range'; input.min = 0; input.max = 1; input.step = .05; input.value = mix[key]; input.dataset.audio = key;
      const output = node(label, 'output', Math.round(mix[key] * 100) + '%');
      input.oninput = () => { audioSettings({ [key]: +input.value }); output.textContent = Math.round(input.value * 100) + '%'; };
    }
    const mute=group(host,tr('Âm thanh khác','More audio'));
    toggle(mute, tr('Tắt tiếng', 'Mute'), mix.muted, value => audioSettings({ muted: value })).dataset.audio = 'muted';
  }
  const graphics = group(host, tr('Đồ hoạ', 'Graphics'));
  let graphicsChoice = 'auto';
  try { graphicsChoice = JSON.parse(localStorage.getItem('hp3d.graphics.v1') || '{}').quality || (localStorage.getItem('hp3d.quality') === 'lite' ? 'low' : 'auto'); } catch {}
  const graphicsLabel = { auto: tr('Tự động','Automatic'), low: tr('Nhẹ','Lite'), medium: tr('Vừa','Balanced'), high: tr('Đầy đủ','Full') }[graphicsChoice] || tr('Tự động','Automatic');
  // GPUHELP2: the in-app settings summary is also visible to desktop visitors.
  import('../ui3/gpu_help_block.js').then(m => { if (graphics.isConnected) m.mountGpuCheck(graphics); }).catch(() => {});
  row(graphics,tr('Chất lượng','Quality'),graphicsLabel+' · '+(ctx.game?.tier>=2?tr('Máy mạnh','High detail'):tr('Tiết kiệm tài nguyên','Resource saving')),() => document.getElementById('settingsDialog')?.showModal(),'graphics');
  const controls = group(host, tr('Điều khiển', 'Controls'));
  const touch=ctx.game?.isTouch?.()===true;
  if(touch){
    row(controls,tr('Hướng dẫn cảm ứng','Touch guide'),tr('Kéo cần để đi, vuốt nửa phải để nhìn quanh','Drag the stick to walk; swipe on the right to look around'),()=>ctx.openApp('guide',{section:'controls'}),'guide');
    const sensitivity=node(controls,'label',null,'a4-audio-row');node(sensitivity,'span',tr('Độ nhạy vuốt máy ảnh','Camera swipe sensitivity'));
    const slider=node(sensitivity,'input');slider.type='range';slider.min=.25;slider.max=2;slider.step=.05;slider.value=Math.max(.25,Math.min(2,ctx.game.cam?.sensitivity||1));slider.dataset.cameraSensitivity='';slider.setAttribute('aria-label',tr('Độ nhạy vuốt máy ảnh','Camera swipe sensitivity'));
    const output=node(sensitivity,'output',Math.round(slider.value*100)+'%');
    slider.oninput=()=>{if(ctx.game.cam)ctx.game.cam.sensitivity=Number(slider.value);save({cameraSensitivity:cameraSensitivity(slider.value)});output.textContent=Math.round(slider.value*100)+'%';};
  }else{
    const guide=row(controls,tr('Hướng dẫn phím','Keyboard guide'),null,() => ctx.openApp('guide', { section: 'controls' }),'keyboard');
    if (!ctx.solo) { const caps=node(guide,'span',null,'a4-keycaps');for(const key of ['WASD','E','P'])node(caps,'kbd',key); }
    else {
      let keys = storedKeys();
      const help = node(controls,'p',tr('Chọn một phím rồi nhấn phím mới. Esc để huỷ.','Choose a key, then press its replacement. Esc cancels.'),'a4-note');
      help.setAttribute('role','status');help.setAttribute('aria-live','polite');
      const inputs = {};
      for (const [id,vi,english] of [['forward','Đi tới','Forward'],['back','Đi lùi','Back'],['left','Sang trái','Left'],['right','Sang phải','Right'],['jump','Nhảy','Jump'],['interact','Tương tác','Interact']]) {
        const label=node(controls,'label',null,'a4-audio-row');node(label,'span',tr(vi,english));
        const input=node(label,'input',null,'a4-binding');input.type='text';input.readOnly=true;input.value=keyLabel(keys[id]);input.dataset.binding=id;input.setAttribute('aria-label',tr(vi,english));
        input.style.setProperty('font-family','var(--font-data)');input.style.setProperty('text-align','center');
        input.onfocus=()=>{help.textContent=tr('Nhấn phím cho: ','Press a key for: ')+tr(vi,english)+tr(' · Esc để huỷ',' · Esc to cancel');};
        input.onkeydown=e=>{
          e.preventDefault();e.stopPropagation();
          if(e.code==='Escape'){input.value=keyLabel(keys[id]);help.textContent=tr('Đã huỷ đổi phím.','Key change cancelled.');input.blur();return;}
          const next={...keys,[id]:e.code};
          if(!saveBindings(next)){input.value=keyLabel(keys[id]);help.textContent=tr('Phím không hợp lệ hoặc đã dùng. Chọn chữ, số, mũi tên, Space hoặc Enter.','Invalid or duplicate key. Choose a letter, digit, arrow, Space or Enter.');return;}
          keys=next;input.value=keyLabel(e.code);help.textContent=tr('Đã lưu phím: ','Key saved: ')+keyLabel(e.code);
        };
        inputs[id]=input;
      }
      const reset=action(controls,tr('Mặc định','Defaults'),()=>{if(saveBindings({})){keys={...DEFAULT_KEYS};for(const id of Object.keys(inputs))inputs[id].value=keyLabel(keys[id]);help.textContent=tr('Đã khôi phục phím mặc định.','Default keys restored.');}},'keyboard');reset.dataset.bindingsReset='';
      const label=node(controls,'label',null,'a4-audio-row');node(label,'span',tr('Độ nhạy máy ảnh','Camera sensitivity'));
      const slider=node(label,'input');slider.type='range';slider.min=.2;slider.max=3;slider.step=.1;slider.value=ctx.game?.cam?.sensitivity||1;slider.dataset.cameraSensitivity='';slider.setAttribute('aria-label',tr('Độ nhạy máy ảnh','Camera sensitivity'));
      const output=node(label,'output',Math.round(slider.value*100)+'%');
      slider.oninput=()=>{const sensitivity=cameraSensitivity(slider.value);if(ctx.game?.cam)ctx.game.cam.sensitivity=sensitivity;save({cameraSensitivity:sensitivity});output.textContent=Math.round(sensitivity*100)+'%';};
      toggle(controls,tr('Đảo trục máy ảnh','Invert camera'),ctx.game?.cam?.invert===true,checked=>{if(ctx.game?.cam)ctx.game.cam.invert=checked;save({invertCamera:checked});}).dataset.invertCamera='';
    }
  }
  toggle(controls, tr('Chỉ dẫn nhập môn', 'Tutorial hints'), ctx.game?.coach?.enabled !== false, value => ctx.game?.coach?.setEnabled(value)).dataset.coach = 'settings.coach';
  for (const [key, vi, english] of [['signs','Biển Trải nghiệm trong phố','Experience signs in the city'],['toasts','Gợi ý Trải nghiệm gần bạn','Nearby experience tips']]) toggle(controls, tr(vi, english), experienceOptions()[key], value => setExperienceOption(key, value));
  if (!touch && !ctx.solo && document.querySelector('[data-coach="social.settings"]')) action(controls, tr('Đổi phím & độ nhạy máy ảnh', 'Key bindings & camera sensitivity'), () => {
    document.querySelector('.pc-platform-launch')?.click(); document.querySelector('[data-coach="social.settings"]')?.click();
  }, 'settings');

  const display = group(host, tr('Chữ & hiển thị', 'Text & display')), value = read();
  toggle(display, tr('Không làm mờ HUD', 'Keep HUD fully visible'), readLeanPreferences().noFade, checked => {
    const prefs = readLeanPreferences(); prefs.noFade = checked; saveLeanPreferences(prefs);
    document.dispatchEvent(new Event('hp:hud-lean-preference'));
  }, tr('Giữ biểu tượng rõ khi chơi bằng cảm ứng', 'Keep touch icons at full opacity')).dataset.leanHud = 'noFade';
  const size = node(display, 'label', null, 'a4-audio-row'); node(size, 'span', tr('Cỡ chữ', 'Text size'));
  node(size,'span','A','a4-small-a');const scale = node(size, 'input'); scale.type = 'range'; scale.min = 1; scale.max = 1.5; scale.step = .1; scale.value = value.textScale || 1;node(size,'span','A','a4-large-a');
  const percentage = node(size, 'output', Math.round(scale.value * 100) + '%');
  scale.oninput = () => { save({ textScale: +scale.value }); document.documentElement.style.setProperty('--pc-size-text-scale', scale.value); percentage.textContent = Math.round(scale.value * 100) + '%'; };
  toggle(display, tr('Giảm hiệu ứng', 'Reduce motion'), !!value.reduceMotion || ctx.game?.cam?.reduceMotion === true, checked => {
    const before = reducedFlashPreference();
    save({ reduceMotion: checked }); if (ctx.game?.cam) ctx.game.cam.reduceMotion = checked;
    const dataset = typeof document === 'undefined' ? undefined : document?.documentElement?.dataset;
    if (dataset) dataset.pcMotion = checked ? 'reduce' : 'normal';
    const after = reducedFlashPreference(); flashes.checked = after;
    if (before !== after) notifyReducedFlash(after);
  },tr('Bớt chuyển động, rung và nháy sáng','Fewer movements, vibrations and flashes'));
  const flashLabels = { vi: 'Giảm chớp sáng', en: 'Reduce flashes' }, flashLabel = en ? flashLabels.en : flashLabels.vi;
  const flashHints = { vi: 'Chỉ tắt chớp nháy như sét, giữ chuyển động', en: 'Turns off only flashing effects such as lightning' };
  const flashes = toggle(display, flashLabel, reducedFlashPreference(), checked => saveReducedFlash(checked), en ? flashHints.en : flashHints.vi);
  flashes.dataset.reducedFlash = ''; flashes.setAttribute('aria-label', flashLabel);
  if (ctx.solo) {
    const label=node(display,'label',null,'u3-toggle a4-toggle a4-color-row');
    const words=node(label,'span',null,'u3-toggle-text');node(words,'span',tr('Chế độ màu','Color vision'),'u3-toggle-name');
    const color=node(label,'select',null,'pc-input');color.dataset.colorVision='';color.setAttribute('aria-label',tr('Chế độ màu','Color vision'));
    for(const [id,vi,english]of [['normal','Bình thường','Normal'],['red-green','Đỏ-lục','Red-green'],['blue-yellow','Xanh-vàng','Blue-yellow']]){const option=node(color,'option',tr(vi,english));option.value=id;}
    color.value=colorMode(value.colorVision);color.onchange=()=>{const mode=colorMode(color.value);color.value=mode;save({colorVision:mode});document.documentElement.dataset.pcColor=mode;};
    toggle(display,tr('Phụ đề to, nền tối','Large subtitles with dark background'),value.largeSubtitles===true,checked=>{save({largeSubtitles:checked});document.documentElement.dataset.pcSubtitle=checked?'large':'normal';}).dataset.largeSubtitles='';
  }
  toggle(display, tr('Nền đặc thay kính mờ', 'Solid panels instead of glass'), !!value.solid, checked => { save({ solid: checked }); theme?.setSolid(checked); },tr('Dễ đọc, nhẹ máy hơn','Easier to read and lighter to render'));

  if (!pho) {
  const clock = group(host, tr('Giờ trong phố', 'City clock'));
  const timeLabel = node(clock, 'label', tr('Chế độ giờ', 'Clock mode'), 'pc-field'), time = node(timeLabel, 'select', null, 'pc-input');
  for (const [id, vi, english] of [['vietnam','Giờ Việt Nam','Vietnam time'],['fast','Giờ game tăng tốc','Fast game time']]) { const option = node(time, 'option', tr(vi, english)); option.value = id; }
  time.value = loadTimeMode(); time.onchange = () => saveTimeMode(time.value);
  node(clock, 'p', tr('Giờ nhiệm vụ trực tuyến luôn theo giờ Việt Nam.', 'Online quest times always follow Vietnam time.'), 'a4-note');
  }

  const account = group(host, tr('Tài khoản', 'Account'));
  const accountButton = document.getElementById('accountBtn');
  if (accountButton && !ctx.solo) action(account, tr('Mở tài khoản & liên kết', 'Account & linking'), () => accountButton.click(), 'identity');
  else node(account, 'p', ctx.solo ? tr('Đang chơi tại máy. Tiến trình được lưu trên thiết bị.', 'Playing locally. Progress is saved on this device.') : tr('Tài khoản được quản lý trong menu người chơi.', 'Manage your account in the player menu.'), 'a4-note');
  const language = group(host, tr('Ngôn ngữ', 'Language')); language.classList.remove('a4-group');
  const languages=choices(language, tr('Ngôn ngữ', 'Language'), [['vi','Tiếng Việt'],['en','English']], ctx.lang, next => { setLang(next); ctx.shell?.setHeader?.({title:next==='en'?'Settings':'Cài đặt'}); mountSettings(target, { ...ctx, lang: next }); });for(const input of languages.querySelectorAll('input'))if(input.value==='en')input.parentElement?.setAttribute('lang','en');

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
  node(host,'p',tr('Phố Cảng · bản chơi thử · Cài đặt tự lưu','Phố Cảng · preview · Settings save automatically'),'a4-settings-footer');
  dispose = () => { if (clockTimer != null) clearInterval(clockTimer); stop(); window.removeEventListener('hp3d:theme-change', sync); };
}
