import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectBash } from './shell_fixture.mjs';
import { originals, runTestFile } from './consumer.mjs';

export async function repeat({ runs, out }) {
  assert.ok(Number.isInteger(runs) && runs >= 20, '--runs must be >=20');
  assert.ok(out && path.isAbsolute(out), '--out must be absolute');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const bash = selectBash({ override: '' }).bash;
  const files = [...originals, { file: 'tests/nx85_shell_fixture_portability.test.mjs', names: null }];
  const report = { node: process.version, runs, bash, started: new Date().toISOString(),
    limitations: 'RSS/HWM samples can miss short-lived peaks; group RSS is a sampled sum, not kernel accounting. BOX CPU fixture evidence only.',
    results: [], ok: false };
  const save = () => fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  let aborted = false;
  const abort = () => { aborted = true; };
  process.on('SIGTERM', abort); process.on('SIGINT', abort);
  save();
  try {
    for (let iteration = 1; iteration <= runs && !aborted; iteration++) for (const { file, names } of files) {
      if (aborted) break;
      const mode = iteration % 2 ? 'missing-default' : 'valid-override';
      const result = await runTestFile({ file, bash, mode, iteration, onResult: async row => { report.results.push(row); save(); } });
      const expected = names?.length ?? 12;
      result.ok = result.code === 0 && result.signal === null && !result.timedOut && !result.aborted && !result.spawnError &&
        result.tap.counts.tests === expected && result.tap.counts.pass === expected && result.tap.counts.fail === 0 &&
        result.tap.counts.skipped === 0 && result.tap.counts.todo === 0 && result.tap.counts.cancelled === 0 &&
        (!names || JSON.stringify(result.tap.names) === JSON.stringify(names)) &&
        result.cleanup.rootRemoved && result.cleanup.handlesClosed && result.cleanup.remainingBeforeKill?.length === 0 && result.cleanup.remainingAfterKill?.length === 0;
      save();
    }
    report.finished = new Date().toISOString(); report.aborted = aborted;
    report.ok = !aborted && report.results.length === runs * files.length && report.results.every(r => r.ok);
    report.counts = files.map(({ file }) => ({ file, runs: report.results.filter(r => r.file === file).length, pass: report.results.filter(r => r.file === file && r.ok).length }));
    save();
    console.log(JSON.stringify({ ok: report.ok, counts: report.counts, out }));
    return report.ok;
  } finally { process.off('SIGTERM', abort); process.off('SIGINT', abort); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const runs = Number(args[args.indexOf('--runs') + 1]), out = args[args.indexOf('--out') + 1];
  if (!(await repeat({ runs, out }))) process.exitCode = 1;
}
