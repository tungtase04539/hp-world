// Durable, content-free observations. Importing this module performs no IO.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const USAGE_SCHEMA = 'codex-usage/1';
export const MAX_JOURNAL_LINE_BYTES = 16384;
export const MAX_JOURNAL_BYTES = 64 * 1024 * 1024;
const MAX_RECORDS = 65536, MAX_SCOPES = 4096, READ_BYTES = 16384;
const SOURCES = ['usage', 'msg.info.total_token_usage', 'payload.usage'];
const COUNTERS = [
  'input_tokens', 'output_tokens', 'total_tokens', 'cached_input_tokens',
  'cache_read_input_tokens', 'cache_creation_input_tokens', 'reasoning_output_tokens',
  'reasoning_tokens', 'prompt_tokens', 'completion_tokens',
  'input_tokens_details.cached_tokens', 'output_tokens_details.reasoning_tokens',
  'prompt_tokens_details.cached_tokens', 'completion_tokens_details.reasoning_tokens'
];
const ISSUES = new Set([
  'identity_invalid', 'identity_conflict', 'invalid_counter', 'no_recognized_counters',
  'semantics_unknown', 'scope_missing', 'delta_identity_missing', 'semantics_conflict',
  'invalid_event_json', 'stream_line_too_long', 'incomplete_event', 'turn_failed'
]);
const STATES = ['completed', 'failed', 'aborted', 'unknown'];
const RULES = ['turn_total', 'request_total', 'session_total', 'explicit_cumulative', 'explicit_delta', 'ambiguous'];
const hash = s => createHash('sha256').update(s).digest('hex');
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const numeric = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;
const fingerprint = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const failure = code => Object.assign(new Error(`usage journal: ${code}`), { code });
const allowedKeys = (o, keys) => object(o) && Object.keys(o).every(k => keys.includes(k));

function timestamp(now) {
  const at = now();
  if (!Number.isSafeInteger(at) || at < 0) throw failure('invalid_timestamp');
  return at;
}

function identities(event, container, context, issues) {
  const ids = {};
  for (const kind of ['thread', 'session', 'turn', 'request', 'event']) {
    const key = `${kind}_id`;
    const candidates = [event[key], ...(Array.isArray(container) ? container : [container]).map(c => c?.[key])]
      .filter(v => v !== undefined && v !== null);
    const values = [];
    for (const v of candidates) {
      if ((typeof v !== 'string' || !v.length || Buffer.byteLength(v) > 512) &&
          !(typeof v === 'number' && Number.isSafeInteger(v) && v >= 0)) {
        issues.push('identity_invalid'); continue;
      }
      values.push(hash(`${typeof v}:${v}`));
    }
    if (new Set(values).size > 1) issues.push('identity_conflict');
    else if (values.length) ids[kind] = values[0];
    else if (kind === 'thread' && !candidates.length && context.thread) ids.thread = context.thread;
  }
  return ids;
}

