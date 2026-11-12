import { vnDay } from '../../shared/v2/clock.js';
import { CHAT } from '../../shared/constants.js';

const signatures = new Set(['student', 'alumni', 'parent']);
const clone = row => ({ ...row, ...(row.tpl ? { tpl: { ...row.tpl } } : {}) });

function whitelist(input, at, id) {
  if (!input || !signatures.has(input.sig) || !['tpl', 'free'].includes(input.kind) || !Number.isFinite(at)) return null;
  const day = vnDay(at);
  if (typeof day !== 'string') return null;
  const row = { id, kind: input.kind, sig: input.sig, day, at };
  if (input.kind === 'tpl') {
    const tpl = input.tpl;
    if (!tpl || ['o', 't', 'w'].some(key => typeof tpl[key] !== 'string' || !tpl[key] || tpl[key].length > 128)) return null;
    row.tpl = { o: tpl.o, t: tpl.t, w: tpl.w };
  } else {
    if (typeof input.text !== 'string') return null;
    const text = input.text.normalize('NFC');
    if (!text.trim() || [...text].length > CHAT.MAX_CHARS) return null;
    row.text = text;
  }
  return row;
}

export function createBoardStore({ storage, key = 'hp3d.nq.board.v1', max = 200, perDay = 5, now = Date.now } = {}) {
  const capacity = Number.isSafeInteger(max) && max > 0 ? max : 200;
  const quota = Number.isSafeInteger(perDay) && perDay >= 0 ? perDay : 5;
  let entries = [], counter = { day: '', count: 0 }, serial = 0, backing = storage, writable = false;
  // Access to localStorage itself can throw in private or sandboxed documents.
  try {
    if (backing === undefined) backing = globalThis.localStorage;
    if (backing) {
      const raw = backing.getItem(key);
      if (raw !== null && raw !== undefined) {
        const data = JSON.parse(raw);
        if (!data || data.version !== 1 || !Array.isArray(data.entries)) throw Error('invalid_board_data');
        const seen = new Set();
        for (const input of data.entries) {
          if (!input || typeof input.id !== 'string' || !input.id || input.id.length > 128 || seen.has(input.id)) continue;
          const row = whitelist(input, input.at, input.id);
          if (row) { entries.push(row); seen.add(row.id); }
        }
        if (typeof data.counter?.day === 'string' && Number.isSafeInteger(data.counter.count) && data.counter.count >= 0) {
          counter = { day: data.counter.day, count: Math.max(data.counter.count, entries.filter(row => row.day === data.counter.day).length) };
        }
        entries.sort((a, b) => a.at - b.at);
        entries = entries.slice(-capacity);
      }
      writable = true;
    }
  } catch { writable = false; }

  function today(at) {
    const day = vnDay(at);
    if (typeof day !== 'string') return null;
    if (counter.day !== day) counter = { day, count: entries.filter(row => row.day === day).length };
    return day;
  }
  function list() { return entries.slice().reverse().map(clone); }
  function countToday() {
    try { return today(now()) ? counter.count : 0; }
    catch { return 0; }
  }
  function post(input) {
    let row;
    try {
      const at = now();
      let id = typeof input?.id === 'string' && input.id && input.id.length <= 128 ? input.id : null;
      if (!id) {
        do { id = 'board-' + at.toString(36) + '-' + (++serial).toString(36); }
        while (entries.some(entry => entry.id === id));
      }
      row = whitelist(input, at, id);
      if (!row) return { ok: false, reason: 'invalid' };
      if (!today(at)) return { ok: false, reason: 'invalid' };
      if (counter.count >= quota) return { ok: false, reason: 'daily' };
      if (entries.some(entry => entry.id === id)) return { ok: false, reason: 'duplicate' };
    } catch { return { ok: false, reason: 'invalid' }; }
    entries.push(row);
    entries.sort((a, b) => a.at - b.at);
    entries = entries.slice(-capacity);
    counter.count++;
    let persisted = false;
    if (writable) {
      try {
        backing.setItem(key, JSON.stringify({ version: 1, entries, counter }));
        persisted = true;
      } catch { writable = false; }
    }
    return { ok: true, persisted };
  }
  return { list, post, countToday };
}
