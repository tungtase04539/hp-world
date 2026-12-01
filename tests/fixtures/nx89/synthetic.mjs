// Self-made NX89 input generator. No attached bytes, environment inputs or recorded results.
import fs from 'node:fs';
import path from 'node:path';

const groups = { structured: 33, textOnly: 2, timeout: 1, otherFailures: 12, passing: 70 };
export const expected = { sha: '9'.repeat(40), entries: [] };
for (const [kind, count] of Object.entries(groups)) {
  expected[kind] = [];
  for (let i = 0; i < count; i++) {
    const file = `tests/nx89_fixture_${kind}_${i}.test.mjs`;
    expected[kind].push(file);
    expected.entries.push({ n: expected.entries.length, id: file, file, rel: file, group: 'root', cwd: '/w', args: ['--test', file], serial: false, browser: false });
  }
}
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const xml = (detail = '', message = 'test failed') => `<testsuites><testcase name="synthetic">${detail ? `<failure type="testCodeFailure" message="${message}">${escape(detail)}</failure>` : ''}</testcase><!-- tests 1 --><!-- pass ${detail ? 0 : 1} --><!-- fail ${detail ? 1 : 0} --><!-- skipped 0 --><!-- todo 0 --><!-- cancelled 0 --></testsuites>\n`;
const killed = "[Error: test failed] { code: 'ERR_TEST_FAILURE', failureType: 'testCodeFailure', cause: 'test failed', exitCode: null, signal: 'SIGKILL' }";
const tap = (name, fields) => `TAP version 13\nnot ok 1 - ${name}\n  ---\n${fields}  ...\n1..1\n# tests 1\n# pass 0\n# fail 1\n# skipped 0\n# todo 0\n# cancelled 0\n`;
const killTap = tap('synthetic child', "  failureType: 'testCodeFailure'\n  error: 'test failed'\n  code: 'ERR_TEST_FAILURE'\n  exitCode: ~\n  signal: 'SIGKILL'\n");
const assertionTap = tap('parent assertion', "  failureType: 'testCodeFailure'\n  error: |-\n    AssertionError: grandchild must pass\n" + killTap.trimEnd().split('\n').map((s) => `    ${s}\n`).join('') + "  code: 'ERR_ASSERTION'\n  stack: |-\n    at synthetic (fixture.mjs:1:1)\n");

export function writeSynthetic(dir) {
  fs.mkdirSync(path.join(dir, 'j'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'f'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({ sha: expected.sha, conc: 8, memoryMiB: 5120, fileTimeoutS: 900, entries: expected.entries }));
  const records = [];
  for (const e of expected.entries) {
    const kind = Object.keys(groups).find((k) => expected[k].includes(e.id));
    const timedOut = kind === 'timeout', passing = kind === 'passing';
    records.push({ n: e.n, id: e.id, code: timedOut ? null : passing ? 0 : 1, signal: timedOut ? 'SIGKILL' : null, timedOut, ms: timedOut ? 900009 : 1 });
    let junit = xml(), log = '';
    if (kind === 'structured') { junit = e.n % 3 ? xml(killed) : '<testsuites>'; log = killTap; }
    if (kind === 'textOnly') {
      junit = e.n % 2 ? xml(`AssertionError: grandchild must pass\n${killTap}`, 'grandchild must pass') : '<testsuites>';
      log = assertionTap;
    }
    if (kind === 'otherFailures') { junit = xml('AssertionError: expected 7, got 8', 'value differs'); log = tap('ordinary assertion', "  failureType: 'testCodeFailure'\n  error: 'value differs'\n  code: 'ERR_ASSERTION'\n"); }
    if (timedOut) { junit = '<testsuites>'; log = 'TAP version 13\n'; }
    fs.writeFileSync(path.join(dir, `j/${e.n}.xml`), junit);
    fs.writeFileSync(path.join(dir, `f/${e.n}.log`), log);
  }
  fs.writeFileSync(path.join(dir, 'results.ndjson'), records.map((r) => JSON.stringify(r)).join('\n') + '\n');
}

export function syntheticCollect(M, root) {
  const dir = path.join(root, 'synthetic'); writeSynthetic(dir);
  const plan = JSON.parse(fs.readFileSync(path.join(dir, 'plan.json'), 'utf8'));
  return M.nx89Witness.collect(dir, plan.entries);
}
