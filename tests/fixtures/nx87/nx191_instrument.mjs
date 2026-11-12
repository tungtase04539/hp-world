// Test-only perturbations. Source hooks preserve the real workload and clocks;
// no measured duration, assertion or production function is replaced.
import fs from 'node:fs';
import path from 'node:path';
import childProcess from 'node:child_process';
import {registerHooks, syncBuiltinESMExports} from 'node:module';
import {fileURLToPath} from 'node:url';
import {setTimeout as realTimeout} from 'node:timers';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = process.env.NX191_OUT;
const schedule = process.env.NX191_SCHEDULE;
const base = process.env.NX191_BASE === '1';
const event = (detail) => {
  if (process.env.NX191_EVENTS) fs.appendFileSync(process.env.NX191_EVENTS,
    JSON.stringify({pid: process.pid, ...detail}) + '\n');
};
const pause = ms => new Promise(resolve => realTimeout(resolve, ms));
function cpuWork(ms) {
  const start = process.threadCpuUsage();
  let used;
  do { const now = process.threadCpuUsage(start); used = (now.user + now.system) / 1000; } while (used < ms);
  return used;
}
let builds = 0, messages = 0, stalls = 0, messageCpuMs = 0;
process.once('exit', () => { if (messages) event({kind: 'message-summary', messages, stalls, messageCpuMs}); });
globalThis.__nx191BuildWork = () => {
  const sample = builds++;
  if (schedule === 'road-transient' && sample !== 0) return;
  const requestedMs = Number(process.env.NX191_ROAD_CPU_MS);
  event({kind: 'road-cpu', sample, requestedMs, actualMs: cpuWork(requestedMs)});
};
globalThis.__nx191MessageWork = () => {
  const sample = messages++;
  // At least 2% of messages include a real scheduler wait, exceeding the p99
  // rank. CPU accounting must exclude this wait but retain actual CPU work.
  if (schedule === 'safety-stall' && sample % 40 === 0) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5); stalls++;
  }
  if (schedule === 'safety-cpu') messageCpuMs += cpuWork(1.1);
};
globalThis.__nx191ContentDelay = async (first) => {
  if (!first) { event({kind: 'retry-delay', ms: 75}); await pause(75); }
};

// A portable supervisor lets the base's original 300 ms startup race be
// exercised on Darwin. The unadapted base is also run separately for load.
if (base && schedule === 'probe-delay') {
  const original = childProcess.spawn;
  childProcess.spawn = function(command, args, options) {
    if (command === 'python3' && args[0].endsWith('/nx87/supervise.py')) {
      args = [path.join(root, 'tests/fixtures/nx87/supervise.py'), ...args.slice(1)];
      event({kind: 'base-portability-only', supervisor: args[0]});
    }
    return original.call(this, command, args, options);
  };
  syncBuiltinESMExports();
}

registerHooks({load(url, context, next) {
  const result = next(url, context);
  if (!url.startsWith('file:') || !url.startsWith(new URL('../../../', import.meta.url).href)) return result;
  const rel = path.relative(root, fileURLToPath(url)).replaceAll(path.sep, '/');
  const snapshot = out && path.join(out, 'base-source', rel);
  let source = base && snapshot && fs.existsSync(snapshot) ? fs.readFileSync(snapshot, 'utf8') : result.source;
  if (ArrayBuffer.isView(source)) source = new TextDecoder().decode(source);
  if (typeof source !== 'string') return result;
  const replaceOnce = (before, after) => {
    if (source.split(before).length !== 2) throw Error('NX191 instrumentation anchor changed: ' + rel + ' :: ' + before);
    source = source.replace(before, after);
  };
  if (rel === 'tests/net/roadprobe.test.mjs' && schedule?.startsWith('road-')) {
    replaceOnce('measureCpu(() => createRoadProbe(ROADS_DT))',
      'measureCpu(() => { globalThis.__nx191BuildWork(); return createRoadProbe(ROADS_DT); })');
  }
  if (rel === 'server/test/safety_filter.test.js') {
    if (schedule?.startsWith('safety-')) {
      // Only timed messages, after warm-up. Both base and final keep this call.
      source = source.replace(/^(\s*)analyzeChat\(s\);(\n\s*(?:times\.push|const elapsed))/gm,
        '$1globalThis.__nx191MessageWork(); analyzeChat(s);$2')
        .replaceAll('analyzeChat(junk);', 'globalThis.__nx191MessageWork(); analyzeChat(junk);');
      if (!source.includes('globalThis.__nx191MessageWork();')) throw Error('NX191 missing message anchor');
    }
    if (base) {
      replaceOnce('const mean = times.reduce((a, b) => a + b, 0) / times.length;',
        'const mean = times.reduce((a, b) => a + b, 0) / times.length; console.log(JSON.stringify({nx191BasePercentiles: {p99, mean, samples: times.length}}));');
    }
  }
  if (rel === 'tests/v2/nx33_photo_prepare.test.mjs' && schedule === 'retry-delay') {
    replaceOnce("if(!url.pathname.endsWith('/collections.json')||!first)return;",
      "if(url.pathname.endsWith('/collections.json'))await globalThis.__nx191ContentDelay(first); if(!url.pathname.endsWith('/collections.json')||!first)return;");
  }
  if (rel === 'tests/nx87_overlap_fixture_contract.test.mjs' && schedule === 'probe-delay') {
    replaceOnce('const program = "', 'const program = "setTimeout(() => { ');
    replaceOnce("setInterval(()=>{},1000);\";", "setInterval(()=>{},1000); }, 650);\";");
  }
  if (rel === 'tests/v2/nx162_boundary_audit.test.mjs' && schedule === 'audit-failure') {
    replaceOnce('const source = `',
      "const source = `console.log('NX191 stdout'); console.error('NX191 stderr'); process.exit(7);\n");
  }
  if (base && rel === 'tests/fixtures/nx87/harness.mjs' && schedule !== 'probe-delay') {
    replaceOnce("new URL('./supervise.py', import.meta.url)",
      `new URL(${JSON.stringify('file://' + path.join(out, 'base-source/tests/fixtures/nx87/supervise.py'))})`);
  }
  return {...result, source};
}});
