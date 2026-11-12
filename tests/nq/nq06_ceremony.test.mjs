import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {scanJsLiterals} from '../../tools/check_i18n_js.mjs';
import {scanContentPairs} from '../../tools/check_i18n_content.mjs';

const MINUTE = 60000;
const PHASES = ['gather', 'flag', 'speech', 'show', 'flowers', 'confetti'];
const STARTS = ['07:30', '12:00', '17:30', '19:30', '21:00'];
const BOUNDS = [-10, 0, 4, 8, 16, 18, 20];
const moduleURL = new URL('../../js/nq/shared/ceremony.js', import.meta.url);
const contentURL = new URL('../../content/nq/ceremony.json', import.meta.url);
const root = fileURLToPath(new URL('../../', import.meta.url));
const off = () => Object.freeze({decorOn: false, ceremonyDay: false, day: null,
  session: null, phase: null, tPhase: 0, nextChangeMs: null});
// The base game has no dated festival. Its fallback must fail on behaviour.
const api = existsSync(moduleURL) ? await import(moduleURL.href) : {
  NQ_PHASES: Object.freeze([]), parseCeremonyTable: raw => raw,
  ceremonyStateAt: off, parseCeremonyOverrides: () => ({dateMs: null, phase: null, rejected: []}),
  createCeremonyClock: ({now}) => ({nowMs: now, state: off}),
};
const {NQ_PHASES, parseCeremonyTable, ceremonyStateAt, parseCeremonyOverrides, createCeremonyClock} = api;
const baseFixture = {
  schema: 'nq.ceremony/1', utcOffsetMin: 420,
  decorWindow: {from: '11-13', to: '11-21'}, ceremonyDay: '11-20',
  gatherLeadMin: 10, durationMin: 20,
  sessions: STARTS.map(start => ({id: `s${start.replace(':', '')}`, start})),
  phases: PHASES.map((id, i) => ({id, fromMin: BOUNDS[i], toMin: BOUNDS[i + 1], label: {vi: id, en: id}})),
};
const raw = existsSync(contentURL) ? JSON.parse(readFileSync(contentURL, 'utf8')) : baseFixture;
const table = parseCeremonyTable(raw);
const vn = text => {
  const [y, m, d, h, minute, s = '0', fraction = '0'] = text.match(/\d+/g);
  return Date.UTC(+y, +m - 1, +d, +h, +minute, +s, +fraction.padEnd(3, '0')) - 7 * 3600000;
};
const state = text => ceremonyStateAt(vn(text), table);
const fields = s => [s.decorOn, s.ceremonyDay, s.day, s.session, s.phase];
function deeplyFrozen(value) {
  if (value && typeof value === 'object') {
    assert.ok(Object.isFrozen(value));
    for (const child of Object.values(value)) deeplyFrozen(child);
  }
}

test('NQ06 red: 2026-11-20 07:30 VN is the flag phase of s0730', () => {
  const s = state('2026-11-20T07:30');
  assert.equal(s.phase, 'flag', '20/11 07:30 VN must be the flag phase');
  assert.equal(s.session, 's0730');
});

test('VN date switches at UTC 17:00, with no midnight session', () => {
  assert.equal(vn('2026-11-20T00:00'), Date.UTC(2026, 10, 19, 17));
  assert.deepEqual(fields(state('2026-11-19T23:59:59.999')), [true, false, '2026-11-19', null, null]);
  assert.deepEqual(fields(state('2026-11-20T00:00')), [true, true, '2026-11-20', null, null]);
});

test('every session uses half-open phase edges and normalized progress', () => {
  for (const start of STARTS) {
    const startMs = vn(`2026-11-20T${start}`), id = `s${start.replace(':', '')}`;
    for (let i = 0; i < PHASES.length; i++) {
      const edge = startMs + BOUNDS[i] * MINUTE;
      const before = ceremonyStateAt(edge - 1, table);
      assert.equal(before.phase, i ? PHASES[i - 1] : null, `${start} before ${PHASES[i]}`);
      const at = ceremonyStateAt(edge, table);
      assert.equal(at.session, id);
      assert.equal(at.phase, PHASES[i]);
      assert.equal(at.tPhase, 0);
      assert.equal(at.nextChangeMs, startMs + BOUNDS[i + 1] * MINUTE);
      assert.equal(ceremonyStateAt((edge + at.nextChangeMs) / 2, table).tPhase, 0.5);
      const last = ceremonyStateAt(at.nextChangeMs - 1, table);
      assert.equal(last.phase, PHASES[i]);
      assert.ok(last.tPhase >= 0 && last.tPhase < 1);
    }
    const end = ceremonyStateAt(startMs + 20 * MINUTE, table);
    assert.equal(end.session, null);
    assert.equal(end.phase, null);
    assert.equal(end.tPhase, 0);
  }
  assert.equal(state('2026-11-20T07:42').tPhase, 0.5);
  assert.equal(state('2026-11-20T21:20').phase, null);
});

