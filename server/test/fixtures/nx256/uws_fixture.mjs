import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const transportUrl = new URL('../../../src/net/transport.js', import.meta.url);
let nextFixture = 0;

// Replace only the dependency for a fresh adapter module, then restore the cache.
// The HTTP request handling remains the real createTransport implementation.
export async function fakeUwsTransport(opts = {}, observeBody) {
  let httpHandler;
  const app = {
    ws() { return this; },
    any(_path, handler) { httpHandler = handler; return this; },
    close() {},
  };
  const fake = { App: () => app, DISABLED: 0 };
  const id = require.resolve('uWebSockets.js');
  const previous = require.cache[id];
  require.cache[id] = { id, filename: id, loaded: true, exports: fake };
  let transport;
  try {
    const adapter = await import(`${transportUrl.href}?nx256=${++nextFixture}`);
    transport = observeBody ? adapter.createUwsTransport(fake, opts, observeBody)
      : await adapter.createTransport({ ...opts, kind: 'uws', workers: 0 });
  } finally {
    if (previous) require.cache[id] = previous;
    else delete require.cache[id];
  }
  return {
    transport,
    request({ method = 'POST', path = '/upload', query = '', headers = {} } = {}) {
      const response = new FakeResponse();
      const request = {
        forEach(fn) { for (const [key, value] of Object.entries(headers)) fn(key, value); },
        getCaseSensitiveMethod: () => method,
        getUrl: () => path,
        getQuery: () => query,
      };
      httpHandler(response, request);
      return response;
    },
  };
}

export class FakeResponse {
  headers = {};
  ends = [];
  onAborted(fn) { this.abortCallback = fn; return this; }
  onData(fn) { this.dataCallback = fn; return this; }
  getRemoteAddressAsText() { return new TextEncoder().encode('127.0.0.1').buffer; }
  cork(fn) { fn(); return this; }
  writeStatus(value) { this.status = value; return this; }
  writeHeader(key, value) { this.headers[key] = value; return this; }
  end(value) { this.ends.push(value); return this; }
  data(chunk, last = false) { this.dataCallback?.(chunk, last); }
  abort() { this.abortCallback(); }
}

export async function drainMicrotasks() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

export function observe(promise) {
  const result = { state: 'pending' };
  promise.then(value => Object.assign(result, { state: 'fulfilled', value }),
    error => Object.assign(result, { state: 'rejected', error }));
  return result;
}
