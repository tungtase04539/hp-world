#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { validatePack, validateIndex, validateUniqueness, defaultsFor, ARCHETYPES } from '../../js/schoolpack/schema.js';
import { STORAGE_KEYS, CELL_IDS, NQ_EVENT, validateCell } from '../../js/nq/contract.js';
import { POLY, SITE } from '../../js/nq/site.js';
import { nqEnabled, nqSyncEnabled } from '../../js/nq/flag.js';
import * as identity from '../../js/nq/role/identity.js';
import { checkBoardText } from '../../js/nq/board/rules.js';
import { listsVersion } from '../../js/shared/textfilter.js';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const PACKS = 'content/schoolpacks';
export const CURATED_OK = Object.freeze(['school', 'flag', 'caps', 'address', 'flood']);
const curated = new Set(CURATED_OK);
const legacyConstant = /^\/legacy\/(?:storagePrefix|event|cellPrefix|teacherPrefix|qaApiKey|storageKeys\/(?:board|flowers|visit|role|wall|roletasks|sync|uniform)|flag\/(?:param|syncParam|qaDate|qaCeremony)|cellIds\/(?:HANH_LANG|LOP_HOC|TRUYEN_THONG|HOI_TRUONG)|teacherIds\/\d+|server\/(?:board|table)|serverPlanned\/(?:look|id)|visit\/(?:titleId|badgeId)|site\/module)$/;
// Repeated validation of draft edits reuses immutable moderator results. Reset
// when the live filter lists change, and keep the cache bounded.
const moderation = new Map();
let moderationVersion;
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const ptr = k => String(k).replaceAll('~', '~0').replaceAll('/', '~1');
const posix = p => p.split(path.sep).join('/');
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function walkStrings(value, visit, at = '') {
  if (typeof value === 'string') visit(value, at);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) {
    visit(k, at + '/' + ptr(k), true);
    walkStrings(v, visit, at + '/' + ptr(k));
  }
}

// Split on whitespace while keeping every code point, including long tokens.
export function textChunks(text, limit = 140) {
  const result = [];
  let chunk = '';
  for (const word of text.trim().split(/\s+/u).filter(Boolean)) {
    const chars = [...word];
    if (chars.length > limit) {
      if (chunk) { result.push(chunk); chunk = ''; }
      for (let i = 0; i < chars.length; i += limit) result.push(chars.slice(i, i + limit).join(''));
    } else if ([...chunk].length + (chunk ? 1 : 0) + chars.length > limit) {
      result.push(chunk); chunk = word;
    } else chunk += (chunk ? ' ' : '') + word;
  }
  if (chunk) result.push(chunk);
  return result;
}

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-8;
function onSegment(p, a, b, tolerance = 1e-8) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
  const t = length2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / length2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz) <= tolerance;
}
function intersects(a, b, c, d) {
  const x = cross(a, b, c), y = cross(a, b, d), z = cross(c, d, a), w = cross(c, d, b);
  return (x * y < 0 && z * w < 0) || onSegment(c, a, b) || onSegment(d, a, b)
    || onSegment(a, c, d) || onSegment(b, c, d);
}
function inside(point, poly) {
  if (!record(point) || !Number.isFinite(point.x) || !Number.isFinite(point.z)) return false;
  const p = [point.x, point.z];
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (onSegment(p, a, b, 0.5)) return true;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}

