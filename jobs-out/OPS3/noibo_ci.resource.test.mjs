// Run the approved NX89 resource contracts against the default OPS3 runtime.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConsumer, assertFailureSplit, cycleFailures, assertResourceCycle } from '../../tests/fixtures/nx89/consumer.mjs';
import { expected, syntheticCollect } from '../../tests/fixtures/nx89/synthetic.mjs';
import { cases } from '../../tests/fixtures/nx89/contracts.mjs';

async function withRunner(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ops3-resource-'));
  try {
    const { M } = await loadConsumer(new URL('./noibo_ci.next.mjs', import.meta.url), root);
    await run(M, root);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

const names = [
  'resource classifier accepts only structured evidence, deadlines take priority',
  'collect keeps missing/incomplete reports as ordinary fail and uses TAP fallback',
  'memory planner validates budgets and clamps requests 1/8/16 independently',
  'actual suite plan and runner consume memory caps in phase order',
  'live remote transport carries memory plan and per-run Docker evidence into real finishSuite',
  'cycle baseline/still log every resource id; next ordinary assertion is newly confirmed',
  'cycle samples resource sets once at conc 1; assertions bypass a second flaky rerun',
  'resource rerun lost results cannot become a confirmed code regression',
  'cycle retains ordinary skip, flaky, fixed and gone controls without stale resources',
  'resource-only ids cannot leave old pending/creating jobs or trigger follow-up jobs',
  'resource rerun assertion follows actual drift/bisect/CIFIX consumers exactly once',
  'plain passing cycles still emit CI_OK and resource-to-skip retains skip behavior',
];
for (const name of names) {
  const entry = cases.find(([label]) => label === name);
  if (!entry) throw new Error('Missing NX89 contract: ' + name);
  test('OPS3 NX89 ' + name, () => withRunner(async (M, root) => {
    if (name.includes('memory')) assert.equal(typeof M.planMemoryLanes, 'function', 'OPS3 requires the memory planner before exercising its IO seams');
    await entry[1](M, root);
  }));
}

test('OPS3 NX89 collect preserves the self-contained 33/2/1/12 split', () => withRunner(async (M, root) => {
  assertFailureSplit(syntheticCollect(M, root), expected);
}));

test('OPS3 NX89 successful serial reruns retain resource failures', () => withRunner(async (M, root) => {
  assertResourceCycle(await cycleFailures(M, root, syntheticCollect(M, root), expected), expected);
}));
