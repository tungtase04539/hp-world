import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {flushMicrotasks} from './helpers/cityx_clock.mjs';

test('real CITYX worker reports streamed bytes, decodes gzip/plain bodies and keeps fatal/cancel paths', async () => {
  const saved = Object.fromEntries(['self', 'fetch', 'DecompressionStream'].map(k => [k, globalThis[k]]));
  const messages = []; let stream, signal;
  globalThis.self = {Float32Array, Uint32Array, Int8Array, Uint8Array, postMessage: (message, transfer) => messages.push({message, transfer})};
  globalThis.fetch = async (url, options) => {
    signal = options.signal;
    return new Response(new ReadableStream({start(controller) {
      stream = controller;
      signal.addEventListener('abort', () => controller.error(new DOMException('cancelled', 'AbortError')), {once: true});
    }}));
  };
  try {
    await import('../js/cityx_worker.js');
    const payload = {buildings: [], meshes: {ground: {
      position: {type: 'Float32Array', size: 3, data: Buffer.from(new Float32Array([0, 2, 0, 1, 2, 0, 0, 2, 1]).buffer).toString('base64')},
      index: {type: 'Uint32Array', size: 1, data: Buffer.from(new Uint32Array([0, 1, 2]).buffer).toString('base64')},
    }}, props: []};
    for (const compressed of [false, true]) {
      messages.length = 0;
      const json = Buffer.from(JSON.stringify(payload)), packed = compressed ? gzipSync(json) : json;
      const task = self.onmessage({data: {id: 1, url: '/fixture'}}); await flushMicrotasks();
      assert.deepEqual(messages.map(r => r.message), [{id: 1, progress: 0}]);
      stream.enqueue(packed.subarray(0, 10)); await flushMicrotasks();
      assert.equal(messages.at(-1).message.progress, 10);
      stream.enqueue(packed.subarray(10)); stream.close(); await task;
      assert.deepEqual(messages.filter(r => 'progress' in r.message).map(r => r.message.progress), [0, 10, packed.length]);
      const final = messages.at(-1); assert.equal(final.message.error, undefined);
      assert.deepEqual(Array.from(final.message.tile.meshes.ground.index.array), [0, 1, 2]);
      assert.equal(final.transfer.length, 2); assert.equal(signal.aborted, false);
    }
    messages.length = 0; globalThis.DecompressionStream = undefined;
    const fatal = self.onmessage({data: {id: 2, url: '/fixture'}}); await flushMicrotasks();
    stream.enqueue(gzipSync(Buffer.from(JSON.stringify(payload)))); stream.close(); await fatal;
    assert.equal(messages.at(-1).message.code, 'NO_DECOMPRESSION_STREAM');
    messages.length = 0;
    const cancelled = self.onmessage({data: {id: 3, url: '/fixture'}}); await flushMicrotasks();
    await self.onmessage({data: {id: 3, cancel: true}}); await cancelled;
    assert.equal(signal.aborted, true); assert.deepEqual(messages.map(r => r.message), [{id: 3, progress: 0}]);
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete globalThis[key]; else globalThis[key] = value; }
  }
});
