import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

test('LD social QA resolves the checked worktree from its script when invoked elsewhere', () => {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const script = resolve(root, 'tools/qa/ld_social.sh');
  const expectedRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8' }).trim();
  const expectedSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const [actualRoot, actualSha] = execFileSync('bash', [script, '--print-root'], { cwd: tmpdir(), encoding: 'utf8' }).trim().split(/\r?\n/);
  assert.equal(resolve(actualRoot), resolve(expectedRoot));
  assert.equal(actualSha, expectedSha);
});