// Normalization table (no inference from a chunk number or a tag):
// total_token_usage => cumulative SESSION, with an actual thread/session ID;
// turn.completed + turn_id => cumulative TURN; request.completed + request_id
// => cumulative REQUEST. Explicit usage_semantics can declare cumulative/delta
// on usage / payload.usage; delta also needs an event_id. Everything else is
// semantics-unknown. Field names are preserved; aliases are never synthesized.
function normalize(event, context) {
  const result = [];
  for (const [source, raw, container] of [
    ['usage', event.usage, event],
    ['msg.info.total_token_usage', event.msg?.info?.total_token_usage, [event.msg, event.msg?.info]],
    ['payload.usage', event.payload?.usage, event.payload]
  ]) {
    if (!raw) continue;
    const issues = [], counters = {};
    const identity = identities(event, container, context, issues);
    for (const field of COUNTERS) {
      const [a, b] = field.split('.');
      const v = b ? raw?.[a]?.[b] : raw?.[a];
      if (v === undefined) continue;
      if (numeric(v)) counters[field] = v; else issues.push('invalid_counter');
    }
    if (!Object.keys(counters).length) issues.push('no_recognized_counters');
    const declarations = [event.usage_semantics, ...(Array.isArray(container) ? container : [container]).map(c => c?.usage_semantics)]
      .filter(v => v !== undefined);
    const declared = declarations[0];
    let semantics = 'unknown', rule = 'ambiguous', scope = 'unknown';
    if (source === 'msg.info.total_token_usage') {
      semantics = 'cumulative'; rule = 'session_total'; scope = 'session';
      if (declarations.some(v => v !== 'cumulative')) issues.push('semantics_conflict');
    } else if (declarations.some(v => v !== declared) || (declared !== undefined && !['cumulative', 'delta'].includes(declared))) {
      issues.push('semantics_conflict');
    } else if (declared === 'delta' || (!declared && event.type === 'usage.delta')) {
      semantics = 'delta'; rule = 'explicit_delta';
    } else if (declared === 'cumulative') {
      semantics = 'cumulative'; rule = 'explicit_cumulative';
    } else if (event.type === 'turn.completed' && identity.turn) {
      semantics = 'cumulative'; rule = 'turn_total'; scope = 'turn';
    } else if (event.type === 'request.completed' && identity.request) {
      semantics = 'cumulative'; rule = 'request_total'; scope = 'request';
    }
    if (scope === 'unknown' && semantics !== 'unknown') scope = identity.request ? 'request' : identity.turn ? 'turn' : 'unknown';
    if (semantics === 'unknown') issues.push('semantics_unknown');
    if ((scope === 'session' && !identity.session && !identity.thread) || scope === 'unknown') issues.push('scope_missing');
    if (semantics === 'delta' && !identity.event) issues.push('delta_identity_missing');
    result.push({ source, identity, semantics, rule, scope, counters: sorted(counters), issues: [...new Set(issues)].sort() });
  }
  return result;
}

function reducer() {
  return { start: null, terminal: null, next: 0, seen: new Map(), scopes: new Map(), events: new Map(),
    causes: new Set(), diagnostics: [], context: {}, observations: 0, validBytes: 0, bytes: 0, broken: false, tail: null };
}
function diagnostic(s, code, offset, seq) {
  s.causes.add(code);
  // Bounded by the record limit, with only fixed codes and byte/sequence numbers.
  s.diagnostics.push({ code, offset, ...(seq === undefined ? {} : { seq }) });
}
function add(a, b, s) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const n = (out[k] ?? 0) + v;
    if (!numeric(n)) s.causes.add('aggregate_overflow'); else out[k] = n;
  }
  return out;
}
function maximum(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}
function scopeKey(row) {
  const i = row.identity;
  return JSON.stringify([row.scope, i.session ?? i.thread ?? null, row.scope === 'request' ? i.request : row.scope === 'turn' ? i.turn : null]);
}
function account(s, row, offset) {
  const key = scopeKey(row);
  if (row.semantics !== 'unknown' && !s.scopes.has(key) && s.scopes.size >= MAX_SCOPES) throw failure('scope_limit');
  s.observations++;
  for (const code of row.issues) diagnostic(s, code, offset, row.seq);
  if (row.semantics === 'unknown' || row.issues.some(c => ['identity_conflict', 'semantics_conflict', 'scope_missing', 'delta_identity_missing'].includes(c))) return;
  // A missing parent is not evidence of a second scope. Do not count an
  // unqualified turn/request again when its parent appears on a later replay.
  for (const previous of s.scopes.values()) {
    const field = row.scope === 'request' ? 'request' : row.scope === 'turn' ? 'turn' : null;
    if (previous.scope !== row.scope || (field && previous.identity[field] !== row.identity[field])) continue;
    const a = previous.identity, b = row.identity;
    const explicitNewParent = ['thread', 'session'].some(k => a[k] && b[k] && a[k] !== b[k]);
    if (!explicitNewParent && (a.session ?? a.thread) !== (b.session ?? b.thread)) {
      diagnostic(s, 'ambiguous_scope_identity', offset, row.seq); return;
    }
  }
  if (!s.scopes.has(key)) {
    s.scopes.set(key, { scope: row.scope, identity: { ...row.identity }, cumulative: {}, initial: {}, delta: {}, modes: new Set() });
  }
  const scope = s.scopes.get(key);
  // A request/turn cannot silently acquire a different known parent identity.
  for (const k of ['thread', 'session', ...(row.scope === 'request' ? ['turn'] : [])]) {
    if (scope.identity[k] && row.identity[k] && scope.identity[k] !== row.identity[k]) {
      diagnostic(s, 'conflicting_scope_identity', offset, row.seq); return;
    }
    if (row.identity[k]) scope.identity[k] = row.identity[k];
  }
  if (row.identity.event) {
    const id = `${key}:${row.identity.event}`;
    const signature = JSON.stringify([row.semantics, row.counters]);
    if (s.events.has(id)) {
      if (s.events.get(id) !== signature) diagnostic(s, 'conflicting_event_id', offset, row.seq);
      return;
    }
    s.events.set(id, signature);
  }
  scope.modes.add(row.semantics);
  if (scope.modes.size > 1) diagnostic(s, 'mixed_counter_semantics', offset, row.seq);
  if (row.semantics === 'delta') scope.delta = add(scope.delta, row.counters, s);
  else {
    for (const [k, v] of Object.entries(row.counters)) {
      if (scope.initial[k] === undefined) scope.initial[k] = v;
      if (scope.cumulative[k] !== undefined && v < scope.cumulative[k]) diagnostic(s, 'counter_decrease', offset, row.seq);
    }
    // Snapshots contribute only their observed increase, never a negative reset.
    scope.cumulative = maximum(scope.cumulative, row.counters);
  }
}

