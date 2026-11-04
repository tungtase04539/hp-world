import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { FileAudio } from '../js/audio_files.js';

const good = new Uint8Array([1, 2, 3, 4]);
const meta = { path: 'assets/audio/sfx/rel1.ogg', bytes: good.byteLength, sha256: createHash('sha256').update(good).digest('hex') };
const entry = { id: 'rel1', kind: 'sfx', duration: .1, channels: 1, full: meta, lite: meta };
const response = (bytes = good) => ({ ok: true, arrayBuffer: async () => bytes.slice().buffer });
function mixer(fetch) {
  const node = () => ({ gain: { value: 1, setTargetAtTime() {} }, connect() {}, disconnect() {} });
  return new FileAudio({ sampleRate: 48000, currentTime: 0, createGain: node,
    decodeAudioData: async () => ({ length: 4800, numberOfChannels: 1 }) }, node(), 1, { fetch, opusSupported: true, clock: () => 10 });
}

test('REL1 a valid audio response needs exactly one fetch', async () => {
  const calls = [], m = mixer(async (...args) => { calls.push(args); return response(); });
  try { assert.ok(await m.load(entry)); assert.equal(calls.length, 1); assert.equal(calls[0][1].cache, undefined); }
  finally { m.dispose(); }
});

for (const [name, bad] of [
  ['404', () => ({ ok: false, status: 404 })],
  ['wrong size', () => response(new Uint8Array([1]))],
  ['wrong hash', () => response(new Uint8Array([4, 3, 2, 1]))],
]) test(`REL1 ${name} heals with one cache reload`, async () => {
  const calls = [], m = mixer(async (...args) => { calls.push(args); return calls.length === 1 ? bad() : response(); });
  try {
    assert.ok(await m.load(entry)); assert.equal(calls.length, 2);
    assert.equal(calls[0][0], '/' + meta.path + '?v=' + meta.sha256);
    assert.equal(calls[1][0], calls[0][0]); assert.equal(calls[1][1].cache, 'reload');
    assert.equal(calls[1][1].signal, calls[0][1].signal); assert.equal(m.reserved, 0);
  } finally { m.dispose(); }
});

for (const error of [new TypeError('network failure'), new DOMException('aborted', 'AbortError')])
  test(`REL1 thrown ${error.name} is not retried`, async () => {
    let calls = 0; const m = mixer(async () => { calls++; throw error; });
    try { assert.equal(await m.load(entry), null); assert.equal(calls, 1); assert.equal(m.reserved, 0); }
    finally { m.dispose(); }
  });

for (const change of ['dispose', 'hidden', 'generation', 'aborted signal'])
  test(`REL1 ${change} during the first response prevents a retry`, async () => {
    let calls = 0, resolve; const m = mixer(() => { calls++; return new Promise(done => { resolve = done; }); });
    try {
      const pending = m.load(entry);
      if (change === 'dispose') m.dispose();
      else if (change === 'hidden') m.hidden = true;
      else if (change === 'generation') m.generation++;
      else m.pending.get(entry.id).controller.abort();
      resolve({ ok: false, status: 404 });
      assert.equal(await pending, null); assert.equal(calls, 1); assert.equal(m.reserved, 0);
    } finally { m.dispose(); }
  });

test('REL1 invalid reload stops after two fetches and honors backoff', async () => {
  let calls = 0; const m = mixer(async () => { calls++; return response(new Uint8Array([4, 3, 2, 1])); });
  try {
    assert.equal(await m.load(entry), null); assert.equal(calls, 2);
    assert.equal(await m.load(entry), null); assert.equal(calls, 2); assert.equal(m.reserved, 0);
  } finally { m.dispose(); }
});