test('decorations include November 13 through 21, and sessions repeat annually', () => {
  for (const [text, on] of [
    ['2026-11-12T23:59', false], ['2026-11-13T00:00', true],
    ['2026-11-21T23:59', true], ['2026-11-22T00:00', false],
  ]) assert.equal(state(text).decorOn, on, text);
  assert.deepEqual(fields(state('2026-11-21T07:30')), [true, false, '2026-11-21', null, null]);
  assert.deepEqual(fields(state('2027-11-20T19:30')), [true, true, '2027-11-20', 's1930', 'flag']);
});

test('nextChangeMs is the earliest change throughout November 12 through 23 and every edge +/-1 ms', () => {
  const edges = [];
  for (let d = 11; d <= 25; d++) edges.push(vn(`2026-11-${d}T00:00`));
  for (const start of STARTS) for (const bound of BOUNDS) edges.push(vn(`2026-11-20T${start}`) + bound * MINUTE);
  edges.sort((a, b) => a - b);
  function check(t) {
    const s = ceremonyStateAt(t, table), next = s.nextChangeMs;
    assert.equal(next, edges.find(edge => edge > t), `next edge at ${t}`);
    assert.ok(next > t);
    assert.deepEqual(fields(ceremonyStateAt(next - 1, table)), fields(s), `before ${next}`);
    assert.notDeepEqual(fields(ceremonyStateAt(next, table)), fields(s), `at ${next}`);
  }
  for (let t = vn('2026-11-12T00:00'); t < vn('2026-11-24T00:00'); t += MINUTE) check(t);
  for (const edge of edges.filter(t => t >= vn('2026-11-12T00:00') && t <= vn('2026-11-24T00:00'))) {
    for (const delta of [-1, 0, 1]) check(edge + delta);
  }
});

test('invalid timestamps never throw and return the frozen all-off state', () => {
  for (const t of [NaN, Infinity, -Infinity, 8e15, -8e15, undefined, null, '2026-11-20', {}, Symbol('time'), 1n]) {
    const s = ceremonyStateAt(t, table);
    assert.deepEqual(s, off());
    deeplyFrozen(s);
  }
});

test('flag-off overrides never inspect parameters, including poisoned inputs', () => {
  const poisoned = new Proxy({}, {get() {throw Error('parameters were read');}});
  for (const flagOn of [false, undefined, 1, 'true']) {
    const result = parseCeremonyOverrides(poisoned, {flagOn});
    assert.deepEqual(result, {dateMs: null, phase: null, rejected: []});
    deeplyFrozen(result);
  }
});

test('strict override dates use VN time and accept real leap dates and year endpoints', () => {
  const result = parseCeremonyOverrides('?nq2011date=2026-11-20T19:30&nq2011ceremony=show', {flagOn: true});
  assert.deepEqual(result, {dateMs: Date.UTC(2026, 10, 20, 12, 30), phase: 'show', rejected: []});
  deeplyFrozen(result);
  for (const date of ['2000-02-29T00:00', '2100-12-31T23:59', '2028-02-29T12:00']) {
    const r = parseCeremonyOverrides(new URLSearchParams({nq2011date: date}), {flagOn: true});
    assert.equal(r.dateMs, vn(date));
    assert.deepEqual(r.rejected, []);
  }
  for (const phase of PHASES) assert.equal(parseCeremonyOverrides(`nq2011ceremony=${phase}`, {flagOn: true}).phase, phase);
});

