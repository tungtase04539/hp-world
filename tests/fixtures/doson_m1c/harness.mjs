import fs from 'node:fs';
import vm from 'node:vm';
export const root = new URL('../../../', import.meta.url);
export const fixture = new URL('./', import.meta.url);
export const read = name => JSON.parse(fs.readFileSync(new URL(name, fixture)));
export const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
export function clock() {
  let time = 0, serial = 0;
  const timers = new Map();
  return {now: () => time, timers,
    setTimer(fn, delay) { const id = ++serial; timers.set(id, {fn, at: time + delay}); return id; },
    clearTimer: id => timers.delete(id),
    work(ms) { time += ms; },
    advance(at) {
      for (;;) {
        const next = [...timers].filter(([, t]) => t.at <= at).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next) break;
        time = next[1].at; timers.delete(next[0]); next[1].fn();
      }
      time = at;
    },
  };
}
// Execute the unmodified production worker, including gzip and typed buffers.
export function workerHarness(directory = fixture) {
  const instances = [];
  function workerFactory(url, options) {
    const worker = {url, options, sent: [], terminated: 0,
      postMessage(message) { this.sent.push(message); void context.onmessage({data: message}); },
      terminate() { this.terminated++; },
    };
    const context = {Float32Array, Uint32Array, Uint8Array, Int8Array, AbortController,
      Response, Blob, DecompressionStream, TextDecoder, atob,
      fetch: async (url, {signal}) => {
        if (signal.aborted) throw new DOMException('aborted', 'AbortError');
        const file = String(url).split('content/doson/')[1];
        return new Response(fs.readFileSync(new URL(file, directory)));
      },
      postMessage: data => queueMicrotask(() => worker.onmessage?.({data})),
    };
    context.self = context;
    vm.runInNewContext(fs.readFileSync(new URL('js/cityx_worker.js', root), 'utf8'), context);
    instances.push(worker); return worker;
  }
  return {instances, workerFactory};
}
export function fetchFixture(calls = []) {
  return async url => { calls.push(String(url)); return {ok: true, status: 200, json: async () => read(String(url).endsWith('budget.json') ? 'budget.json' : 'manifest.json')}; };
}
export async function settle(api, position, count = 3) {
  // Native gzip streams require event-loop turns, not just Promise jobs.
  for (let i = 0; i < 200 && api.stats().resident < count; i++) {
    api.update(position, position, false, .016);
    await new Promise(resolve => setImmediate(resolve));
  }
}
