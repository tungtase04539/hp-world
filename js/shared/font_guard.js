// FONT2 19/11: decorative fonts must never stop the city from loading or running (NQVERIFY4 H1).
// A failed face is warned about once, the caller paints with the browser's fallback stack, and
// the real face keeps being retried in the background with back-off (plus `online`/visibility).

const warned = new Set();
export function warnFontOnce(tag, error) {
  if (warned.has(tag)) return false;
  warned.add(tag);
  try { console.warn(`[font] ${tag}: fallback font in use`, error?.message ?? error); } catch {}
  return true;
}

// Resolves true when the work settled, false (after one warning per tag) when it failed. Never rejects.
export function fontSafe(work, tag) {
  let promise;
  try { promise = Promise.resolve(typeof work === 'function' ? work() : work); } catch (error) { promise = Promise.reject(error); }
  return promise.then(() => true, error => { warnFontOnce(tag, error); return false; });
}

export const FONT_RETRY_DELAYS = Object.freeze([5000, 15000, 60000]);
export const FONT_RETRY_EVERY = 120000;

// Runs `attempt` now; on failure warns once, calls onFail once, and retries after
// 5 s, 15 s, 60 s, then every 2 min, or sooner on `online`/`visibilitychange`. onReady runs once.
// `failed` (an error) starts as if the first attempt had already failed with it.
export function retryFontLoad({ attempt, onReady = () => {}, onFail = () => {}, tag = 'font', win = globalThis,
  setTimer = (fn, ms) => { const id = setTimeout(fn, ms); id?.unref?.(); return id; }, clearTimer = id => clearTimeout(id),
  delays = FONT_RETRY_DELAYS, every = FONT_RETRY_EVERY, failed } = {}) {
  let stopped = false, running = false, timer = null, failures = 0;
  const doc = win?.document;
  const wake = () => { if (!stopped && !running && failures > 0) run(); };
  const visible = () => { if (doc?.visibilityState !== 'hidden') wake(); };
  function stop() {
    if (stopped) return;
    stopped = true;
    if (timer !== null) clearTimer(timer);
    timer = null;
    try { win?.removeEventListener?.('online', wake); doc?.removeEventListener?.('visibilitychange', visible); } catch {}
  }
  function run() {
    if (stopped || running) return;
    if (timer !== null) { clearTimer(timer); timer = null; }
    running = true;
    let promise;
    try { promise = Promise.resolve(attempt()); } catch (error) { promise = Promise.reject(error); }
    promise.then(value => {
      running = false;
      if (stopped) return;
      stop();
      try { onReady(value); } catch (error) { warnFontOnce(tag + ' repaint', error); }
    }, error => { running = false; fail(error); });
  }
  function fail(error) {
    if (stopped) return;
    if (failures++ === 0) {
      try { console.warn(`[font] ${tag}: fallback font in use, retrying`, error?.message ?? error); } catch {}
      try { onFail(error); } catch (failure) { warnFontOnce(tag + ' fallback', failure); }
    }
    if (!stopped) timer = setTimer(run, failures <= delays.length ? delays[failures - 1] : every);
  }
  try { win?.addEventListener?.('online', wake); doc?.addEventListener?.('visibilitychange', visible); } catch {}
  if (failed !== undefined) fail(failed); else run();
  return { stop, retryNow: wake, get failures() { return failures; } };
}

// Re-reads the shipped declarations (source or minified release CSS) and loads fresh FontFace objects
// for one family/weight: FontFaceSet.load() never refetches a face that already failed.
export async function reloadFontFaces({ family, weight, set = globalThis.document?.fonts,
  cssURL = new URL('../../css/ui3/fonts.css', import.meta.url), fetchImpl = globalThis.fetch, FontFaceImpl = globalThis.FontFace } = {}) {
  if (typeof FontFaceImpl !== 'function' || typeof fetchImpl !== 'function' || typeof set?.add !== 'function') throw new Error('font reload unavailable');
  const response = await fetchImpl(cssURL, { cache: 'no-cache' });
  if (!response?.ok) throw new Error('font declarations unavailable');
  const css = await response.text();
  const name = family.toLowerCase();
  const blocks = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(match => match[1]).filter(block => {
    const fam = /font-family:\s*['"]?([^;'"]+)['"]?/.exec(block)?.[1]?.trim().toLowerCase();
    return fam === name && new RegExp(`font-weight:\\s*${weight}\\s*(;|$)`).test(block);
  });
  if (!blocks.length) throw new Error(`font declarations missing: ${family} ${weight}`);
  return Promise.all(blocks.map(async block => {
    const relative = /src:\s*url\(\s*['"]?([^'"\s)]+)/.exec(block)?.[1];
    const unicodeRange = /unicode-range:\s*([^;]+)/.exec(block)?.[1]?.trim();
    if (!relative) throw new Error(`font source missing: ${family} ${weight}`);
    const face = await new FontFaceImpl(family, `url("${new URL(relative, cssURL).href}")`,
      { style: 'normal', weight: String(weight), ...(unicodeRange ? { unicodeRange } : {}) }).load();
    set.add(face);
    return face;
  }));
}

// NQV5FIX 19/11: shared fallback -> real-face recovery for canvas-text consumers (NQVERIFY5 M1).
// Call it after the first load failed (`failed`). One retry loop and one warning per (FontFaceSet, tag),
// however many instances join; onFail runs when the subscriber must paint with the fallback stack,
// onReady once the faces were reloaded from the shipped CSS (each family/weight fetched once per set).
// A face that failed stays failed in FontFaceSet, so without this a consumer stays in fallback forever.
const recoveries = new WeakMap(), reloads = new WeakMap(), NO_SET = {};
function reloadOnce(set, family, weight, reload) {
  let byFace = reloads.get(set);
  if (!byFace) reloads.set(set, byFace = new Map());
  const key = family + '|' + weight;
  if (!byFace.has(key)) byFace.set(key, Promise.resolve().then(() => reload({ family, weight, set }))
    .catch(error => { byFace.delete(key); throw error; }));
  return byFace.get(key);
}
export function recoverFaces({ set = globalThis.document?.fonts, tag, faces, failed, onFail = () => {}, onReady = () => {},
  reload = reloadFontFaces, retry = {} } = {}) {
  const owner = set && typeof set === 'object' ? set : NO_SET;
  let byTag = recoveries.get(owner);
  if (!byTag) recoveries.set(owner, byTag = new Map());
  let entry = byTag.get(tag);
  const sub = { onFail, onReady }, call = (hook, s = sub) => { try { s[hook](); } catch (error) { warnFontOnce(tag + ' repaint', error); } };
  if (entry?.state === 'ready') { call('onReady'); return { stop() {}, get state() { return 'ready'; } }; }
  if (entry) { entry.subs.add(sub); if (entry.state === 'fallback') call('onFail'); }
  else {
    entry = { state: 'pending', subs: new Set([sub]) };
    byTag.set(tag, entry);
    const notify = (state, hook) => { entry.state = state; for (const s of [...entry.subs]) call(hook, s); };
    entry.retry = retryFontLoad({ ...retry, tag, failed: failed ?? new Error('font load failed'),
      attempt: () => Promise.all(faces.map(([family, weight]) => reloadOnce(owner, family, weight, ({ family, weight }) => reload({ family, weight, set })))),
      onFail: () => notify('fallback', 'onFail'),
      onReady: () => { notify('ready', 'onReady'); entry.subs.clear(); } });
  }
  return { stop() { entry.subs.delete(sub); }, get state() { return entry.state; } };
}
