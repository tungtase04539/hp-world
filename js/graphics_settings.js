// Shared graphics preferences. Keep this module independent of WebGL and game startup.
import { loadTimeMode, saveTimeMode, gameClockRequested } from './game_time.js';
import { markBootNavigation } from './boot_session.js';
const KEY = 'hp3d.graphics.v1';
const DEFAULTS = Object.freeze({ quality: 'auto', view: 'auto', shadows: true, npc: 'normal', weather: true, fps: 'auto', battery: false, data: false });
const OPTIONS = { quality: ['auto', 'low', 'medium', 'high'], view: ['auto', 'near', 'normal', 'far'], npc: ['low', 'normal', 'high'], fps: ['auto', '30', '60', '120'] };

function readGraphicsSettings() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}

// Re-read on notifications: bench callers can re-dispatch captured snapshots.
export function getReducedFlash() {
  const saved = readGraphicsSettings();
  if (typeof saved.reducedFlash === 'boolean') return saved.reducedFlash;
  let motion = typeof document !== 'undefined' && document?.documentElement?.dataset?.pcMotion === 'reduce';
  try {
    const local = JSON.parse(localStorage.getItem('hp3d.ui3.display') || '{}') || {};
    if (Object.hasOwn(local, 'reduceMotion')) motion = local.reduceMotion === true;
  } catch { /* use the account motion preference */ }
  let os = false;
  try { os = typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)')?.matches === true; } catch { /* media unavailable */ }
  return motion || os;
}

export function loadGraphicsSettings() {
  const saved = readGraphicsSettings();
  const out = { ...DEFAULTS };
  for (const [key, values] of Object.entries(OPTIONS)) if (values.includes(saved[key])) out[key] = saved[key];
  for (const key of ['shadows', 'weather', 'battery', 'data']) if (typeof saved[key] === 'boolean') out[key] = saved[key];
  out.reducedFlash = getReducedFlash();
  return out;
}

export function saveGraphicsSettings(settings) {
  // Only the phone adapter owns explicit flash choices; captured defaults are stale.
  const { reducedFlash, ...rest } = settings;
  const saved = readGraphicsSettings();
  if (typeof saved.reducedFlash === 'boolean') rest.reducedFlash = saved.reducedFlash;
  try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* private mode */ }
  settings.reducedFlash = getReducedFlash();
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new CustomEvent('hp-graphics-change', { detail: settings }));
}

export function mountGraphicsSettings(root = document.getElementById('graphicsSettings')) {
  if (!root) return;
  // GPUHELP2: both the settings choice and the loading-screen Lite choice share one disclosure.
  import('./ui3/gpu_help_block.js').then(({ mountGpuCheck }) => {
    const quality = root.querySelector?.('[data-graphics="quality"]')?.closest('label');
    for (const choice of [quality, document.querySelector?.('.quality-row')]) {
      if (!choice || choice.parentElement?.querySelector('.u3-gpu-check')) continue;
      const host = document.createElement('div'); choice.after(host); mountGpuCheck(host);
    }
  }).catch(() => {});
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
