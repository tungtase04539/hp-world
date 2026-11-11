#!/usr/bin/env node
// NX131: data-only Vietnamese literal inventory. Scanned modules are source
// strings: never evaluated, dynamically imported, or passed to a VM.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lexJavaScript } from './ci_brand_grep.mjs';
import { dictionaries } from '../js/i18n.js';

const sha256 = value => createHash('sha256').update(value).digest('hex');
const shippedSource = fs.readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8');
const shippedSHA = sha256(shippedSource);
const opens = new Map([['(', ')'], ['[', ']'], ['{', '}'], ['<template>', '</template>'], ['${', '}$']]);
const mark = token => token?.type === 'template' ? '<template>' : token?.type === 'punct' ? token.value : undefined;
const isOpen = token => opens.has(mark(token));
const normalPath = file => path.posix.normalize(file.replaceAll('\\', '/').replace(/^\.\//, ''));
const vietnamese = /[ăâđêôơưĂÂĐÊÔƠƯ\u0300\u0301\u0303\u0309\u0323]|[\u1ea0-\u1ef9]|[àáãèéìíòóõùúýÀÁÃÈÉÌÍÒÓÕÙÚÝ]/u;

export const policy = Object.freeze({
  detection: 'Vietnamese-specific letters/tones after NFC; not all non-ASCII. Invalid translation calls/pairs also report ASCII.',
  technical: [
    'Comments and regex bodies are opaque lexical spans.',
    'Module specifiers, noncomputed object keys, and static property selectors are syntax, not UI text.',
    'Whole ASCII identifiers/keys, numbers, CSS colors/selectors, MIME types, URLs and asset paths are technical outside translation arguments.',
    'No prose, HTML text, or Vietnamese-bearing identifier/path receives a technical exemption.',
  ],
  pairing: 'Only resolved immutable translator bindings or literal vi/en object leaves with nonblank partners and identical placeholder multisets.',
  limitations: 'A bounded static analysis, not a translation-quality check. Unsupported translator/catalogue paths with literal arguments remain findings. Dynamic template expressions are scanned independently.',
});

function decode(raw) {
  let value = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c !== '\\') { value += c; continue; }
    const e = raw[++i];
    if (e === '\n' || e === '\u2028' || e === '\u2029') continue;
    if (e === '\r') { if (raw[i + 1] === '\n') i++; continue; }
    if (/[0-7]/.test(e || '') && /[0-7]/.test(raw[i + 1] || '')) {
      let digits = e; const limit = e <= '3' ? 3 : 2;
      while (digits.length < limit && /[0-7]/.test(raw[i + 1] || '')) digits += raw[++i];
      value += String.fromCharCode(parseInt(digits, 8)); continue;
    }
    const simple = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' };
    if (Object.hasOwn(simple, e)) { value += simple[e]; continue; }
    if (e === 'u' || e === 'x') {
      const braced = e === 'u' && raw[i + 1] === '{';
      const end = braced ? raw.indexOf('}', i + 2) : i + (e === 'x' ? 2 : 4) + 1;
      const digits = raw.slice(i + (braced ? 2 : 1), end);
      if (!/^[\da-f]+$/i.test(digits) || (braced ? end < 0 : digits.length !== (e === 'x' ? 2 : 4)) || parseInt(digits, 16) > 0x10ffff) throw Error('Invalid Unicode escape');
      value += String.fromCodePoint(parseInt(digits, 16)); i = braced ? end : end - 1; continue;
    }
    if (e === undefined) throw Error('Incomplete escape');
    value += e;
  }
  return value.normalize('NFC');
}

