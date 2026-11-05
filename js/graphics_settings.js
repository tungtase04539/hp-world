// Shared graphics preferences. Keep this module independent of WebGL and game startup.
import { loadTimeMode, saveTimeMode, gameClockRequested } from './game_time.js';
import { markBootNavigation } from './boot_session.js';
const KEY = 'hp3d.graphics.v1';
const DEFAULTS = Object.freeze({ quality: 'auto', view: 'auto', shadows: true, npc: 'normal', weather: true, fps: 'auto', battery: false, data: false });
const OPTIONS = { quality: ['auto', 'low', 'medium', 'high'], view: ['auto', 'near', 'normal', 'far'], npc: ['low', 'normal', 'high'], fps: ['auto', '30', '60', '120'] };

export function loadGraphicsSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* private mode */ }
  const out = { ...DEFAULTS };
  for (const [key, values] of Object.entries(OPTIONS)) if (values.includes(saved[key])) out[key] = saved[key];
  for (const key of ['shadows', 'weather', 'battery', 'data']) if (typeof saved[key] === 'boolean') out[key] = saved[key];
  return out;
}

export function saveGraphicsSettings(settings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('hp-graphics-change', { detail: settings }));
}

export function mountGraphicsSettings(root = document.getElementById('graphicsSettings')) {
  if (!root) return;
  const timeControl = document.getElementById('timeModeSetting');
  if (timeControl && gameClockRequested()) { const label = timeControl.closest('label'); label.hidden = true; if (label.nextElementSibling?.matches('p.pc-muted')) label.nextElementSibling.hidden = true; } else if (timeControl) {
    timeControl.value = loadTimeMode();
    timeControl.addEventListener('change', () => saveTimeMode(timeControl.value));
    window.addEventListener('hp-time-mode-change', e => { timeControl.value = e.detail; });
  }
  const settings = loadGraphicsSettings();
  for (const control of root.querySelectorAll('[data-graphics]')) {
    const key = control.dataset.graphics;
    if (!(key in settings)) continue;
    if (control.type === 'checkbox') control.checked = settings[key]; else control.value = settings[key];
    control.addEventListener('change', () => {
      settings[key] = control.type === 'checkbox' ? control.checked : control.value;
      if (key === 'quality') { try { localStorage.removeItem('hp3d.quality'); } catch { /* private mode */ } }
      saveGraphicsSettings(settings);
      if (key === 'quality' || key === 'data') {
        const url = new URL(location.href);
        url.searchParams.delete('quality');
        markBootNavigation();
        location.href = url.href; // tier-dependent world geometry is built only at startup
      }
    });
  }
}
