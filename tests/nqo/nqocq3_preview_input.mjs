import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { gitHas } from '../helpers/env_gate.mjs';

// Imported dynamically after register.mjs. E10 can see the static Git contract
// here; an explicitly requested historical input is mandatory, never skipped.
export async function readPreviewHtml() {
  const base = process.env.NQOCQ3_TEST_BASE;
  if (base) {
    assert.match(base, /^[a-f0-9]{40}$/, 'NQOCQ3_TEST_BASE must be a full lowercase Git SHA');
    const root = new URL('../../', import.meta.url);
    const spec = base + ':tools/char/nqocq2/preview.html';
    assert.ok(gitHas(spec, root), `NQOCQ3_TEST_BASE missing Git input: ${spec}; provide local history`);
    return execFileSync('git', ['show', base + ':tools/char/nqocq2/preview.html'],
      { cwd: root, timeout: 30_000, encoding: 'utf8' });
  }
  try { return await readFile(new URL('../../tools/char/nqocq3/preview.html', import.meta.url), 'utf8'); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return readFile(new URL('../../tools/char/nqocq2/preview.html', import.meta.url), 'utf8');
  }
}
