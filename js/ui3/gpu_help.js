// GPUHELP1 — advisory only. No quality writes, adapter switching or network telemetry.
export function desktopEnvironment({ userAgent = '', platform = '', maxTouchPoints = 0, mobile = false, coarse = false, fine = false } = {}) {
  const ua = String(userAgent), system = ua + ' ' + platform;
  const handheld = mobile || /Android|Mobile|Tablet|Silk|iOS|iP(?:hone|ad|od)/i.test(ua)
    || (/Macintosh|MacIntel/i.test(system) && maxTouchPoints > 1)
    || (maxTouchPoints > 0 && coarse && !fine);
  const os = /CrOS/i.test(system) ? 'chromeos' : /Windows|Win32|Win64/i.test(system) ? 'windows'
    : /Macintosh|MacIntel|Mac OS/i.test(system) ? 'macos' : /Linux|X11/i.test(system) ? 'linux' : 'unknown';
  const browser = /Edg(?:e|A|iOS)?\//i.test(ua) ? 'edge' : /OPR\/|Opera/i.test(ua) ? 'opera'
    : /CocCoc|Coc_Coc/i.test(ua) ? 'coccoc' : /Firefox\/|FxiOS\//i.test(ua) ? 'firefox'
      : /Chrome\/|Chromium\/|CriOS\//i.test(ua) ? 'chrome' : /Safari\//i.test(ua) ? 'safari' : 'unknown';
  return { desktop: !handheld, os, browser };
}

const SOFTWARE = /SwiftShader|SwANGLE|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic|Mesa OffScreen|\bWARP\b/i;
const DISCRETE = /NVIDIA|GeForce|Quadro|\bRTX\b|Radeon(?:\(TM\))?\s+(?:RX|Pro|VII)|\bArc\b|Apple/i;
const INTEGRATED = /Intel.*(?:UHD|Iris|HD Graphics|Xe Graphics)|Radeon(?:\(TM\))?\s+(?:Graphics|\d{3}M\b|Vega)/i;
export function targetFrameMs(tier, { fps, battery } = {}) {
  // Conservative advisory target; deliberate 30 fps / battery mode is never a slow-GPU signal.
  return 1000 / (Number(tier) <= 1 || fps === '30' || battery ? 30 : 60);
}
export function classifyGpu({ renderer = '', caveat = false, available = true, environment = {}, frameMs, targetMs = 1000 / 60 } = {}) {
  if (!environment.desktop) return 'ok';
  if (SOFTWARE.test(renderer)) return 'software';
  // A failed strict probe alone also means unsupported/blocked WebGL. Only use it
  // as software evidence when WebGL works and the adapter name is masked.
  const masked = !renderer || /^(?:WebKit WebGL|WebGL(?: Renderer)?|Mozilla|ANGLE)$/i.test(renderer.trim());
  if (caveat && available && masked) return 'software';
  if (environment.os === 'windows' && !DISCRETE.test(renderer) && INTEGRATED.test(renderer)
      && Number.isFinite(frameMs) && frameMs > targetMs * 1.2) return 'integrated';
  return 'ok';
}

