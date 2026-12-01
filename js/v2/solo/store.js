// One document per device. Storage failure keeps the current transaction in memory.
const copy = (value, seen = new Set()) => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!value || typeof value !== 'object' || seen.has(value) ||
      ![Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new TypeError('invalid_json_value');
  }
  seen.add(value);
  if (Reflect.ownKeys(value).some(k => typeof k === 'symbol')) throw new TypeError('invalid_json_value');
  let result;
  if (Array.isArray(value)) {
    result = Array.from({length: value.length}, (_, i) => copy(value[i], seen));
    if (Object.keys(value).some(k => !/^(0|[1-9][0-9]*)$/.test(k) || Number(k) >= value.length)) throw new TypeError('invalid_json_value');
  } else {
    result = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v, seen)]));
  }
  seen.delete(value);
  return result;
};

export function createLocalSoloStore({storage, key = 'hp3d.v2.solo.v1'} = {}) {
  let data = {}, rawSeen = Symbol('unread'), depth = 0, parses = 0, lastError = null, persistent = true;
  const encode = () => JSON.stringify({v: 1, data});
  let bytes = 0;
  const size = raw => new TextEncoder().encode(raw).length;
  const blocked = error => {
    persistent = false;
    lastError = typeof error?.name === 'string' ? error.name : 'storage_unavailable';
  };
  try {
    if (storage === undefined) storage = globalThis.localStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') blocked(null);
  } catch (error) { blocked(error); }

  const refresh = () => {
    if (!persistent || depth) return;
    let raw;
    try { raw = storage.getItem(key); } catch (error) { blocked(error); return; }
    if (raw === rawSeen) return;
    rawSeen = raw;
    bytes = raw === null ? 0 : size(raw);
    if (raw === null) { data = {}; return; }
    try {
      parses++;
      const doc = JSON.parse(raw);
      if (doc?.v !== 1 || !doc.data || Array.isArray(doc.data) || typeof doc.data !== 'object') throw Error('corrupt_doc');
      data = copy(doc.data);
    } catch {
      data = {};
      try {
        if (!storage.getItem(key + '.bak')) storage.setItem(key + '.bak', raw);
      } catch (error) { blocked(error); }
      lastError = 'corrupt_doc';
    }
  };
  const store = Object.freeze({
    get(key) {
      refresh();
      return Object.hasOwn(data, key) ? copy(data[key]) : undefined;
    },
    set(key, value) {
      const next = copy(value);
      const put = () => { Object.defineProperty(data, key, {value: next, writable: true, enumerable: true, configurable: true}); };
      if (depth) put(); else store.tx(put);
    },
    tx(fn) {
      refresh();
      const before = copy(data), previousBytes = bytes, outer = depth === 0;
      const beforeJSON = outer ? encode() : null;
      depth++;
      let result;
      try {
        result = fn(store);
        if (result?.then) throw Error('synchronous_transaction_required');
      } catch (error) {
        data = before;
        bytes = previousBytes;
        throw error;
      } finally { depth--; }
      if (outer) {
        const raw = encode();
        if (raw !== beforeJSON) {
          bytes = size(raw);
          if (persistent) {
            try { storage.setItem(key, raw); rawSeen = raw; }
            catch (error) { blocked(error); }
          }
        }
      }
      return result;
    },
    status() { return Object.freeze({persistent, key, bytes, parses, lastError}); },
  });
  refresh();
  return store;
}
