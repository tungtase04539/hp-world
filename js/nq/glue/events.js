import {EVENT_TYPES, NQ_EVENT} from '../contract.js';
import {NQ18_EVENT_TYPES} from '../role/identity.js';

export function createNqEmitter(win, warn = (...args) => console.warn(...args)) {
  const allowed = new Set([...Object.values(EVENT_TYPES), ...Object.values(NQ18_EVENT_TYPES)]), warned = new Set();
  let dead = false;
  const emit = (type, detail = {}) => {
    if (dead) return false;
    if (type && typeof type === 'object') { detail = type; type = detail.type; }
    if (!allowed.has(type)) {
      if (!warned.has(type)) { warned.add(type); warn('[nq2011] unknown event', type); }
      return false;
    }
    const Event = win.CustomEvent ?? globalThis.CustomEvent;
    return win.dispatchEvent(new Event(NQ_EVENT, {detail:Object.freeze({...detail, type})}));
  };
  return {emit, dispose() { dead = true; warned.clear(); }};
}
