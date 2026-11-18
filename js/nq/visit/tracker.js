import { vnDay } from '../../shared/v2/clock.js';

const KEY = 'hp3d.nq.visit.v1';
const STEP_IDS = Object.freeze(['gate', 'flag', 'exhibits', 'seat_write', 'show', 'flower', 'photo']);
const TITLE = 'title_nq2011_ve_tham_truong';
const validId = value => typeof value === 'string' && /^[a-z0-9_.-]{1,64}$/.test(value);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validTime = value => Number.isFinite(value) && Math.abs(value) < 8e15;
const fresh = () => ({ v: 1, started: false, done: {}, exhibits: [], seat: false, board: false, badgeAt: null });

function defaultStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

function restore(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (!record(saved) || saved.v !== 1 || saved.started !== true) return fresh();
    const state = fresh();
    state.started = true;
    state.done.gate = true;
    if (record(saved.done)) {
      for (const id of ['flag', 'show', 'flower', 'photo']) {
        if (saved.done[id] === true) state.done[id] = true;
      }
    }
    state.exhibits = Array.isArray(saved.exhibits) ? [...new Set(saved.exhibits.filter(validId))].slice(0, 64) : [];
    state.seat = saved.seat === true;
    state.board = saved.board === true;
    if (state.exhibits.length >= 5) state.done.exhibits = true;
    if (state.seat && state.board) state.done.seat_write = true;
    if (STEP_IDS.every(id => state.done[id]) && validTime(saved.badgeAt)) state.badgeAt = saved.badgeAt;
    return state;
  } catch { return fresh(); }
}

// The feature owner creates this service only after its flag has been enabled.
export function createVisitTracker({ content, events = globalThis, storage = defaultStorage(), now = Date.now,
  titles = null, v2Enabled = () => false, isInside = () => false }) {
  let state = restore(storage);
  let disposed = false;
  let titleSynced = false;
  let titlePending = false;
  const titleId = content?.title === TITLE ? content.title : TITLE;

  function save() {
    try { storage?.setItem(KEY, JSON.stringify(state)); } catch { /* Memory remains authoritative for this instance. */ }
  }

  function syncTitle() {
    if (disposed || state.badgeAt === null || titleSynced || titlePending) return;
    try {
      if (!v2Enabled() || typeof titles?.grant !== 'function') return;
      titlePending = true;
      const result = titles.grant(titleId);
      if (result && typeof result.then === 'function') {
        Promise.resolve(result).then(() => { titleSynced = true; }, () => {}).finally(() => { titlePending = false; });
      } else {
        titleSynced = true;
        titlePending = false;
      }
    } catch { titlePending = false; }
  }

  function onFact(event) {
    if (disposed) return;
    const detail = event?.detail;
    if (!record(detail) || typeof detail.type !== 'string') return;
    // NQMISC2: spawn, any gate, teleport and room exit share the campus boundary.
    if (!state.started && detail.type !== 'gate_enter') {
      if (!isInside()) return;
      enter(true);
    }
    switch (detail.type) {
      case 'gate_enter': state.started = true; state.done.gate = true; break;
      case 'flag_visit': state.done.flag = true; break;
      case 'exhibit_view': {
        const id = detail.id ?? detail.exhibitId;
        if (!validId(id)) return;
        if (state.exhibits.length < 64 && !state.exhibits.includes(id)) state.exhibits.push(id);
        if (state.exhibits.length >= 5) state.done.exhibits = true;
        break;
      }
      case 'seat': state.seat = true; break;
      case 'board_post': state.board = true; break;
      case 'show_watched': state.done.show = true; break;
      case 'flower_given': state.done.flower = true; break;
      case 'photo_taken': state.done.photo = true; break;
      default: return;
    }
    if (state.seat && state.board) state.done.seat_write = true;
    const award = state.badgeAt === null && STEP_IDS.every(id => state.done[id]);
    if (award) {
      let timestamp;
      try { timestamp = now(); } catch { timestamp = 0; }
      state.badgeAt = validTime(timestamp) ? timestamp : 0;
    }
    // Persist the award before publishing: listeners may synchronously emit facts.
    save();
    if (award) {
      events?.dispatchEvent?.(new CustomEvent('hp3d:nq', {
        detail: Object.freeze({ type: 'badge_earned', badge: 'nq2011_visit', day: vnDay(state.badgeAt) }),
      }));
      syncTitle();
    }
  }

  // NQMISC2: idempotent and silent; the installation announces newly observed steps.
  function enter(inside) {
    if (disposed || !inside || state.started) return false;
    state.started = true; state.done.gate = true; save(); return true;
  }

  events?.addEventListener?.('hp3d:nq', onFact);
  syncTitle();
  return Object.freeze({
    progress() {
      const steps = Object.freeze(STEP_IDS.map(id => Object.freeze({ id, done: state.done[id] === true })));
      return Object.freeze({ steps, count: steps.filter(step => step.done).length, total: 7, badge: state.badgeAt !== null });
    },
    syncTitle, enter,
    reset() {
      state = fresh();
      titleSynced = false;
      save();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      events?.removeEventListener?.('hp3d:nq', onFact);
    },
  });
}
