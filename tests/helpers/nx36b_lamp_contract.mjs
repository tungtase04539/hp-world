import assert from 'node:assert/strict';

// Match the original E15 oracle, including repeated declarations and texture* words.
const tokens = shader => [...(shader.vertexShader + '\n' + shader.fragmentShader)
  .replace(/\r\n/g, '\n')
  .matchAll(/\b(?:uniform|varying|attribute)\s+[^;]+;|\b(?:texture\w*|discard)\b/g)]
  .map(match => match[0]);

function signedDelta(patched, vendor) {
  const counts = new Map();
  for (const [rows, sign] of [[patched, 1], [vendor, -1]]) {
    for (const token of rows) {
      const normalized = token.replace(/\r\n/g, '\n');
      counts.set(normalized, (counts.get(normalized) || 0) + sign);
    }
  }
  return [...counts].filter(([, count]) => count !== 0)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}

/** Pure, synchronous comparison of the kit contribution, independent of vendor revision. */
export function assertLampDelta({ unpatched, patched, historicalPatched, historicalVendor, label = 'E15' }) {
  assert.deepEqual(Object.keys(unpatched.uniforms), [], `${label}: capture must start with uniforms={}`);
  const expectedDelta = signedDelta(historicalPatched.interface, historicalVendor.vendorInterface);
  const actualDelta = signedDelta(tokens(patched), tokens(unpatched));
  assert.deepEqual(actualDelta, expectedDelta, `${label}: signed lamp interface/texture/discard delta`);
  const expectedUniformKeys = [...historicalPatched.uniforms].sort();
  const actualUniformKeys = Object.keys(patched.uniforms).sort();
  assert.deepEqual(actualUniformKeys, expectedUniformKeys, `${label}: exact added uniform keys`);
  return { expectedDelta, actualDelta, expectedUniformKeys, actualUniformKeys };
}
