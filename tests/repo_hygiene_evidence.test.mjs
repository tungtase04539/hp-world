import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('repository keeps box evidence out of the tracked E/ directory', t => {
  const inside = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], {
    cwd: root, encoding: 'utf8', timeout: 30000,
  });
  if (inside.status !== 0 || inside.stdout.trim() !== 'true') {
    t.skip('Git worktree unavailable; evidence tracking cannot be checked in a source archive.');
    return;
  }

  const tracked = execFileSync('git', ['ls-files', '--', 'E'], {
    cwd: root, encoding: 'utf8', timeout: 30000,
  }).trim();
  assert.equal(tracked, '', 'E/ contains tracked box evidence; keep it in jobs-out.');
  assert.match(readFileSync(new URL('../.gitignore', import.meta.url), 'utf8'), /^\/E\/\r?$/m);
});
