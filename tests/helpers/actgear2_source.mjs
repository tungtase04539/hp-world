import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gitHas } from '../helpers/env_gate.mjs';

const ROOT = new URL('../../', import.meta.url);
const ROD_BASE = '811ae2d423b0199280664dc7951da234d2abab72';

// Loaded after register.mjs. Explicit history is required, never an env skip;
// normal primary assertions continue to read the current working tree.
function gitSource(file, ref, missing) {
  const spec = ref + ':' + file;
  assert.ok(gitHas(spec, ROOT), `${missing}: ${spec}; provide local history`);
  return execFileSync('git', ['show', ref + ':' + file],
    { cwd: ROOT, encoding: 'utf8', timeout: 10_000 });
}

export function readActgear2Source(file) {
  const ref = process.env.ACTGEAR2_SOURCE_REF;
  return ref ? gitSource(file, ref, 'ACTGEAR2_SOURCE_REF missing Git input')
    : readFileSync(new URL(file, ROOT), 'utf8');
}

export function readActgear2RodBase() {
  return gitSource('js/hobby/fish_mesh.js', ROD_BASE, 'ACTGEAR2 Git input missing');
}
