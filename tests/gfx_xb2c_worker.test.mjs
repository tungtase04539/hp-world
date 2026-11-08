import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { once } from 'node:events';
import { fixture, catalog } from './fixtures/gfx_xb2a/inputs.mjs';
import { buildKitRequest } from '../js/gfx/kits/worker.js';
import { NIGHT_RULES } from '../js/gfx/kits/night.js';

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

test('worker rejects malformed operations and keeps the message loop usable', async t => {
  const worker = new Worker(new URL('../js/gfx/kits/worker.js', import.meta.url), { type: 'module' });
  t.after(() => worker.terminate());
  for (const op of [7, null, 'unknown']) {
    const reply = once(worker, 'message');
    worker.postMessage({ id: 'invalid', op });
    const [message] = await reply;
    assert.equal(message.ok, false);
    assert.match(message.error, /Invalid kit worker message/);
  }
  const reply = once(worker, 'message');
  worker.postMessage({ id: 'alive', op: 'init', data: { catalog } });
  const [message] = await reply;
  assert.equal(message.ok, true); assert.equal(message.id, 'alive');
});

test('mixed shop closures reach the emit schedule instead of the worker default closed state', () => {
  const input = fixture('fr_shop');
  assert.ok(input.lay.shopfront.bays.length >= 2);
  const packet = buildKitRequest({ op: 'lod0', cell: '0,0', profile: 'T3',
    buildings: [input], hour: 19.5, catalog,
    states: { [input.rec.index]: { 0: { state: 'open' }, 1: { state: 'closed' }, 2: { state: 'open' } } } });
  const emit = packet.entries[0].emit, states = new Map();
  for (let v = 0; v < emit.kitWin.length; v++) {
    const rule = NIGHT_RULES[emit.kitNight[v * 4]];
    if (!rule.plugin) continue;
    const bay = emit.kitWinFB[v * 2 + 1];
    if (!states.has(bay)) states.set(bay, new Set());
    states.get(bay).add(rule.state);
  }
  assert.deepEqual(states.get(0), new Set(['open']));
  assert.deepEqual(states.get(1), new Set(['closed']));
});