function validate(row) {
  const common = ['schema', 'kind', 'seq', 'runId', 'attemptId', 'at'];
  if (!object(row) || row.schema !== USAGE_SCHEMA || !Number.isSafeInteger(row.seq) || row.seq < 0 ||
      typeof row.runId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(row.runId) || row.attemptId !== '1' || !Number.isSafeInteger(row.at) || row.at < 0) return false;
  if (row.kind === 'start') return allowedKeys(row, [...common, 'outId']) && fingerprint(row.outId) && row.seq === 0;
  if (row.kind === 'identity') return allowedKeys(row, [...common, 'source', 'thread']) && row.source === 'thread.started' && fingerprint(row.thread);
  if (row.kind === 'terminal') return allowedKeys(row, [...common, 'state', 'code', 'usageState']) && STATES.includes(row.state) &&
    (row.code === null || Number.isSafeInteger(row.code)) && ['observed', 'unknown'].includes(row.usageState);
  if (row.kind === 'diagnostic') return allowedKeys(row, [...common, 'code']) && ISSUES.has(row.code);
  if (row.kind !== 'usage' || !allowedKeys(row, [...common, 'source', 'identity', 'semantics', 'rule', 'scope', 'counters', 'issues'])) return false;
  const ruleMatches = row.source === 'msg.info.total_token_usage'
    ? row.rule === 'session_total' && row.semantics === 'cumulative' && row.scope === 'session'
    : row.rule === 'turn_total' ? row.semantics === 'cumulative' && row.scope === 'turn'
      : row.rule === 'request_total' ? row.semantics === 'cumulative' && row.scope === 'request'
        : row.rule === 'explicit_cumulative' ? row.semantics === 'cumulative' && row.scope !== 'session'
          : row.rule === 'explicit_delta' ? row.semantics === 'delta' && row.scope !== 'session'
            : row.rule === 'ambiguous' && row.semantics === 'unknown' && row.scope === 'unknown';
  return SOURCES.includes(row.source) && ['unknown', 'cumulative', 'delta'].includes(row.semantics) && RULES.includes(row.rule) &&
    ruleMatches &&
    ['unknown', 'turn', 'request', 'session'].includes(row.scope) &&
    allowedKeys(row.identity, ['thread', 'session', 'turn', 'request', 'event']) && Object.values(row.identity).every(fingerprint) &&
    allowedKeys(row.counters, COUNTERS) && Object.values(row.counters).every(numeric) &&
    Array.isArray(row.issues) && row.issues.length <= ISSUES.size && row.issues.every(v => ISSUES.has(v)) &&
    (Object.keys(row.counters).length > 0 || row.issues.includes('no_recognized_counters')) &&
    (row.scope !== 'turn' || !!row.identity.turn) && (row.scope !== 'request' || !!row.identity.request) &&
    (row.scope !== 'session' || !!(row.identity.session || row.identity.thread) || row.issues.includes('scope_missing')) &&
    (row.scope !== 'unknown' || row.issues.includes('scope_missing')) &&
    (row.semantics !== 'unknown' || row.issues.includes('semantics_unknown')) &&
    (row.semantics !== 'delta' || !!row.identity.event || row.issues.includes('delta_identity_missing'));
}
function accept(s, row, offset) {
  if (!validate(row)) throw failure('invalid_record');
  const signature = JSON.stringify(row);
  if (s.seen.has(row.seq)) {
    if (s.seen.get(row.seq) !== signature) throw failure('conflicting_sequence');
    return; // Exact replay, including an identical terminal, is idempotent.
  }
  if (row.seq !== s.next) throw failure('sequence_gap');
  if (s.next >= MAX_RECORDS) throw failure('record_limit');
  if (!s.start) {
    if (row.kind !== 'start') throw failure('start_missing');
    s.start = row;
  } else {
    if (row.runId !== s.start.runId || row.attemptId !== s.start.attemptId) throw failure('conflicting_run_identity');
    if (row.kind === 'start') throw failure('duplicate_start');
    if (s.terminal) {
      if (row.kind !== 'terminal' || row.state !== s.terminal.state || row.code !== s.terminal.code || row.usageState !== s.terminal.usageState) throw failure('record_after_terminal');
    } else if (row.kind === 'identity') s.context.thread = row.thread;
    else if (row.kind === 'usage') account(s, row, offset);
    else if (row.kind === 'diagnostic') diagnostic(s, row.code, offset, row.seq);
    else if (row.kind === 'terminal') {
      if (row.usageState !== (s.observations ? 'observed' : 'unknown')) throw failure('terminal_usage_conflict');
      s.terminal = row;
    }
  }
  s.seen.set(row.seq, signature); s.next++;
}

