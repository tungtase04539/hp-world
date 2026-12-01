// Reproduce RED on an independent archive of the exact box base. Only the new
// tests/fixtures are overlaid; all production files retain their Git bytes.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { spawnBounded } from '../eph_ports.mjs';
import { createHash } from 'node:crypto';
import { checkContracts, requires, provides } from './contracts.mjs';

const repo = fs.realpathSync(new URL('../../../../', import.meta.url));
const evidence = '/work/evidence/nx25', baseDir = '/work/nx25-base';
const base = execFileSync('git', ['rev-list', '--max-parents=0', 'HEAD'], { cwd: repo, encoding: 'utf8', timeout: 10000 }).trim();
fs.mkdirSync(evidence, { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'js/input.js'))) {
  fs.mkdirSync(baseDir, { recursive: true });
  const archive = '/work/nx25-base.zip';
  execFileSync('git', ['archive', '--format=zip', `--output=${archive}`, base], { cwd: repo, timeout: 60000 });
  execFileSync('python3', ['-c', 'import sys,zipfile,os; z=zipfile.ZipFile(sys.argv[1]); z.extractall(sys.argv[2]); [os.chmod(os.path.join(sys.argv[2],e.filename),0o755) for e in z.infolist() if not e.is_dir() and (e.external_attr>>16)&0o111]', archive, baseDir], { timeout: 60000 });
  fs.unlinkSync(archive);
}
const fixtureRel = 'tests/v2/fixtures/nx25', testRel = 'tests/v2/nx25_transport_ports.test.mjs';
fs.cpSync(path.join(repo, fixtureRel), path.join(baseDir, fixtureRel), { recursive: true });
fs.copyFileSync(new URL('../eph_ports.mjs', import.meta.url), path.join(baseDir, 'tests/v2/fixtures/eph_ports.mjs'));
fs.copyFileSync(path.join(repo, testRel), path.join(baseDir, testRel));
const hashes = {};
for (const rel of [...new Set(requires.map(([file]) => file))]) {
  const archived = fs.readFileSync(path.join(baseDir, rel));
  const original = execFileSync('git', ['show', `${base}:${rel}`], { cwd: repo, timeout: 10000 });
  if (!archived.equals(original)) throw Error(`base_changed:${rel}`);
  hashes[rel] = createHash('sha256').update(archived).digest('hex');
}
const args = ['--import', './tests/net/register.mjs', '--test', '--test-reporter=tap', '--test-concurrency=1', testRel];
const { child, done } = spawnBounded(process.execPath, args, { cwd: baseDir }, 240000);
const result = { stdout: '', stderr: '' };
let bytes = 0;
const collect = key => data => {
  const remaining = 8e6 - bytes;
  if (remaining > 0) { const chunk = data.subarray(0, remaining); result[key] += chunk.toString('utf8'); bytes += chunk.length; }
};
child.stdout.on('data', collect('stdout')); child.stderr.on('data', collect('stderr'));
const { code, signal, timedOut } = await done;
result.status = code;
fs.writeFileSync(path.join(evidence, 'red-base.tap'), (result.stdout || '') + (result.stderr || ''));
const provenance = { base, baseDir, command: `node ${args.join(' ')} (node-side deadline 240s)`, code: result.status, signal, timedOut, requires: checkContracts(new URL(`file://${baseDir}/`), requires),
  provides: checkContracts(new URL(`file://${repo}/`), provides), hashes, testSha256: createHash('sha256').update(fs.readFileSync(path.join(repo, testRel))).digest('hex') };
fs.writeFileSync(path.join(evidence, 'base-contracts.json'), JSON.stringify(provenance, null, 2) + '\n');
if (timedOut) throw Error('base_check_timeout_240s');
if (result.status !== 1 || !/not ok 1 - NX25 C1:/.test(result.stdout) || !/calls: 0/.test(result.stdout) || !/worldInteract: true/.test(result.stdout)) throw Error('base_behavior_red_not_proved');
console.log(JSON.stringify({ base, code: result.status, requires: provenance.requires.every(r => r.pass), red: 'real C1 behavior' }));