export function validateSite(site) {
  const errors = [];
  const fail = (path, code) => errors.push({ path, code });
  let poly = site?.poly;
  if (!Array.isArray(poly) || poly.length < 3 || !poly.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) {
    return [{ path: '/poly', code: 'site_poly' }];
  }
  if (near(poly[0], poly.at(-1))) poly = poly.slice(0, -1);
  if (poly.length < 3) return [{ path: '/poly', code: 'site_poly' }];
  let signed = 0, simple = true;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    signed += a[0] * b[1] - b[0] * a[1];
    if (near(a, b)) simple = false;
    for (let j = i + 1; j < poly.length; j++) {
      if (j === i + 1 || (i === 0 && j === poly.length - 1)) continue;
      if (intersects(a, b, poly[j], poly[(j + 1) % poly.length])) simple = false;
    }
  }
  if (!simple) fail('/poly', 'site_simple');
  // +Z points south in the project. The captured NQ ring has S < 0.
  if (!(signed < 0)) fail('/poly', 'site_orientation');
  for (const k of ['gate', 'flagpole']) if (!inside(site?.[k], poly)) fail('/' + k, 'site_outside');
  const corners = site?.yard?.corners;
  if (!Array.isArray(corners) || corners.length < 4) fail('/yard/corners', 'site_yard');
  else corners.forEach((p, i) => { if (!inside(p, poly)) fail('/yard/corners/' + i, 'site_outside'); });
  return errors;
}