function summary(s) {
  const causes = new Set(s.causes), byKind = {}, scopes = [];
  let sessionObservedIncreases = {};
  for (const value of s.scopes.values()) {
    const known = maximum(value.cumulative, value.delta);
    scopes.push({ scope: value.scope, identity: { ...value.identity }, cumulative: { ...value.cumulative }, delta: { ...value.delta }, known });
    byKind[value.scope] = add(byKind[value.scope] ?? {}, known, s);
    if (value.scope === 'session') {
      // The first snapshot may include tokens from BEFORE this invocation (resume
      // is a separate invocation). Only later increases are known contributions;
      // retain the full observed counter separately without inventing a baseline.
      const increase = {};
      for (const [k, v] of Object.entries(value.cumulative)) {
        if (v > value.initial[k]) increase[k] = v - value.initial[k];
      }
      sessionObservedIncreases = add(sessionObservedIncreases, increase, s);
      causes.add('session_baseline_unknown');
    }
  }
  for (const kind of ['turn', 'request', 'session']) {
    const members = scopes.filter(scope => scope.scope === kind);
    const fields = new Set(members.flatMap(scope => Object.keys(scope.known)));
    if (members.some(scope => [...fields].some(field => !(field in scope.known)))) causes.add('counter_coverage_incomplete');
  }
  // Ledgers can describe the same tokens. Never sum overlapping kinds. Session
  // maxima are observed session counters, not a bill for this invocation.
  const nonempty = Object.values(byKind).filter(v => Object.keys(v).length);
  if (nonempty.length > 1) causes.add('overlapping_scope_kinds');
  for (const cause of s.causes) causes.add(cause);
  let known = {};
  for (const kind of ['turn', 'request']) known = maximum(known, byKind[kind] ?? {});
  known = maximum(known, sessionObservedIncreases);
  if (!s.start) causes.add('start_missing');
  if (!s.terminal) causes.add('terminal_missing');
  else if (s.terminal.state !== 'completed') causes.add(`terminal_${s.terminal.state}`);
  if (!s.observations) causes.add('usage_missing');
  else if (!Object.keys(known).length) causes.add('known_totals_unknown');
  if (s.tail) causes.add('incomplete_tail');
  return { schema: USAGE_SCHEMA, ok: !s.broken, runId: s.start?.runId ?? null, attemptId: s.start?.attemptId ?? null,
    outId: s.start?.outId ?? null, state: s.terminal?.state ?? 'incomplete', terminal: s.terminal ? { ...s.terminal } : null,
    known, knownByKind: byKind, sessionCounters: byKind.session ?? {}, sessionObservedIncreases,
    scopes, observations: s.observations, complete: causes.size === 0,
    unknownCauses: [...causes].sort(), diagnostics: s.diagnostics.map(v => ({ ...v })), validBytes: s.validBytes,
    totalBytes: s.bytes, incompleteTail: s.tail ? { ...s.tail } : null };
}

