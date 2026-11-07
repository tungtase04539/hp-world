import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { once } from 'node:events';

test('worker accepts the documented message and returns transferable chunk arrays', async () => {
  const worker = new Worker(new URL('../js/gfx/kits/worker.js', import.meta.url), { type: 'module' });
  worker.postMessage({ op: 'lod2', cell: '0,0', profile: 'T1', buildings: [{ id: 'b', index: 0, seed: 7, footprint: [[0, 0], [4, 0], [4, 4], [0, 4]], eave: 4, floors: 1, baysPerFace: [1, 1, 1, 1], colours: { wall: '#999999', roof: '#555555' } }], hour: 12, states: {} });
  const [message] = await once(worker, 'message');
  assert.equal(message.ok, true);
  assert.equal(message.op, 'lod2');
  assert.ok(Array.isArray(message.chunks));
  assert.ok(message.chunks[0].positions instanceof Float32Array);
  await worker.terminate();
});
