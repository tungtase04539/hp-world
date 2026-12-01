await import('./net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('CIFIX71: committed AO data matches the real baker with one and four workers', {timeout: 200000}, () => {
  // --check rebakes from the current source closure without updating the file.
  // This also catches stale sampled bytes that provenance validation alone cannot.
  for (const workers of [1, 4]) {
    const result = spawnSync(process.execPath, [
      'tools/gfx/bake_kit_ao.mjs', '--sample-three', '--workers', String(workers),
      '--out', 'js/gfx/kits/ao_sample_data.js', '--check',
    ], {cwd: root, encoding: 'utf8', timeout: 90000});
    assert.ifError(result.error);
    assert.equal(result.status, 0, `AO rebake check (${workers} workers): ${result.stderr}`);
    const summary = JSON.parse(result.stdout.trim());
    assert.equal(summary.kind, 'check');
    assert.equal(summary.workers, workers);
  }
});
