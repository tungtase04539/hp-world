import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gitHas } from '../helpers/env_gate.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const BASE = '0f63fe2dec947361933f46599895f34776109081';

export function readBaseline(file) {
  assert.ok(gitHas(BASE + ':' + file), 'required reviewed baseline blob: ' + file);
  return execFileSync('git', ['show', BASE + ':' + file],
    { cwd: ROOT, encoding: 'utf8', timeout: 15000, maxBuffer: 2 << 20 });
}
