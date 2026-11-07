import test from 'node:test';
import assert from 'node:assert/strict';
import {createTestDocument,turn} from '../../tools/qa/i1d_test_support.mjs';
import {mount} from '../../js/phone/rep.js';

async function withDom(run) {
  const saved = globalThis.document;
  globalThis.document = createTestDocument();
  try { await run(); }
  finally {
    if (saved === undefined) delete globalThis.document;
    else globalThis.document = saved;
  }
}

const context = () => ({lang: 'vi', game: {v2: {getV2Enabled: () => true}}});

test('G17aFU phone stays Sắp mở without injected baseUrl or authHeaders', async () => {
  await withDom(async () => {
    const unexpected = () => { assert.fail('missing transport dependencies must not request authentication or HTTP'); };
    for (const params of [{}, {baseUrl: 'https://rep.invalid'}, {authHeaders: unexpected}]) {
      const host = document.createElement('div');
      const off = mount(host, context(), {...params, fetch: unexpected});
      try { await off.ready;assert.match(host.textContent, /Sắp mở/); }
      finally { off(); }
      assert.equal(host.children.length, 0);
    }
  });
});

test('G17aFU createRepTransport sends no request when auth resolves after unmount', async () => {
  await withDom(async () => {
    const host = document.createElement('div'), requests = [];
    let releaseHeaders, authCalls = 0;
    // Use mount's real createRepTransport path and its own unmount/current guard.
    const off = mount(host, context(), {
      baseUrl: 'https://rep.invalid',
      authHeaders: () => {
        authCalls++;
        return new Promise(resolve => { releaseHeaders = resolve; });
      },
      fetch: async (...args) => {
        requests.push(args);
        return {ok: true, json: async () => ({jobs: []})};
      },
    });
    try {
      await turn();
      assert.equal(typeof off, 'function');
      assert.equal(authCalls, 1);
      assert.deepEqual(requests, []);
    } finally {
      off();
      releaseHeaders?.({authorization: 'Bearer test-session'});
    }
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(host.children.length, 0);
    assert.equal(authCalls, 1);
    assert.deepEqual(requests, []);
  });
});
