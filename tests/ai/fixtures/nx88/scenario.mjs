import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { appendLessons, lessonsFromText, LOGBOOK } from '../../../../tools/ai/logbook.mjs';
import fs from 'node:fs';
import { sandbox, raw, LEGACY_DESTINATION } from './fs-sandbox.mjs';

export const DAY = '2026-11-10';
export const HEADING = '## 6. Hộp chờ duyệt';
export const PREFIX = Buffer.from('# Sổ thử\r\n' + HEADING + '\r\nĐã có: giữ nguyên.  \t\r\n\r\n  \t');
export const line = (task, from, text) => `- [${DAY} · ${from} · ${task}] ${text}`;

const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [DAY + 'T00:00:00.000Z'])); }
};
const [mode, root, input = '{}'] = process.argv.slice(2);
const config = JSON.parse(input);
const file = path.join(root, 'lessons with spaces.md');
const serializeError = e => ({ name: e.name, message: e.message, code: e.code || null, stack: e.stack });
const attempt = fn => { try { return { value: fn(), error: null }; } catch (e) { return { value: null, error: serializeError(e) }; } };
const start = performance.now();
let guard, result = {}, closed = false;
const publish = extra => {
  if (closed) return;
  closed = true;
  const trace = guard?.snapshot();
  guard?.restore();
  const bytes = raw.existsSync(file) && raw.statSync(file).isFile() ? raw.readFileSync(file) : null;
  process.stdout.write(JSON.stringify({ mode, node: process.version, pid: process.pid, logbook: LOGBOOK, ...result, ...extra,
    bytes: bytes?.toString('base64') ?? null, trace, lifetimeMs: performance.now() - start, resources: process.resourceUsage() }) + '\n');
  process.disconnect?.();
};
let abortCleanup = () => {};
process.on('SIGTERM', () => { abortCleanup(); publish({ aborted: true }); process.exitCode = 143; });
process.on('uncaughtException', error => { publish({ uncaught: serializeError(error) }); process.exitCode = 1; });
process.on('unhandledRejection', error => { publish({ unhandled: serializeError(error) }); process.exitCode = 1; });

if (mode === 'writer') {
  guard = sandbox({ root, file, redirectLegacy: false });
  process.send?.({ type: 'ready', mode, pid: process.pid, file });
  process.once('message', message => {
    if (message?.type !== 'go') throw Error('NX88 writer requires its start barrier');
    result = { invoked: true, id: config.id, call: attempt(() => appendLessons(`writer-${config.id}`, 'fixture', config.lessons, { file })) };
    publish();
  });
} else if (mode === 'holder') {
  const lock = file + '.lock';
  const fd = raw.openSync(lock, 'wx');
  const marker = `owned live writer ${process.pid}\n`;
  raw.writeFileSync(fd, marker);
  raw.utimesSync(lock, new RealDate(0), new RealDate(0));
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const intact = raw.readFileSync(lock, 'utf8') === marker;
    raw.closeSync(fd);
    raw.unlinkSync(lock);
    result = { lock, intact, released: true, closedDescriptor: fd };
  };
  abortCleanup = release;
  process.send?.({ type: 'ready', mode, pid: process.pid, lock, marker });
  process.once('message', message => {
    if (message?.type !== 'release') throw Error('NX88 holder requires release');
    release();
    publish();
  });
} else {
  let fired = false, deferred = false, competitor;
  const peer = () => {
    fired = true;
    deferred = false;
    competitor = attempt(() => appendLessons('peer', 'fixture', ['competing lesson']));
  };
  guard = sandbox({ root, file, redirectLegacy: config.legacy !== false,
    fault: config.fault, shortWrite: config.shortWrite,
    onRead: mode === 'race' ? ({ locks }) => {
      if (fired || deferred) return;
      if (locks.length) deferred = true;
      else peer();
    } : undefined,
    onRelease: mode === 'race' ? () => { if (deferred) peer(); } : undefined });
  if (mode === 'parse') {
    result = { values: config.values.map(v => lessonsFromText(v)), invoked: true };
  } else if (mode === 'guard-negative') {
    const bad = path.join(root, '..', 'outside-book.md');
    result = { deniedDefault: attempt(() => fs.readFileSync(LEGACY_DESTINATION)), deniedRead: attempt(() => fs.readFileSync(bad)),
      denied: attempt(() => appendLessons('guard', 'fixture', ['must be denied'], { file: bad })), invoked: true };
  } else if (mode === 'race') {
    const call = attempt(() => appendLessons('self', 'fixture', ['own lesson']));
    result = { call, competitor, schedule: fired ? (deferred ? 'pending' : 'peer-called') : 'not-called', fired, deferred, invoked: true };
  } else {
    const args = [config.task || 'task', config.from || 'fixture', Object.hasOwn(config, 'lessons') ? config.lessons : ['one lesson']];
    if (config.legacy === false) args.push({ file });
    result = { call: attempt(() => appendLessons(...args)), invoked: true };
  }
  publish();
}
