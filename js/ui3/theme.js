/* Load synchronously in <head>, before CSS. No device.js import / WebGL probe.
 * Classic script, shared by game and static pages. Public API: window.hp3dTheme.
 */
(() => {
  'use strict';
  const KEY = 'hp3d.ui3.theme';
  const modes = Object.freeze(['auto', 'day', 'night']);
  const root = document.documentElement;
  const media = query => typeof matchMedia === 'function' ? matchMedia(query) : { matches: false };
  const transparency = media('(prefers-reduced-transparency: reduce)');
  const motion = media('(prefers-reduced-motion: reduce)');
  let mode = 'auto', gameHour = null, tier = null, solid = false, last = '', preferenceRevision = 0;
  try { const saved = localStorage.getItem(KEY); if (modes.includes(saved)) mode = saved; } catch { /* private browsing */ }

  function schedule(hour) {
    if (!Number.isFinite(hour)) throw new TypeError('Game hour must be finite');
    hour = ((hour % 24) + 24) % 24;
    const dusk = hour >= 18 && hour < 18.5;
    return Object.freeze({ theme: hour >= 5.5 && hour < 18 ? 'day' : 'night',
      phase: dusk ? 'dusk' : hour >= 5.5 && hour < 18 ? 'day' : 'night',
      duskProgress: dusk ? (hour - 18) * 2 : hour >= 18.5 || hour < 5.5 ? 1 : 0 });
  }

  function vietnamHour(date = new Date()) {
    return (date.getUTCHours() + 7 + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600) % 24;
  }

  function snapshot() {
    const timing = schedule(gameHour === null ? vietnamHour() : gameHour);
    return Object.freeze({ mode, theme: mode === 'auto' ? timing.theme : mode,
      phase: mode === 'auto' ? timing.phase : mode, duskProgress: timing.duskProgress,
      source: gameHour === null ? 'vietnam' : 'game',
      glass: !solid && tier !== null && tier >= 2 && !transparency.matches ? 'blur' : 'solid',
      reducedMotion: !!motion.matches, tier });
  }

  function refresh() {
    const state = snapshot();
    // Clock updates never write the DOM or dispatch an event when nothing changed.
    const key = [state.mode, state.theme, state.phase, state.source, state.glass, state.reducedMotion, state.tier].join('|');
    if (key === last) return state;
    last = key;
    root.dataset.theme = state.theme;
    root.dataset.themeMode = state.mode;
    root.dataset.themePhase = state.phase;
    root.dataset.glass = state.glass;
    root.dataset.motion = state.reducedMotion ? 'reduced' : 'full';
    window.dispatchEvent(new CustomEvent('hp3d:theme-change', { detail: state }));
    return state;
  }

  function setMode(value) {
    if (!modes.includes(value)) throw new TypeError('Theme mode must be auto, day or night');
    mode = value;
    preferenceRevision++;
    try { localStorage.setItem(KEY, mode); } catch { /* keep working without storage */ }
    return refresh();
  }

  function setGameClock(hour, qualityTier) {
    schedule(hour); // validate before changing state
    if (qualityTier !== undefined && (!Number.isInteger(qualityTier) || qualityTier < 0 || qualityTier > 3)) throw new TypeError('TIER must be 0..3');
    gameHour = hour;
    if (qualityTier !== undefined) tier = qualityTier;
    return refresh();
  }

  // Optional manual solid setting; OS reduction / TIER still take precedence.
  function setSolid(value) { solid = !!value; return refresh(); }

  // Bind an existing select; rendering/styling the Settings app belongs to PHONE-B.
  function bindSettings(select) {
    const update = () => { select.value = mode; };
    const change = () => setMode(select.value);
    select.addEventListener('change', change);
    window.addEventListener('hp3d:theme-change', update);
    update();
    return () => { select.removeEventListener('change', change); window.removeEventListener('hp3d:theme-change', update); };
  }

  // Adapter to the existing authenticated platform settings endpoint. Serialize
  // writes and re-read the object so unrelated accessibility settings survive.
  // Local changes during loading win; a late response cannot undo a newer choice.
  function connectAccount({ load, save }) {
    let active = true, ready = false, applying = false, dirty = false, saving = false;
    let observed = mode;
    async function flush() {
      if (!active || !ready || !dirty || saving) return;
      saving = true;
      try {
        while (active && dirty) {
          dirty = false;
          const value = await load();
          if (!active) break;
          const chosen = mode;
          await save({ ...value, uiTheme: chosen });
          if (mode !== chosen) dirty = true;
        }
      } catch { dirty = true; /* local choice persists; retry on next choice/online */ }
      finally { saving = false; }
    }
    const changed = () => {
      if (mode === observed) return;
      observed = mode;
      if (!applying) { dirty = true; void flush(); }
    };
    window.addEventListener('hp3d:theme-change', changed);
    window.addEventListener('online', flush);
    const loaded = Promise.resolve().then(load).then(value => {
      if (!active) return;
      // A landing-page choice happens before the online adapter is connected.
      // The revision is page-scoped, so any non-zero value is explicit local
      // input and must win the first account hydration.
      if (preferenceRevision !== 0) dirty = true;
      if (!dirty && modes.includes(value?.uiTheme)) {
        applying = true;
        try { setMode(value.uiTheme); } finally { applying = false; }
      } else if (!Object.hasOwn(value || {}, 'uiTheme')) dirty = true;
      ready = true;
      return flush();
    }).catch(() => { ready = true; });
    return { loaded, dispose() { active = false; window.removeEventListener('hp3d:theme-change', changed); window.removeEventListener('online', flush); } };
  }

  window.hp3dTheme = Object.freeze({ modes, storageKey: KEY, schedule, vietnamHour, getState: snapshot,
    getMode: () => mode, getTheme: () => snapshot().theme, setMode, setGameClock, setSolid, bindSettings, connectAccount, refresh });
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== null) return;
    mode = modes.includes(event.newValue) ? event.newValue : 'auto';
    refresh();
  });
  for (const query of [transparency, motion]) {
    if (query.addEventListener) query.addEventListener('change', refresh);
    else query.addListener?.(refresh);
  }
  refresh();
  // Static pages use Vietnam time; game supplies its existing clock every 500ms.
  setInterval(() => { if (gameHour === null && mode === 'auto') refresh(); }, 60000);
})();
