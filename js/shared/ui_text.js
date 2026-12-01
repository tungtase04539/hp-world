const MINT = Symbol();
const PATH = /^content\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.json$/;
const registered = new WeakSet();
const tables = new WeakMap();
const loads = new Map();
let hasText;
let readText;
let segmenter;

class UiText {
  #s;

  constructor(s, token) {
    if (token !== MINT) throw TypeError('ui_text_mint');
    this.#s = s;
    Object.freeze(this);
  }

  toString() { throw TypeError('ui_text_coerce'); }
  valueOf() { throw TypeError('ui_text_coerce'); }
  [Symbol.toPrimitive]() { throw TypeError('ui_text_coerce'); }

  static {
    hasText = t => typeof t === 'object' && t !== null && #s in t;
    readText = t => t.#s;
  }
}

function textOf(t) {
  if (!hasText(t)) throw TypeError('ui_text_untagged');
  return readText(t);
}

function mint(s) {
  return new UiText(s.normalize('NFC'), MINT);
}

function checkPath(path) {
  if (typeof path !== 'string' || !PATH.test(path)) throw TypeError('ui_text_path');
}

function plainNode(value) {
  if (Array.isArray(value)) return true;
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function freezeNode(node, seen) {
  if (node === null || typeof node !== 'object' || seen.has(node)) return;
  if (!plainNode(node)) throw TypeError('ui_text_table');
  seen.add(node);
  for (const value of Object.values(node)) freezeNode(value, seen);
  Object.freeze(node);
  registered.add(node);
}

export function contentTable(json, path) {
  checkPath(path);
  const cached = tables.get(json);
  if (cached) {
    if (cached.path !== path) throw TypeError('ui_text_path');
    return cached.table;
  }
  if (!plainNode(json)) throw TypeError('ui_text_table');
  let table;
  try {
    table = structuredClone(json);
    freezeNode(table, new WeakSet());
  } catch {
    throw TypeError('ui_text_table');
  }
  tables.set(json, { path, table });
  return table;
}

export async function loadContentTable(path) {
  checkPath(path);
  if (!loads.has(path)) {
    const pending = (async () => {
      const r = await fetch(new URL('../../' + path, import.meta.url));
      if (!r.ok) throw TypeError('ui_text_fetch');
      return contentTable(await r.json(), path);
    })();
    loads.set(path, pending);
  }
  return loads.get(path);
}

export function contentText(table, key, lang = 'vi') {
  if (!registered.has(table)) throw TypeError('ui_text_unregistered');
  if (lang !== 'vi' && lang !== 'en') throw TypeError('ui_text_lang');
  const parts = typeof key === 'string' ? key.split('.') : key;
  if (!Array.isArray(parts) || parts.length === 0) throw TypeError('ui_text_key');
  let leaf = table;
  for (const part of parts) {
    if (!(typeof part === 'string' && part.length > 0) && !Number.isInteger(part)) {
      throw TypeError('ui_text_key');
    }
    if (leaf === null || typeof leaf !== 'object' || !Object.hasOwn(leaf, part)) {
      throw TypeError('ui_text_key');
    }
    leaf = leaf[part];
  }
  if (plainNode(leaf) && !Array.isArray(leaf)) {
    const vi = Object.hasOwn(leaf, 'vi') ? leaf.vi : undefined;
    const en = Object.hasOwn(leaf, 'en') ? leaf.en : undefined;
    if (typeof vi !== 'string' || (en !== undefined && typeof en !== 'string')) {
      throw TypeError('ui_text_key');
    }
    leaf = lang === 'en' && en?.trim() ? en : vi;
  }
  if (typeof leaf !== 'string') throw TypeError('ui_text_key');
  if (!leaf.trim()) throw TypeError('ui_text_empty');
  return mint(leaf);
}

export function userText(verdict) {
  try {
    if (verdict?.ok !== true || typeof verdict.text !== 'string') return null;
    const s = verdict.text.normalize('NFC');
    if (!s.trim() || [...s].length > 500) return null;
    return mint(s);
  } catch {
    return null;
  }
}

function letterless(s, limit) {
  return typeof s === 'string' && !/\p{L}/u.test(s) && [...s].length <= limit;
}

function formatValue(t) {
  if (isUiText(t)) return textOf(t);
  if (typeof t === 'number' && Number.isFinite(t)) return String(t);
  if (letterless(t, 32)) return t;
  throw TypeError('ui_text_format');
}

export function uiFormat(t, vars) {
  const s = textOf(t);
  if (!plainNode(vars) || Array.isArray(vars)) throw TypeError('ui_text_format');
  const pattern = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;
  const names = new Set(Array.from(s.matchAll(pattern), match => match[1]));
  if (/[{}]/.test(s.replace(pattern, ''))) throw TypeError('ui_text_format');
  const keys = Reflect.ownKeys(vars);
  if (keys.length !== names.size || keys.some(key => !names.has(key))) {
    throw TypeError('ui_text_format');
  }
  const values = new Map();
  for (const name of names) {
    if (!Object.hasOwn(vars, name)) throw TypeError('ui_text_format');
    values.set(name, formatValue(vars[name]));
  }
  return mint(s.replace(pattern, (match, name) => values.get(name)));
}

export function uiUpper(t, locale = 'vi') {
  const s = textOf(t);
  try {
    return mint(s.toLocaleUpperCase(locale));
  } catch {
    throw TypeError('ui_text_lang');
  }
}

function splitsPair(s, index) {
  const before = s.charCodeAt(index - 1), after = s.charCodeAt(index);
  return before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff;
}

export function uiSlice(t, a, b) {
  const s = textOf(t);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a > b || b > s.length
    || splitsPair(s, a) || splitsPair(s, b)) throw TypeError('ui_text_slice');
  if (a === b) throw TypeError('ui_text_empty');
  return mint(s.slice(a, b));
}

