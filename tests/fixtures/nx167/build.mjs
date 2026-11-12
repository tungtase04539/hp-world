// node tests/fixtures/nx167/build.mjs <verified NX167-in directory>
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const read = (root, rel) => {
  const bytes = fs.readFileSync(path.join(root, rel));
  return { value: JSON.parse(bytes), sha256: hash(bytes) };
};
// Long assertion payloads are opaque to the resource classifier. Keep the fields
// it reads and bounded original text; short structured signal details stay intact.
const bounded = (value) => typeof value === 'string' && value.length > 4096 ? value.slice(0, 4096) + '\n[truncated]' : value;
const failureFields = ['type', 'message', 'detail', 'code', 'exitCode', 'signal'];

export function buildFixtures(input) {
  const plan = read(input, 'runs/40289c8/plan.json');
  const fileTimeoutS = plan.value.fileTimeoutS;
  assert.ok(Number.isSafeInteger(fileTimeoutS) && fileTimeoutS > 0, 'invalid source deadline');
  return Object.fromEntries(['40289c8', '74072bc'].map((run) => {
    const summary = read(input, `runs/${run}/summary.json`), rerun = read(input, `runs/${run}/rerun/summary.json`);
    const entries = summary.value.entries.filter((e) => e.status === 'fail').map((e) => ({
      ...Object.fromEntries(['id', 'code', 'signal', 'why', 'ms'].map((key) => [key, e[key]])),
      failures: e.failures.map((f) => Object.fromEntries(failureFields.filter((key) => Object.hasOwn(f, key)).map((key) => [key, bounded(f[key])]))),
      // finishSuite summaries did not retain timedOut. SIGKILL at/after the file
      // deadline is deadline evidence, which must take priority over OOM suspicion.
      ...(e.signal === 'SIGKILL' && e.ms >= fileTimeoutS * 1000 ? { timedOut: true } : {}),
    }));
    const rerunIds = rerun.value.entries.map((e) => e.id);
    assert.equal(new Set(rerunIds).size, rerunIds.length, 'duplicate source rerun ids');
    const failedIds = new Set(entries.map((e) => e.id));
    assert.ok(rerunIds.every((id) => failedIds.has(id)), 'rerun id not in source failures');
    return [`run${run}.json`, {
      sha: summary.value.sha, fileTimeoutS,
      source: { summarySha256: summary.sha256, rerunSha256: rerun.sha256, deadlinePlanSha256: plan.sha256 },
      entries, rerunIds,
    }];
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const input = process.argv[2] || process.env.INPUT;
  assert.ok(input, 'usage: node tests/fixtures/nx167/build.mjs <verified NX167-in directory>');
  for (const [name, fixture] of Object.entries(buildFixtures(input))) {
    const bytes = Buffer.from(JSON.stringify(fixture, null, 2) + '\n');
    assert.ok(bytes.length <= 200_000, `${name} exceeds 200 KB`);
    assert.equal(bytes.includes(13), false, `${name} must use LF`);
    fs.writeFileSync(new URL(name, import.meta.url), bytes);
    console.log(`${name} bytes=${bytes.length} sha256=${hash(bytes)} failed=${fixture.entries.length} rerun=${fixture.rerunIds.length}`);
  }
}
