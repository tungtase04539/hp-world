import { audioSettings } from './audio.js';
import { lang, onLangChange } from './i18n.js';
let cue = null, subtitle;
function renderCue() {
  if (!subtitle) return;
  subtitle.textContent = cue?.[lang] || ''; subtitle.hidden = !subtitle.textContent;
  const dialogue=document.getElementById('dialogue');
  const bottom=dialogue && !dialogue.classList.contains('hidden') ? Math.max(innerHeight*.18,innerHeight-dialogue.getBoundingClientRect().top+12) : innerHeight*.18;
  subtitle.style.bottom=bottom+'px';
}
globalThis.addEventListener('hp-audio-ready', () => {
  if (document.getElementById('audioMix')) return;
  subtitle = document.createElement('div'); subtitle.id = 'audioSubtitle'; subtitle.setAttribute('aria-live','polite');
  subtitle.style.cssText = 'position:fixed;bottom:18%;left:15%;width:70%;text-align:center;color:white;background:#112c;z-index:60;padding:8px;border-radius:8px;pointer-events:none';
  document.body.append(subtitle); renderCue();
  const panel = document.createElement('details'); panel.id = 'audioMix';
  panel.style.cssText = 'position:fixed;right:8px;top:65px;z-index:70;background:#13232eed;color:white;padding:8px;border-radius:8px;max-width:240px';
  const summary = document.createElement('summary'); panel.append(summary);
  const labels = [];
  const names = { master: ['Tổng','Master'], music: ['Nhạc','Music'], voice: ['Giọng','Voice'], sfx: ['Hiệu ứng','Effects'], ambience: ['Môi trường','Environment'], muted: ['Tắt tiếng','Mute'], saveData: ['Tiết kiệm dữ liệu','Save data'] };
  const settings = audioSettings();
  const soundButton=document.getElementById('btnSound');
  if (soundButton) soundButton.textContent=settings.muted ? '🔇' : '🔊';
  for (const key of Object.keys(names)) {
    const row = document.createElement('label'), name = document.createElement('span'), input = document.createElement('input');
    row.style.cssText='display:flex;align-items:center;gap:8px;justify-content:space-between';
    input.dataset.audio=key;
    input.type = key === 'saveData' || key === 'muted' ? 'checkbox' : 'range';
    if (key === 'saveData' || key === 'muted') input.checked=settings[key]; else { input.min=0; input.max=1; input.step=.05; input.value=settings[key]; }
    input.addEventListener('input', () => audioSettings({ [key]: key === 'saveData' || key === 'muted' ? input.checked : +input.value }));
    labels.push([name,key]); row.append(name,input); panel.append(row);
  }
  const translate = () => { summary.textContent = lang === 'en' ? 'Audio' : 'Âm thanh'; for (const [node,key] of labels) node.textContent = names[key][lang === 'en' ? 1 : 0]; renderCue(); };
  onLangChange(translate); translate(); document.body.append(panel);
});
globalThis.addEventListener('hp-subtitle', e => { cue=e.detail; renderCue(); });
globalThis.addEventListener('hp-audio-settings', e => {
  for(const input of document.querySelectorAll('[data-audio]')){
    const value=e.detail?.[input.dataset.audio];
    if(input.type==='checkbox')input.checked=!!value;else input.value=value;
  }
});
