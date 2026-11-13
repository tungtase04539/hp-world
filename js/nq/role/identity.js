import {NQ_EVENT, STORAGE_KEYS} from '../contract.js';

export const NQ18_EVENT_TYPES = Object.freeze({role_set:'role_set', role_task:'role_task'});
const roles = new Set(['student', 'alumni', 'guest']);
const fail = code => ({ok:false, code});

export function parseKhoa(input, nowMs, role) {
  if (!roles.has(role)) return fail('role');
  if (role === 'guest') return {ok:true};
  if (input === undefined) input = '';
  if (typeof input !== 'string') return fail('format');
  const text = input.trim();
  if (!text) return {ok:true};
  const match = /^(\d{4})\s*[–-]\s*(\d{4})$/.exec(text);
  if (!match) return fail('format');
  const date = new Date(nowMs + 7 * 3600000), year = date.getUTCFullYear();
  if (!Number.isFinite(nowMs) || !Number.isFinite(year)) return fail('invalid_time');
  const start = Number(match[1]), end = Number(match[2]);
  const schoolEnd = date.getUTCMonth() >= 5 ? year + 1 : year;
  if (start < 1920 || start > year) return fail('range');
  if (end - start < 2 || end - start > 4) return fail('length');
  if (role === 'student' && end < schoolEnd) return fail('past');
  if (role === 'alumni' && end > schoolEnd - 1) return fail('future');
  return {ok:true, khoa:match[1] + '–' + match[2]};
}

// NQ00's emitter has a closed type list. These two extension types use its bus.
export function dispatchRoleEvent(detail, target = globalThis.window) {
  const EventClass = target?.CustomEvent ?? globalThis.CustomEvent;
  if (typeof target?.dispatchEvent === 'function' && typeof EventClass === 'function') {
    target.dispatchEvent(new EventClass(NQ_EVENT, {detail}));
  }
}

function defaultStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function createIdentity({storage, now = Date.now, emit = dispatchRoleEvent} = {}) {
  let store = storage === undefined ? defaultStorage() : storage;
  let memory = null;
  const copy = value => value ? {...value} : null;
  function decode(raw) {
    try {
      const record = JSON.parse(raw);
      if (!record || Array.isArray(record) || !roles.has(record.role) || !Number.isFinite(record.at)) return null;
      const keys = Object.keys(record);
      if (keys.some(key => !['role','khoa','at'].includes(key))) return null;
      if (Object.hasOwn(record,'khoa') && (record.role === 'guest' || typeof record.khoa !== 'string')) return null;
      const parsed = parseKhoa(record.khoa, record.at, record.role);
      if (!parsed.ok || (record.khoa !== undefined && record.khoa !== parsed.khoa)) return null;
      return {role:record.role, ...(parsed.khoa ? {khoa:parsed.khoa} : {}), at:record.at};
    } catch { return null; }
  }
  function get() {
    if (store) {
      try { memory = decode(store.getItem(STORAGE_KEYS.role)); }
      catch { store = null; }
    }
    return copy(memory);
  }
  function save(value) {
    memory = value;
    if (!store) return;
    try {
      if (value) store.setItem(STORAGE_KEYS.role, JSON.stringify(value));
      else store.removeItem(STORAGE_KEYS.role);
    } catch { store = null; }
  }
  function set(value) {
    if (!value || !roles.has(value.role)) return fail('role');
    const at = now();
    if (!Number.isFinite(at) || !Number.isFinite(new Date(at).getTime())) return fail('invalid_time');
    const parsed = parseKhoa(value.khoa, at, value.role);
    if (!parsed.ok) return parsed;
    const previous = get();
    if (previous?.role === value.role && previous.khoa === parsed.khoa) return {ok:true};
    save({role:value.role, ...(parsed.khoa ? {khoa:parsed.khoa} : {}), at});
    emit({type:NQ18_EVENT_TYPES.role_set, role:value.role});
    return {ok:true};
  }
  function clear() {
    const previous = get();
    save(null);
    if (previous) emit({type:NQ18_EVENT_TYPES.role_set, role:null});
  }
  return {get, set, clear};
}
