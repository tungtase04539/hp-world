// Host-only sparse checkout: no game suite, SSH, Docker or live queue writes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const repo = process.env.OPS3_REPO || 'C:/Users/Admin/hp-world';
const base = process.argv[2] || 'e4c879d0ad228b06f1457d9b1ac87cbc9ef6a9b0';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ops3-host-tests-')); fs.rmdirSync(root);
function git(args) {
  const r = spawnSync('git', ['-C', repo, ...args], { timeout: 30000, windowsHide: true, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr); return r.stdout;
}
try {
  git(['worktree', 'add', '--no-checkout', '--detach', root, base]);
  git(['-C', root, 'sparse-checkout', 'set', '--no-cone', '/tests/noibo_ci.next.mjs', '/tests/noibo_ci.next.test.mjs']);
  git(['-C', root, 'read-tree', '-mu', 'HEAD']);
  if (git(['-C', root, 'diff', '--name-only', 'HEAD']).trim()) throw new Error('Sparse base must be clean');
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
  for (const n of ['noibo_ci.next.mjs', 'noibo_ci.next.test.mjs']) fs.copyFileSync(path.join(here, n), path.join(root, 'tests', n));
  const r = spawnSync(process.execPath, ['C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs', '--base', base, '--run'],
    { cwd: root, timeout: 30000, windowsHide: true, encoding: 'utf8', maxBuffer: 2 ** 20 });
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || ''); process.exitCode = r.status ?? 1;
} finally {
  if (!path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep)) throw new Error('Unsafe temp path');
  git(['worktree', 'remove', '--force', root]);
}
