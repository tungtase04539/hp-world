// Observes the real producer; only the cancellation schedule waits at a barrier.
import fs from 'node:fs';
import path from 'node:path';
import childProcess from 'node:child_process';
import {injectWorkerFault} from './faults.mjs';
import {observeChildren, readJournal} from './owner.mjs';
import {registerHooks, syncBuiltinESMExports} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const session = process.env.NX79_SESSION;
const original = 'tests/net/nx37_road_scope.test.mjs';
const consumer = 'tests/net/traffic_cd12c_mapdata_scope.test.mjs';
const here = fileURLToPath(import.meta.url);
const entry = (process.argv[1] || process.argv.at(-1) || '').replaceAll('\\', '/');
const role = entry.endsWith('/capture-controller.mjs') ? 'capture-runner' : entry.endsWith(original) ? 'original-worker' : entry.endsWith(consumer) ?
  (process.env.NODE_TEST_CONTEXT ? 'capture-worker' : 'capture-runner') : 'other';
if (session) {
  injectWorkerFault({session, role});
  const event = (type, detail = {}) => fs.appendFileSync(path.join(session, 'events.jsonl'),
    JSON.stringify({type, role, pid: process.pid, ppid: process.ppid, at: Date.now(), ...detail}) + '\n');
  if (!readJournal(path.join(session, 'events.jsonl')).some(row => row.type === 'start' && row.pid === process.pid)) {
    event('start', {argv: process.argv, execArgv: process.execArgv});
  } else event('worker-ready', {argv: process.argv, execArgv: process.execArgv});
  observeChildren({directory: session, journal: 'events.jsonl', roles: true});
  let scratch;
  if (role.startsWith('capture-')) {
    scratch = fs.mkdtempSync(path.join(session, 'input-'));
    fs.writeFileSync(path.join(scratch, 'owner.json'), JSON.stringify({pid: process.pid, session}));
    event('scratch-created', {scratch});
    const clean = () => { fs.rmSync(scratch, {recursive: true, force: true}); event('scratch-removed', {scratch}); };
    process.once('exit', clean);
    if (role === 'capture-worker') process.once('SIGTERM', () => { event('term'); process.exit(143); });
  }
  process.once('exit', code => event('self-exit', {code}));
  if (role === 'original-worker') {
    for (const name of ['spawn', 'spawnSync']) {
      const real = childProcess[name];
      childProcess[name] = function(command, args, options) {
        if (!args?.includes(consumer)) return real.call(this, command, args, options);
        const explicit = ['--import', pathToFileURL(here).href, ...args];
        event('nested-command', {command, args: explicit, api: name, directory: options?.env?.NX37_CHILD_DIR || null});
        if (options?.env?.TMPDIR && path.dirname(options.env.TMPDIR) === session) {
          event('scratch-created', {scratch: options.env.TMPDIR});
        }
        if (name === 'spawnSync') {
          const result = real.call(this, command, explicit, options);
          fs.writeFileSync(path.join(session, 'consumer.tap'), result.stdout || '');
          event('nested-close', {childPid: result.pid, code: result.status, signal: result.signal});
          return result;
        }
        const child = real.call(this, command, explicit, options);
        event('nested-spawn', {childPid: child.pid});
        let out = '';
        child.stdout?.on('data', chunk => { out += chunk; });
        child.once('close', (code, signal) => {
          fs.writeFileSync(path.join(session, 'consumer.tap'), out);
          event('nested-close', {childPid: child.pid, code, signal});
        });
        return child;
      };
    }
    syncBuiltinESMExports();
  }
  globalThis.__nx79CaptureBarrier = async ({net, graph}) => {
    event('capture-ready', {memory: process.memoryUsage(), tiles: net.tiles.size, edges: graph.edges.length});
    if (process.env.NX79_SCHEDULE === 'abort' && role === 'capture-worker') {
      event('barrier');
      // No timeout can turn this barrier into a successful test. The owning
      // runner must cancel and reap this real capture and its controller.
      await new Promise(resolve => {
        const poll = setInterval(() => {
          if (fs.existsSync(path.join(session, 'release'))) { clearInterval(poll); resolve(); }
        }, 10);
      });
    }
  };
  registerHooks({load(url, context, next) {
    const result = next(url, context);
    if (!url.endsWith('/tools/qa/cd12c/base_tables.mjs')) return result;
    const text = fs.readFileSync(fileURLToPath(url), 'utf8');
    const marker = ' return {tables,net,graph,jc,data};';
    if (text.split(marker).length !== 2) throw Error('NX79 instrumentation anchor changed');
    return {...result, source: text.replace(marker,
      ' await globalThis.__nx79CaptureBarrier({net,graph});' + marker)};
  }});
}
