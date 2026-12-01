import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const repo = fs.realpathSync(new URL('../../../../', import.meta.url)), baseDir = '/work/nx25-base', evidence = '/work/evidence/nx25';
const base = execFileSync('git', ['rev-list', '--max-parents=0', 'HEAD'], { cwd: repo, encoding: 'utf8', timeout: 10000 }).trim();
const git = args => execFileSync('git', args, { cwd: baseDir, encoding: 'utf8', timeout: 60000 });
// The archive has no .git. Supply the exact original objects/index so existing
// tests that census tracked files see an independent, untouched base checkout.
if (!fs.existsSync(path.join(baseDir, '.git'))) git(['init', '--quiet']);
// Share immutable Git objects read-only; avoid recompressing the entire city
// snapshot in a CPU box. This is a regular alternates file, never a symlink.
fs.mkdirSync(path.join(baseDir, '.git/objects/info'), { recursive: true });
fs.writeFileSync(path.join(baseDir, '.git/objects/info/alternates'), path.join(repo, '.git/objects') + '\n');
git(['read-tree', base]); git(['checkout', '--quiet', '--detach', base]);
if (git(['rev-parse', 'HEAD']).trim() !== base) throw Error('base_head_mismatch');
const files = process.argv.slice(2);
if (!files.length || files.some(file => !/^tests\/[A-Za-z0-9_./-]+\.test\.mjs$/.test(file))) throw Error('explicit existing test files required');
const initial = path.join(evidence, 'base-existing-failures.tap');
if (fs.existsSync(initial) && !fs.existsSync(path.join(evidence, 'base-no-git-attempt.tap'))) fs.copyFileSync(initial, path.join(evidence, 'base-no-git-attempt.tap'));
const result = spawnSync('timeout', ['240s', process.execPath, '--import', './tests/net/register.mjs', '--test', '--test-reporter=tap', '--test-concurrency=1', ...files], { cwd: baseDir, encoding: 'utf8', timeout: 250000, maxBuffer: 8e6 });
const tap = (result.stdout || '') + (result.stderr || ''); fs.writeFileSync(initial, tap);
const failures = [...tap.matchAll(/^not ok \d+ - (.+)$/gm)].map(match => match[1]);
fs.writeFileSync(path.join(evidence, 'base-failure-comparison.json'), JSON.stringify({ base, files, code: result.status, failures }, null, 2) + '\n');
console.log(JSON.stringify({ base, code: result.status, failures }));