export function validate({ root = REPO, id, refs = process.env.HPW_REFS, register = false } = {}) {
  root = path.resolve(root);
  const issues = [];
  const version = listsVersion();
  if (version !== moderationVersion) { moderation.clear(); moderationVersion = version; }
  const add = (file, pointer, code, warning = false) => issues.push({ file, path: pointer, code, warning });
  function read(file, { live = false, atFile = file, at = '' } = {}) {
    // --root is a pack workspace. Unchanged legacy references can be resolved
    // from this tool's checkout when only content/schoolpacks was copied.
    let full = path.join(root, file);
    if (live && !fs.existsSync(full)) full = path.join(REPO, file);
    try {
      const stat = fs.lstatSync(full);
      if (!stat.isFile() || stat.isSymbolicLink()) { add(atFile, at, 'missing_file'); return null; }
      return fs.readFileSync(full, 'utf8');
    } catch { add(atFile, at, 'missing_file'); return null; }
  }
  function json(file, options) {
    const raw = read(file, options);
    if (raw === null) return null;
    try { return JSON.parse(raw); }
    catch { add(file, '', 'json'); return null; }
  }
  function filesBelow(dir) {
    const files = [];
    if (!fs.existsSync(path.join(root, dir))) return files;
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true }).sort((a, b) => compare(a.name, b.name))) {
      const file = dir + '/' + e.name;
      if (e.isSymbolicLink()) add(file, '', 'path');
      else if (e.isDirectory()) files.push(...filesBelow(file));
      else if (e.isFile()) files.push(file);
    }
    return files;
  }
  function checkText(file, value, { registered = false, names = [], legacy = false, jsonOnly = false } = {}) {
    const moderate = chunk => {
      const cacheKey = JSON.stringify([names, chunk]);
      let result = moderation.get(cacheKey);
      if (!result) {
        result = checkBoardText(chunk, { freeSay: true, schoolNames: names });
        if (moderation.size >= 8192) moderation.clear();
        moderation.set(cacheKey, result);
      }
      // School-token substitution inside checkBoardText can expand a short
      // school name past 140. Subdivide the original prose before checking it.
      if (result.reasons.includes('too_long') && [...chunk].length > 1) {
        return textChunks(chunk, Math.max(1, Math.floor([...chunk].length / 2))).flatMap(moderate);
      }
      return result.ok ? [] : result.reasons;
    };
    const visit = (s, at, key = false) => {
      if (!legacy && s !== s.normalize('NFC')) add(file, at, 'not_nfc');
      if (registered && s.includes('TODO')) add(file, at, 'todo_left');
      if (key || jsonOnly) return;
      // The legacy block is a capture of machine constants, not display text.
      // In particular, the mandatory flag names resemble hand-over codes.
      // checkLegacy verifies those scalars against the live implementation.
      if (file.endsWith('/pack.json') && legacyConstant.test(at)) return;
      for (const chunk of textChunks(s)) {
        for (const reason of moderate(chunk)) {
          if (!curated.has(reason)) add(file, at, 'moderator_' + reason, legacy);
        }
      }
    };
    if (typeof value === 'string') visit(value, '');
    else walkStrings(value, visit);
  }

  const indexFile = PACKS + '/index.json', index = json(indexFile);
  for (const e of validateIndex(index)) add(indexFile, e.path, e.code);
  const entries = Array.isArray(index?.packs) ? index.packs.filter(record) : [];
  const packDir = path.join(root, PACKS);
  const dirs = fs.existsSync(packDir) ? fs.readdirSync(packDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort(compare) : [];
  const all = [];
  for (const dir of dirs.filter(d => !d.startsWith('_'))) {
    const file = PACKS + '/' + dir + '/pack.json';
    const pack = json(file);
    if (record(pack)) all.push({ dir, file, pack });
    else add(file, '', 'type');
  }
  for (const e of entries) if (!dirs.includes(e.id) || e.id.startsWith('_')) add(indexFile, '/packs/' + entries.indexOf(e) + '/path', 'missing_file');
  for (const e of validateUniqueness(all.map(p => p.pack))) {
    const match = /^\/(\d+)(.*)$/.exec(e.path);
    add(match ? all[Number(match[1])].file : indexFile, match ? match[2] : e.path, e.code);
  }
  if (id && !all.some(p => p.dir === id)) add(PACKS + '/' + id + '/pack.json', '', 'missing_file');

  // '_' folders are authoring resources, never registrations or runtime packs.
  for (const dir of dirs.filter(d => d.startsWith('_'))) for (const file of filesBelow(PACKS + '/' + dir)) {
    if (/\.json$/i.test(file)) {
      const data = json(file);
      if (data !== null) checkText(file, data, { jsonOnly: true });
    } else if (/\.md$/i.test(file)) {
      const raw = read(file);
      if (raw !== null) checkText(file, raw, { jsonOnly: true });
    }
  }

  for (const item of all.filter(p => !id || p.dir === id)) {
    const { dir, file, pack } = item, prefix = PACKS + '/' + dir;
    const entry = entries.find(p => p.id === dir), registered = !!entry || register;
    if (!entry && !register) add(file, '', 'unregistered', true);
    for (const e of validatePack(pack, { registered })) add(file, e.path, e.code);
    if (pack.id !== dir) add(file, '/id', 'id_folder');
    if (entry) {
      const expected = { id: pack.id, short: pack.short, path: file, level: pack.level, tierLevel: pack.tierLevel, flag: defaultsFor(pack).flag };
      for (const [k, v] of Object.entries(expected)) if (!isDeepStrictEqual(entry[k], v)) add(indexFile, '/packs/' + entries.indexOf(entry) + '/' + k, 'index_drift');
    }
    const names = Array.isArray(pack.names?.schoolNames) ? pack.names.schoolNames : [];
    for (const owned of filesBelow(prefix)) {
      if (/\.json$/i.test(owned)) {
        const data = owned === file ? pack : json(owned);
        if (data !== null) checkText(owned, data, { registered, names });
      } else if (/\.md$/i.test(owned)) {
        const raw = read(owned);
        if (raw !== null) checkText(owned, raw, { registered, names });
      } else if (/\.svg$/i.test(owned)) {
        const raw = read(owned);
        if (raw !== null && /<text/i.test(raw)) add(owned, '', 'svg_text');
      }
    }
    const references = [];
    for (const [k, v] of Object.entries(record(pack.content) ? pack.content : {})) references.push([v, '/content/' + ptr(k)]);
    for (const [i, r] of (Array.isArray(pack.rooms) ? pack.rooms : []).entries()) references.push([r?.json, '/rooms/' + i + '/json']);
    references.push([pack.teachers?.json, '/teachers/json']);
    if (typeof pack.logo?.built?.albedo512 === 'string') references.push([pack.logo.built.albedo512, '/logo/built/albedo512']);
    for (const k of ['module', 'json']) if (pack.map?.site?.[k]) references.push([pack.map.site[k], '/map/site/' + k]);
    if (pack.legacy?.site?.module) references.push([pack.legacy.site.module, '/legacy/site/module']);
    const tables = new Map();
    for (const [ref, at] of references) {
      if (typeof ref !== 'string' || ref.startsWith('/') || ref.includes('\\') || ref.split('/').includes('..')) continue;
      if (tables.has(ref)) continue;
      const raw = read(ref, { live: /^(content|js)\/nq\//.test(ref), atFile: file, at });
      if (raw === null) continue;
      if (/\.json$/i.test(ref)) {
        try {
          const data = JSON.parse(raw); tables.set(ref, data);
          if (ref.startsWith('content/nq/')) checkText(ref, data, { names, legacy: true });
          else if (!ref.startsWith(prefix + '/')) add(file, at, 'reference_outside');
        } catch { add(ref, '', 'json'); }
      } else tables.set(ref, raw);
    }
    const history = tables.get(pack.content?.history);
    if (tables.has(pack.content?.history)) {
      const years = [];
      const collectYears = v => {
        if (!v || typeof v !== 'object') return;
        for (const [k, x] of Object.entries(v)) {
          if (k === 'year' && Number.isInteger(x)) years.push(x);
          else if (x && typeof x === 'object') collectYears(x);
        }
      };
      collectYears(history);
      if (!years.length || pack.founded !== Math.min(...years)) add(file, '/founded', 'founded');
    }
    for (const [i, r] of (Array.isArray(pack.rooms) ? pack.rooms : []).entries()) {
      if (!ARCHETYPES.includes(r?.archetype)) continue;
      const room = tables.get(r.json);
      if (!tables.has(r.json)) continue;
      if (!record(room)) { add(r.json, '', 'room_contract'); continue; }
      // validateCell is currently NQ-only. Adapt identifiers on a fresh clone,
      // preserving every coordinate, part, material, label and action.
      const adapt = v => typeof v === 'string' ? v.replaceAll(pack.short + '_', 'nq_')
        : Array.isArray(v) ? v.map(adapt) : record(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, adapt(x)])) : v;
      const result = validateCell(adapt(room));
      for (const reason of result.errors) {
        const at = reason.split(':')[0].replace(/^cell\.?/, '').replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean).map(ptr).join('/');
        add(r.json, '/' + at, 'room_contract');
      }
      if (room.id !== pack.short + '_' + r.archetype) add(file, '/rooms/' + i + '/id', 'room_id');
    }
    const teachers = tables.get(pack.teachers?.json);
    if (tables.has(pack.teachers?.json)) {
      if (!record(teachers) || !Array.isArray(teachers.teachers)) add(pack.teachers.json, '/teachers', 'teacher_not_fictional');
      else {
        const owned = pack.teachers.json.startsWith(prefix + '/');
        if (owned && teachers.fictional !== true) add(pack.teachers.json, '/fictional', 'teacher_not_fictional');
        const ids = new Set();
        teachers.teachers.forEach((t, i) => {
          if (!record(t) || t.fictional === false || (owned && t.fictional !== true) || t.name !== undefined || t.fullName !== undefined) add(pack.teachers.json, '/teachers/' + i, 'teacher_not_fictional');
          if (typeof t?.id !== 'string' || !t.id.startsWith(pack.short + '_t')
              || !/^[0-9]{2}$/.test(t.id.slice((pack.short + '_t').length))) add(pack.teachers.json, '/teachers/' + i + '/id', 'teacher_id');
          if (ids.has(t?.id)) add(pack.teachers.json, '/teachers/' + i + '/id', 'dup_teacher');
          ids.add(t?.id);
        });
        if (!ids.has(pack.teachers.gatePost)) add(file, '/teachers/gatePost', 'teacher_id');
      }
    }
    let site, siteFile, sitePrefix = '', hasSite = false;
    if (pack.map?.site?.json) { siteFile = pack.map.site.json; site = tables.get(siteFile); hasSite = tables.has(siteFile); }
    else if (pack.map?.site?.module === 'js/nq/site.js') {
      siteFile = file; sitePrefix = '/legacy/site';
      site = { ...pack.legacy?.site, yard: SITE.yard };
      hasSite = true;
    } else if (pack.map?.site?.module) add(file, '/map/site/module', 'site_module');
    if (hasSite) for (const e of validateSite(site)) add(siteFile, sitePrefix + e.path, e.code);

    if (record(pack.legacy)) checkLegacy(pack, file, tables, add, read);
    if (record(pack.logo)) {
      if (!refs) add(file, '/logo/sha256', 'logo_unverified', true);
      else {
        const loadRef = (ref, at) => {
          if (typeof ref !== 'string' || !ref.startsWith('refs/') || ref.includes('\\') || ref.split('/').includes('..')) { add(file, at, 'path'); return null; }
          const full = path.join(path.resolve(refs), ref.slice('refs/'.length));
          try { return fs.readFileSync(full); }
          catch { add(file, at, 'missing_file'); return null; }
        };
        const bytes = loadRef(pack.logo.file, '/logo/file');
        if (bytes && createHash('sha256').update(bytes).digest('hex') !== pack.logo.sha256) add(file, '/logo/sha256', 'logo_sha_mismatch');
        if (pack.sources?.logoPermission) loadRef(pack.sources.logoPermission, '/sources/logoPermission');
      }
    }
  }
  const unique = [...new Map(issues.map(x => [JSON.stringify(x), x])).values()].sort((a, b) => compare(a.file, b.file) || compare(a.path, b.path) || compare(a.code, b.code));
  const errors = unique.filter(x => !x.warning).length, warnings = unique.length - errors;
  return { ok: errors === 0, errors, warnings, issues: unique };
}

