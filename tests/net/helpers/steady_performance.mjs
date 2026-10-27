import { setFlagsFromString } from 'node:v8';

// These tests measure optimized steady-state code. A simulated number of frames
// is not a barrier for V8's background compiler on a busy host. Compile hot code
// synchronously in this test process; leave production V8 settings unchanged.
setFlagsFromString('--no-concurrent-recompilation');

// Charge this thread's CPU, not time spent descheduled behind other QA jobs (or
// their compiler/GC threads). Use long batches: Windows CPU accounting has an
// approximately 16 ms quantum, so a single short vertex sweep is not sufficient.
export function measureCpu(run, operations = 1) {
  const wallStart = performance.now();
  const start = process.threadCpuUsage();
  const value = run();
  const elapsed = process.threadCpuUsage(start);
  return {
    value,
    us: (elapsed.user + elapsed.system) / operations,
    wallUs: (performance.now() - wallStart) * 1000 / operations,
  };
}

// Exclude only the existing cold atlas/network paths, never real frame work.
const SKIP = /^(drawTag|cellFor|pill|update|enter|pushRec|stampOf|namesFn)$/;
export function frameAllocations(profile, frames) {
  const by = {};
  const walk = (n) => {
    const url = n.callFrame.url || '';
    if (/js\/net\/(nametags|remote_avatars)\.js/.test(url) && n.selfSize && !SKIP.test(n.callFrame.functionName)) {
      const key = url.replace(/.*js\/net\//, '') + ':' + (n.callFrame.functionName || '(anon)');
      by[key] = (by[key] || 0) + n.selfSize;
    }
    for (const child of n.children || []) walk(child);
  };
  walk(profile.head);
  return {
    tot: Object.values(by).reduce((a, b) => a + b, 0) / frames,
    nt: Object.entries(by).filter(([key]) => key.startsWith('nametags')).reduce((a, [, b]) => a + b, 0) / frames,
    perFrame: Object.fromEntries(Object.entries(by).map(([key, bytes]) => [key, +(bytes / frames).toFixed(1)])),
  };
}