function scan(read, size) {
  const s = reducer(); s.bytes = size;
  let pending = Buffer.alloc(0), offset = 0, position = 0;
  const fail = code => { s.broken = true; diagnostic(s, code, offset); };
  while (position < size && !s.broken) {
    let chunk;
    try { chunk = read(position, Math.min(READ_BYTES, size - position)); }
    catch { fail('journal_read_failure'); break; }
    if (!chunk.length) { fail('unexpected_eof'); break; }
    position += chunk.length;
    let begin = 0;
    while (begin < chunk.length && !s.broken) {
      const end = chunk.indexOf(10, begin);
      const part = chunk.subarray(begin, end < 0 ? chunk.length : end);
      if (pending.length + part.length > MAX_JOURNAL_LINE_BYTES) { fail('journal_line_too_long'); break; }
      pending = Buffer.concat([pending, part]);
      if (end < 0) break;
      if (offset + pending.length + 1 > MAX_JOURNAL_BYTES) { fail('journal_size_limit'); break; }
      try {
        const line = new TextDecoder('utf-8', { fatal: true }).decode(pending);
        accept(s, JSON.parse(line), offset);
      } catch (e) { fail(e.code && /^\w+$/.test(e.code) ? e.code : 'invalid_json'); break; }
      offset += pending.length + 1; s.validBytes = offset; pending = Buffer.alloc(0); begin = end + 1;
    }
  }
  if (!s.broken && pending.length) s.tail = { offset, bytes: pending.length };
  return s;
}
function scanFd(io, fd) {
  const size = io.fstatSync(fd).size;
  return scan((position, length) => {
    const b = Buffer.alloc(length); const count = io.readSync(fd, b, 0, length, position);
    return b.subarray(0, count);
  }, size);
}

export function recoverUsageJournal({ path: file, io = fs, bytes } = {}) {
  if (bytes !== undefined) {
    const b = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
    return summary(scan((p, n) => b.subarray(p, p + n), b.length));
  }
  if (typeof file !== 'string' || !file.length) throw failure('path_required');
  const fd = io.openSync(file, 'r');
  try { return summary(scanFd(io, fd)); } finally { io.closeSync(fd); }
}

