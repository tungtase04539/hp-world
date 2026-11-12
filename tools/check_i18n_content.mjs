#!/usr/bin/env node
// Data-only VI/EN audit. CI reads the reviewed debt; only --capture-baseline writes it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const POLICY_FILE = 'tools/i18n_content_allow.json';
const EXCLUSION_FILES = new Set([
  'content/v2/look_kit.json',
  'content/gfx/kits/*.json',
  'content/gfx/veg/species.json',
]);
const FINDING_CODES = new Set(['MISSING_EN', 'PLACEHOLDER_MISMATCH', 'INVALID_UNICODE_VI', 'INVALID_UNICODE_EN']);
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const pointerKey = key => String(key).replaceAll('~', '~0').replaceAll('/', '~1');

function relativeFile(file) {
  if (typeof file !== 'string' || !file.trim() || /[\0\r\n]/.test(file)) throw new TypeError('A repo-relative file is required');
  const posix = file.replaceAll('\\', '/');
  if (posix.startsWith('/') || /^[A-Za-z]:/.test(posix) || posix.split('/').includes('..'))
    throw new TypeError('Files must stay inside the selected root');
  const normalized = path.posix.normalize(posix);
  if (normalized === '.') throw new TypeError('A file path is required');
  return normalized;
}

// Sort object keys too: invalid EN may itself be a JSON object, not just a string.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort(order).map(k => [k, canonical(value[k])]));
  if (value === undefined) return null;
  return value;
}
const fingerprint = f => JSON.stringify([f.file, f.pointer, f.code, f.vi, canonical(f.en)]);
const findingOrder = (a, b) => order(a.file, b.file) || order(a.pointer, b.pointer) || order(a.code, b.code) || order(fingerprint(a), fingerprint(b));
const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort(order);
function damagedUnicode(text, twin) {
  if (!text.isWellFormed() || /\uFFFD|\u00e1[\u00ba\u00bb]|\u00c4\u2018/u.test(text)) return true;
  if (!text.includes('?')) return false;
  const normalized = text.normalize('NFC');
  const words = normalized.match(/[\p{L}\p{M}]+(?:\?+[\p{L}\p{M}]+)+/gu) ?? [];
  // Use this language's letter context; keep the accented trailing damage in "Chọn??".
  const twinKeepsRun = typeof twin === 'string' && /\p{L}\?{2,}/u.test(twin.normalize('NFC'));
  if (/(?=[^\x00-\x7f])\p{L}/u.test(normalized) && (words.length || (!twinKeepsRun && /\p{L}\?{2,}/u.test(normalized)))) return true;
  if (typeof twin !== 'string') return false;
  const twinWords = twin.normalize('NFC').match(/[\p{L}\p{M}]+/gu) ?? [];
  return words.some(word => {
    // Candidates contain only letters, marks and ?, so the rest is literal regex text.
    const repaired = new RegExp(`^${word.replaceAll('?', '\\p{L}')}$`, 'u');
    return twinWords.some(intact => repaired.test(intact));
  });
}

function walkPairs(value, file) {
  const findings = [], pending = [{ value, pointer: '' }];
  let pairs = 0;
  while (pending.length) {
    const { value: node, pointer } = pending.pop();
    if (!node || typeof node !== 'object') continue;
    if (!Array.isArray(node) && typeof node.vi === 'string') {
      pairs++;
      const vi = node.vi, en = Object.hasOwn(node, 'en') ? canonical(node.en) : null;
      const add = code => findings.push({ file, pointer, code, vi, en });
      const validEn = typeof en === 'string' && !!en.trim();
      if (!validEn) add('MISSING_EN');
      if (damagedUnicode(vi, en)) add('INVALID_UNICODE_VI');
      if (typeof en === 'string' && damagedUnicode(en, vi)) add('INVALID_UNICODE_EN');
      if (validEn && JSON.stringify(placeholders(vi)) !== JSON.stringify(placeholders(en))) add('PLACEHOLDER_MISMATCH');
    }
    const keys = Object.keys(node).sort(order);
    for (let i = keys.length - 1; i >= 0; i--) {
      const key = keys[i];
      pending.push({ value: node[key], pointer: pointer + '/' + pointerKey(key) });
    }
  }
  return { pairs, findings: findings.sort(findingOrder) };
}