// Use the existing read-only lexer for comment/regex boundaries, then add
// tokens and template-expression delimiters for bounded structural analysis.
function tokenize(source) {
  let spans;
  try { spans = new Map(lexJavaScript(source).spans.map(span => [span.start, span])); }
  catch { spans = new Map(); } // Local checks below still reject incomplete text.
  const ts = []; let at = source.startsWith('#!') ? source.indexOf('\n') < 0 ? source.length : source.indexOf('\n') : 0;
  const push = (type, value, start, end = at) => { const token = { type, value, start, end }; ts.push(token); return token; };
  function template() {
    const start = at++, token = push('template', '', start), chunks = [], expressions = [], display = [];
    let chunk = at;
    while (at < source.length) {
      if (source[at] === '\\') { at += 2; continue; }
      if (source[at] === '`') {
        chunks.push(decode(source.slice(chunk, at).replace(/\r\n?/g, '\n'))); at++;
        token.end = at; token.chunks = chunks; token.expressions = expressions;
        token.value = chunks.map((part, i) => part + (i < expressions.length ? '${' + display[i] + '}' : '')).join('');
        push('punct', '</template>', at - 1); return;
      }
      if (source[at] === '$' && source[at + 1] === '{') {
        chunks.push(decode(source.slice(chunk, at).replace(/\r\n?/g, '\n'))); const open = ts.length;
        push('punct', '${', at); at += 2; code(true);
        expressions.push(JSON.stringify(ts.slice(open + 1).map(t => [t.type, t.value])));
        display.push(ts.slice(open + 1).map(t => t.type === 'string' ? JSON.stringify(t.value) : t.value).join(' '));
        push('punct', '}$', at); at++; chunk = at; continue;
      }
      at++;
    }
    throw Error(`Unterminated template at ${start}`);
  }
  function code(expression = false) {
    let braces = 0; const braceKinds = [], parenKinds = [];
    while (at < source.length) {
      const start = at, c = source[at], span = spans.get(at);
      if (expression && c === '}' && braces === 0) return;
      if (/\s/u.test(c)) { at++; continue; }
      if (source.startsWith('//', at)) { const end = source.indexOf('\n', at + 2); at = end < 0 ? source.length : end; continue; }
      if (source.startsWith('/*', at)) { const end = source.indexOf('*/', at + 2); if (end < 0) throw Error(`Unterminated comment at ${at}`); at = end + 2; continue; }
      const previous = ts.at(-1);
      const canRegex = !previous || (previous.type === 'id' ? ['return', 'throw', 'case', 'delete', 'void', 'typeof', 'new', 'in', 'of', 'yield', 'await', 'else', 'do', 'instanceof'].includes(previous.value)
        : mark(previous) === ')' ? previous.closesControl : mark(previous) === '}' ? !previous.closesObject
          : !['string', 'number', 'regex'].includes(previous.type) && ![']', '</template>', '++', '--', '.', '?.'].includes(mark(previous)));
      if (c === '/' && canRegex) {
        // A closing object is an expression: {} / 'text' / 2 is division.
        // The shared lexer intentionally needs less context than this scanner.
        let end = span?.kind === 'regex' ? span.end : -1;
        if (end < 0) {
          let inClass = false;
          for (let j = at + 1; j < source.length; j++) {
            if (['\n', '\r'].includes(source[j])) break;
            if (source[j] === '\\') { j++; continue; }
            if (source[j] === '[') inClass = true;
            if (source[j] === ']') inClass = false;
            if (source[j] === '/' && !inClass) { end = j + 1; while (end < source.length && /[a-z]/i.test(source[end])) end++; break; }
          }
        }
        if (end > at) { at = end; push('regex', '/regexp/', start); continue; }
      }
      if (c === '"' || c === "'") {
        at++; let closed = false;
        while (at < source.length) {
          const char = source[at++];
          if (char === '\\') { if (source[at] === '\r' && source[at + 1] === '\n') at++; at++; continue; }
          if (char === c) { closed = true; break; }
          if (char === '\n' || char === '\r') break;
        }
        if (!closed) throw Error(`Unterminated string at ${start}`);
        push('string', decode(source.slice(start + 1, at - 1)), start); continue;
      }
      if (c === '`') { template(); continue; }
      if (/[\p{L}_$]/u.test(c)) {
        at++; while (at < source.length && /[\p{L}\p{N}\p{M}_$]/u.test(source[at])) at++;
        push('id', source.slice(start, at), start); continue;
      }
      if (/\d/.test(c)) {
        at++; while (at < source.length && /[\w.]/.test(source[at])) at++;
        push('number', source.slice(start, at), start); continue;
      }
      if (c === '{') { braces++; braceKinds.push(['=', '(', '[', ',', ':', '?', '${'].includes(mark(previous)) || previous?.value === 'return'); }
      const closesObject = c === '}' ? braceKinds.pop() : undefined;
      if (c === '}') braces--;
      if (c === '(') parenKinds.push(previous?.type === 'id' && ['if', 'for', 'while', 'with', 'switch', 'catch'].includes(previous.value));
      const closesControl = c === ')' ? parenKinds.pop() : undefined;
      const op = ['===', '!==', '...', '&&=', '||=', '??=', '=>', '?.', '??', '&&', '||', '==', '!=', '++', '--', '+=', '-=', '*=', '/=', '**', '<=', '>='].find(v => source.startsWith(v, at)) || c;
      at += op.length; const token = push('punct', op, start);
      if (c === '}') token.closesObject = closesObject;
      if (c === ')') token.closesControl = closesControl;
    }
    if (expression) throw Error('Unterminated template expression');
  }
  code(); return ts;
}