export function createUsageJournal({ path: file, io = fs, now = Date.now, resume = false, repairIncompleteTail = false, expectedRunId } = {}) {
  if (typeof file !== 'string' || !file.length) throw failure('path_required');
  const outId = hash(path.resolve(file));
  let fd, s = reducer(), latched = null, terminalAttempted = false, closed = false;
  const latch = (e, operation) => {
    if (!latched) latched = Object.assign(failure('journal_io_failure'), { operation, osCode: /^[A-Z0-9_]{1,32}$/.test(e?.code) ? e.code : 'UNKNOWN' });
    return latched;
  };
  function append(kind, fields) {
    if (latched) throw latched;
    if (closed) throw failure('journal_closed');
    if (s.next >= MAX_RECORDS) throw latch(null, 'record_limit');
    const row = { schema: USAGE_SCHEMA, kind, seq: s.next, runId: s.start?.runId ?? randomUUID(), attemptId: '1', at: timestamp(now), ...fields };
    const line = JSON.stringify(row) + '\n';
    if (Buffer.byteLength(line) - 1 > MAX_JOURNAL_LINE_BYTES || s.validBytes + Buffer.byteLength(line) > MAX_JOURNAL_BYTES) throw latch(null, 'limit');
    let operation = 'append';
    try {
      // The handler does not acknowledge an observation until this fsync returns.
      io.appendFileSync(fd, line, 'utf8');
      operation = 'fsync'; io.fsyncSync(fd);
      operation = 'replay'; accept(s, row, s.validBytes);
      s.validBytes += Buffer.byteLength(line); s.bytes = s.validBytes;
    } catch (e) { throw latch(e, operation); }
    return row;
  }
  try {
    if (resume) {
      if (typeof expectedRunId !== 'string' || !expectedRunId.length) throw failure('resume_run_identity_required');
      // Read and validate the descriptor that will receive O_APPEND writes.
      fd = io.openSync(file, fs.constants.O_RDWR | fs.constants.O_APPEND); s = scanFd(io, fd);
      if (s.broken || !s.start || s.start.outId !== outId || (expectedRunId && expectedRunId !== s.start.runId)) throw failure('resume_invalid_prefix');
      if (s.terminal) throw failure('resume_terminal');
      if (s.tail) {
        if (!repairIncompleteTail) throw failure('resume_needs_tail_repair');
        io.ftruncateSync(fd, s.validBytes); io.fsyncSync(fd); s.tail = null; s.bytes = s.validBytes;
      }
    } else {
      fd = io.openSync(file, 'ax', 0o600); // No overwrite or merge on collision.
      append('start', { outId });
    }
  } catch (e) {
    if (fd !== undefined) { try { io.closeSync(fd); } catch {} }
    throw e;
  }
  return {
    get failure() { return latched; },
    observe(event) {
      if (terminalAttempted) throw failure('journal_terminal');
      if (latched) throw latched;
      if (!object(event)) return;
      if (event.type === 'thread.started' && event.thread_id !== undefined) {
        const issues = [], thread = identities(event, null, {}, issues).thread;
        if (thread) append('identity', { source: 'thread.started', thread });
        for (const code of new Set(issues)) append('diagnostic', { code });
      }
      for (const row of normalize(event, s.context)) append('usage', row);
      if (event.type === 'turn.failed') append('diagnostic', { code: 'turn_failed' });
    },
    diagnostic(code) {
      if (!ISSUES.has(code)) throw failure('invalid_diagnostic');
      if (!terminalAttempted) append('diagnostic', { code });
    },
    terminal({ state = 'unknown', code = null } = {}) {
      if (terminalAttempted) { if (latched) throw latched; return summary(s); }
      terminalAttempted = true;
      if (!STATES.includes(state) || (code !== null && !Number.isSafeInteger(code))) throw failure('invalid_terminal');
      try { append('terminal', { state, code, usageState: s.observations ? 'observed' : 'unknown' }); }
      finally { closed = true; try { io.closeSync(fd); } catch (e) { latch(e, 'close'); } }
      if (latched) throw latched;
      return summary(s);
    },
    snapshot() { return summary(s); }
  };
}
