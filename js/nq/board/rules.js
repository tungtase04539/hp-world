import { CHAT } from '../../shared/constants.js';
import { filterChat } from '../../shared/textfilter.js';
import { isBrand, brandWatchHit } from '../../brands.js';

export const BOARD_MAX_CHARS = CHAT.MAX_CHARS;
const TOKEN = 'NQSCHOOL';
const schoolReasons = new Set(['school', 'flag']);
const fold = value => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/[\u0110\u0111]/gu, 'd').toLowerCase();
const escapeRE = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const language = lang => lang === 'en' ? 'en' : 'vi';

export function composeTemplate(templates, { o, t, w } = {}, lang = 'vi') {
  const key = language(lang);
  const parts = {
    opener: templates?.openers?.find(row => row.id === o)?.[key],
    target: templates?.targets?.find(row => row.id === t)?.[key],
    wish: templates?.wishes?.find(row => row.id === w)?.[key],
  };
  const pattern = templates?.pattern?.[key];
  if (typeof pattern !== 'string' || Object.values(parts).some(value => typeof value !== 'string')) return null;
  return pattern.replace(/\{(opener|target|wish)\}/g, (_, part) => parts[part]).normalize('NFC');
}

export function listCombos(templates) {
  const result = [];
  for (const o of templates?.openers ?? []) {
    for (const t of templates?.targets ?? []) {
      for (const w of templates?.wishes ?? []) result.push({ o: o.id, t: t.id, w: w.id });
    }
  }
  return result;
}

// Folding keeps a UTF-16 offset map so restoration preserves the user's spelling.
function tokenise(text, schoolNames) {
  const rows = Array.isArray(schoolNames) ? schoolNames : [schoolNames];
  const names = rows.flatMap(row => typeof row === 'string' ? [row] : [row?.vi, row?.en]).flat();
  const variants = [...new Set(names.filter(name => typeof name === 'string' && name.trim()).map(name => fold(name.trim())))];
  variants.sort((a, b) => b.length - a.length);
  if (!variants.length) return { text, spellings: [] };
  let folded = '', offset = 0;
  const starts = [], ends = [];
  for (const char of text) {
    const part = fold(char);
    for (let i = 0; i < part.length; i++) { starts.push(offset); ends.push(offset + char.length); }
    folded += part;
    offset += char.length;
  }
  const choices = variants.map(name => escapeRE(name).replace(/\s+/g, '\\s+')).join('|');
  const pattern = new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])(?:' + choices + ')(?![\\p{L}\\p{M}\\p{N}_])', 'gu');
  let result = '', cursor = 0;
  const spellings = [];
  for (const match of folded.matchAll(pattern)) {
    const start = starts[match.index], end = ends[match.index + match[0].length - 1];
    result += text.slice(cursor, start) + TOKEN;
    spellings.push(text.slice(start, end));
    cursor = end;
  }
  return { text: result + text.slice(cursor), spellings };
}

function hasBrand(text) {
  const words = text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const candidates = [text, ...words];
  for (let i = 0; i + 1 < words.length; i++) candidates.push(words[i] + ' ' + words[i + 1]);
  return candidates.some(value => isBrand(value) || brandWatchHit(value));
}

export function checkBoardText(text, { freeSay, schoolNames = [], filter = filterChat } = {}) {
  if (freeSay !== true) return { ok: false, reasons: ['no_free_say'] };
  let value;
  try { value = String(text ?? '').normalize('NFC'); }
  catch { return { ok: false, text: '', reasons: ['invalid'] }; }
  const refuse = reasons => ({ ok: false, text: value, reasons });
  if ([...value].length > BOARD_MAX_CHARS) return refuse(['too_long']);
  if (/NQSCHOOL/i.test(value)) return refuse(['token']);
  const tokenised = tokenise(value, schoolNames);
  let safe, original;
  try {
    safe = filter(tokenised.text);
    original = filter(value);
  } catch { return refuse(['filter']); }
  const valid = result => result && typeof result.text === 'string' && Array.isArray(result.reasons) && typeof result.action === 'string';
  if (!valid(safe) || !valid(original)) return refuse(['filter']);
  const originalAllowed = original.action === 'pass' || (tokenised.spellings.length > 0
    && original.reasons.length > 0 && original.reasons.every(reason => schoolReasons.has(reason)));
  const reasons = [];
  if (safe.action !== 'pass') reasons.push(...safe.reasons.length ? safe.reasons : [safe.action]);
  if (!originalAllowed) reasons.push(...original.reasons.length ? original.reasons : [original.action]);
  if (hasBrand(value)) reasons.push('brand');
  if (reasons.length) return refuse([...new Set(reasons)]);
  let index = 0;
  const out = safe.text.replace(/NQSCHOOL/gi, () => tokenised.spellings[index++] ?? TOKEN);
  if (index !== tokenised.spellings.length || /NQSCHOOL/i.test(out)) return refuse(['token']);
  if (hasBrand(out)) return refuse(['brand']);
  if ([...out].length > BOARD_MAX_CHARS) return refuse(['too_long']);
  return { ok: true, text: out.normalize('NFC'), reasons: [] };
}

export function latestLines({ entries = [], seed = [], templates, n = 4, lang = 'vi' } = {}) {
  const limit = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 4;
  if (!limit) return [];
  const key = language(lang), result = [];
  const ordered = entries.slice().sort((a, b) => (b?.at ?? 0) - (a?.at ?? 0));
  for (const row of [...ordered, ...seed]) {
    const text = row?.kind === 'tpl' ? composeTemplate(templates, row.tpl, key)
      : typeof row?.text === 'string' ? row.text : row?.text?.[key];
    if (typeof text !== 'string' || !text.trim()) continue;
    result.push(text.normalize('NFC'));
    if (result.length === limit) break;
  }
  return result;
}