const signature = ts => JSON.stringify(ts.map(({ type, value }) => [type, value]));
// Reviewed token signatures at dispatch ad37da55. Deriving the accepted
// signatures from current function objects would let a later fake t certify
// itself. These pins ignore comments/line shifts but reject semantic changes.
const reviewedFunctionHashes = new Set([
  '2d49f7de76d6cea8d7c7c488eef50c09f2c9110e72bb76bd103cb0ed4d0d32ef',
  '6586a73cc6be899d0911f4a58f3f577414d70a9944a31e9fe79ff29d3327c9bf',
]);
const reviewedTxHash = '8c5f80c5cfce5c532c8ba1ad74a5295f530e4e1a5d241ea865cee2b94a41070c';
// Fixed read-only catalogue exports are trusted only when the supplied source
// agrees with the shipped module and every supplied dependency. No scanned
// module is imported, including one masquerading as js/i18n.js.
const shippedSources = new Map([['js/i18n.js', shippedSource]]);
for (const [file, source] of shippedSources) {
  const ts = tokenize(source);
  for (let i = 0; i < ts.length; i++) {
    if (ts[i].type !== 'id' || ts[i].value !== 'import' || ['(', '.'].includes(mark(ts[i + 1]))) continue;
    let j = i + 1; while (j < ts.length && ts[j].type !== 'string' && mark(ts[j]) !== ';') j++;
    if (ts[j]?.type !== 'string' || !ts[j].value.startsWith('.')) continue;
    const next = normalPath(path.posix.join(path.posix.dirname(file), ts[j].value));
    if (!/^(?:js|content)\//.test(next)) throw Error('Trusted catalogue dependency outside js/content');
    if (!shippedSources.has(next)) shippedSources.set(next, fs.readFileSync(new URL('../' + next, import.meta.url), 'utf8'));
  }
}
const shippedHashes = new Map([...shippedSources].map(([file, source]) => [file, sha256(source)]));
const trustedCache = new WeakMap();
function trustedInputs(modules) {
  if (trustedCache.has(modules)) return trustedCache.get(modules);
  const valid = [...shippedHashes].every(([file, hash]) => !Object.hasOwn(modules, file) || (typeof modules[file] === 'string' && sha256(modules[file]) === hash));
  if (Object.isFrozen(modules)) trustedCache.set(modules, valid);
  return valid;
}

function analyse(source, file) {
  const ts = tokenize(source), pairs = new Map(), stack = [];
  const scopes = [{ start: -1, end: ts.length, bindings: new Map(), fn: true }];
  for (let i = 0; i < ts.length; i++) {
    const m = mark(ts[i]);
    if (opens.has(m)) stack.push(i);
    else if ([...opens.values()].includes(m)) {
      const a = stack.pop();
      if (a === undefined || opens.get(mark(ts[a])) !== m) throw Error(`Unbalanced delimiter at ${ts[i].start}`);
      pairs.set(a, i); pairs.set(i, a);
      if (mark(ts[a]) === '{') scopes.push({ start: a, end: i, bindings: new Map() });
    }
  }
  if (stack.length) throw Error('Unbalanced delimiter');
  let scopeAt;
  const indexScopes = () => {
    scopeAt = new Array(ts.length + 1);
    for (const scope of [...scopes].sort((a, b) => (b.end - b.start) - (a.end - a.start))) {
      scope.parent = scopeAt[Math.max(0, scope.start)];
      for (let i = Math.max(0, scope.start); i <= Math.min(ts.length, scope.end); i++) scopeAt[i] = scope;
    }
  };
  indexScopes();
  const containing = i => {
    const result = [];
    for (let scope = scopeAt[i]; scope; scope = scope.parent) result.push(scope);
    return result;
  };
  const split = (a, b, separator = ',') => {
    const rows = []; let begin = a;
    for (let i = a; i < b; i++) {
      if (mark(ts[i]) === separator) { rows.push([begin, i]); begin = i + 1; }
      else if (isOpen(ts[i])) i = pairs.get(i);
    }
    if (begin < b) rows.push([begin, b]); return rows;
  };
  const expressionEnd = a => {
    let i = a;
    for (; i < ts.length; i++) {
      if ([',', ';', ')', ']', '}', '}$', '</template>'].includes(mark(ts[i]))) break;
      if (isOpen(ts[i])) i = pairs.get(i);
    }
    return i;
  };
  const bind = (scope, name, data) => {
    if (!name) return;
    const binding = { model: null, name, scope, ...data };
    // Duplicate declarations are ambiguous, even in permissive script input.
    if (scope.bindings.has(name)) binding.ambiguous = true;
    scope.bindings.set(name, binding); return binding;
  };
  const parameters = (scope, a, b) => {
    const names = [];
    for (const [x, y] of split(a, b)) {
      names.push(y === x + 1 && ts[x]?.type === 'id' ? ts[x].value : null);
      for (let i = x; i < y; i++) if (ts[i].type === 'id' && ts[i + 1]?.value !== ':' && ts[i - 1]?.value !== '.') bind(scope, ts[i].value, { kind: 'parameter' });
    }
    return names;
  };
  const functions = new Map();
  for (let i = 0; i < ts.length; i++) {
    if (ts[i].type === 'id' && ['function', 'catch'].includes(ts[i].value)) {
      let a = i + 1; while (a < i + 5 && ts[a] && mark(ts[a]) !== '(') a++;
      const b = pairs.get(a), scope = scopes.find(s => s.start === b + 1);
      if (!scope) continue;
      scope.fn = true; const params = parameters(scope, a + 1, b);
      if (ts[i].value === 'function') {
        const fn = { init: i, end: scope.end + 1, params, body: [b + 2, scope.end], functionScope: scope };
        functions.set(i, fn);
        if (ts[i + 1]?.type === 'id') {
          const before = ts[i - (ts[i - 1]?.value === 'async' ? 2 : 1)];
          const declaration = !before || [';', '{', '}', 'export', 'default'].includes(before.value);
          bind(declaration ? containing(i)[0] : scope, ts[i + 1].value, { kind: 'function', ...fn });
        }
      }
    }
    if (mark(ts[i]) === '=>') {
      const a = mark(ts[i - 1]) === ')' ? pairs.get(i - 1) + 1 : i - 1;
      const b = mark(ts[i - 1]) === ')' ? i - 1 : i;
      const block = mark(ts[i + 1]) === '{', end = block ? pairs.get(i + 1) + 1 : expressionEnd(i + 1);
      let scope = scopes.find(s => s.start === i + 1 && s.end === end - 1);
      if (!scope) { scope = { start: i + 1, end: end - 1, bindings: new Map(), fn: true }; scopes.push(scope); }
      scope.fn = true;
      const params = parameters(scope, a, b);
      functions.set(mark(ts[i - 1]) === ')' ? a - 1 : a, { init: a - (mark(ts[i - 1]) === ')' ? 1 : 0), end, params, body: [i + (block ? 2 : 1), end - (block ? 1 : 0)], functionScope: scope });
    }
    if (mark(ts[i]) === ')' && mark(ts[i + 1]) === '{') {
      const a = pairs.get(i), previous = ts[a - 1], scope = scopes.find(s => s.start === i + 1);
      if (scope && ((previous?.type === 'id' && !['if', 'for', 'while', 'switch', 'with', 'catch'].includes(previous.value)) || mark(previous) === ']') && ts[a - 2]?.value !== 'function') {
        scope.fn = true; if (!scope.bindings.size) parameters(scope, a + 1, i);
      }
    }
    if (ts[i].value === 'for' && ts[i].type === 'id') {
      const a = ts[i + 1]?.value === 'await' ? i + 2 : i + 1, b = pairs.get(a);
      if (b !== undefined) scopes.push({ start: a, end: mark(ts[b + 1]) === '{' ? pairs.get(b + 1) : expressionEnd(b + 1), bindings: new Map() });
    }
  }
  indexScopes();
  const exports = new Map();
  for (let i = 0; i < ts.length; i++) {
    if (ts[i].type === 'id' && ['const', 'let', 'var'].includes(ts[i].value)) {
      let j = i + 1;
      while (j < ts.length) {
        const scope = ts[i].value === 'var' ? containing(i).find(s => s.fn) : containing(i)[0];
        if (ts[j].type === 'id') {
          const init = mark(ts[j + 1]) === '=' ? j + 2 : null;
          const end = init === null ? j + 1 : expressionEnd(init);
          bind(scope, ts[j].value, { kind: ts[i].value, init, end, ...(functions.get(init) || {}) });
          if (ts[i - 1]?.value === 'export') exports.set(ts[j].value, ts[j].value);
          j = end;
        } else if (['{', '['].includes(mark(ts[j]))) {
          const end = pairs.get(j); parameters(scope, j + 1, end); j = end + 1;
          if (mark(ts[j]) === '=') j = expressionEnd(j + 1);
        } else break;
        if (mark(ts[j]) !== ',') break; j++;
      }
    }
    if (ts[i].value === 'function' && ts[i - 1]?.value === 'export' && ts[i + 1]?.type === 'id') exports.set(ts[i + 1].value, ts[i + 1].value);
    if (ts[i].value === 'import' && ts[i].type === 'id' && !['(', '.'].includes(mark(ts[i + 1]))) {
      let end = i + 1; while (end < ts.length && mark(ts[end]) !== ';' && ts[end].type !== 'string') end++;
      if (ts[end]?.type !== 'string') continue;
      ts[end].technical = true;
      for (let j = i + 1; j < end; j++) if (ts[j].type === 'id' && !['from', 'as'].includes(ts[j].value) && ts[j + 1]?.value !== 'as') {
        bind(scopes[0], ts[j].value, { kind: 'import', from: ts[end].value, imported: ts[j - 1]?.value === 'as' ? ts[j - 2].value : ts[j].value });
      }
    }
    if (ts[i].value === 'export' && mark(ts[i + 1]) === '{') {
      const end = pairs.get(i + 1), from = ts[end + 1]?.value === 'from' ? ts[end + 2] : null;
      if (from) from.technical = true;
      for (const [a, b] of split(i + 2, end)) {
        const local = ts[a].value, name = ts[a + 1]?.value === 'as' ? ts[a + 2]?.value : local;
        exports.set(name, from ? { from: from.value, imported: local } : local);
      }
    }
  }
  const resolve = (name, i) => containing(i).find(s => s.bindings.has(name))?.bindings.get(name);
  for (let i = 0; i < ts.length; i++) if (ts[i].type === 'id' && !['.', '?.'].includes(mark(ts[i - 1]))) {
    const binding = resolve(ts[i].value, i);
    if (binding && (['=', '+=', '-=', '*=', '/=', '++', '--', '&&=', '||=', '??='].includes(mark(ts[i + 1])) || ['++', '--'].includes(mark(ts[i - 1]))) && binding.init !== i + 2) binding.reassigned = true;
    if (binding && ['.', '?.', '['].includes(mark(ts[i + 1]))) {
      let j = i + 1;
      while (j < ts.length) {
        if (mark(ts[j]) === '[') j = pairs.get(j) + 1;
        else if (['.', '?.'].includes(mark(ts[j])) && ts[j + 1]?.type === 'id') j += 2;
        else break;
      }
      if (['=', '+=', '-=', '*=', '/=', '++', '--', '&&=', '||=', '??='].includes(mark(ts[j])) || ts[i - 1]?.value === 'delete') binding.memberReassigned = true;
    }
    if (ts[i].value === 'Object' && !binding && mark(ts[i + 1]) === '.' && ['assign', 'defineProperty', 'defineProperties'].includes(ts[i + 2]?.value) && mark(ts[i + 3]) === '(' && ts[i + 4]?.type === 'id') {
      const target = resolve(ts[i + 4].value, i); if (target) target.memberReassigned = true;
    }
  }
  const model = { source, file, ts, pairs, scopes, resolve, split, exports, functions };
  for (const scope of scopes) for (const binding of scope.bindings.values()) binding.model = model;
  return model;
}

function unwrap(model, a, b) {
  while (mark(model.ts[a]) === '(' && model.pairs.get(a) === b - 1) { a++; b--; }
  return [a, b];
}

function context(modules, initial) {
  const cache = new Map([[initial.file, initial]]), reading = new Set(), dataCache = new Map(), proofCache = new Map();
  const canonical = trustedInputs(modules);
  const modelFor = file => {
    if (cache.has(file)) return cache.get(file);
    if (typeof modules[file] !== 'string') return null;
    try { const model = analyse(modules[file], file); cache.set(file, model); return model; } catch { return null; }
  };
  const follow = (binding, seen = new Set()) => {
    const identity = binding?.kind === 'import' ? `${binding.model.file}:${binding.from}:${binding.imported}` : binding;
    if (!binding || binding.reassigned || binding.memberReassigned || binding.ambiguous || seen.has(identity) || seen.size >= 128) return null;
    seen.add(identity);
    if (binding.kind !== 'import') return binding;
    if (!binding.from.startsWith('.')) return null;
    const name = normalPath(path.posix.join(path.posix.dirname(binding.model.file), binding.from));
    const next = modelFor(name), exported = next?.exports.get(binding.imported);
    if (!next || !exported) return null;
    return follow(typeof exported === 'string' ? next.resolve(exported, 0) : { model: next, kind: 'import', ...exported }, seen);
  };
  const dataBinding = binding => {
    binding = follow(binding);
    if (!binding || binding.init == null || reading.has(binding) || reading.size >= 64) return null;
    if (dataCache.has(binding)) return dataCache.get(binding);
    reading.add(binding); const result = data(binding.model, binding.init, binding.end); reading.delete(binding);
    dataCache.set(binding, result); return result;
  };
  function data(model, a, b, depth = 0) {
    if (depth > 64 || a == null || b == null) return null;
    [a, b] = unwrap(model, a, b); const { ts, pairs, split } = model;
    if ((ts[a]?.type === 'string' && b === a + 1) || (ts[a]?.type === 'template' && pairs.get(a) === b - 1)) return { kind: 'string', token: ts[a], model, value: ts[a].value };
    if (ts[a]?.type === 'id' && a + 1 === b) return dataBinding(model.resolve(ts[a].value, a));
    if (ts[a]?.value === 'Object' && !model.resolve('Object', a) && mark(ts[a + 1]) === '.' && ts[a + 2]?.value === 'freeze' && mark(ts[a + 3]) === '(' && pairs.get(a + 3) === b - 1) return data(model, a + 4, b - 1, depth + 1);
    if (mark(ts[a]) !== '{' || pairs.get(a) !== b - 1) return null;
    const entries = new Map(); let complete = true;
    for (const [x, y] of split(a + 1, b - 1)) {
      if (ts[x]?.type === 'id' && y === x + 1 && !entries.has(ts[x].value)) {
        entries.set(ts[x].value, dataBinding(model.resolve(ts[x].value, x))); continue;
      }
      const computed = mark(ts[x]) === '[' && pairs.get(x) === x + 2 && ts[x + 1]?.type === 'string';
      const key = computed ? ts[x + 1] : ts[x], colon = computed ? x + 3 : x + 1;
      if (!['id', 'string', 'number'].includes(key?.type) || mark(ts[colon]) !== ':' || entries.has(key.value)) { complete = false; continue; }
      entries.set(key.value, data(model, colon + 1, y, depth + 1));
    }
    return { kind: 'object', entries, complete, model, start: a, end: b };
  }
  const expression = binding => {
    if (!binding.body || !binding.params?.length || binding.params.some(p => !p)) return null;
    const { ts } = binding.model; let [a, b] = binding.body;
    if (ts[a]?.value === 'return') { a++; if (mark(ts[b - 1]) === ';') b--; }
    // Blocks containing statements beyond the single return are unsupported.
    else if (mark(ts[binding.body[0] - 1]) === '{') return null;
    return unwrap(binding.model, a, b);
  };
  function proof(raw, seen = new Set()) {
    const binding = follow(raw);
    if (!binding || seen.has(binding)) return null;
    if (proofCache.has(binding)) return proofCache.get(binding);
    seen.add(binding); let result = null;
    const model = binding.model, { ts, pairs } = model;
    if (binding.init != null && ts[binding.init]?.type === 'id' && binding.end === binding.init + 1) result = proof(model.resolve(ts[binding.init].value, binding.init), seen);
    if (!result && canonical && model.file === 'js/i18n.js' && sha256(model.source) === shippedSHA && binding.kind === 'function') {
      const signed = sha256(signature(ts.slice(binding.init, binding.end)));
      if (reviewedFunctionHashes.has(signed)) result = { kind: 'catalogue', vi: dictionaries.vi, en: dictionaries.en, trusted: true };
      else if (signed === reviewedTxHash) result = { kind: 'object-pair' };
    }
    const range = expression(binding);
    if (!result && range) {
      const [a, b] = range, params = binding.params;
      let question = -1, colon = -1;
      for (let i = a; i < b; i++) { if (mark(ts[i]) === '?') question = i; else if (mark(ts[i]) === ':') colon = i; else if (isOpen(ts[i])) i = pairs.get(i); }
      if ([2, 3].includes(params.length) && question > a && colon > question && colon + 2 === b && question + 2 === colon) {
        const vi = params.length - 2, en = params.length - 1;
        const condition = ts.slice(a, question), eq = condition.findIndex(t => ['===', '==', '!==', '!='].includes(mark(t)));
        const language = condition[eq + 1], lhs = condition.slice(0, eq);
        const locale = lhs.some(t => t.type === 'id' && ['lang', 'language', params.length === 3 ? params[0] : 'lang'].includes(t.value));
        if (eq > 0 && eq + 2 === condition.length && language?.type === 'string' && ['vi', 'en'].includes(language.value) && locale) {
          const chooseEn = (language.value === 'en') !== ['!==', '!='].includes(condition[eq].value);
          if (ts[question + 1]?.type === 'id' && ts[colon + 1]?.type === 'id' && ts[question + 1].value === params[chooseEn ? en : vi] && ts[colon + 1].value === params[chooseEn ? vi : en]) result = { kind: 'pair', vi, en, arity: params.length };
        }
      }
      if (!result && params.length === 2 && ts[a]?.type === 'id' && mark(ts[a + 1]) === '(' && pairs.get(a + 1) === b - 1 && mark(ts[a + 2]) === '{' && pairs.get(a + 2) === b - 2) {
        const fields = model.split(a + 3, b - 2);
        if (fields.length === 2 && fields.every(([x, y], index) => y === x + 1 && ts[x].value === ['vi', 'en'][index] && ts[x].value === params[index]) && proof(model.resolve(ts[a].value, a), seen)?.kind === 'object-pair') result = { kind: 'pair', vi: 0, en: 1, arity: 2 };
      }
      if (!result && [1, 2].includes(params.length)) {
        // Bounded key readers: key => TEXT[key]?.[lang], or
        // (lang,key) => TEXT[lang]?.[key], with optional direct fallbacks.
        const portions = model.split(a, b, '??').flatMap(([x, y]) => model.split(x, y, '||'));
        const [x, y] = unwrap(model, ...portions[0]);
        let j = x;
        const name = ts[j++];
        if (name?.type === 'id' && mark(ts[j]) === '[' && pairs.get(j) === j + 2) {
          const first = ts[j + 1]; j += 3; if (mark(ts[j]) === '?.') j++;
          if (mark(ts[j]) === '[' && pairs.get(j) === j + 2 && j + 3 === y) {
            const second = ts[j + 1]; let layout = null, keyIndex;
            const localeName = value => ['lang', 'language', 'locale'].includes(value);
            if (first.value !== second.value) {
              if (localeName(first.value) && params.includes(second.value)) { layout = 'lang-key'; keyIndex = params.indexOf(second.value); }
              else if (localeName(second.value) && params.includes(first.value)) { layout = 'key-lang'; keyIndex = params.indexOf(first.value); }
              else if (params.length === 2 && first.value === params[0] && second.value === params[1]) { layout = 'lang-key'; keyIndex = 1; }
              else if (params.length === 2 && first.value === params[1] && second.value === params[0]) { layout = 'key-lang'; keyIndex = 1; }
            }
            const catalogue = dataBinding(model.resolve(name.value, x));
            if (layout && catalogue?.kind === 'object' && catalogue.complete && portions.length === 1) result = { kind: 'catalogue', catalogue, layout, keyIndex };
          }
        }
      }
    }
    proofCache.set(binding, result); return result;
  }
  return { data, dataBinding, proof, follow, canonical };
}

const placeholders = value => [...String(value).matchAll(/\{([\w.]+)\}/g)].map(m => m[1]).sort();
function pairRule(vi, en) {
  if (!vi || !en) return 'missing-partner';
  if (vi.kind !== 'string' || en.kind !== 'string') return 'unresolved-pair';
  if (!vi.value.trim() || !en.value.trim()) return 'blank-partner';
  const slots = node => JSON.stringify([placeholders(node.token?.type === 'template' ? node.token.chunks.join('') : node.value), [...(node.token?.expressions || [])].sort()]);
  return slots(vi) === slots(en) ? null : 'placeholder-mismatch';
}

function properSet(properNames) {
  const rows = Array.isArray(properNames) ? properNames : properNames?.rows;
  if (!Array.isArray(rows)) throw Error('Proper names require a finite array of reviewed rows');
  return new Set(rows.map(row => {
    if (!row || typeof row.vi !== 'string' || !row.vi.trim() || typeof row.source !== 'string' || !row.source.trim()) throw Error('Proper-name rows require exact vi and source');
    return row.vi.normalize('NFC');
  }));
}

const fingerprintDigest = (file, rule, literalSha256, occurrence) => sha256(JSON.stringify([normalPath(file), rule, literalSha256, occurrence]));
export function fingerprint(file, rule, literal, occurrence) {
  return fingerprintDigest(file, rule, sha256(literal.normalize('NFC')), occurrence);
}

/** Source-only seam. modules maps repository paths to source strings; properNames
 * contains finite reviewed {vi,source} rows (never a diacritic-wide allowlist). */
export function scanJsLiterals(source, { file = 'js/fixture.js', modules = {}, properNames = [] } = {}) {
  file = normalPath(file);
  let model;
  try { model = analyse(source, file); }
  catch (error) { return [{ path: file, line: 1, column: 1, literal: '', rule: 'syntax-error', detail: error.message, occurrence: 1, fingerprint: fingerprint(file, 'syntax-error', '', 1) }]; }
  const { ts, pairs, split } = model, ctx = context(modules, model), names = properSet(properNames);
  const translatorNames = new Set(['tr', 't', 'tf', 'tx']);
  const bindings = model.scopes.flatMap(scope => [...scope.bindings.values()]);
  for (const binding of bindings) if ((binding.kind === 'import' && translatorNames.has(binding.imported)) || (binding.params && ctx.proof(binding))) translatorNames.add(binding.name);
  for (let pass = 0; pass < 64; pass++) {
    const before = translatorNames.size;
    for (const binding of bindings) if (binding.init != null && binding.end === binding.init + 1 && translatorNames.has(ts[binding.init]?.value)) translatorNames.add(binding.name);
    if (before === translatorNames.size) break;
  }
  const exempt = new Set(), failures = new Map(), syntax = new Set();
  const mutated = [];
  const canonicalSource = ctx.canonical && file === 'js/i18n.js' && sha256(source) === shippedSHA;
  if (!canonicalSource) for (const scope of model.scopes) for (const binding of scope.bindings.values()) if ((binding.reassigned || binding.memberReassigned) && binding.init != null) mutated.push([ts[binding.init]?.start, ts[binding.end - 1]?.end]);
  const put = (node, rule, detail) => { if (node?.model === model && node.token && !failures.has(node.token)) failures.set(node.token, { rule, detail }); };
  const leaf = (a, b) => ctx.data(model, a, b);
  const firstLiteral = (a, b) => {
    for (let i = a; i < b; i++) if (['string', 'template'].includes(ts[i].type)) return { kind: 'string', value: ts[i].value, token: ts[i], model };
    return null;
  };
  const pair = (vi, en) => {
    const changed = [vi, en].some(node => node?.model === model && mutated.some(([a, b]) => a <= node.token?.start && node.token?.start < b));
    const rule = changed ? 'unresolved-pair' : pairRule(vi, en);
    if (rule) put(vi || en, rule, 'Translation needs nonblank vi/en with the same placeholder multiset');
    else { if (vi.model === model) exempt.add(vi.token); if (en.model === model) exempt.add(en.token); }
  };
  const compareObjects = (vi, en) => {
    if (vi?.kind === 'object' || en?.kind === 'object') {
      const keys = new Set([...(vi?.entries?.keys() || []), ...(en?.entries?.keys() || [])]);
      for (const key of keys) compareObjects(vi?.entries?.get(key), en?.entries?.get(key));
    } else pair(vi, en);
  };
  for (let i = 0; i < ts.length; i++) {
    const token = ts[i];
    const objectKey = token.type === 'string' && mark(ts[i + 1]) === ':' && ['{', ','].includes(mark(ts[i - 1]));
    const selector = token.type === 'string' && mark(ts[i - 1]) === '[' && mark(ts[i + 1]) === ']' && ([')', ']', '?.'].includes(mark(ts[i - 2])) || (ts[i - 2]?.type === 'id' && !['return', 'throw', 'yield', 'await', 'case', 'of', 'in'].includes(ts[i - 2].value)));
    if (token.technical || objectKey || selector) syntax.add(token);
    if (token.type === 'id' && token.value === 'import' && mark(ts[i + 1]) === '(' && ts[i + 2]?.type === 'string') syntax.add(ts[i + 2]);
    if (mark(token) === '{') {
      const node = ctx.data(model, i, pairs.get(i) + 1);
      if (node?.kind === 'object' && (node.entries.has('vi') || node.entries.has('en'))) {
        if (node.complete) compareObjects(node.entries.get('vi'), node.entries.get('en'));
        else put(node.entries.get('vi') || node.entries.get('en'), 'unresolved-pair', 'Language object contains unsupported or duplicate fields');
      }
    }
  }
  // Traditional top-level const VI / EN catalogues also prove pairing. They
  // must be data objects in the same lexical scope, not similarly named prose.
  for (const scope of model.scopes) {
    const vi = scope.bindings.get('VI'), en = scope.bindings.get('EN');
    if (vi || en) {
      const a = ctx.dataBinding(vi), b = ctx.dataBinding(en);
      if (a?.kind === 'object' || b?.kind === 'object') compareObjects(a, b);
    }
  }
  for (let i = 0; i < ts.length; i++) {
    const token = ts[i];
    const computed = token.type === 'string' && ['tr', 't', 'tf', 'tx'].includes(token.value) && mark(ts[i - 1]) === '[' && mark(ts[i + 1]) === ']' && mark(ts[i + 2]) === '(';
    const open = computed ? i + 2 : mark(ts[i + 1]) === '?.' ? i + 2 : i + 1;
    if ((!computed && token.type !== 'id') || mark(ts[open]) !== '(' || ['function', 'new'].includes(ts[i - 1]?.value)) continue;
    const end = pairs.get(open); if (end === undefined || mark(ts[end + 1]) === '{') continue;
    const args = split(open + 1, end);
    let binding = model.resolve(token.value, i);
    if (computed || ['.', '?.'].includes(mark(ts[i - 1]))) {
      const owner = ts[i - 2]?.type === 'id' ? model.resolve(ts[i - 2].value, i) : null;
      binding = owner?.kind === 'import' && owner.imported === '*' ? { ...owner, imported: token.value } : null;
    }
    const translator = ctx.proof(binding);
    if (!translator && !translatorNames.has(token.value)) continue;
    const first = args.map(range => leaf(...range) || firstLiteral(...range)).find(node => node?.kind === 'string');
    if (token.value === 'tr' && args.length === 1) { put(first, 'missing-partner', 'One-argument tr does not establish bilingual content'); continue; }
    if (!translator) { put(first, 'unresolved-translator', `No proven translator binding for ${token.value}`); continue; }
    if (translator.kind === 'pair') {
      const vi = args[translator.vi] && leaf(...args[translator.vi]), en = args[translator.en] && leaf(...args[translator.en]);
      if (args.length !== translator.arity) put(vi || first, 'missing-partner', 'Wrong bilingual translator arity');
      else if (!vi || !en) put(vi || en || first, 'unresolved-pair', 'Translation argument is not a literal');
      else pair(vi, en);
    } else if (translator.kind === 'object-pair') {
      const object = args[0] && leaf(...args[0]);
      if (object?.kind === 'object' && object.complete) compareObjects(object.entries.get('vi'), object.entries.get('en'));
      else put(first, 'unresolved-pair', 'Object translator needs a literal language object');
    } else {
      const keyIndex = translator.keyIndex || 0, key = args[keyIndex] && leaf(...args[keyIndex]);
      if (!key || key.kind !== 'string') { put(first, 'unresolved-key', 'Translation key is not a static literal'); continue; }
      let vi, en;
      if (translator.trusted) {
        const node = value => typeof value === 'string' ? { kind: 'string', value } : null;
        vi = node(translator.vi[key.value]); en = node(translator.en[key.value]);
      } else if (translator.layout === 'lang-key') {
        vi = translator.catalogue.entries.get('vi')?.entries?.get(key.value); en = translator.catalogue.entries.get('en')?.entries?.get(key.value);
      } else {
        const row = translator.catalogue.entries.get(key.value); vi = row?.entries?.get('vi'); en = row?.entries?.get('en');
      }
      const rule = pairRule(vi, en);
      if (rule) put(key, rule, `Catalogue key ${key.value} lacks a valid bilingual entry`);
      else if (key.model === model) exempt.add(key.token);
    }
  }
  const starts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
  const counts = new Map(), findings = [];
  for (const token of ts) {
    if (!['string', 'template'].includes(token.type)) continue;
    const failure = failures.get(token);
    const text = token.type === 'template' ? token.chunks.join('') : token.value;
    if (!failure && (exempt.has(token) || syntax.has(token) || names.has(token.value) || !vietnamese.test(text))) continue;
    // Explicit technical-token policy only applies after Vietnamese detection;
    // none of these rules can erase Vietnamese prose or a translator failure.
    const rule = failure?.rule || 'unpaired-vietnamese', key = JSON.stringify([rule, token.value]);
    const occurrence = (counts.get(key) || 0) + 1; counts.set(key, occurrence);
    let lo = 0, hi = starts.length;
    while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (starts[mid] <= token.start) lo = mid; else hi = mid; }
    findings.push({ path: file, line: lo + 1, column: token.start - starts[lo] + 1, literal: token.value, rule, occurrence, fingerprint: fingerprint(file, rule, token.value, occurrence), ...(failure?.detail ? { detail: failure.detail } : {}) });
  }
  return findings;
}

