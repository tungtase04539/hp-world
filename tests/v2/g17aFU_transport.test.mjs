import test from 'node:test';
import assert from 'node:assert/strict';
import {mount} from '../../js/phone/rep.js';

class FakeNode {
  constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.text = ''; }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
  append(...children) { for (const child of children) { child.parent = this; this.children.push(child); } }
  replaceChildren(...children) { this.children = []; this.text = ''; this.append(...children); }
  setAttribute() {}
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this);
    this.parent = null;
  }
}

async function withDom(run) {
  const saved = globalThis.document, head = new FakeNode('head');
  globalThis.document = {
    head, createElement: tag => new FakeNode(tag),
    querySelector: () => head.children.find(child => child.tagName === 'link' && child.dataset.repCss === ''),
  };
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
      const host = new FakeNode('div');
      const off = mount(host, context(), {...params, fetch: unexpected});
      try { assert.match(host.textContent, /Sắp mở/); }
      finally { off(); }
      assert.equal(host.children.length, 0);
    }
  });
});

test('G17aFU createRepTransport sends no request when auth resolves after unmount', async () => {
  await withDom(async () => {
    const host = new FakeNode('div'), requests = [];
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
