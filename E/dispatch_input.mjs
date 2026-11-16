// Bounded immutable input for the ENTRY1OR regression; missing pins fail clearly.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { gitHas } from '../tests/helpers/env_gate.mjs';

export const BASE = 'bd85b535998e413a082c9355950ed7ecb3432d6c';
export function dispatchRead(file) {
  const spec = BASE + ':' + file;
  assert.ok(gitHas(spec), 'ENTRY1OR requires its immutable dispatch input: ' + spec);
  return execFileSync('git', ['show', spec], { encoding: 'utf8', timeout: 30000 });
}