export function scanRepository(root, { properNames = [] } = {}) {
  const modules = Object.create(null);
  const walk = rel => {
    for (const entry of fs.readdirSync(path.join(root, rel), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      const file = path.posix.join(rel, entry.name);
      if (entry.isSymbolicLink()) throw Error(`Refuse symlink in js inventory: ${file}`);
      if (entry.isDirectory()) walk(file);
      else if (/\.(?:js|mjs|cjs)$/.test(file)) modules[file] = fs.readFileSync(path.join(root, file), 'utf8');
    }
  };
  walk('js');
  Object.freeze(modules);
  const owners = Object.create(null); let total = 0;
  for (const [file, source] of Object.entries(modules)) {
    const findings = scanJsLiterals(source, { file, modules, properNames });
    owners[file] = { count: findings.length, findings }; total += findings.length;
  }
  return { version: 1, mode: 'strict', files: Object.keys(owners).length, total, owners };
}

export function createBaseline(inventory, { sourceSha, properNames }) {
  if (!/^[0-9a-f]{40}$/.test(sourceSha || '')) throw Error('Baseline creation requires explicit 40-digit source SHA');
  properSet(properNames);
  if (Object.values(inventory.owners).some(row => row.findings.some(f => f.rule === 'syntax-error'))) throw Error('Cannot baseline unparsed JavaScript');
  // Strict inventory retains decoded text in evidence. Debt records need only
  // content digests, so the baseline does not republish existing UI copy.
  const owners = Object.fromEntries(Object.entries(inventory.owners).map(([file, row]) => [file, { count: row.count, findings: row.findings.map(({ rule, literal, occurrence, fingerprint: id }) => ({ rule, literalSha256: sha256(literal.normalize('NFC')), occurrence, fingerprint: id })) }]));
  return { version: 1, sourceSha, creation: 'Explicit reviewed snapshot: --create-baseline --source-sha SHA --proper-names FILE. Normal --ci never writes this file.', policy, properNames, owners };
}

export function compareBaseline(inventory, baseline) {
  if (baseline?.version !== 1 || !/^[0-9a-f]{40}$/.test(baseline.sourceSha || '') || !baseline.owners || Array.isArray(baseline.owners)) throw Error('Invalid version:1 baseline');
  properSet(baseline.properNames);
  for (const [file, row] of Object.entries(baseline.owners)) {
    if (!/^js\/.+\.(?:js|mjs|cjs)$/.test(file) || normalPath(file) !== file || !Number.isSafeInteger(row.count) || row.count < 0 || !Array.isArray(row.findings) || row.count !== row.findings.length) throw Error(`Invalid baseline owner: ${file}`);
    const seen = new Set();
    for (const finding of row.findings) {
      if (typeof finding.rule !== 'string' || !/^[0-9a-f]{64}$/.test(finding.literalSha256 || '') || !Number.isSafeInteger(finding.occurrence) || finding.occurrence < 1 || finding.fingerprint !== fingerprintDigest(file, finding.rule, finding.literalSha256, finding.occurrence) || seen.has(finding.fingerprint)) throw Error(`Invalid baseline fingerprint: ${file}`);
      seen.add(finding.fingerprint);
    }
  }
  const newFindings = [], growth = [], decreases = [];
  for (const [file, row] of Object.entries(inventory.owners)) {
    const old = baseline.owners[file], allowed = new Set(old?.findings.map(f => f.fingerprint) || []);
    for (const finding of row.findings) if (!allowed.has(finding.fingerprint)) newFindings.push(finding);
    if (row.count > (old?.count || 0)) growth.push({ path: file, before: old?.count || 0, after: row.count });
  }
  for (const [file, old] of Object.entries(baseline.owners)) {
    const count = inventory.owners[file]?.count || 0;
    if (count < old.count) decreases.push({ path: file, before: old.count, after: count });
  }
  return { pass: !newFindings.length && !growth.length, newFindings, growth, decreases };
}

function main(args) {
  const options = { root: '.', json: false, ci: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (['--root', '--baseline', '--proper-names', '--source-sha'].includes(arg)) {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw Error(`Missing value for ${arg}`);
      options[arg.slice(2)] = args[++i];
    } else if (['--json', '--ci', '--create-baseline'].includes(arg)) options[arg.slice(2)] = true;
    else throw Error(`Unknown argument ${arg}`);
  }
  if (options.ci && options['create-baseline']) throw Error('--ci cannot create or update a baseline');
  const baselinePath = path.resolve(options.root, options.baseline || 'tools/i18n_js_baseline.json');
  const baseline = options['create-baseline'] ? null : JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  if (baseline) compareBaseline({ owners: {} }, baseline);
  if (!options['create-baseline'] && options['proper-names']) throw Error('Normal scans use only reviewed baseline proper names');
  const properNames = options['create-baseline'] ? JSON.parse(fs.readFileSync(options['proper-names'], 'utf8')) : baseline.properNames;
  const inventory = scanRepository(path.resolve(options.root), { properNames });
  const result = options['create-baseline'] ? createBaseline(inventory, { sourceSha: options['source-sha'], properNames }) : options.ci ? { ...inventory, mode: 'ci', ratchet: compareBaseline(inventory, baseline) } : inventory;
  if (options.json || options['create-baseline']) console.log(JSON.stringify(result, null, 2));
  else {
    for (const [file, row] of Object.entries(inventory.owners)) if (row.count) console.log(`${file}: ${row.count}\n` + row.findings.map(f => `  ${f.line}:${f.column} ${f.rule}: ${JSON.stringify(f.literal)}`).join('\n'));
    console.log(`JS VI/EN: ${inventory.total} strict findings in ${inventory.files} owner files`);
  }
  process.exitCode = options['create-baseline'] ? 0 : options.ci ? result.ratchet.pass ? 0 : 1 : inventory.total ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 2; }
}
