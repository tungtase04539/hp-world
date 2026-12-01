await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {gunzipSync, gzipSync} = await import('node:zlib');

const root = new URL('../', import.meta.url);
const artifact = 'content/cityx/traffic.json.gz';
const read = file => readFileSync(new URL(file, root));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const data = JSON.parse(gunzipSync(read(artifact)));
const payloadHash = value => {
  const {provenance, ...payload} = value;
  return sha(JSON.stringify(payload));
};

// Execute the existing case verbatim, substituting only the artifact bytes.
// Copying this file unchanged beside the historical case replays the CI fault.
const source = readFileSync(new URL('./ltstadafu_artifacts.test.mjs', import.meta.url), 'utf8');
const prefix = "test('LTSTADaFU CITYX refresh pins actual sources without changing any traffic payload',async()=>{";
const start = source.indexOf(prefix);
assert.ok(start >= 0, 'the original CITYX source/payload case must remain present');
const end = source.indexOf('\n});', start + prefix.length);
assert.ok(end > start, 'the original CITYX case must remain complete');
const AsyncFunction = Object.getPrototypeOf(async function() {}).constructor;
const originalCase = new AsyncFunction('assert', 'read', 'gunzipSync', 'sha', source.slice(start + prefix.length, end));
const run = value => originalCase(assert, file => file === artifact ? gzipSync(JSON.stringify(value)) : read(file), gunzipSync, sha);

test('CIFIX77 the unchanged CITYX oracle accepts the shipped wire-v2 artifact and real source inventory', async () => {
  assert.equal(data.core.serialisation.version, 2);
  await run(data);
});

test('CIFIX77 the original payload pin rejects even sub-Float32 geometric edits', async () => {
  const changed = structuredClone(data);
  changed.core.junctions[0].rad += 1e-11;
  assert.notEqual(changed.core.junctions[0].rad, data.core.junctions[0].rad);
  assert.equal(Math.fround(changed.core.junctions[0].rad), Math.fround(data.core.junctions[0].rad));
  await assert.rejects(run(changed), error => error.code === 'ERR_ASSERTION' && error.operator === 'strictEqual'
    && error.actual === payloadHash(changed) && error.expected === payloadHash(data));
});

test('CIFIX77 excluding provenance from the payload pin still checks actual bridge source bytes', async () => {
  const changed = structuredClone(data);
  const bridge = changed.provenance.sources.find(row => row.file === 'js/bridges.js');
  assert.ok(bridge, 'bridge source provenance remains mandatory');
  bridge.sha256 = '0'.repeat(64);
  assert.equal(payloadHash(changed), payloadHash(data));
  await assert.rejects(run(changed), error => error.code === 'ERR_ASSERTION' && error.operator === 'strictEqual'
    && error.actual === bridge.sha256 && error.message.includes(bridge.file));
});

test('CIFIX77 the unchanged oracle reaches the real generator provenance validator', async () => {
  const changed = structuredClone(data);
  changed.provenance.generator.sha256 = '0'.repeat(64);
  assert.equal(payloadHash(changed), payloadHash(data));
  await assert.rejects(run(changed), /CITYX traffic: generator source hash mismatch/);
});