test('invalid and duplicate override parameters are rejected independently and ignored', () => {
  for (const date of ['2026-11-31T10:00', '2026-11-20T24:00', '2026-11-20T10:60',
    '2026-02-29T10:00', '2100-02-29T10:00', '1999-11-20T10:00', '2101-11-20T10:00',
    '2026-00-20T10:00', '2026-13-20T10:00', '2026-11-00T10:00', '2026-1-20T10:00',
    '2026-11-20T1:00', '2026-11-20T10:00Z', '2026-11-20T10:00:00', '']) {
    const r = parseCeremonyOverrides(new URLSearchParams({nq2011date: date, nq2011ceremony: 'flag'}), {flagOn: true});
    assert.equal(r.dateMs, null, date);
    assert.equal(r.phase, 'flag', date);
    assert.deepEqual(r.rejected.map(row => row.param), ['nq2011date']);
    assert.ok(r.rejected[0].reason.length);
    deeplyFrozen(r);
  }
  for (const search of [
    'nq2011date=2026-11-20T19:30&nq2011date=2026-11-20T19:30',
    'nq2011ceremony=show&nq2011ceremony=flag',
    'nq2011ceremony=dance', 'nq2011ceremony=',
  ]) {
    const r = parseCeremonyOverrides(search, {flagOn: true});
    assert.equal(r.dateMs, null);
    assert.equal(r.phase, null);
    assert.equal(r.rejected.length, 1);
    assert.ok(r.rejected[0].reason.length);
    deeplyFrozen(r);
  }
  const both = parseCeremonyOverrides('nq2011date=bad&nq2011ceremony=dance', {flagOn: true});
  assert.deepEqual(both.rejected.map(row => row.param), ['nq2011date', 'nq2011ceremony']);
});

test('injected clock captures once and advances the override through real phase edges', () => {
  let time = vn('2026-01-01T00:00'), calls = 0;
  const now = () => {calls++; return time;};
  const overrides = parseCeremonyOverrides('nq2011date=2026-11-20T19:30', {flagOn: true});
  const clock = createCeremonyClock({now, table, overrides});
  assert.equal(calls, 1);
  assert.equal(clock.nowMs(), vn('2026-11-20T19:30'));
  assert.equal(clock.state().phase, 'flag');
  time += 4 * MINUTE;
  assert.equal(clock.state().phase, 'speech');
  assert.equal(clock.nowMs(), vn('2026-11-20T19:34'));
  deeplyFrozen(clock);
  const plain = createCeremonyClock({now, table});
  assert.equal(plain.nowMs(), time);
  assert.equal(plain.state().phase, null);
});

test('forced QA phases wrap by their own length on the effective clock, including backwards time', () => {
  let time = vn('2026-01-01T12:00');
  const overrides = parseCeremonyOverrides('nq2011date=2026-11-20T19:30&nq2011ceremony=show', {flagOn: true});
  const clock = createCeremonyClock({now: () => time, table, overrides});
  const start = clock.state();
  assert.deepEqual(fields(start), [true, true, '2026-11-20', 'qa', 'show']);
  assert.equal(start.tPhase, 0);
  assert.equal(start.nextChangeMs, vn('2026-11-20T19:38'));
  time += 4 * MINUTE;
  assert.equal(clock.state().tPhase, 0.5);
  assert.equal(clock.state().nextChangeMs, start.nextChangeMs);
  time += 4 * MINUTE;
  assert.equal(clock.state().tPhase, 0);
  assert.equal(clock.state().nextChangeMs, vn('2026-11-20T19:46'));
  time -= 10 * MINUTE;
  assert.equal(clock.state().tPhase, 0.75);
  assert.ok(clock.state().nextChangeMs > clock.nowMs());
  deeplyFrozen(clock.state());
  for (let i = 0; i < PHASES.length; i++) {
    let elapsed = 0;
    const phaseClock = createCeremonyClock({now: () => vn('2026-11-20T07:30') + elapsed,
      table, overrides: {dateMs: null, phase: PHASES[i]}});
    const length = (BOUNDS[i + 1] - BOUNDS[i]) * MINUTE;
    elapsed = length / 2;
    assert.equal(phaseClock.state().tPhase, 0.5);
    assert.equal(phaseClock.state().nextChangeMs, vn('2026-11-20T07:30') + length);
  }
});