export function probeGpu(doc, activeGl, fallback = '') {
  let renderer = fallback, available = !!activeGl, caveat = false, strict = null;
  try {
    const ext = activeGl?.getExtension('WEBGL_debug_renderer_info');
    renderer = String((ext && activeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || activeGl?.getParameter(activeGl.RENDERER) || fallback);
  } catch { /* a masked renderer is normal in privacy mode */ }
  try {
    const canvas = doc.createElement('canvas');
    const options = { failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' };
    strict = canvas.getContext('webgl2', options); // WebGL2 only (tests/gfx_patch_audit X0a): the app itself needs WebGL2, so no WebGL1 fallback probe
    caveat = !strict;
  } catch { caveat = true; }
  finally { try { strict?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} }
  return { renderer, available, caveat };
}

export function frameSample(duration = 2000) {
  let start = null, previous = null, sum = 0, count = 0;
  return (now, paused = false) => {
    if (paused) { start = previous = null; sum = count = 0; return null; }
    if (start === null) { start = previous = now; return null; }
    const delta = now - previous; previous = now;
    if (delta > 0) { sum += delta; count++; }
    return now - start >= duration && count > 0 ? sum / count : null;
  };
}

export function helpBlocked({ hidden = false, modal = false, photo = false, cinematic = false, dialog = false } = {}) {
  return hidden || modal || photo || cinematic || dialog;
}

export const HELP_KEYS = Object.freeze({ seen: 'hp3d.gpuHelp.seen', quiet: 'hp3d.gpuHelp.quiet', recheck: 'hp3d.gpuHelp.recheck' });
export function reminderState(session, local) {
  const read = (store, key) => { try { return store?.getItem(key) === '1'; } catch { return false; } };
  const write = (store, key, value) => { try { value ? store?.setItem(key, '1') : store?.removeItem(key); } catch {} };
  let seen = read(session, HELP_KEYS.seen), quiet = read(local, HELP_KEYS.quiet), recheck = read(session, HELP_KEYS.recheck);
  return {
    get recheck() { return recheck; },
    shouldShow(kind, desktop) { return !!desktop && (recheck || (!seen && !quiet && kind !== 'ok')); },
    shown() { seen = true; recheck = false; write(session, HELP_KEYS.seen, true); write(session, HELP_KEYS.recheck, false); },
    dismiss(permanent = false) { seen = true; write(session, HELP_KEYS.seen, true); if (permanent) { quiet = true; write(local, HELP_KEYS.quiet, true); } },
    checkAgain() { recheck = true; write(session, HELP_KEYS.recheck, true); },
  };
}

let started = false;
export async function startGpuHelp() {
  if (started) return; started = true;
  const environment = desktopEnvironment({ userAgent: navigator.userAgent, platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints, mobile: navigator.userAgentData?.mobile,
    coarse: matchMedia('(pointer: coarse)').matches, fine: matchMedia('(any-pointer: fine)').matches });
  if (!environment.desktop) return;
  const [{ on }, ui, { GRAPHICS }, { recordDiagnostic }] = await Promise.all([
    import('../gamehooks.js'), import('../ui.js'), import('../device.js'), import('../demo_diagnostics.js'),
  ]);
  let session, local; try { session = sessionStorage; } catch {} try { local = localStorage; } catch {}
  const state = reminderState(session, local), hp = window.__hp;
  if (!hp) return;
  const probe = probeGpu(document, hp.renderer?.getContext(), hp.gpu);
  const sample = frameSample(); let context, finished = false, card = null, loading = false;
  const blocked = () => helpBlocked({ hidden: document.hidden, modal: ui.isAnyModalOpen(), photo: !!context?.photoMode, cinematic: !!hp.cine?.active,
    dialog: [...document.querySelectorAll('dialog[open], [aria-modal="true"]')].some(el => !el.hidden && el.getClientRects().length > 0) });
  const record = action => recordDiagnostic('gpu_help ' + action);
  // No renderer name or platform fingerprint is added to diagnostics.
  let result, mountCard;
  const detach = on('frame', (_dt, _time, ctx) => {
    context = ctx;
    const busy = blocked();
    if (!finished) {
      const frameMs = sample(performance.now(), busy);
      if (frameMs === null) return;
      finished = true;
      const kind = classifyGpu({ ...probe, environment, frameMs, targetMs: targetFrameMs(hp.tier, GRAPHICS) });
      result = { ...probe, environment, kind, recheck: state.recheck };
      record('detected=' + kind);
      if (!state.shouldShow(kind, true)) { detach(); return; }
    }
    if (card) {
      if (!busy && card.lang !== document.documentElement.lang) {
        card.remove(); card = mountCard();
      }
      card.hidden = busy; return;
    }
    if (busy || loading) return;
    loading = true;
    import('./gpu_help_card.js').then(({ mountGpuHelp }) => {
      // A dialog may have opened while the lazy module was in flight.
      loading = false;
      if (blocked()) return;
      mountCard = () => mountGpuHelp({ result, state, record, onClose: detach });
      card = mountCard();
      state.shown(); record('shown=' + result.kind);
    }).catch(() => { detach(); });
  });
}