function checkLegacy(pack, file, tables, add, read) {
  const l = pack.legacy;
  const equal = (actual, expected, at) => { if (!isDeepStrictEqual(actual, expected)) add(file, at, 'legacy_drift'); };
  equal(l.event, NQ_EVENT, '/legacy/event');
  equal(l.storagePrefix, 'hp3d.nq', '/legacy/storagePrefix');
  for (const [k, v] of Object.entries(STORAGE_KEYS)) equal(l.storageKeys?.[k], v, '/legacy/storageKeys/' + k);
  // NQOD2 shares the uniform key with D1 through NQ_LOOK_STORAGE.
  const literals = { roletasks: 'js/nq/role/tasks.js', uniform: 'js/shared/nq_looks.js', sync: 'js/nq/board/sync.js' };
  for (const [k, src] of Object.entries(literals)) {
    const raw = read(src, { live: true, atFile: file, at: '/legacy/storageKeys/' + k });
    const key = raw?.match(/['"](hp3d\.nq\.[a-z]+\.v1)['"]/u)?.[1];
    if (raw !== null) equal(l.storageKeys?.[k], key, '/legacy/storageKeys/' + k);
  }
  equal(l.cellIds, CELL_IDS, '/legacy/cellIds');
  equal(l.cellPrefix, 'nq_', '/legacy/cellPrefix');
  equal(l.teacherPrefix, 'nq_t', '/legacy/teacherPrefix');
  equal(l.qaApiKey, 'nq', '/legacy/qaApiKey');
  const teachers = tables.get(pack.teachers?.json);
  if (Array.isArray(teachers?.teachers)) equal(l.teacherIds, teachers.teachers.map(t => t.id), '/legacy/teacherIds');
  // legacy.flag.default/syncDefault are HISTORICAL facts (pre-release defaults, frozen false — tests/schoolpack/sp_nq_drift.test.mjs);
  // the live NQ_DEFAULT may be flipped by the release commit, so do not mirror it here.
  equal(l.flag?.default, false, '/legacy/flag/default');
  equal(l.flag?.syncDefault, false, '/legacy/flag/syncDefault');
  if (!nqEnabled('?' + l.flag?.param + '=1') || nqEnabled('?' + l.flag?.param + '=0')) add(file, '/legacy/flag/param', 'legacy_drift');
  if (!nqSyncEnabled('?' + l.flag?.param + '=1&' + l.flag?.syncParam + '=1')
      || nqSyncEnabled('?' + l.flag?.param + '=1&' + l.flag?.syncParam + '=0')) add(file, '/legacy/flag/syncParam', 'legacy_drift');
  const ceremony = read('js/nq/shared/ceremony.js', { live: true, atFile: file, at: '/legacy/flag' });
  for (const k of ['qaDate', 'qaCeremony']) if (ceremony !== null && !ceremony.includes("'" + l.flag?.[k] + "'")) add(file, '/legacy/flag/' + k, 'legacy_drift');
  equal(l.site?.module, 'js/nq/site.js', '/legacy/site/module');
  equal(pack.map?.site?.module, 'js/nq/site.js', '/map/site/module');
  equal(l.site?.poly, POLY, '/legacy/site/poly');
  equal(l.site?.gate, SITE.gate, '/legacy/site/gate');
  equal(l.site?.flagpole, SITE.flagpole, '/legacy/site/flagpole');
  equal(l.site?.centre, SITE.yard.centre, '/legacy/site/centre');
  equal(pack.map?.center, SITE.yard.centre, '/map/center');
  const visit = tables.get(pack.content?.visit);
  if (visit) equal(l.visit?.titleId, visit.title, '/legacy/visit/titleId');
  const tracker = read('js/nq/visit/tracker.js', { live: true, atFile: file, at: '/legacy/visit/badgeId' });
  if (tracker !== null) equal(l.visit?.badgeId, tracker.match(/badge:\s*['"]([^'"]+)['"]/)?.[1], '/legacy/visit/badgeId');
  const server = read('server/src/api/nq_board.js', { live: true, atFile: file, at: '/legacy/server' });
  if (server !== null) {
    equal(l.server?.board, server.match(/app\.http\.get\(['"]([^'"]+)['"]/)?.[1], '/legacy/server/board');
    equal(l.server?.table, server.match(/FROM\s+(nq_[a-z_]+)/)?.[1], '/legacy/server/table');
  }
  if (Object.hasOwn(l.server ?? {}, 'look') || Object.hasOwn(l.server ?? {}, 'id')) add(file, '/legacy/server', 'legacy_drift');
  equal(l.serverPlanned, { look: '/v1/nq/look', id: '/v1/nq/id' }, '/legacy/serverPlanned');
  const rules = identity.NQ_RULES ?? { founded: 1920, gradeSpan: 3 };
  equal(pack.founded, rules.founded, '/founded'); equal(pack.gradeSpan, rules.gradeSpan, '/gradeSpan');
}

export function formatIssue(issue) {
  return issue.file + ':' + issue.path + ' ' + issue.code + (issue.warning ? ' warn' : '');
}

export function main(args = process.argv.slice(2)) {
  const options = {};
  let jsonOutput = false, all = false;
  try {
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--json') jsonOutput = true;
      else if (arg === '--all') all = true;
      else if (arg === '--root' || arg === '--refs') {
        if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error('option_value');
        options[arg.slice(2)] = args[++i];
      } else if (!arg.startsWith('-') && !options.id && /^[a-z0-9_]{3,40}$/.test(arg) && !arg.startsWith('_')) options.id = arg;
      else throw new Error('argument');
    }
    if (all && options.id) throw new Error('selection');
    const result = validate(options);
    if (jsonOutput) console.log(JSON.stringify(result, null, 2));
    else for (const issue of result.issues) console.log(formatIssue(issue));
    return result.ok ? 0 : 1;
  } catch (error) {
    console.error('usage: validate.mjs [--all|<id>] [--root dir] [--refs dir] [--json] (' + error.message + ')');
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = main();
