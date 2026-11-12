import { vnDay } from '../../shared/v2/clock.js';

const KEY = 'hp3d.nq.flowers.v1';
const fresh = () => ({ v: 1, claimDay: null, held: 0, given: {} });
const failure = code => ({ ok: false, code });
function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

// Resolve the browser default inside the factory: even the storage getter can throw.
export function createFlowers({ storage, now = Date.now, events = globalThis, teacherIds } = {}) {
  const known = new Set(Array.from(teacherIds ?? []).filter(id => typeof id === 'string' && id.length));
  let memory = fresh();
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  try {
    const raw = storage?.getItem(KEY);
    if (raw != null) {
      const saved = JSON.parse(raw);
      if (!saved || saved.v !== 1 || ![0, 1].includes(saved.held) ||
        !(saved.claimDay === null || validDay(saved.claimDay)) || !saved.given ||
        typeof saved.given !== 'object' || Array.isArray(saved.given)) throw Error('invalid_flowers');
      memory = { v: 1, claimDay: saved.claimDay, held: saved.held,
        given: Object.fromEntries(Object.entries(saved.given).filter(([id, day]) => known.has(id) && validDay(day))) };
    }
  } catch { storage = null; }
  function dayNow() {
    try { const day = vnDay(now()); return typeof day === 'string' ? day : null; }
    catch { return null; }
  }
  function save() {
    try { storage?.setItem(KEY, JSON.stringify(memory)); }
    catch { storage = null; }
  }
  function state() {
    return Object.freeze({ ...memory, given: Object.freeze({ ...memory.given }), day: dayNow() });
  }
  function claim() {
    const day = dayNow();
    if (!day) return failure('invalid_time');
    if (memory.held === 1) return failure('holding');
    if (memory.claimDay === day) return failure('claimed_today');
    memory.claimDay = day;
    memory.held = 1;
    save();
    return { ok: true };
  }
  function give(teacherId) {
    if (!known.has(teacherId)) return failure('unknown_teacher');
    const day = dayNow();
    if (!day) return failure('invalid_time');
    if (memory.given[teacherId] === day) return failure('given_today');
    if (memory.held !== 1) return failure('no_flower');
    memory.held = 0;
    Object.defineProperty(memory.given, teacherId, { value: day, enumerable: true, configurable: true, writable: true });
    save();
    // Commit first so a synchronous subscriber cannot give the same bouquet again.
    try {
      const EventClass = events?.CustomEvent ?? globalThis.CustomEvent;
      events?.dispatchEvent?.(new EventClass('hp3d:nq', {
        detail: Object.freeze({ type: 'flower_given', teacherId, day })
      }));
    } catch { /* A consumer cannot undo an accepted gift. */ }
    return { ok: true };
  }
  return Object.freeze({ claim, give, state });
}
