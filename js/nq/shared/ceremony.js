import {vnDay} from '../../shared/v2/clock.js';

const MINUTE_MS = 60000;
const DAY_MS = 86400000;
const OFFSET_MS = 7 * 3600000;
const MONTH_DAYS = Object.freeze([31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
export const NQ_PHASES = Object.freeze(['gather', 'flag', 'speech', 'show', 'flowers', 'confetti']);

function record(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw TypeError(`nq.ceremony:${field}`);
  return value;
}

function text(value, field) {
  if (typeof value !== 'string') throw TypeError(`nq.ceremony:${field}`);
  if (!value.trim()) throw RangeError(`nq.ceremony:${field}`);
  return value;
}

function monthDay(value, field) {
  if (typeof value !== 'string') throw TypeError(`nq.ceremony:${field}`);
  if (!/^\d{2}-\d{2}$/.test(value)) throw RangeError(`nq.ceremony:${field}`);
  const month = Number(value.slice(0, 2)), day = Number(value.slice(3));
  if (month < 1 || month > 12 || day < 1 || day > MONTH_DAYS[month - 1]) throw RangeError(`nq.ceremony:${field}`);
  return month * 100 + day;
}

function inWindow(day, from, to) {
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}

function minutes(value, field, positive = false) {
  if (typeof value !== 'number') throw TypeError(`nq.ceremony:${field}`);
  if (!Number.isFinite(value) || !Number.isSafeInteger(value * MINUTE_MS) ||
      (positive && (value <= 0 || value > 1440))) throw RangeError(`nq.ceremony:${field}`);
  return value;
}

// Normalize once; callers retain the source fields plus compiled millisecond edges.
export function parseCeremonyTable(raw) {
  record(raw, 'table');
  if (raw.schema !== 'nq.ceremony/1') throw TypeError('nq.ceremony:schema');
  if (raw.utcOffsetMin !== 420) throw RangeError('nq.ceremony:utcOffsetMin');
  record(raw.decorWindow, 'decorWindow');
  const fromDay = monthDay(raw.decorWindow.from, 'decorWindow.from');
  const toDay = monthDay(raw.decorWindow.to, 'decorWindow.to');
  const ceremonyMonthDay = monthDay(raw.ceremonyDay, 'ceremonyDay');
  if (!inWindow(ceremonyMonthDay, fromDay, toDay)) throw RangeError('nq.ceremony:ceremonyDay');
  const gatherLeadMin = minutes(raw.gatherLeadMin, 'gatherLeadMin', true);
  const durationMin = minutes(raw.durationMin, 'durationMin', true);
  if (!Array.isArray(raw.phases) || raw.phases.length !== NQ_PHASES.length) throw TypeError('nq.ceremony:phases');
  let end = -gatherLeadMin;
  const phases = Array.from(raw.phases, (phase, i) => {
    const field = `phases[${i}]`;
    record(phase, field);
    if (phase.id !== NQ_PHASES[i]) throw RangeError(`nq.ceremony:${field}.id`);
    const fromMin = minutes(phase.fromMin, `${field}.fromMin`);
    const toMin = minutes(phase.toMin, `${field}.toMin`);
    if (fromMin !== end) throw RangeError(`nq.ceremony:${field}.fromMin`);
    if (toMin <= fromMin) throw RangeError(`nq.ceremony:${field}.toMin`);
    end = toMin;
    record(phase.label, `${field}.label`);
    const label = Object.freeze({vi: text(phase.label.vi, `${field}.label.vi`), en: text(phase.label.en, `${field}.label.en`)});
    return Object.freeze({id: phase.id, fromMin, toMin, label,
      fromMs: fromMin * MINUTE_MS, toMs: toMin * MINUTE_MS, lengthMs: toMin * MINUTE_MS - fromMin * MINUTE_MS});
  });
  if (end !== durationMin) throw RangeError('nq.ceremony:phases.durationMin');
  if (!Array.isArray(raw.sessions) || !raw.sessions.length) throw TypeError('nq.ceremony:sessions');
  const ids = new Set();
  let previousStart = -Infinity, previousEnd = -Infinity;
  const sessions = Array.from(raw.sessions, (session, i) => {
    const field = `sessions[${i}]`;
    record(session, field);
    const id = text(session.id, `${field}.id`);
    if (ids.has(id)) throw RangeError(`nq.ceremony:${field}.id`);
    ids.add(id);
    if (typeof session.start !== 'string') throw TypeError(`nq.ceremony:${field}.start`);
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(session.start);
    if (!match) throw RangeError(`nq.ceremony:${field}.start`);
    const startMin = Number(match[1]) * 60 + Number(match[2]);
    const windowStart = startMin - gatherLeadMin, windowEnd = startMin + durationMin;
    if (windowStart < 0 || windowEnd > 1440 || startMin <= previousStart || windowStart < previousEnd)
      throw RangeError(`nq.ceremony:${field}.start`);
    previousStart = startMin;
    previousEnd = windowEnd;
    return Object.freeze({id, start: session.start, startMs: startMin * MINUTE_MS});
  });
  return Object.freeze({schema: raw.schema, utcOffsetMin: 420,
    decorWindow: Object.freeze({from: raw.decorWindow.from, to: raw.decorWindow.to, fromDay, toDay}),
    ceremonyDay: raw.ceremonyDay, ceremonyMonthDay, gatherLeadMin, durationMin,
    gatherLeadMs: gatherLeadMin * MINUTE_MS, durationMs: durationMin * MINUTE_MS,
    sessions: Object.freeze(sessions), phases: Object.freeze(phases)});
}

function allOff() {
  return Object.freeze({decorOn: false, ceremonyDay: false, day: null,
    session: null, phase: null, tPhase: 0, nextChangeMs: null});
}

// vnDay truncates extended ISO years; recover their month/day arithmetically.
function extendedMonthDay(dayIndex) {
  const z = dayIndex + 719468, era = Math.floor(z / 146097), doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  return (mp + (mp < 10 ? 3 : -9)) * 100 + d;
}

// Only vnDay's required calendar conversion and the frozen result allocate here.
export function ceremonyStateAt(nowMs, table) {
  const day = vnDay(nowMs);
  if (typeof day !== 'string') return allOff();
  const dayIndex = Math.floor((nowMs + OFFSET_MS) / DAY_MS);
  const midnight = dayIndex * DAY_MS - OFFSET_MS;
  const md = day.charCodeAt(4) === 45
    ? (day.charCodeAt(5) - 48) * 1000 + (day.charCodeAt(6) - 48) * 100 + (day.charCodeAt(8) - 48) * 10 + day.charCodeAt(9) - 48
    : extendedMonthDay(dayIndex);
  const decorOn = inWindow(md, table.decorWindow.fromDay, table.decorWindow.toDay);
  const ceremonyDay = md === table.ceremonyMonthDay;
  let session = null, phase = null, tPhase = 0, nextChangeMs = midnight + DAY_MS;
  if (ceremonyDay) {
    for (let i = 0; i < table.sessions.length; i++) {
      const row = table.sessions[i], start = midnight + row.startMs;
      const gather = start - table.gatherLeadMs;
      if (gather > nowMs && gather < nextChangeMs) nextChangeMs = gather;
      if (nowMs < gather || nowMs >= start + table.durationMs) continue;
      const elapsed = nowMs - start;
      for (let j = 0; j < table.phases.length; j++) {
        const p = table.phases[j];
        if (elapsed >= p.fromMs && elapsed < p.toMs) {
          session = row.id;
          phase = p.id;
          tPhase = (elapsed - p.fromMs) / p.lengthMs;
          nextChangeMs = start + p.toMs;
          break;
        }
      }
      break;
    }
  }
  // The shared clock turns all state off at its upper validity boundary.
  nextChangeMs = Math.min(nextChangeMs, 8e15);
  return Object.freeze({decorOn, ceremonyDay, day, session, phase, tPhase, nextChangeMs});
}

function overrideDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]), m = Number(match[2]), d = Number(match[3]);
  const h = Number(match[4]), minute = Number(match[5]);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || h > 23 || minute > 59) return null;
  const localMs = Date.UTC(y, m - 1, d, h, minute), date = new Date(localMs);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return localMs - OFFSET_MS;
}

