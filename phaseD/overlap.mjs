import * as HPW from './env.mjs';
// overlap.mjs — hold READY jobs behind RUNNING writers, on all five queues.
// node overlap.mjs          scan now, then every five minutes
// node overlap.mjs --dry    one read-only scan (including authoritative VPS queues)
// node overlap.mjs --coverage   read-only parser inventory of jobs/*.md
// No git, container, runner or spec mutations. Importing this module never starts it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
export const PD = HPW.HPW_PD;
const KEY = `${HPW.HPW_SSH_KEY}`;
const REMOTE_Q = '/srv/hp/work/phaseD/box/queue';
const REMOTE_LOG = '/srv/hp/work/phaseD/final_gate.laptop.log';
export const LANES = [
  { name: 'vps1', dir: `${PD}/box/queue-vps`, ssh: ['-i', KEY, '-p', '26266', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', 'root@103.161.17.27'] },
  { name: 'vps2', dir: `${PD}/box/queue-vps2`, ssh: ['-i', KEY, '-p', '6032', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', 'root@160.22.106.84'] },
  { name: 'laptop', dir: `${PD}/box/queue2` },
  { name: 'laptop-legacy', dir: `${PD}/box/queue` },
  { name: 'host', dir: `${PD}/jobs/queue`, host: true },
];
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const names = (d) => { try { return fs.readdirSync(d); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
const hm = () => new Date().toTimeString().slice(0, 5);
const escapeRE = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const sh = (s) => `'${String(s).replace(/'/g, `'"'"'`)}'`;

export function expandBraces(s) {
  const start = s.indexOf('{');
  if (start < 0) return [s];
  let depth = 0, end = start, split = [], at = start + 1;
  for (; end < s.length; end++) {
    if (s[end] === '{') depth++;
    if (s[end] === '}' && --depth === 0) break;
    if (s[end] === ',' && depth === 1) { split.push(s.slice(at, end)); at = end + 1; }
  }
  if (end === s.length || !split.length) return [s];
  split.push(s.slice(at, end));
  const expanded = split.flatMap((v) => expandBraces(s.slice(0, start) + v + s.slice(end + 1)));
  if (expanded.length > 1024) throw new Error('brace expansion exceeds 1024 alternatives');
  return expanded;
}

export function normalizePath(s) {
  s = s.trim().replace(/^[`"']|[`"']$/g, '').replace(/[,. ;]+$/, '').replace(/\\/g, '/').replace(/:\d+(?:-\d+)?$/, '');
  s = s.replace(/^\/work\/repo\//i, '').replace(/^C:\/Users\/Admin\/hp-world\//i, '')
    .replace(/^C:\/Users\/Admin\/hp-world-work\/phaseD\/jobs\/wt\/[^/]+\//i, '');
  if (/^(?:\/work\/(?:attach|evidence|base)|https?:|file:|\$)/i.test(s)) return null;
  s = s.replace(/<[^>]+>/g, '*');
  if (/[\s`"'()=;:]/.test(s.replace(/^[A-Za-z]:/, '')) || !s || s.includes('...') || s.includes('…')) return null;
  // Specs often permit a root directory without spelling its trailing slash.
  if (/^(?:js|server|tests|tools|docs|css|assets(?:_lite)?|content|lib|audit|scripts|data|src|public|\.github)$/i.test(s)) s += '/';
  if (!s.includes('/') && !/^(?:[\w.*?{}[\],-]+\.(?:md|m?js|cjs|json|json5|html?|css|svg|png|webp|jpe?g|glb|gltf|ogg|wav|sql|py|sh|ps1|ya?ml|txt|ts|tsx|jsx|lock|toml|ini)|\.[\w.-]+|Dockerfile|Makefile|LICENSE|NOTICE|COPYING)$/i.test(s)) return null;
  const dir = s.endsWith('/') || (!/\.[^/]+$/.test(s) && !/[?*\]}]$/.test(s) && s.includes('/'));
  s = path.posix.normalize(s).replace(/^\.\//, '').replace(/\/$/, '').toLowerCase();
  if (s === '..' || s.startsWith('../')) return null;
  return dir ? `${s}/**` : s;
}

function pathsIn(text) {
  // Backticks protect commas inside brace globs. Bare lists are also common.
  const candidates = [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
  const rest = text.replace(/`[^`\n]*`/g, ' ');
  const bare = [...rest.matchAll(/(?:[A-Za-z]:[\\/]|\/work\/repo\/|\.\/)?[\w.*?\[\]{}<>-]+(?:[\\/][\w.*?\[\]{}<>,+-]+)*\/?/g)];
  candidates.push(...bare.filter((m) => {
    const p = m[0];
    if (/^(?:js|server|tests|tools|docs|css|assets(?:_lite)?|content|lib|audit|scripts|data|src|public|\.github)[.]?$/i.test(p)) {
      // A list item "tests" means the directory; "tests under tests/net/"
      // describes the narrower following path and must not become tests/**.
      return /(?:^|[:,;(])\s*(?:(?:and|plus|only|new|existing|create|edit|allow)\s+)*$/i.test(rest.slice(0, m.index)) &&
        /^\s*(?:[,;.)]|$)/.test(rest.slice(m.index + p.length));
    }
    return !p.includes('/') || /^(?:[A-Za-z]:|\/work\/repo|\.?\/?(?:js|server|tests|tools|docs|css|assets(?:_lite)?|content|lib|audit|scripts|data|src|public|\.github))\//i.test(p);
  }).map((m) => m[0]));
  let previous = '';
  return candidates.flatMap((candidate) => {
    // A common image list writes the basename once, then just -64.webp etc.
    if (/^-\d+\.(?:png|webp|avif|jpe?g)$/i.test(candidate)) {
      if (!/-\d+\.[^/.]+$/.test(previous)) return [];
      candidate = previous.replace(/-\d+\.[^/.]+$/, candidate);
    }
    if (candidate.includes('/')) previous = candidate;
    return expandBraces(candidate);
  }).map(normalizePath).filter(Boolean);
}

/** Only permission sections count: facts, REQUIRES, examples and deny lists do not. */
export function parseAllowlist(text, { resolveSpec, name = '', seen = new Set() } = {}) {
  if (typeof text !== 'string') return { paths: [], unknown: true, inherited: [] };
  if (seen.has(name)) return { paths: [], unknown: true, inherited: [] };
  seen = new Set(seen).add(name);
  const out = new Set(), inherited = new Set();
  let section = false, level = 0, mode = false, fenced = false, unresolved = false, paragraph = false, parentLevel = 0, paragraphIndent = 0;
  const addPaths = (value) => {
    try { for (const p of pathsIn(value)) out.add(p); }
    catch { unresolved = true; } // Bounded/unsupported globs cannot become a partial known scope.
  };
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (/^\s*```/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const raw = line.replace(/\*\*/g, ''), plain = fold(raw);
    const head = plain.match(/^(#{1,6})\s+(.+)/);
    if (paragraph && !line.trim()) { section = false; mode = false; paragraph = false; }
    if (paragraph && /^\s*\d+[.)]\s/.test(line) && line.search(/\S/) <= paragraphIndent) { section = false; mode = false; paragraph = false; }
    if (head) {
      if (section && head[1].length <= level) { section = false; mode = false; }
      parentLevel = head[1].length;
      if (section && (/^(?:forbidden|deny\b|denylist|must not|do not|out of scope)\b/.test(head[2]) || /\bread[- ]only\b/.test(head[2]))) mode = false;
      if (/^(?:files\b|(?:widened )?allow[- ]?list|allowed writes|writes\b|write scope|files you may edit|editable files|pham vi(?:\s|:)|scope (?:for this round|widening for this round))/.test(head[2]) &&
          !/\b(?:read[- ]only|forbidden|must not|do not)\b/.test(head[2])) {
        section = true; level = head[1].length; mode = true; paragraph = false;
      }
    }
    const content = plain.replace(/^\s*(?:(?:[-*+]|\d+[.)])\s*)?/, '');
    const deny = /^(?:must not|must never|do not|never (?:edit|touch|create)|forbidden|deny\b|denylist|not allowed|out of scope|read[- ]only\b|no\b|helper scripts|khong (?:duoc |sua|cham)|`?[^\s`]+\.md`?\s+(?:denylist|exclusions))/.test(content);
    const anchoredAllow = /^(?:may (?:edit|create|touch|append)|can (?:edit|create)|allowed (?:files|paths|writes)|(?:host repo )?allow[- ]?list|files you may edit|files\s*:|writes\s*:|pham vi\s*:|append[- ]only\s*:|(?:write|edit|create|touch) only\s+(?!(?:inside|within|under|to)\b)|you may (?:only )?(?:edit|touch|create))/.test(content);
    // These are explicit scope declarations embedded in a prose paragraph. Do
    // not infer permissions from generic "fix X" or "read X" task instructions.
    const inline = plain.match(/\b(?:host repo allow[- ]?list\s*:|allowed (?:files|paths|writes)\s+(?:are\b|:)|(?:git diff[^\n]*?`\s+)?lists? only (?:the allowed |these )?files\b)|(?:^|[.!?]\s+)write only\s+(?!(?:inside|within|under|to)\b)/);
    const allow = anchoredAllow || Boolean(inline);
    if (!section && allow && (/:/.test(line) || /\b(?:are|write only|lists? only)\b/.test(plain))) {
      section = true; mode = true; level = parentLevel; paragraph = true; paragraphIndent = line.search(/\S/);
    }
    if (section && deny) mode = false;
    if (section && allow) mode = true;
    const continuation = /^\s*(?:[-*+]\s+|(?:`|(?:[A-Za-z]:)?[\w.*?{}[\],-]+[\\/]))/.test(raw);
    if (section && mode && !head && !deny && (!paragraph || allow || continuation)) {
      // Do not promote inline NOT/read-only references into the editable set.
      const start = !anchoredAllow && inline ? inline.index : 0;
      const scopeText = raw.slice(start).replace(/\bexcept\s+`[^`]+`/gi, '');
      const positive = scopeText.split(/\b(?:not|must not|do not|never (?:edit|touch|create)|read[- ]only|forbidden|deny(?:list)?|denied|everything else|explicit denylist|shared exclusions?|still forbidden|no\b|nothing else)\b/i)[0];
      addPaths(positive);
      if (/\b(?:not|must not|do not|read[- ]only|forbidden|deny(?:list)?|denied|explicit denylist|shared exclusions?)\b/i.test(scopeText)) mode = false;
    }
    // Short follow-ups sometimes put their entire scope in the title (E15FU).
    if (head && /\bchi\s+\S/.test(plain) && /base/.test(plain)) {
      const p = line.search(/chỉ\s+/i);
      if (p >= 0) addPaths(line.slice(p));
    }
    if (section && /only permitted existing-file edit.*KNOWLEDGE\.md/i.test(line)) out.add('knowledge.md');
    // Follow only explicit inheritance, never a casual "read X.md" reference.
    const inherit = line.match(/(?:allowlist\s+(?:as in|unchanged from)|same\s+(?:allowed\/forbidden files|allowed files|allowlist|files)\s+as)\s+(.+)/i);
    if (inherit) {
      const first = inherit[1].match(/^`?(?:phaseD\/)?(?:jobs\/)?([A-Za-z0-9_.-]+)\b/);
      const refs = first ? [first[1].endsWith('.md') ? first[1] : `${first[1]}.md`] : [];
      for (const ref of refs.filter((r) => !/REPORT|KNOWLEDGE/i.test(r))) {
        const source = resolveSpec?.(ref);
        if (source == null) { unresolved = true; continue; }
        const parsed = parseAllowlist(source, { resolveSpec, name: ref, seen });
        inherited.add(ref); parsed.inherited.forEach((r) => inherited.add(r));
        parsed.paths.forEach((p) => out.add(p));
        unresolved ||= parsed.unknown;
      }
    }
  }
  return { paths: [...out].sort(), unknown: unresolved || out.size === 0, inherited: [...inherited].sort() };
}

export function specCoverage(dir = `${PD}/jobs`) {
  const resolveSpec = (f) => { try { return fs.readFileSync(path.join(dir, path.basename(f)), 'utf8'); } catch { return null; } };
  const specs = names(dir).filter((f) => f.endsWith('.md')).sort().map((file) => ({ file, ...parseAllowlist(resolveSpec(file), { resolveSpec, name: file }) }));
  return { total: specs.length, parsed: specs.filter((s) => !s.unknown).length, unknown: specs.filter((s) => s.unknown).map((s) => s.file), specs };
}

// Language intersection, rather than filesystem expansion: jobs can CREATE files.
// Segment-NFA product supports *, **, ?, [] and the expanded brace alternatives.
function charTokens(pattern) {
  const tokens = [];
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*') tokens.push({ star: true, accepts: () => true });
    else if (c === '?') tokens.push({ accepts: () => true });
    else if (c === '[' && pattern.indexOf(']', i + 1) >= 0) {
      const end = pattern.indexOf(']', i + 1), cls = pattern.slice(i + 1, end).replace(/^!/, '^');
      let re; try { re = new RegExp(`^[${cls}]$`); } catch { re = /^$/; }
      tokens.push({ accepts: (v) => re.test(v) }); i = end;
    } else tokens.push({ accepts: (v) => v === c });
  }
  return tokens;
}
const segmentCache = new Map();
function segmentShared(a, b) {
  const key = `${a}\n${b}`;
  if (segmentCache.has(key)) return segmentCache.get(key);
  const A = charTokens(a), B = charTokens(b);
  // Endpoints and adjacent code units cover class intersections whose only
  // witness is an interior Unicode character rather than an ASCII sample.
  const boundaries = (a + b).split('').flatMap((c) => [-1, 0, 1].map((n) => c.charCodeAt(0) + n).filter((n) => n > 0 && n <= 65535).map((n) => String.fromCharCode(n)));
  const alphabet = [...new Set(['x', 'a', '0', ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), ...boundaries])].filter((c) => c !== '/');
  const queue = [[0, 0, '']], visited = new Set();
  for (let q = 0; q < queue.length; q++) {
    const [i, j, word] = queue[q], k = `${i},${j},${Boolean(word)}`;
    if (visited.has(k)) continue;
    visited.add(k);
    if (i === A.length && j === B.length && word) { segmentCache.set(key, word); return word; }
    if (A[i]?.star) queue.push([i + 1, j, word]);
    if (B[j]?.star) queue.push([i, j + 1, word]);
    if (!A[i] || !B[j]) continue;
    const c = alphabet.find((v) => A[i].accepts(v) && B[j].accepts(v));
    if (c !== undefined) queue.push([A[i].star ? i : i + 1, B[j].star ? j : j + 1, word + c]);
  }
  segmentCache.set(key, null); return null;
}
export function sharedPath(a, b) {
  if (a === b && !/[*?[]/.test(a)) return a;
  const A = a.split('/'), B = b.split('/'), queue = [[0, 0, []]], visited = new Set();
  for (let q = 0; q < queue.length; q++) {
    const [i, j, parts] = queue[q], key = `${i},${j}`;
    if (visited.has(key)) continue;
    visited.add(key);
    if (i === A.length && j === B.length) return parts.join('/');
    if (A[i] === '**') queue.push([i + 1, j, parts]);
    if (B[j] === '**') queue.push([i, j + 1, parts]);
    if (i === A.length || j === B.length) continue;
    const word = segmentShared(A[i] === '**' ? '*' : A[i], B[j] === '**' ? '*' : B[j]);
    if (word != null) queue.push([A[i] === '**' ? i : i + 1, B[j] === '**' ? j : j + 1, [...parts, word]]);
  }
  return null;
}
export function sharedPaths(a, b, limit = 5) {
  const found = new Set();
  for (const x of a) for (const y of b) {
    const shared = sharedPath(x, y);
    if (shared) found.add(shared);
    if (found.size >= limit) return [...found];
  }
  return [...found];
}

export function reaches(graph, from, target) {
  const todo = [from], seen = new Set();
  while (todo.length) {
    const tag = todo.pop();
    if (tag === target) return true;
    if (seen.has(tag)) continue;
    seen.add(tag); todo.push(...(graph.get(tag) || []));
  }
  return false;
}
export function holdGuard(ready, running, graph) {
  if (ready === running) return 'self';
  if (ready.replace(/B$/, '') === running.replace(/B$/, '')) return 'twin';
  if (reaches(graph, ready, running)) return 'existing dependency';
  if (reaches(graph, running, ready)) return 'cycle';
  if ([...(graph.unknown || [])].some((tag) => reaches(graph, running, tag))) return 'unknown dependency';
  return null;
}
function edge(graph, a, b) {
  if (!graph.has(a)) graph.set(a, new Set());
  graph.get(a).add(b);
}

// Read assignments as data; never source a queue/spec on the trusted host.
export function assignment(body, key) {
  const matches = [...body.matchAll(new RegExp(`^\\s*(?:export\\s+)?${key}=([^\\r\\n]*)`, 'gm'))];
  if (!matches.length) return '';
  let s = matches.at(-1)[1].trim(), value = '';
  while (s && !s.startsWith('#')) {
    if (s[0] === "'") {
      const end = s.indexOf("'", 1); if (end < 0) throw new Error(`unclosed ${key}`);
      value += s.slice(1, end); s = s.slice(end + 1);
    } else if (s[0] === '"') {
      const m = s.match(/^"((?:\\.|[^"\\])*)"/); if (!m || /(?<!\\)[$`]/.test(m[1])) throw new Error(`dynamic ${key}`);
      value += m[1].replace(/\\([\\"$`])/g, '$1'); s = s.slice(m[0].length);
    } else if (s.startsWith('\\') && s.length > 1) { value += s[1]; s = s.slice(2); }
    else {
      const m = s.match(/^[^\s'"\\]+/);
      if (!m || /[$`;()]/.test(m[0])) throw new Error(`dynamic ${key}`);
      value += m[0]; s = s.slice(m[0].length);
    }
    if (/^\s/.test(s)) { if (s.trim() && !s.trim().startsWith('#')) throw new Error(`complex ${key}`); break; }
  }
  return value;
}
function ere(pattern) {
  const classes = { space: '\\s', digit: '0-9', alnum: 'A-Za-z0-9', alpha: 'A-Za-z', blank: ' \\t', lower: 'a-z', upper: 'A-Z', xdigit: 'A-Fa-f0-9' };
  return new RegExp(pattern.replace(/\[:(\w+):\]/g, (m, c) => classes[c] ?? m), 'm');
}
const logMatches = (pattern, log) => {
  const re = ere(pattern);
  return log.split('\n').some((line) => re.test(line)); // grep -E evaluates physical lines independently.
};
// BOXQ logs use the queue priority + tag; HOSTQ logs use the tag alone.
// An arbitrary prefix would let a different tag such as X-A release A.
export const donePattern = (tag) => `^(BOXQ_DONE ([0-9]+[a-z0-9]*-)?${escapeRE(tag)}|HOSTQ_DONE ${escapeRE(tag)}) `;
const tailLog = (log, offset) => Buffer.from(log, 'utf8').subarray(offset).toString('utf8');
export function managed(body) {
  const begins = [...body.matchAll(/^# OVERLAP_BEGIN(?: [^\r\n]*)?\r?$/gm)];
  const ends = [...body.matchAll(/^# OVERLAP_END\r?(?:\n|$)/gm)];
  if (!begins.length && !ends.length) return { base: body, blockers: [] };
  if (begins.length !== 1 || ends.length !== 1 || ends[0].index <= begins[0].index) throw new Error('incomplete or repeated overlap block');
  const m = begins[0][0].match(/^# OVERLAP_BEGIN ([A-Za-z0-9+/=]+)\r?$/);
  if (!m) throw new Error('bad overlap metadata');
  const data = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
  if (data.v !== 1 || typeof data.base !== 'string' || !Array.isArray(data.blockers)) throw new Error('bad overlap metadata');
  if (data.blockers.some((b) => !b || !/^[A-Za-z0-9_.-]+$/.test(b.tag) || b.pattern !== donePattern(b.tag) || !Number.isSafeInteger(b.offset) || b.offset < 0 ||
      b.shared !== undefined && (!Array.isArray(b.shared) || b.shared.some((p) => typeof p !== 'string')))) throw new Error('bad overlap blocker');
  // vpssync translates visible ARGS/task paths, and an owner may append fields
  // after this block. Metadata is only the source of removed ORIGINAL gates;
  // replaying its saved full queue would silently undo those current fields.
  let base = body.slice(0, begins[0].index) + body.slice(ends[0].index + ends[0][0].length);
  for (const key of ['WAIT_LOG', 'AFTER']) {
    const assignments = new RegExp(`^\\s*(?:export\\s+)?${key}=[^\\r\\n]*(?:\\r?\\n|$)`, 'gm');
    if (new RegExp(`^\\s*(?:export\\s+)?${key}=`, 'm').test(base)) continue;
    const saved = [...data.base.matchAll(assignments)].map((s) => s[0].trim()).join('\n');
    if (saved) base = `${base.trimEnd()}\n${saved}\n`;
  }
  return { ...data, base };
}
function baseGates(job) {
  const { base } = managed(job.body);
  return [assignment(base, job.lane.host ? 'AFTER' : 'WAIT_LOG')].filter(Boolean);
}
export function gateReady(job, log) {
  return baseGates(job).every((g) => logMatches(g, log)) && managed(job.body).blockers.every((b) => logMatches(b.pattern, tailLog(log, b.offset)));
}
export function buildHeldBody(job, additions) {
  const old = managed(job.body), blockers = [...old.blockers];
  for (const b of additions) if (!blockers.some((x) => x.tag === b.tag && x.offset === b.offset)) blockers.push(b);
  const data = { v: 1, base: old.base, blockers }, log = job.logPath ?? (job.lane.ssh ? REMOTE_LOG : `${PD}/final_gate.log`);
  const lines = old.base.replace(/^\s*(?:export\s+)?WAIT_LOG=[^\r\n]*(?:\r?\n|$)/gm, '')
    .replace(job.lane.host ? /^\s*(?:export\s+)?AFTER=[^\r\n]*(?:\r?\n|$)/gm : /$^/, '').trimEnd();
  const checks = baseGates(job).map((g) => `grep -E -- ${sh(g)} ${sh(log)} >/dev/null`);
  for (const b of blockers) checks.push(`{ tail -c +${b.offset + 1} -- ${sh(log)} | grep -E -- ${sh(b.pattern)} >/dev/null; }`);
  // A static false first assignment keeps overflow/stallwatch's regex-only readers
  // conservative. Actual runners source this block and evaluate EVERY gate.
  const block = [`# OVERLAP_BEGIN ${Buffer.from(JSON.stringify(data)).toString('base64')}`, "WAIT_LOG='a^'",
    ...(job.lane.host ? ["AFTER='a^'"] : []), `if ${checks.join(' &&\n   ')}; then`, `  WAIT_LOG=${sh(blockers.at(-1).pattern)}`, 'fi',
    ...(job.lane.host ? ['AFTER="$WAIT_LOG"'] : []), '# OVERLAP_END'];
  return `${lines}\n\n${block.join('\n')}\n`;
}

export function dependencyGraph(jobs, rules = {}, log) {
  const graph = new Map(), tags = new Set([...jobs.map((j) => j.tag), ...Object.keys(rules), ...Object.values(rules).flat()]);
  const events = ['DEPS_OK', 'NOIBO_MERGED', 'APPROACH_OK', 'BOXQ_DONE', 'HOSTQ_DONE'];
  graph.unknown = new Set(); graph.errors = [];
  const depend = (job, tag) => {
    edge(graph, job, tag);
    // Only a declared dependency expands to its fix/follow-up family. Similar
    // names alone do not prove that A must wait for AF.
    for (const active of tags) if (active !== job && new RegExp(`^${escapeRE(tag)}(?:FU|F|c|B)+$`).test(active)) edge(graph, job, active);
  };
  for (const [tag, deps] of Object.entries(rules)) for (const dep of deps) {
    depend(tag, dep);
  }
  for (const job of jobs) {
    for (const b of managed(job.body).blockers) {
      // A completed overlap hold is history, not a declared dependency. A new
      // run of the same writer must receive a fresh completion cursor.
      if (log === undefined || !logMatches(b.pattern, tailLog(log, b.offset))) edge(graph, job.tag, b.tag);
    }
    let gates;
    try { if (job.gateError) throw new Error(job.gateError); gates = baseGates(job); gates.forEach(ere); }
    catch (e) { graph.unknown.add(job.tag); graph.errors.push(`${job.tag}: ${e.message}`); continue; }
    for (const gate of gates) {
      const patterns = [ere(gate)];
      // Dependency identity is the event and job identifier. Its rc/SHA/time
      // requirement must not hide an edge just because a probe suffix differs.
      const identity = gate.match(/^(\S+)\s+(\S+)(?:\s|$)/);
      let understood = false;
      if (identity) {
        try {
          const event = ere(`^(?:${identity[1]})$`);
          if (events.some((name) => event.test(name))) { patterns.push(ere(`${identity[1]} ${identity[2]} `)); understood = true; }
        } catch { /* Complex identity grammars are conservatively marked unknown below. */ }
      }
      if (!understood && /DEPS_OK|NOIBO_MERGED|APPROACH_OK|BOXQ_DONE|HOSTQ_DONE|\(BOXQ\|HOSTQ\)_DONE/.test(gate)) {
        graph.unknown.add(job.tag); graph.errors.push(`${job.tag}: unsupported dependency gate identity`);
      }
      for (const tag of tags) if (tag !== job.tag && events.some((event) =>
        [tag, `09-${tag}`, ...jobs.filter((j) => j.tag === tag).map((j) => j.base).filter(Boolean)]
          .some((id) => patterns.some((re) => re.test(`${event} ${id} rc=0 sha 00:00 `))))) depend(job.tag, tag);
    }
  }
  return graph;
}

function queueArguments(body) {
  const start = [...body.matchAll(/^\s*(?:export\s+)?ARGS\s*=\s*\(/gm)].at(-1);
  if (!start) return [];
  const args = [];
  let word = '', active = false, quote = '', depth = 0;
  const push = () => { if (active) args.push(word); word = ''; active = false; };
  for (let i = start.index + start[0].length; i < body.length; i++) {
    const c = body[i];
    if (quote) {
      if (c === quote) quote = '';
      else if (quote === '"' && c === '\\' && /[\\"$`\n]/.test(body[i + 1] ?? '')) { if (body[++i] !== '\n') word += body[i]; }
      else word += c;
    } else if (c === '\\' && i + 1 < body.length) { if (body[++i] !== '\n') { word += body[i]; active = true; } }
    else if (c === '"' || c === "'") { quote = c; active = true; }
    else if (c === '#' && !active) { const end = body.indexOf('\n', i); if (end < 0) break; i = end; }
    else if (c === '(') { depth++; word += c; active = true; }
    else if (c === ')' && depth) { depth--; word += c; }
    else if (c === ')') { push(); return args; }
    else if (/\s/.test(c)) push();
    else { word += c; active = true; }
  }
  throw new Error('unclosed ARGS');
}
function argument(args, key) {
  const i = args.findIndex((v) => v === `--${key}` || v.startsWith(`--${key}=`));
  return i < 0 ? '' : args[i] === `--${key}` ? args[i + 1] ?? '' : args[i].slice(key.length + 3);
}
export function queueJob(entry, lane, { pd = PD } = {}) {
  const base = managed(entry.body).base;
  const args = lane.host ? [] : queueArguments(base);
  const tag = lane.host ? assignment(base, 'ID') : argument(args, 'tag') || entry.base.replace(/^\d+[a-z0-9]*-/, '');
  if (!/^[A-Za-z0-9_.-]+$/.test(tag)) throw new Error(`invalid tag in ${lane.name}/${entry.base}`);
  let spec = lane.host ? `${pd}/jobs/${tag}.md` : argument(args, 'task-file');
  spec = spec.replace(/\\/g, '/').replace(/^\/srv\/hp\/work\/phaseD\//, `${pd}/`).replace(/^\/c\/Users\/Admin\/hp-world-work\/phaseD\//i, `${pd}/`);
  if (!spec) spec = `${pd}/jobs/${tag}.md`;
  // Job specs are the sole inputs: never follow paths into another checkout.
  if (path.dirname(path.resolve(spec)).toLowerCase() !== path.resolve(pd, 'jobs').toLowerCase()) throw new Error(`spec outside jobs/: ${tag}`);
  return { ...entry, lane, tag, spec };
}
export function localEntries(dir, { unsent = false } = {}) {
  const files = names(dir), bases = new Set(files.filter((f) => /\.(?:job|running)$/.test(f)).map((f) => f.replace(/\.[^.]+$/, '')));
  const out = [];
  for (const base of [...bases].sort()) {
    if (!/^[A-Za-z0-9_.-]+$/.test(base)) continue;
    const state = files.includes(`${base}.running`) ? 'running' : files.includes(`${base}.done`) ? 'done' : 'job';
    if (state === 'done' || unsent && state !== 'job') continue;
    try { out.push({ base, state, body: fs.readFileSync(`${dir}/${base}.${state}`, 'utf8'), file: `${dir}/${base}.${state}` }); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  return out;
}

const SNAPSHOT_PY = `import os,json\nq=${JSON.stringify(REMOTE_Q)}\nnames=set(os.listdir(q))\nentries=[]\nfor b in sorted({n.rsplit('.',1)[0] for n in names if n.endswith(('.job','.running'))}):\n s='running' if b+'.running' in names else 'done' if b+'.done' in names else 'job'\n if s=='done': continue\n try:\n  with open(q+'/'+b+'.'+s,encoding='utf-8',newline='') as f: body=f.read()\n except FileNotFoundError: continue\n entries.append(dict(base=b,state=s,body=body,file=q+'/'+b+'.'+s))\nwith open(${JSON.stringify(REMOTE_LOG)},encoding='utf-8',newline='') as f: log=f.read()\nprint(json.dumps(dict(entries=entries,log=log)))`;
async function sshPython(lane, script) {
  const encoded = Buffer.from(script).toString('base64');
  const command = `python3 -c ${sh(`import base64;exec(base64.b64decode('${encoded}'))`)}`;
  const result = await exec('ssh', [...lane.ssh, command], { encoding: 'utf8', windowsHide: true, timeout: 45000, maxBuffer: 16 << 20 });
  return result.stdout;
}
export async function snapshots(lanes = LANES, { log = rd(`${PD}/final_gate.log`), remoteRead = (l) => sshPython(l, SNAPSHOT_PY) } = {}) {
  const settled = await Promise.allSettled(lanes.map(async (lane) => {
    if (!lane.ssh) return { lane, entries: localEntries(lane.dir), log };
    const remote = JSON.parse(await remoteRead(lane)), remoteBases = new Set(remote.entries.map((j) => j.base));
    const unsent = localEntries(lane.dir, { unsent: true }).filter((j) => !remoteBases.has(j.base)).map((j) => ({ ...j, unsent: true }));
    return { lane, entries: [...remote.entries, ...unsent], log: remote.log };
  }));
  const out = [], errors = [];
  for (let i = 0; i < settled.length; i++) {
    const r = settled[i];
    if (r.status === 'fulfilled') out.push(r.value);
    else {
      errors.push(`${lanes[i].name}: ${r.reason.message.split('\n')[0]}`);
      // Mirrors can still protect other lanes; never edit a failed VPS lane.
      let entries = [];
      try { entries = localEntries(lanes[i].dir).filter((j) => j.state === 'running'); }
      catch (e) { errors.push(`${lanes[i].name} mirror: ${e.message}`); }
      out.push({ lane: lanes[i], entries, log, failed: true });
    }
  }
  return { snapshots: out, errors };
}

// Unlike plain rename, these primitives REQUIRE an existing destination. If a
// runner wins the race (.job -> .running), no new .job can be recreated.
const EXCHANGE_PY = `import ctypes,errno,os,sys\ndef mv_existing(tmp,f):\n libc=ctypes.CDLL(None,use_errno=True)\n if sys.platform=='darwin':\n  rc=libc.renamex_np(os.fsencode(tmp),os.fsencode(f),2)\n else:\n  rc=libc.renameat2(-100,os.fsencode(tmp),-100,os.fsencode(f),2)\n if rc==0: return True\n n=ctypes.get_errno()\n if n==errno.ENOENT: return False\n raise OSError(n,os.strerror(n))\n`;
export function moveExisting(tmp, file) {
  return execFileSync('python3', ['-c', `${EXCHANGE_PY}\nimport sys\nprint('OK' if mv_existing(sys.argv[1],sys.argv[2]) else 'SKIP')`, tmp, file], { encoding: 'utf8', timeout: 15000 }).trim() === 'OK';
}
/** Optimistic compare-and-replace, immediately rechecking .running/.done. */
export function replaceLocal(job, body, { beforeCommit = () => {} } = {}) {
  const file = job.file, stem = file.replace(/\.job$/, '');
  if (!file.endsWith('.job')) return false;
  const safe = () => !fs.existsSync(`${stem}.running`) && !fs.existsSync(`${stem}.done`) && rd(file) === job.body && fs.existsSync(file);
  if (!safe()) return false;
  const tmp = `${path.dirname(file)}/.${path.basename(file)}.overlap-${process.pid}-${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tmp, body, { flag: 'wx', mode: fs.statSync(file).mode });
    beforeCommit();
    if (!safe()) return false;
    return moveExisting(tmp, file);
  } finally { try { fs.unlinkSync(tmp); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
}
export function remoteReplacementScript(job, body, queue = REMOTE_Q) {
  const payload = Buffer.from(JSON.stringify({ base: job.base, before: job.body, after: body })).toString('base64');
  // Atomic temp-file + mv, requiring the .job target to still exist. The final
  // comparison also prevents clobbering an owner's gate edit observed meanwhile.
  return `${EXCHANGE_PY}\nimport json,base64,tempfile,stat\np=json.loads(base64.b64decode('${payload}'))\nq=${JSON.stringify(queue)}\nb=p['base']\nassert b and all(c.isalnum() or c in '._-' for c in b)\nf=q+'/'+b+'.job'\ndef safe():\n if os.path.exists(q+'/'+b+'.running') or os.path.exists(q+'/'+b+'.done'): return False\n try:\n  with open(f,encoding='utf-8',newline='') as r: return r.read()==p['before']\n except FileNotFoundError: return False\ntmp=None\ntry:\n if not safe(): print('SKIP')\n else:\n  fd,tmp=tempfile.mkstemp(prefix='.'+b+'.overlap-',suffix='.tmp',dir=q)\n  os.fchmod(fd,stat.S_IMODE(os.stat(f).st_mode))\n  with os.fdopen(fd,'w',encoding='utf-8',newline='') as w:\n   w.write(p['after']); w.flush(); os.fsync(w.fileno())\n  print('OK' if safe() and mv_existing(tmp,f) else 'SKIP')\nfinally:\n if tmp and os.path.exists(tmp): os.unlink(tmp)`;
}
async function replaceRemote(job, body) {
  return (await sshPython(job.lane, remoteReplacementScript(job, body))).trim() === 'OK';
}

export function pendingReleases(log) {
  const held = new Map();
  for (const m of log.matchAll(/^OVERLAP_(HOLD|RELEASE) (\S+) behind ([^\s:]+)(?=:| |$).*$/gm)) {
    const key = `${m[2]}\n${m[3]}`;
    if (m[1] === 'HOLD') {
      const cursor = m[0].match(/ \(overlap from=(\d+)\)$/);
      held.set(key, { ready: m[2], running: m[3], offset: cursor ? Number(cursor[1]) : Buffer.byteLength(log.slice(0, m.index + m[0].length)) });
    }
    else held.delete(key);
  }
  return [...held.values()].filter((h) => logMatches(donePattern(h.running), tailLog(log, h.offset)));
}

function missingHoldRecords(jobs, log) {
  const noted = new Map(), lines = [];
  for (const m of log.matchAll(/^OVERLAP_HOLD (\S+) behind ([^\s:]+):.*$/gm)) {
    const offset = Number(m[0].match(/ \(overlap from=(\d+)\)$/)?.[1] ?? 0);
    noted.set(`${m[1]}\n${m[2]}`, offset);
  }
  // A queue replacement may succeed just before a log append fails. Its own
  // metadata is a durable record while it remains queued/running.
  for (const j of jobs) for (const b of managed(j.body).blockers) {
    const key = `${j.tag}\n${b.tag}`;
    if (noted.has(key) && noted.get(key) >= b.offset) continue;
    lines.push(`OVERLAP_HOLD ${j.tag} behind ${b.tag}: ${(b.shared || []).slice(0, 5).join(', ')} (overlap from=${b.offset})`);
    noted.set(key, b.offset);
  }
  return lines;
}

export async function scan({ dry = false, pd = PD, lanes = LANES, collect = snapshots, writeLocal = replaceLocal, writeRemote = replaceRemote,
  emit = (line) => { console.log(line); if (!dry) fs.appendFileSync(`${pd}/final_gate.log`, `${line}\n`); } } = {}) {
  const log = rd(`${pd}/final_gate.log`), coverage = specCoverage(`${pd}/jobs`), parsedByFile = new Map(coverage.specs.map((s) => [s.file.toLowerCase(), s]));
  const snapshot = await collect(lanes, { log }), jobs = [], errors = [...snapshot.errors];
  for (const s of snapshot.snapshots) for (const e of s.entries) {
    try {
      const job = queueJob(e, s.lane, { pd });
      job.logPath = s.lane.ssh ? REMOTE_LOG : `${pd}/final_gate.log`;
      job.ready = false;
      try { job.ready = e.state === 'job' && !s.failed && gateReady(job, e.unsent ? log : s.log); }
      catch (error) { job.gateError = error.message; }
      job.allowlist = parsedByFile.get(path.basename(job.spec).toLowerCase()) ?? { unknown: true, paths: [] };
      jobs.push(job);
    } catch (e) { errors.push(`${s.lane.name}: ${e.message}`); }
  }
  const running = jobs.filter((j) => j.state === 'running'), ready = jobs.filter((j) => j.ready);
  const unknownSeen = new Set([...log.matchAll(/^OVERLAP_UNKNOWN \S+ spec=(\S+)/gm)].map((m) => m[1]));
  for (const j of [...running, ...ready]) if (j.allowlist.unknown && !unknownSeen.has(j.spec)) {
    emit(`OVERLAP_UNKNOWN ${j.tag} spec=${j.spec} (no parseable allowlist; never blocked)`); unknownSeen.add(j.spec);
  }
  let releaseLog = log;
  for (const line of missingHoldRecords(jobs, log)) { emit(line); releaseLog += `${line}\n`; }
  for (const r of pendingReleases(releaseLog)) emit(`OVERLAP_RELEASE ${r.ready} behind ${r.running} ${hm()} (overlap)`);
  for (const error of errors) emit(`OVERLAP_ERROR ${error}`);
  let rules = {}; try { rules = JSON.parse(rd(`${pd}/deps.json`) || '{}'); } catch (e) { errors.push(e.message); emit(`OVERLAP_ERROR deps.json: ${e.message}`); }
  const graph = dependencyGraph(jobs, rules, log), decisions = [];
  for (const error of graph.errors) { errors.push(error); emit(`OVERLAP_ERROR gate ${error}`); }
  const offset = Buffer.byteLength(log);
  for (const r of ready.sort((a, b) => a.base.localeCompare(b.base))) {
    if (r.allowlist.unknown) continue;
    const additions = [], holds = [];
    for (const w of running) {
      if (w.allowlist.unknown) continue;
      const shared = sharedPaths(r.allowlist.paths, w.allowlist.paths);
      if (!shared.length) continue;
      const reason = holdGuard(r.tag, w.tag, graph);
      if (reason) { if (dry) emit(`OVERLAP_SKIP ${r.tag} behind ${w.tag}: ${reason}`); continue; }
      additions.push({ tag: w.tag, pattern: donePattern(w.tag), offset, shared });
      holds.push({ ready: r.tag, running: w.tag, shared }); edge(graph, r.tag, w.tag);
    }
    if (!holds.length) continue;
    const body = buildHeldBody(r, additions);
    let applied;
    try { applied = dry || await (r.lane.ssh && !r.unsent ? writeRemote(r, body) : writeLocal(r, body)); }
    catch (e) { errors.push(`${r.lane.name}/${r.tag}: ${e.message.split('\n')[0]}`); emit(`OVERLAP_ERROR ${errors.at(-1)}`); continue; }
    if (!applied) { emit(`OVERLAP_SKIP ${r.tag}: queue changed or started during scan`); continue; }
    for (const h of holds) { emit(`OVERLAP_HOLD ${h.ready} behind ${h.running}: ${h.shared.join(', ')} (overlap from=${offset})`); decisions.push(h); }
  }
  const summary = { running: running.length, ready: ready.length, waiting: jobs.length - running.length - ready.length,
    holds: decisions.length, parsed: coverage.parsed, unknown: coverage.unknown.length, totalSpecs: coverage.total, errors };
  console.log(`OVERLAP_SCAN ${JSON.stringify(summary)}${dry ? ' (dry; no writes)' : ''}`);
  // Keep caches bounded for a long-lived daemon as new specs arrive.
  segmentCache.clear();
  return { ...summary, decisions, coverage };
}

async function main(args) {
  if (args.some((a) => !['--dry', '--coverage', '--help'].includes(a))) throw new Error('usage: node overlap.mjs [--dry | --coverage | --help]');
  if (args.includes('--help')) { console.log('node overlap.mjs: five-minute daemon; --dry: one read-only scan; --coverage: parser inventory'); return; }
  if (args.includes('--coverage')) {
    const { specs, ...summary } = specCoverage(); console.log(JSON.stringify(summary, null, 2)); return;
  }
  if (args.includes('--dry')) { const r = await scan({ dry: true }); if (r.errors.length) process.exitCode = 1; return; }
  for (;;) {
    try { await scan(); } catch (e) { console.error(`OVERLAP_ERROR ${hm()} ${e.message}`); }
    await new Promise((r) => setTimeout(r, 300000));
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
