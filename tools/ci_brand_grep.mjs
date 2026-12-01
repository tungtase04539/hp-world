// Kiểm mọi nguồn runtime, kể cả comment/tên nhóm. Không thay thế bộ lọc chat/biển hiệu.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BRAND_MAP, BRAND_WATCH } from '../js/brands.js';
import { classifySourceText } from './source_text_context.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const extra = JSON.parse(fs.readFileSync(new URL('./data/brand_denylist_extra.json', import.meta.url), 'utf8'));
// Tên loại do chính runtime sinh ra luôn hợp lệ (kể cả từ món ăn trùng một nhánh regex).
const generics = new Set(BRAND_MAP.map(([, replacement]) => replacement.trim().toUpperCase()).filter(Boolean));
const word = /[\p{L}\p{M}\p{N}]/u;
// Kiểm ranh giới tại chỉ số match, kể cả ký tự ngoài BMP. Tránh nhân hàng trăm
// lookbehind Unicode lên dòng dữ liệu mã hóa dài hàng MB; '_' vẫn là dấu tách.
const before = (text, i) => [...text.slice(Math.max(0, i - 2), i)].at(-1) || '';
const after = (text, i) => i < text.length ? String.fromCodePoint(text.codePointAt(i)) : '';
const atBoundary = (text, i) => word.test(before(text, i)) !== word.test(after(text, i));
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tokens = names => new RegExp(names.map(escape).join('|'), 'gidu');
// D5's material palette uses this ID for bamboo, not a business name. Exempt
// only the exact double-quoted ID emitted by JSON.stringify; keep bare words,
// prose, different casing and longer IDs subject to the existing brand rules.
const D5_PALETTE_ID_ALLOWLIST = new Set(['s.bamboo']);
export const brandPatterns = [
  ...BRAND_MAP.map(([re]) => {
    // Bộ lọc biển ăn phần đuôi để thay toàn biển; grep chỉ báo phần tên khớp.
    let boundaryId = 0;
    const source = re.source.replace(/\.\*$/, '').replace(/\\S\*$/, '').replace(/\\b/g, () => `(?<a5boundary${boundaryId++}>)`);
    return new RegExp(source, 'gidu');
  }),
  tokens(BRAND_WATCH), ...(extra.names.length ? [tokens(extra.names)] : []),
];
export function brandHits(text) {
  text = String(text).normalize('NFC').replaceAll('_', ' ');
  const hits = new Map();
  for (const re of brandPatterns) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      if (!m[0].trim() || generics.has(m[0].trim().toUpperCase())) continue;
      const boundaries = Object.entries(m.indices.groups || {}).filter(([k, v]) => k.startsWith('a5boundary') && v).map(([, v]) => v[0]);
      if (boundaries.some(i => !atBoundary(text, i))) continue;
      // Các pattern không có \b (watch, tên Việt, alias) cũng phải là nguyên từ.
      if (word.test(after(text, m.index)) && word.test(before(text, m.index))) continue;
      const end = m.index + m[0].length;
      if (word.test(before(text, end)) && word.test(after(text, end))) continue;
      const paletteStart = m.index - 's.'.length;
      if (paletteStart > 0 && text[paletteStart - 1] === '"' && text[end] === '"' && D5_PALETTE_ID_ALLOWLIST.has(text.slice(paletteStart, end))) continue;
      hits.set(`${m.index}:${m[0]}`, { index: m.index, text: m[0] });
    }
  }
  return [...hits.values()].sort((a, b) => a.index - b.index);
}