test('shipped table and phases satisfy the public contract and are deeply frozen without mutating input', () => {
  assert.deepEqual(NQ_PHASES, PHASES);
  deeplyFrozen(NQ_PHASES);
  assert.equal(raw.schema, 'nq.ceremony/1');
  assert.equal(raw.utcOffsetMin, 420);
  assert.deepEqual(raw.decorWindow, {from: '11-13', to: '11-21'});
  assert.equal(raw.ceremonyDay, '11-20');
  assert.equal(raw.gatherLeadMin, 10);
  assert.equal(raw.durationMin, 20);
  assert.deepEqual(raw.sessions, STARTS.map(start => ({id: `s${start.replace(':', '')}`, start})));
  assert.deepEqual(raw.phases.map(p => [p.id, p.fromMin, p.toMin]), PHASES.map((id, i) => [id, BOUNDS[i], BOUNDS[i + 1]]));
  const input = structuredClone(raw), before = JSON.stringify(input), parsed = parseCeremonyTable(input);
  deeplyFrozen(parsed);
  assert.equal(JSON.stringify(input), before);
  assert.equal(Object.isFrozen(input), false);
  input.sessions[0].id = 'changed';
  input.phases[0].label.en = 'changed';
  assert.equal(ceremonyStateAt(vn('2026-11-20T07:20'), parsed).session, 's0730');
  assert.equal(parsed.phases[0].label.en, raw.phases[0].label.en);
  deeplyFrozen(state('2026-11-20T07:30'));
});

test('table parser rejects malformed fields, calendar dates, phase coverage, and session windows', () => {
  const fixtures = [
    ['schema', r => {r.schema = 'nq.ceremony/2';}],
    ['utcOffsetMin', r => {r.utcOffsetMin = 0;}],
    ['utcOffsetMin', r => {r.utcOffsetMin = '420';}],
    ['decorWindow.from', r => {r.decorWindow.from = '11-31';}],
    ['decorWindow.to', r => {r.decorWindow.to = '02-30';}],
    ['decorWindow.from', r => {r.decorWindow.from = '1-13';}],
    ['ceremonyDay', r => {r.ceremonyDay = '13-20';}],
    ['ceremonyDay', r => {r.ceremonyDay = '11-22';}],
    ['ceremonyDay', r => {r.ceremonyDay = '11-12';}],
    ['gatherLeadMin', r => {r.gatherLeadMin = NaN;}],
    ['durationMin', r => {r.durationMin = -1;}],
    ['sessions', r => {r.sessions = [];}],
    ['sessions', r => {r.sessions = null;}],
    ['sessions', r => {delete r.sessions[1];}],
    ['sessions', r => {r.sessions[0].start = '7:30';}],
    ['sessions', r => {r.sessions[0].start = '24:00';}],
    ['sessions', r => {r.sessions[0].start = '07:60';}],
    ['sessions', r => {r.sessions.reverse();}],
    ['sessions', r => {r.sessions[1].id = r.sessions[0].id;}],
    ['sessions', r => {r.sessions[1].start = r.sessions[0].start;}],
    ['sessions', r => {r.sessions[1].start = '07:55';}],
    ['sessions', r => {r.sessions[0].start = '00:05';}],
    ['sessions', r => {r.sessions.at(-1).start = '23:50';}],
    ['phases', r => {r.phases.pop();}],
    ['phases', r => {r.phases[0].id = 'dance';}],
    ['phases', r => {r.phases.reverse();}],
    ['phases', r => {r.phases[0].fromMin = -9;}],
    ['phases', r => {r.phases[1].fromMin = 1;}],
    ['phases', r => {r.phases[1].fromMin = -1;}],
    ['phases', r => {r.phases[2].toMin = 4;}],
    ['phases', r => {r.phases.at(-1).toMin = 19;}],
    ['phases', r => {r.phases[0].toMin = Infinity;}],
    ['phases', r => {r.phases[0].label.en = '';}],
    ['phases', r => {delete r.phases[0]; r.phases[1].fromMin = -10;}],
  ];
  for (const [field, mutate] of fixtures) {
    const fixture = structuredClone(raw);
    mutate(fixture);
    assert.throws(() => parseCeremonyTable(fixture), error =>
      (error instanceof TypeError || error instanceof RangeError) && error.message.includes(field), field);
  }
  assert.throws(() => parseCeremonyTable(null), TypeError);
});

