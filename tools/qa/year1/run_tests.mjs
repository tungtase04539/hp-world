import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const out = '/Users/macstudio/hp-world-work/jobs-out/YEAR1';
const testRoot = process.env.YEAR1_TEST_ROOT || process.cwd();
const prefix = process.env.YEAR1_TEST_ROOT ? 'base-' : '';
const files = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').filter(Boolean);
const results = [];
for (const file of files) for (const mode of ['plain', 'preload']) {
  const log = path.join(out, prefix + file.replaceAll('/', '_') + '.' + mode + '.log');
  const fd = fs.openSync(log, 'w');
  const args = [...(mode === 'preload' ? ['--import', './tests/net/register.mjs'] : []), '--test', '--test-timeout=230000', file];
  const started = Date.now();
  const run = spawnSync(process.execPath, args, { cwd: testRoot, timeout: 240000, stdio: ['ignore', fd, fd], env: process.env });
  fs.closeSync(fd);
  const row = { file, mode, code: run.status, signal: run.signal, error: run.error?.message, ms: Date.now() - started, log };
  results.push(row); fs.writeFileSync(path.join(out, process.env.YEAR1_RESULTS || prefix + 'targeted-results.json'), JSON.stringify(results, null, 2) + '\n');
  console.log(`${row.code === 0 ? 'PASS' : 'FAIL'} ${mode} ${file} ${row.ms}ms`);
}
process.exitCode = results.some(r => r.code !== 0) ? 1 : 0;