// ASSET1 staged context scanner; integrated into ci_brand_grep after base tests.
export const COMMON_BRANDS = Object.freeze(['shell', 'sharp', 'seven', 'canon', 'bamboo', 'citizen', 'apple', 'cola']);
const LEADING_SHORT_BRANDS = new Set(BRAND_MAP.map(([re]) => /^\^\\s\*([A-Z]{1,3})\(\?=/.exec(re.source)?.[1]).filter(Boolean));
const idChar = /[\p{L}\p{M}\p{N}_$]/u;
const exprKeywords = new Set(['return', 'throw', 'case', 'delete', 'void', 'typeof', 'new', 'in', 'of', 'yield', 'await', 'else', 'do', 'instanceof']);
const controlKeywords = new Set(['if', 'while', 'for', 'with', 'switch', 'catch']);

// Only lexical context is needed: keep regex character classes/escapes opaque,
// and recurse into template expressions instead of treating their code as text.
export function lexJavaScript(source) {
  const spans = []; let i = 0;
  const emit = (kind, start, end, literal = false) => { if (end > start) spans.push({ kind, start, end, literal }); };
  function quoted(quote) {
    const start = i++;
    while (i < source.length) {
      if (source[i] === '\\') { i += 2; continue; }
      if (source[i++] === quote) { emit('string', start, i, true); return; }
    }
    throw new Error(`Unterminated string at ${start}`);
  }
  function template() {
    let start = i++; let interpolated = false;
    while (i < source.length) {
      if (source[i] === '\\') { i += 2; continue; }
      if (source[i] === '`') { i++; emit('template', start, i, !interpolated); return; }
      if (source[i] === '$' && source[i + 1] === '{') {
        emit('template', start, i); i += 2; interpolated = true; code(true); start = i; continue;
      }
      i++;
    }
    throw new Error(`Unterminated template at ${start}`);
  }
  function regexEnd(start) {
    let inClass = false;
    for (let j = start + 1; j < source.length; j++) {
      const c = source[j];
      if (c === '\n' || c === '\r') return -1;
      if (c === '\\') { j++; continue; }
      if (c === '[') inClass = true;
      if (c === ']') inClass = false;
      if (c === '/' && !inClass) { j++; while (/[a-z]/i.test(source[j] || '') && j < source.length) j++; return j; }
    }
    return -1;
  }
  function code(expression = false) {
    let start = i, braces = 0, canRegex = true, previous = ''; const parens = [];
    const flush = () => emit('code', start, i);
    while (i < source.length) {
      const c = source[i], next = source[i + 1];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && (next === '/' || next === '*')) {
        flush(); const at = i; i += 2;
        if (next === '/') { while (i < source.length && source[i] !== '\n') i++; }
        else { const end = source.indexOf('*/', i); if (end < 0) throw new Error(`Unterminated comment at ${at}`); i = end + 2; }
        emit('comment', at, i); start = i; continue;
      }
      if (c === '"' || c === "'") { flush(); quoted(c); start = i; canRegex = false; previous = ''; continue; }
      if (c === '`') { flush(); template(); start = i; canRegex = false; previous = ''; continue; }
      if (c === '/' && canRegex) {
        const end = regexEnd(i);
        if (end >= 0) { flush(); emit('regex', i, end); i = start = end; canRegex = false; previous = ''; continue; }
      }
      if (idChar.test(c)) {
        const at = i++; while (i < source.length && idChar.test(source[i])) i++;
        previous = source.slice(at, i); canRegex = exprKeywords.has(previous); continue;
      }
      if (c === '(') { parens.push(controlKeywords.has(previous)); canRegex = true; }
      else if (c === ')') canRegex = !!parens.pop();
      else if (c === '{') { braces++; canRegex = true; }
      else if (c === '}') {
        if (expression && braces === 0) { flush(); i++; return; }
        braces--; canRegex = true;
      } else if (c === ']' || c === '.') canRegex = false;
      else if ((c === '+' || c === '-') && next === c) { i++; }
      else canRegex = true;
      previous = ''; i++;
    }
    flush(); if (expression) throw new Error('Unterminated template expression');
  }
  code(); return { spans, state: 'code' };
}

export function contextHits(source, findHits) {
  source = source.normalize('NFC');
  const { spans, state } = lexJavaScript(source), hits = [], skipped = [];
  for (const span of spans) {
    const value = source.slice(span.start, span.end);
    const literal = span.literal ? value.slice(1, -1) : value;
    if (span.literal && literal.length >= 256 && /^[A-Za-z0-9+/=]+$/.test(literal)) { skipped.push({ index: span.start, length: literal.length }); continue; }
    const commonHits = [...value.matchAll(new RegExp(COMMON_BRANDS.join('|'), 'gi'))].map(m => ({index: m.index, text: m[0]}));
    const shortHits = span.kind === 'code' || span.kind === 'regex' ? [] : [...value.matchAll(/(?<![\p{L}\p{M}\p{N}_$])[A-Z0-9]{1,3}(?![\p{L}\p{M}\p{N}_$])/gu)]
      .filter(m => LEADING_SHORT_BRANDS.has(m[0])).flatMap(m => findHits(m[0]).map(h => ({...h, index: m.index + h.index})));
    const candidates = new Map([...findHits(value), ...commonHits, ...shortHits].map(h => [h.index + ':' + h.text, h]));
    for (const hit of candidates.values()) {
      const token = hit.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      const common = COMMON_BRANDS.includes(token.toLowerCase());
      const textContext = ['string', 'template', 'comment'].includes(span.kind);
      if (token.length <= 3 && (!textContext || token !== token.toUpperCase())) continue;
      if (common) {
        if (!textContext) continue;
        const offset = hit.index + hit.text.indexOf(token), end = offset + token.length;
        if (idChar.test(value[offset - 1] || '') || idChar.test(value[end] || '')) continue;
        const titleName = span.literal && literal.trim().split(/\s+/).length <= 4 && /^[\p{Lu}][\p{L}\p{M}\p{N}]*(?: [\p{Lu}][\p{L}\p{M}\p{N}]*){0,3}$/u.test(literal);
        if (token !== token.toUpperCase() && !titleName) continue;
      }
      hits.push({ ...hit, token, index: span.start + hit.index, context: span.kind });
    }
  }
  return { hits, skipped, state };
}

