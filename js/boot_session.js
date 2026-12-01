// No WebGL/auth imports: inspect the previous attempt before the landing starts a world.
import { RELOAD_LOOP, recordBoot, NAV_INTENT_KEY, intentFresh } from './reloadloop.js';

export const BOOTING_KEY = 'hp3d.booting.v1';
const PULSE_MS = 10000;
const FRAME_GAP_MS = 1500;

export function createBootSession({ storage, now = Date.now, ios = false } = {}) {
  const read = key => { try { return storage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { storage.setItem(key, value); } catch {} };
  const remove = key => { try { storage.removeItem(key); } catch {} };
  const json = key => { try { return JSON.parse(read(key)); } catch { return null; } };
  let recovery, active = null, stableAt = null, lastFrame = null, lastPulse = 0;
  function recover() {
    if (recovery) return recovery; // one consumption per document, including dynamic imports
    const at = now(), marker = json(BOOTING_KEY), nav = read(NAV_INTENT_KEY);
    remove(NAV_INTENT_KEY);
    remove(BOOTING_KEY);
    const killed = !!marker && typeof marker.at === 'number' && marker.at > at - RELOAD_LOOP.WINDOW_MS
      && marker.at <= at && !intentFresh(nav, at);
    const prior = json(RELOAD_LOOP.KEY);
    const starts = killed ? recordBoot(prior, at).starts : [];
    write(RELOAD_LOOP.KEY, JSON.stringify(starts));
    recovery = { killed, kills: starts.length, loop: starts.length >= RELOAD_LOOP.MAX,
      lite: killed && starts.length >= (ios ? 1 : 2), saver: killed && ios, identity: marker?.identity === true, entry2: marker?.entry2 === true, entered: marker?.entered === true };
    return recovery;
  }
  function begin(identity = false, extra = {}) {
    recover();
    active = { at: now(), identity, ...(extra.entry2 ? { entry2: true, entered: extra.entered === true } : {}) };
    stableAt = lastFrame = null;
    pulse();
  }
  function markEntered() { if (active) { active.entered = true; pulse(); } }
  function pulse() {
    if (!active) return;
    lastPulse = now(); active.at = lastPulse;
    write(BOOTING_KEY, JSON.stringify(active));
  }
  function frame(visible = true) {
    if (!active) return;
    const at = now();
    if (!visible || lastFrame === null || at - lastFrame > FRAME_GAP_MS || at < lastFrame) stableAt = at;
    lastFrame = at;
    if (at - lastPulse >= PULSE_MS) pulse();
    if (visible && at - stableAt >= RELOAD_LOOP.STABLE_MS) {
      active = null; remove(BOOTING_KEY); remove(RELOAD_LOOP.KEY);
    }
  }
  function fail() { active = null; stableAt = lastFrame = null; remove(BOOTING_KEY); }
  function retry() { fail(); remove(RELOAD_LOOP.KEY); recovery = { killed: false, kills: 0, loop: false, lite: false, saver: false }; }
  return { recover, begin, markEntered, pulse, frame, fail, retry, get active() { return !!active; } };
}

let session;
export function bootSession() {
  if (!session) {
    let storage; try { storage = sessionStorage; } catch {}
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
    session = createBootSession({ storage, ios });
  }
  return session;
}

export function beginBoot(identity = false, extra = {}) {
  const state = bootSession();
  state.begin(identity, extra);
  const heartbeat = setInterval(() => {
    if (!state.active) { clearInterval(heartbeat); return; }
    state.pulse();
  }, PULSE_MS);
}

export function markBootNavigation() {
  try { sessionStorage.setItem(NAV_INTENT_KEY, String(Date.now())); } catch {}
}

// iOS is already LITE (device.js), so pickBootLite alone changes nothing there. After a killed boot on iOS
// also persist the settings that actually lower peak memory: data saver (smaller preload radius, one fetch at a
// time, no lite HLOD pump), half the walkers and the near view. The player can change them back in Đồ hoạ.
export const MEMORY_SAVER = Object.freeze({ data: true, npc: 'low', view: 'near' });
export function pickBootMemorySaver(storage) {
  try {
    storage ||= localStorage;
    let saved; try { saved = JSON.parse(storage.getItem('hp3d.graphics.v1') || '{}'); } catch {}
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
    storage.setItem('hp3d.graphics.v1', JSON.stringify({ ...saved, ...MEMORY_SAVER }));
    return true;
  } catch { return false; }
}

// Set BOTH quality stores and the URL before device.js is evaluated. A saved
// medium/high graphics setting otherwise overrides hp3d.quality=lite.
export function pickBootLite() {
  try {
    localStorage.setItem('hp3d.quality', 'lite');
    let saved; try { saved = JSON.parse(localStorage.getItem('hp3d.graphics.v1') || '{}'); } catch {}
    localStorage.setItem('hp3d.graphics.v1', JSON.stringify({ ...saved, quality: 'low' }));
  } catch {}
  try {
    const url = new URL(location.href);
    url.searchParams.set('quality', 'lite');
    history.replaceState(null, '', url.toString());
  } catch {}
}

