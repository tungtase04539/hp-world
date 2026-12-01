// js/vehfx.js — D1-23: phản hồi xe (máy/rít lốp vào audio, rung khi xóc, FOV theo tốc độ, độ ướt).
import { HP_DRIVE2 } from './drive2/flag.js';
import { portraitDriveFov } from './drive2/chase.js';
import { on } from './gamehooks.js';
import * as audio from './audio.js';
import * as install from './ui/install.js';
import { setVehicleEnv } from './vehicles.js';
import { probe } from './potholes.js';
import { qaAllowed } from './qagate.js';
import { t, onLangChange } from './i18n.js';

let qw = null, lw, lp, lv, bt = 0, vt = -9, vib = true, base = 0, fov = 0;
const sf = (v) => audio.setVehicleFeel((v && v.feel) || null);
const vibOn = () => { try { return localStorage.getItem('hp3d.vibrate') !== '0'; } catch (e) { return true; } };
const setVib = (v) => { vib = v; try { localStorage.setItem('hp3d.vibrate', v ? '1' : '0'); } catch (e) {} };
const ios = () => {
  try {
    const u = navigator.userAgent;
    return install.isIOS?.(navigator) ?? (/iP(hone|ad|od)/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1));
  } catch (e) { return false; }
};

// Màn tiêu đề, máy cảm ứng: ô "Rung khi xe xóc" cạnh hàng chất lượng đồ hoạ.
export function early(c) {
  if (!c?.isTouch?.()) return;
  try {
    const row = document.querySelector('.quality-row');
    if (!row) return;
    const lab = document.createElement('label'), cb = document.createElement('input'), txt = document.createTextNode('');
    cb.type = 'checkbox'; cb.checked = vibOn(); cb.onchange = () => setVib(cb.checked);
    const label = () => { txt.nodeValue = ' ' + t('setVibrate'); };
    label(); onLangChange(label);
    lab.append(cb, txt); lab.style.cssText = 'display:block;margin:6px 0;font-size:14px';
    row.after(lab);
  } catch (e) {}
}

export function init(ctx) {
  try {
    if (qaAllowed()) {
      const s = new URLSearchParams(location.search).get('wet');   // chỉ khi CÓ ?wet= (P11 dùng ?wet=1)
      if (s !== null) { const v = Number(s); if (Number.isFinite(v)) qw = Math.min(1, Math.max(0, v)); }
    }
  } catch (e) {}
  vib = vibOn();
  const weatherWet = () => ctx.weather?.flags.vehicleGrip && !ctx.net?.online ? (1 - ctx.weather.gameplay().grip) / .25 : undefined;
  const p0 = probe(), w0 = +(qw ?? weatherWet() ?? ctx.net?.social?.wetness?.() ?? 0) || 0;
  setVehicleEnv({ wet: w0, probe: p0 }); lw = w0; lp = p0;   // đặt probe NGAY: vehicles.js không tự dựng lưới thứ hai
  on('frame', (dt) => {
    const v = ctx.pState.mounted, w = +(qw ?? weatherWet() ?? ctx.net?.social?.wetness?.() ?? 0) || 0, p = probe();
    if (w !== lw || p !== lp) { setVehicleEnv({ wet: w, probe: p }); lw = w; lp = p; }
    if (v !== lv) { lv = v || null; sf(v); }
    bt += dt;
    if (v?.feel?.bump > 0.25 && bt - vt > 0.25 && vib && ctx.isTouch() && !ios() && typeof navigator.vibrate === 'function') {
      vt = bt;
      try { navigator.vibrate(Math.round(15 + Math.min(20, (v.feel.bump - 0.25) * 40))); } catch (e) {}
    }
  });
  on('mount', (v) => { lv = v || null; sf(v); });
  // FOV gốc lúc đi bộ; xe máy > 8 m/s nới +8°, mượt ~0,3 s.
  on('camera', (cam, v, dt) => {
    if (!base) { base = cam.fov; fov = base; }
    const tgt = base + (v?.type === 'motorbike' ? 8 * Math.min(1, Math.max(0, (Math.abs(v.vel || 0) - 8) / 8)) : 0);
    fov += (tgt - fov) * (1 - Math.exp(-dt / 0.3));
    const lens = HP_DRIVE2 && v ? portraitDriveFov(fov, cam.aspect) : fov;
    if (Math.abs(lens - cam.fov) > 0.01) { cam.fov = lens; cam.updateProjectionMatrix(); }
  });
}