export function uiJoin(parts, sep = '') {
  if (!Array.isArray(parts) || parts.length === 0 || !letterless(sep, 8)) {
    throw TypeError('ui_text_join');
  }
  return mint(Array.from(parts, t => textOf(t)).join(sep));
}

export function uiWrap(t, maxW, measure, { maxLines = Infinity } = {}) {
  const s = textOf(t);
  if (!(maxW === Infinity || (Number.isFinite(maxW) && maxW >= 0)) || typeof measure !== 'function'
    || !(maxLines === Infinity || (Number.isInteger(maxLines) && maxLines >= 0))) {
    throw TypeError('ui_text_wrap');
  }
  segmenter ??= new Intl.Segmenter('vi', { granularity: 'grapheme' });
  const clusters = Array.from(segmenter.segment(s), item => item.segment);
  // A standalone combining cluster cannot start a lossless bounded line.
  if (clusters.some(cluster => /^[\u0300-\u036f]/.test(cluster))) throw TypeError('ui_text_wrap');
  const lines = [];
  let start = 0;
  while (start < clusters.length && lines.length < maxLines) {
    let end = start, lastSpace = start, line = '';
    while (end < clusters.length) {
      const candidate = line + clusters[end];
      const width = measure(candidate.trimEnd());
      if (!Number.isFinite(width) || width < 0) throw TypeError('ui_text_wrap');
      if (width > maxW) {
        if (end === start) end++;
        else if (lastSpace > start) end = lastSpace;
        break;
      }
      line = candidate;
      end++;
      if (line.endsWith(' ')) lastSpace = end;
    }
    lines.push(mint(clusters.slice(start, end).join('')));
    start = end;
  }
  return Object.freeze(lines);
}

export function isUiText(v) {
  return hasText(v);
}

export function uiPlain(t) {
  return textOf(t);
}

export function drawUiText(ctx, t, x, y, maxW, { stroke = false } = {}) {
  textOf(t);
  if (stroke) {
    if (Number.isFinite(maxW)) ctx.strokeText(textOf(t), x, y, maxW);
    else ctx.strokeText(textOf(t), x, y);
  } else {
    if (Number.isFinite(maxW)) ctx.fillText(textOf(t), x, y, maxW);
    else ctx.fillText(textOf(t), x, y);
  }
}

export function setUiText(el, t) {
  el.textContent = textOf(t);
}

export const UI_TEXT_MODERATORS = Object.freeze(['js/nq/board/rules.js#checkBoardText', 'js/shared/board_text.js#checkBoardText']);