export function parseCeremonyOverrides(search, {flagOn} = {}) {
  const rejected = [];
  if (flagOn !== true) return Object.freeze({dateMs: null, phase: null, rejected: Object.freeze(rejected)});
  if (typeof search !== 'string' && !(search instanceof URLSearchParams)) throw TypeError('nq.ceremony:search');
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  let dateMs = null, phase = null;
  for (const param of ['nq2011date', 'nq2011ceremony']) {
    const values = params.getAll(param);
    if (!values.length) continue;
    if (values.length !== 1) {
      rejected.push(Object.freeze({param, reason: 'duplicate'}));
      continue;
    }
    if (param === 'nq2011date') dateMs = overrideDate(values[0]);
    else if (NQ_PHASES.includes(values[0])) phase = values[0];
    if ((param === 'nq2011date' && dateMs === null) || (param === 'nq2011ceremony' && phase === null))
      rejected.push(Object.freeze({param, reason: 'invalid'}));
  }
  return Object.freeze({dateMs, phase, rejected: Object.freeze(rejected)});
}

export function createCeremonyClock({now = Date.now, table, overrides} = {}) {
  if (typeof now !== 'function') throw TypeError('nq.ceremony:now');
  const dateMs = overrides?.dateMs ?? null, phase = overrides?.phase ?? null;
  if (dateMs !== null && typeof vnDay(dateMs) !== 'string') throw RangeError('nq.ceremony:overrides.dateMs');
  const forced = phase === null ? null : table.phases.find(p => p.id === phase);
  if (phase !== null && !forced) throw RangeError('nq.ceremony:overrides.phase');
  const t0 = now();
  const nowMs = () => {const current = now(); return dateMs === null ? current : dateMs + (current - t0);};
  return Object.freeze({nowMs, state() {
    if (!forced) return ceremonyStateAt(nowMs(), table);
    const current = now(), elapsed = current - t0;
    const effective = dateMs === null ? current : dateMs + elapsed;
    const day = vnDay(effective);
    if (typeof day !== 'string' || !Number.isFinite(elapsed)) return allOff();
    const position = ((elapsed % forced.lengthMs) + forced.lengthMs) % forced.lengthMs;
    return Object.freeze({decorOn: true, ceremonyDay: true, day, session: 'qa', phase,
      tPhase: position / forced.lengthMs, nextChangeMs: effective + forced.lengthMs - position});
  }});
}