const WHOLE_FILE_ALLOW = new Map([
  ['js/shared/textfilter.js', 'detection'], ['js/brand.js', 'platform'], ['js/brand_config.js', 'platform'],
  ['js/shared/inapp.js', 'platform'], ['js/shared/address_street_names.js', 'street'], ['js/mapdata.js', 'street'],
]);
export const lineHash = text => createHash('sha256').update(text.normalize('NFC')).digest('hex');
export function validateAllowlist(entries) {
  if (!Array.isArray(entries)) throw new Error('Allowlist must be an array');
  for (const e of entries) {
    if (!e || ['file', 'token', 'category', 'reason'].some(k => typeof e[k] !== 'string' || !e[k].trim())) throw new Error('Allowlist requires file, token, category and reason');
    if (!['detection', 'platform', 'street'].includes(e.category)) throw new Error('Unknown allowlist category: ' + e.category);
    if (!/^js\/(?:[\w.-]+\/)*[\w.-]+\.js$/.test(e.file) || e.file.includes('..') || /^(js\/(world|shopsigns)\.js|js\/lm\/)/.test(e.file)) throw new Error('Forbidden allowlist file: ' + e.file);
    if (e.line_sha256 !== undefined && !/^[0-9a-f]{64}$/.test(e.line_sha256)) throw new Error('Invalid line_sha256: ' + e.file);
    if (!e.line_sha256 && WHOLE_FILE_ALLOW.get(e.file) !== e.category) throw new Error('Mixed file requires line_sha256: ' + e.file);
  }
  return entries;
}
// Pure per-file scan; callers supply the same validated allowlist used by the CLI.
export function scanBrandText(rel, text, allow = [], context = {}) {
  const hits = [], allowed = [], skipped = [], seen = new Set();
  const source = text.normalize('NFC');
  const html = /\.html?$/i.test(rel);
  const classify = () => classifySourceText({path: rel, source, publicPlaces: context.publicPlaces,
    calibrationDevices: BRAND_WATCH.filter(name => name.length === 6 && name.endsWith('PHONE'))});
  let classification = html ? classify() : null;
  let scan;
  try { scan = contextHits(source, brandHits); }
  catch (error) {
    if (!html || classification.errors.length) throw new Error(`${rel}: ${error.message}`);
    // HTML prose need not be lexically valid JS. Preserve conservative raw
    // candidates and separately scan its parsed text and inline code below.
    scan = {hits: brandHits(source).map(h => ({...h, token: h.text, context: 'code'})), skipped: [], state: 'code'};
  }
  if (rel === 'js/brands.js' || rel === 'js/shopsigns.js') return { hits, allowed, skipped, seen, state: scan.state };
  classification ||= scan.hits.length ? classify() : {records: [], errors: []};
  if (html) {
    for (const r of classification.records.filter(r => r.syntax === 'html')) {
      // Quote decoded text with an offset map; entities retain the enclosing
      // source span, while JS quote escapes must not move the reported line.
      let quoted = '"'; const offsets = [0]; let offset = 0;
      for (const char of r.text) {
        const escaped = JSON.stringify(char).slice(1, -1);
        quoted += escaped; offsets.push(...Array(escaped.length).fill(offset)); offset += char.length;
      }
      quoted += '"';
      const candidates = contextHits(quoted, brandHits).hits;
      const original = source.slice(r.start, r.end);
      for (const h of candidates) scan.hits.push({...h, index: r.start + (original === r.text ? offsets[h.index] : 0), context: 'html-text'});
    }
    for (const script of classification.scripts || []) {
      const candidates = contextHits(script.text, brandHits);
      scan.hits.push(...candidates.hits.map(h => ({...h, index: script.start + h.index})));
    }
  }
  const lines = source.split(/\r?\n/), starts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
  const lineAt = index => { let lo = 0, hi = starts.length; while (lo + 1 < hi) { const m = (lo + hi) >> 1; if (starts[m] <= index) lo = m; else hi = m; } return lo + 1; };
  skipped.push(...scan.skipped.map(s => ({ file: rel, line: lineAt(s.index), length: s.length })));
  const perLine = new Map();
  for (const h of scan.hits) {
    const line = lineAt(h.index), text = lines[line - 1];
    const exemptions = allow.filter(e => e.file === rel && e.token.toLowerCase() === h.token.toLowerCase() && (!e.line_sha256 || e.line_sha256 === lineHash(text)));
    if (exemptions.length) { for (const e of exemptions) seen.add(e); allowed.push({ file: rel, line, token: h.token }); continue; }
    // Preserve lexical candidates and exact-line exceptions. Only proven
    // non-commercial source spans may remove a candidate; visible UI cannot.
    const evidence = classification.errors.length ? null : classification.records.find(r => (r.nonCommercial || r.publicPlace) && h.index >= r.start && h.index + h.text.length <= r.end);
    if (evidence) { skipped.push({file: rel, line, length: h.text.length, context: evidence.context, reason: evidence.reason, start: h.index, end: h.index + h.text.length}); continue; }
    if (!perLine.has(line)) perLine.set(line, { file: rel, line, text, matches: [] });
    const hit = perLine.get(line); if (!hit.matches.includes(h.token)) hit.matches.push(h.token);
  }
  hits.push(...perLine.values());
  return { hits, allowed, skipped, seen, state: scan.state };
}
export function scanBrands(scanRoot = root, options = {}) {
  const baseline = options.baseline ?? JSON.parse(fs.readFileSync(new URL('./data/brand_grep_baseline.json', import.meta.url), 'utf8'));
  if (baseline.version !== 1 || !Array.isArray(baseline.hits) || baseline.hits.length) throw new Error('Retired baseline must contain zero entries');
  const allow = validateAllowlist(options.allowlist ?? JSON.parse(fs.readFileSync(new URL('./data/brand_grep_allow.json', import.meta.url), 'utf8')));
  const hits = [], allowed = [], skipped = [], seen = new Set(), files = [];
  const dir = path.join(scanRoot, 'js');
  for (const file of fs.readdirSync(dir, { recursive: true }).filter(f => f.endsWith('.js')).sort()) {
    const rel = 'js/' + file.split(path.sep).join('/');
    const scan = scanBrandText(rel, fs.readFileSync(path.join(dir, file), 'utf8'), allow);
    files.push({ file: rel, state: scan.state });
    hits.push(...scan.hits); allowed.push(...scan.allowed); skipped.push(...scan.skipped);
    for (const entry of scan.seen) seen.add(entry);
  }
  return { hits, waiting: [], allowed, skipped, files, commonWords: COMMON_BRANDS,
    stale: allow.filter(e => fs.existsSync(path.join(scanRoot, e.file)) && !seen.has(e)),
    sources: { map: BRAND_MAP.length, watch: BRAND_WATCH.length, extra: extra.names.length } };
}
// JSON keys do not enter the visible-text inventory. Every string value does;
// pointers use RFC 6901 escaping and array indices, with no content exceptions.
export function scanContentJson(rel, text) {
  const hits = [], pending = [{value: JSON.parse(text), pointer: ''}];
  while (pending.length) {
    const {value, pointer} = pending.pop();
    if (typeof value === 'string') for (const hit of brandHits(value.normalize('NFC'))) hits.push({file: rel, pointer, token: hit.text});
    else if (value && typeof value === 'object') {
      const entries = Object.entries(value);
      for (let i = entries.length - 1; i >= 0; i--) {
        const [key, child] = entries[i];
        pending.push({value: child, pointer: pointer + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1')});
      }
    }
  }
  return {hits};
}

// Source is lexed, never executed. In addition to audited aliases, retain
// literal paths in direct mint calls even when their source proof is refused.
export function uiContentFiles(scanRoot = root) {
  const found = new Set(), valid = /^content\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.json$/;
  for (const dir of ['content/nq', 'content/schools']) {
    const absolute = path.join(scanRoot, dir);
    if (fs.existsSync(absolute)) for (const file of fs.readdirSync(absolute, {recursive: true})) {
      const rel = dir + '/' + file.split(path.sep).join('/');
      if (rel.endsWith('.json') && fs.statSync(path.join(scanRoot, rel)).isFile()) found.add(rel);
    }
  }
  const js = path.join(scanRoot, 'js');
  if (!fs.existsSync(js)) return [...found].sort();
  for (const file of fs.readdirSync(js, {recursive: true}).filter(f => /\.[cm]?js$/.test(f)).sort()) {
    const rel = 'js/' + file.split(path.sep).join('/'), source = fs.readFileSync(path.join(js, file), 'utf8');
    if (!/\b(?:contentTable|loadContentTable)\b/.test(source)) continue;
    const classification = classifySourceText({path: rel, source});
    for (const ref of classification.uiText.contentRefs) if (valid.test(ref.path || '')) found.add(ref.path);
    const literals = new Map(classification.records.map(r => [r.start, r.text]));
    const tokens = [];
    for (const span of lexJavaScript(source).spans) {
      if (span.kind === 'code') for (const m of source.slice(span.start, span.end).matchAll(/[$\p{L}_][$\p{L}\p{N}_]*|[^\s]/gu)) tokens.push({text: m[0]});
      else if (span.kind === 'string') tokens.push({literal: true, value: literals.get(span.start)
        ?? classifySourceText({source: source.slice(span.start, span.end)}).records[0]?.text});
      else if (span.kind !== 'comment') tokens.push({opaque: true});
    }
    const names = new Map(['contentTable', 'loadContentTable'].map(name => [name, name]));
    for (let i = 0; i < tokens.length; i++) if (names.has(tokens[i].text) && tokens[i + 1]?.text === 'as' && tokens[i + 2]?.text) names.set(tokens[i + 2].text, names.get(tokens[i].text));
    for (let i = 0; i < tokens.length; i++) {
      const name = names.get(tokens[i].text);
      if (!name || tokens[i + 1]?.text !== '(') continue;
      const args = [[]]; let depth = 0;
      for (let j = i + 2; j < tokens.length; j++) {
        const t = tokens[j];
        if (t.text === ')' && depth === 0) break;
        if (t.text === ',' && depth === 0) { args.push([]); continue; }
        if (['(', '[', '{'].includes(t.text)) depth++;
        if ([')', ']', '}'].includes(t.text)) depth--;
        args.at(-1).push(t);
      }
      const arg = args[name === 'contentTable' ? 1 : 0];
      if (arg?.length === 1 && arg[0].literal && valid.test(arg[0].value || '')) found.add(arg[0].value);
    }
  }
  return [...found].sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const option = key => { const at = process.argv.indexOf(key); if (at < 0) return undefined; if (!process.argv[at + 1]) throw new Error('Missing ' + key); return process.argv[at + 1]; };
    const allow = option('--allow'), baselineFile = option('--baseline');
    const result = scanBrands(path.resolve(option('--root') || root), {
      ...(allow ? { allowlist: JSON.parse(fs.readFileSync(allow, 'utf8')) } : {}),
      ...(baselineFile ? { baseline: JSON.parse(fs.readFileSync(baselineFile, 'utf8')) } : {}),
    });
    if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
    else {
      for (const h of result.hits) console.error(`${h.file}:${h.line}: ${h.matches.join(' | ')}`);
      for (const e of result.stale) console.error(`${e.file}: stale allowlist entry ${e.token} (${e.line_sha256 || 'whole file'})`);
      console.log(`brand-grep: ${result.hits.length} hits, ${result.allowed.length} allowed, ${result.stale.length} stale; common words: ${COMMON_BRANDS.join(', ')}`);
      for (const s of result.skipped) console.log(`encoded literal: ${s.file}:${s.line} (${s.length} chars)`);
    }
    const contentFiles = uiContentFiles(path.resolve(option('--root') || root));
    const contentHits = contentFiles.flatMap(file => scanContentJson(file, fs.readFileSync(path.join(path.resolve(option('--root') || root), file), 'utf8')).hits);
    for (const hit of contentHits) console.error(`${hit.file}#${hit.pointer}: ${hit.token}`);
    if (!process.argv.includes('--json')) console.log(`brand-grep content: ${contentHits.length} hits in ${contentFiles.length} files`);
    process.exitCode = result.hits.length || result.stale.length || contentHits.length ? 1 : 0;
  } catch (error) { console.error('brand-grep: ' + error.message); process.exitCode = 1; }
}