test('caller-supplied dates and phase durations drive evaluation without a hardcoded November schedule', () => {
  const custom = structuredClone(raw);
  custom.decorWindow = {from: '02-28', to: '03-01'};
  custom.ceremonyDay = '02-29';
  custom.sessions = [{id: 'leap', start: '23:40'}];
  custom.phases[2].toMin = 10;
  custom.phases[3].fromMin = 10;
  const parsed = parseCeremonyTable(custom);
  assert.deepEqual(fields(ceremonyStateAt(vn('2028-02-29T23:48'), parsed)), [true, true, '2028-02-29', 'leap', 'speech']);
  assert.equal(ceremonyStateAt(vn('2028-02-29T23:50'), parsed).phase, 'show');
  assert.equal(ceremonyStateAt(vn('2028-03-01T00:00'), parsed).phase, null);
});

test('finite timestamps with extended ISO years retain annual scheduling and the vnDay string', () => {
  for (const year of [-100, 10000, 12000]) {
    const ms = Date.UTC(year, 10, 20, 0, 30);
    const s = ceremonyStateAt(ms, table);
    assert.deepEqual(fields(s), [true, true, new Date(ms + 7 * 3600000).toISOString().slice(0, 10), 's0730', 'flag']);
    assert.equal(s.nextChangeMs, ms + 4 * MINUTE);
  }
  for (const ms of [8e15 - 1, -8e15 + 1]) {
    const s = ceremonyStateAt(ms, table);
    assert.equal(typeof s.day, 'string');
    assert.ok(s.nextChangeMs > ms);
  }
  assert.equal(ceremonyStateAt(8e15 - 1, table).nextChangeMs, 8e15,
    'the shared clock validity limit changes day to null before the next midnight');
});

test('fresh import reads no window, location, document, or Date.now', () => {
  const code = `
    let accesses = 0;
    const trap = () => { accesses++; throw Error('import access'); };
    for (const name of ['window', 'location', 'document'])
      Object.defineProperty(globalThis, name, {configurable: true, get: trap});
    Object.defineProperty(Date, 'now', {configurable: true, get: trap});
    ${existsSync(moduleURL) ? `await import(${JSON.stringify(moduleURL.href)});` : ''}
    process.stdout.write(JSON.stringify({accesses}));
  `;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
    cwd: root, encoding: 'utf8', timeout: 30000,
  });
  assert.equal(child.status, 0, child.stdout + child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), {accesses: 0});
});

test('runtime has only the vnDay import, and JS/content scans have zero findings', () => {
  const source = existsSync(moduleURL) ? readFileSync(moduleURL, 'utf8') : '';
  assert.deepEqual([...source.matchAll(/^import\s+([^;]+);/gm)].map(m => m[1]), ["{vnDay} from '../../shared/v2/clock.js'"]);
  assert.deepEqual(scanJsLiterals(source, {file: 'js/nq/shared/ceremony.js'}), []);
  assert.deepEqual(scanContentPairs(raw, {file: 'content/nq/ceremony.json'}), []);
  for (const name of ['ceremonyStateAt', 'parseCeremonyTable', 'parseCeremonyOverrides', 'createCeremonyClock']) {
    assert.match(source, new RegExp(`export function ${name}\\(`));
    assert.equal(typeof api[name], 'function');
  }
  assert.match(source, /export const NQ_PHASES/);
  assert.equal(raw.phases.length, 6);
  for (const phase of raw.phases) for (const lang of ['vi', 'en']) assert.ok(phase.label[lang].trim());
});

test('200000 state evaluations stay below the 2000 ms CPU margin', t => {
  const calls = 200000, startMs = vn('2026-11-20T00:00');
  let active = 0;
  const begin = performance.now();
  for (let i = 0; i < calls; i++) {
    const s = ceremonyStateAt(startMs + (i % 86400) * 1000, table);
    if (s.phase !== null) active++;
  }
  const elapsedMs = performance.now() - begin;
  t.diagnostic(`NQ06_COST ${JSON.stringify({calls, elapsedMs, limitMs: 2000, active})}`);
  assert.ok(active > 0);
  assert.ok(elapsedMs < 2000, `${elapsedMs} ms for ${calls} calls`);
});
