await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const consumer = 'tests/lm/m2l2_baodai.test.mjs';
const guard = '^M2L2 module is inert in every production registry and source import graph$';
const contextURL = new URL('../../js/lm/index.js', import.meta.url).href;
const centroidURL = new URL('../../js/landmark_polys.js', import.meta.url).href;
const mapURL = new URL('../../js/mapdata.js', import.meta.url).href;

// Run the actual consumer assertion with an in-memory mutation of one input.
// No repository source or generated table is written by these probes.
function checkConsumer(mutation = null) {
  const args = [];
  if (mutation) {
    const adapter = `
      import assert from 'node:assert/strict';
      import { readFileSync } from 'node:fs';
      import { registerHooks } from 'node:module';
      registerHooks({ load(url, context, next) {
        if (url !== ${JSON.stringify(mutation.url)}) return next(url, context);
        const source = readFileSync(new URL(url), 'utf8');
        const needle = ${JSON.stringify(mutation.needle)};
        assert.equal(source.split(needle).length, 2, 'one mutation anchor');
        return { format: 'module', shortCircuit: true,
          source: source.replace(needle, ${JSON.stringify(mutation.replacement)}) };
      } });
    `;
    args.push('--import', 'data:text/javascript,' + encodeURIComponent(adapter));
  }
  args.push('--test', '--test-concurrency=1', '--test-reporter=tap', '--test-name-pattern=' + guard, consumer);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, args, {
    cwd: root, env, encoding: 'utf8', timeout: 60_000, maxBuffer: 2 << 20,
  });
  const output = result.stdout + result.stderr;
  assert.equal(result.error, undefined, output);
  assert.equal(result.signal, null, output);
  assert.match(output, /# tests 1\b/, 'the actual consumer guard ran exactly once');
  assert.match(output, /# skipped 0\b/, 'the guard was not skipped');
  assert.doesNotMatch(output, /SyntaxError|ERR_MODULE_NOT_FOUND|one mutation anchor/);
  return { status: result.status, output };
}

test('CIFIX75 M2L2 inertness guard accepts the approved site-centroid fallback', () => {
  const result = checkConsumer();
  assert.equal(result.status, 0, result.output);
});

for (const [name, value] of [
  ['missing fallback', 'undefined'],
  ['wrong fallback', '[0, 0]'],
]) test('CIFIX75 M2L2 inertness guard rejects ' + name, () => {
  const result = checkConsumer({ url: contextURL, needle: '  return { k, pend };',
    replacement: `  k.centroid = ${value};\n  return { k, pend };` });
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /site-centroid fallback/);
});

for (const [name, url, table] of [
  ['generated centroid', centroidURL, 'LM_CENTROID'],
  ['generated landmark position', mapURL, 'LM'],
]) test('CIFIX75 M2L2 inertness guard rejects a hidden ' + name, () => {
  // Use the correct site centroid: checking the resulting value alone would
  // miss this accidental dependency on a generated table.
  const needle = `export const ${table} = {`;
  const result = checkConsumer({ url, needle,
    replacement: needle + '"baodai":[11588.33540802213,18790.084716459198],' });
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /no generated LM/);
});