/** Find every object with string vi, at any array/object depth. Pointers name the pair's object. */
export function scanContentPairs(value, { file } = {}) {
  return walkPairs(value, relativeFile(file)).findings;
}

function normalizedFindings(findings) {
  if (!Array.isArray(findings)) throw new TypeError('Findings must be an array');
  return findings.map(f => {
    if (!f || !FINDING_CODES.has(f.code) || typeof f.vi !== 'string' || typeof f.pointer !== 'string' ||
      !/^(?:\/(?:[^~/]|~[01])*)*$/.test(f.pointer) || !Object.hasOwn(f, 'en')) throw new TypeError('Invalid content finding');
    return { file: relativeFile(f.file), pointer: f.pointer, code: f.code, vi: f.vi, en: canonical(f.en) };
  }).sort(findingOrder);
}
function fileCounts(findings) {
  const counts = new Map();
  for (const { file } of findings) counts.set(file, (counts.get(file) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => order(a, b)).map(([file, count]) => ({ file, count }));
}
function baselineFindings(baseline) {
  const findings = normalizedFindings(Array.isArray(baseline) ? baseline : baseline?.findings);
  if (!Array.isArray(baseline)) {
    if (!Array.isArray(baseline.perFile)) throw new TypeError('Baseline requires perFile counts');
    const actual = baseline.perFile.map(row => {
      if (!row || !Number.isSafeInteger(row.count) || row.count <= 0) throw new TypeError('Invalid baseline per-file count');
      return { file: relativeFile(row.file), count: row.count };
    }).sort((a, b) => order(a.file, b.file));
    if (JSON.stringify(actual) !== JSON.stringify(fileCounts(findings))) throw new TypeError('Baseline per-file counts do not match its findings');
  }
  return findings;
}

/** Compare exact finding multisets, never net totals. Does not modify either input. */
export function compareContentBaseline(findings, baseline) {
  const current = normalizedFindings(findings), recorded = baselineFindings(baseline);
  const remaining = new Map();
  for (const f of recorded) {
    const key = fingerprint(f);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  const added = [], outstanding = [], fixed = [];
  for (const f of current) {
    const key = fingerprint(f), n = remaining.get(key) ?? 0;
    if (n) { outstanding.push(f); remaining.set(key, n - 1); }
    else added.push(f);
  }
  for (const f of recorded) {
    const key = fingerprint(f), n = remaining.get(key) ?? 0;
    if (n) { fixed.push(f); remaining.set(key, n - 1); }
  }
  const before = new Map(fileCounts(recorded).map(r => [r.file, r.count]));
  const after = new Map(fileCounts(current).map(r => [r.file, r.count]));
  const countByFile = rows => new Map(fileCounts(rows).map(r => [r.file, r.count]));
  const newCounts = countByFile(added), fixedCounts = countByFile(fixed), outstandingCounts = countByFile(outstanding);
  const perFile = [...new Set([...before.keys(), ...after.keys()])].sort(order).map(file => ({
    file, baseline: before.get(file) ?? 0, current: after.get(file) ?? 0,
    new: newCounts.get(file) ?? 0, fixed: fixedCounts.get(file) ?? 0, outstanding: outstandingCounts.get(file) ?? 0,
    increased: (after.get(file) ?? 0) > (before.get(file) ?? 0),
  }));
  return { ok: added.length === 0 && !perFile.some(r => r.increased), new: added, fixed, outstanding, perFile };
}

function diagnostic(file, code, name, message) { return { file, pointer: '', code, name, message }; }
// root is canonical; only the caller's root may have been reached through a link.
function checkedContentPath(root, file, directory = false) {
  const components = file.split('/');
  let target = root;
  for (let i = 0; i < components.length; i++) {
    target = path.join(target, components[i]);
    const rel = components.slice(0, i + 1).join('/');
    let stat;
    try { stat = fs.lstatSync(target); }
    catch (error) {
      return { missing: error.code === 'ENOENT', error: diagnostic(file, 'READ_ERROR', 'ContentFileError',
        `Cannot inspect content path (${error.code ?? 'unknown'})`) };
    }
    if (stat.isSymbolicLink())
      return { error: diagnostic(rel, 'SYMLINK', 'ContentFileError', 'Content symlinks are not scanned') };
    if (i < components.length - 1 || directory) {
      if (!stat.isDirectory()) return { error: diagnostic(rel, 'READ_ERROR', 'ContentFileError', 'Content path component is not a directory') };
    } else if (!stat.isFile()) {
      return { error: diagnostic(file, 'READ_ERROR', 'ContentFileError', 'Content input must be a regular file') };
    }
  }
  return { path: target };
}
function readJSON(root, file) {
  const checked = checkedContentPath(root, file);
  if (checked.error) return checked;
  let bytes;
  try {
    const fd = fs.openSync(checked.path, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
    try {
      if (!fs.fstatSync(fd).isFile())
        return { error: diagnostic(file, 'READ_ERROR', 'ContentFileError', 'Content input must be a regular file') };
      bytes = fs.readFileSync(fd);
    } finally { fs.closeSync(fd); }
  }
  catch (error) { return { error: diagnostic(file, 'READ_ERROR', 'ContentFileError', `Cannot read JSON file (${error.code ?? 'unknown'})`) }; }
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return { error: diagnostic(file, 'INVALID_UTF8', 'ContentUnicodeError', 'JSON input is not valid UTF-8') }; }
  try { return { value: JSON.parse(text) }; }
  catch (error) { return { error: diagnostic(file, 'INVALID_JSON', 'ContentJSONError', error.message) }; }
}
function policyFor(root, required) {
  const result = readJSON(root, POLICY_FILE);
  if (!required && result.missing)
    return { value: { version: 1, exclusions: [], baseline: { findings: [], perFile: [] } } };
  if (result.error) return { error: { ...result.error, code: 'INVALID_POLICY', name: 'ContentPolicyError' } };
  try {
    const p = result.value;
    if (!p || p.version !== 1 || !Array.isArray(p.exclusions)) throw new TypeError('Policy requires version 1 and exclusions');
    const seen = new Set();
    const exclusions = p.exclusions.map(e => {
      if (!e || !EXCLUSION_FILES.has(e.file) || typeof e.reason !== 'string' || !e.reason.trim() || seen.has(e.file))
        throw new TypeError('Exclusions require a reviewed exact authoring class and reason');
      seen.add(e.file);
      return { file: e.file, reason: e.reason };
    }).sort((a, b) => order(a.file, b.file));
    const findings = baselineFindings(p.baseline);
    return { value: { version: 1, exclusions, baseline: { findings, perFile: fileCounts(findings) } } };
  } catch (error) { return { error: diagnostic(POLICY_FILE, 'INVALID_POLICY', 'ContentPolicyError', error.message) }; }
}
function exclusionFor(file, exclusions) {
  return exclusions.find(e => e.file === file || (e.file === 'content/gfx/kits/*.json' && /^content\/gfx\/kits\/[^/]+\.json$/.test(file)));
}
function contentFiles(root, files, errors) {
  if (files !== undefined) {
    if (!Array.isArray(files) || files.length === 0) throw new TypeError('files must be a non-empty array');
    return [...new Set(files.map(file => {
      const rel = relativeFile(file);
      if (!/\.json$/i.test(rel)) throw new TypeError('Only JSON files can be selected');
      return rel;
    }))].sort(order);
  }
  const found = [], pending = ['content'];
  while (pending.length) {
    const dir = pending.pop();
    const checked = checkedContentPath(root, dir, true);
    if (checked.error) { errors.push(checked.error); continue; }
    let entries;
    try { entries = fs.readdirSync(checked.path, { withFileTypes: true }); }
    catch (error) {
      errors.push(diagnostic(dir, 'READ_ERROR', 'ContentFileError', `Cannot list content directory (${error.code ?? 'unknown'})`));
      continue;
    }
    for (const entry of entries.sort((a, b) => order(a.name, b.name))) {
      const rel = path.posix.join(dir, entry.name);
      if (entry.isDirectory()) pending.push(rel);
      else if (entry.isFile() && /\.json$/i.test(entry.name)) found.push(rel);
      else if (entry.isSymbolicLink()) errors.push(diagnostic(rel, 'SYMLINK', 'ContentFileError', 'Content symlinks are not scanned'));
    }
  }
  return found.sort(order);
}

/** Standalone report shared by the CLI and API; file selection is relative to root. */
export function auditContent({ root = '.', files, ci = false } = {}) {
  const report = { version: 1, mode: ci ? 'ci' : 'strict', ok: false, files: 0, scannedFiles: 0, excludedFiles: 0,
    findings: [], errors: [], inventory: [], comparison: null };
  try {
    root = fs.realpathSync(root);
    if (!fs.lstatSync(root).isDirectory()) throw new TypeError('Selected root must be a directory');
  } catch (error) {
    report.errors.push(diagnostic('', 'READ_ERROR', 'ContentFileError', `Cannot resolve content root (${error.code ?? error.message})`));
    return report;
  }
  const policy = policyFor(root, ci);
  if (policy.error) { report.errors.push(policy.error); return report; }
  let selected;
  try { selected = contentFiles(root, files, report.errors); }
  catch (error) { report.errors.push(diagnostic('', 'INVALID_OPTIONS', 'ContentOptionError', error.message)); return report; }
  report.files = selected.length;
  for (const file of selected) {
    const exclusion = exclusionFor(file, policy.value.exclusions), input = readJSON(root, file);
    const row = { file, excluded: !!exclusion, reason: exclusion?.reason ?? '', pairs: 0, count: 0, excludedCount: 0, errors: 0 };
    report.inventory.push(row);
    if (exclusion) report.excludedFiles++;
    else report.scannedFiles++;
    if (input.error) { report.errors.push(input.error); row.errors++; continue; }
    const result = walkPairs(input.value, file);
    row.pairs = result.pairs;
    if (exclusion) row.excludedCount = result.findings.length;
    else { row.count = result.findings.length; report.findings.push(...result.findings); }
  }
  report.findings.sort(findingOrder);
  report.errors.sort((a, b) => order(a.file, b.file) || order(a.code, b.code));
  if (ci && report.errors.length === 0) {
    // An unreadable tree cannot establish that recorded findings were repaired.
    // A scoped audit compares only its selected files; omission is never reported as a fix.
    const scope = new Set(selected);
    const recorded = policy.value.baseline.findings;
    report.comparison = compareContentBaseline(report.findings, files === undefined ? recorded : recorded.filter(f => scope.has(f.file)));
  }
  report.ok = report.errors.length === 0 && (ci ? report.comparison.ok : report.findings.length === 0);
  return report;
}

function optionsFor(args) {
  const options = { root: '.', json: false, ci: false, capture: false }, seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (seen.has(arg)) throw new TypeError('Duplicate option: ' + arg);
    seen.add(arg);
    if (arg === '--json') options.json = true;
    else if (arg === '--ci') options.ci = true;
    else if (arg === '--capture-baseline') options.capture = true;
    else if (arg === '--root' || arg === '--files') {
      const value = args[++i];
      if (!value || value.startsWith('--')) throw new TypeError(arg + ' requires a value');
      if (arg === '--root') options.root = value;
      else options.files = value.split(',').map(f => f.trim());
    } else throw new TypeError('Unknown option: ' + arg);
  }
  if (options.capture && (options.ci || options.files !== undefined))
    throw new TypeError('--capture-baseline requires a complete content scan and cannot be combined with --ci or --files');
  return options;
}
function runCLI(args) {
  let options, report;
  try {
    options = optionsFor(args);
    report = auditContent(options);
    if (options.capture && !report.errors.length) {
      const policy = policyFor(fs.realpathSync(options.root), true);
      if (policy.error) { report.errors.push(policy.error); report.ok = false; }
      else {
        const next = { ...policy.value, baseline: { findings: report.findings, perFile: fileCounts(report.findings) } };
        fs.writeFileSync(path.join(options.root, POLICY_FILE), JSON.stringify(next, null, 2) + '\n');
        report = { ...report, mode: 'capture', ok: true, captured: report.findings.length };
      }
    }
  } catch (error) {
    report = { version: 1, mode: 'error', ok: false, findings: [], errors: [
      diagnostic('', 'INVALID_OPTIONS', 'ContentOptionError', error.message),
    ], inventory: [], comparison: null };
  }
  if (options?.json || args.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    for (const e of report.errors) console.log(`${e.file}#${e.pointer}: ${e.name} (${e.code}): ${e.message}`);
    for (const f of report.findings) console.log(`${f.file}#${f.pointer}: ${f.code}`);
    console.log(`Content VI/EN: ${report.mode}; ${report.files ?? 0} files; ${report.findings.length} findings; ${report.ok ? 'OK' : 'FAIL'}`);
  }
  process.exitCode = report.ok ? 0 : 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runCLI(process.argv.slice(2));
