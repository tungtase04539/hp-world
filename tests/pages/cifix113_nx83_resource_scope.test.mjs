await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {default: fs} = await import('node:fs');
const {default: os} = await import('node:os');
const {default: path} = await import('node:path');
const {execFileSync} = await import('node:child_process');
const {listProcesses} = await import('../../tools/qa/proc_tree.mjs');
const {runTest, ROOT} = await import('./fixtures/nx83/nx83_lifetime.mjs');

const budget = 6656 * 1024 * 1024;
const expected = [{name: 'CIFIX113 resource witness', skip: null}];

function fixture(t, current) {
  const root = fs.mkdtempSync(path.join(ROOT, '.cifix113-resource-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  // Keep every directory made by the real supervisor inside this owned root.
  t.mock.method(os, 'tmpdir', () => root);
  const kill = process.kill;
  const signals = [];
  t.mock.method(process, 'kill', (pid, signal) => {
    const rows = listProcesses();
    const targets = [...rows.values()].filter(row => pid < 0 ? row.pgid === -pid : row.pid === pid);
    if (!targets.length) throw Object.assign(new Error('owned fixture already closed'), {code: 'ESRCH'});
    for (const target of targets) {
      let ancestor = target;
      while (ancestor && ancestor.pid !== process.pid) ancestor = rows.get(ancestor.ppid);
      assert.equal(ancestor?.pid, process.pid, 'only signal a descendant of this test invocation');
      const cwd = process.platform === 'linux' ? fs.readlinkSync('/proc/' + target.pid + '/cwd')
        : process.platform === 'darwin' ? execFileSync('/usr/sbin/lsof', ['-a', '-p', String(target.pid), '-d', 'cwd', '-Fn'],
          {encoding: 'utf8', timeout: 5000}).split('\n').find(line => line.startsWith('n'))?.slice(1)
        : ROOT;
      assert.equal(path.resolve(cwd), path.resolve(ROOT), 'only signal an owned child in this worktree');
    }
    signals.push({pid, signal});
    return kill(pid, signal);
  });
  const read = fs.readFileSync;
  let samples = 0;
  t.mock.method(fs, 'readFileSync', (file, ...args) => {
    if (String(file) === '/sys/fs/cgroup/memory.current') {
      samples++;
      return String(current);
    }
    if (String(file) === '/sys/fs/cgroup/memory.max') return String(2 * budget);
    return read(file, ...args);
  });
  const file = path.join(root, 'consumer.mjs');
  fs.writeFileSync(file, "import test from 'node:test';\n" +
    "test('CIFIX113 resource witness', async () => { await new Promise(resolve => setTimeout(resolve, 600)); });\n");
  return {root, file, signals, samples: () => samples};
}

test('CIFIX113 NX83 completes a small real consumer when the shared cgroup is above its owned budget', async t => {
  const input = fixture(t, budget + 1);
  const row = await runTest(input.file, expected, {
    evidence: path.join(input.root, 'evidence'), observe: false, deadlineMs: 10000,
  });
  assert.ok(input.samples() > 2, 'exercise the real cgroup sampler before, during and after the child');
  assert.equal(row.resources.before['memory.current'], String(budget + 1));
  assert.equal(row.resources.maxMemoryCurrent, budget + 1, 'shared pressure remains visible in telemetry');
  assert.ok(row.resources.maxTreeRss > 0 && row.resources.maxTreeRss < budget);
  assert.equal(row.code, 0, JSON.stringify({signal: row.signal, abortReason: row.abortReason, issues: row.issues}));
  assert.equal(row.ok, true, JSON.stringify(row.issues));
  assert.equal(row.abortReason, undefined);
  assert.equal(row.forced, false);
  assert.deepEqual(input.signals, [], 'shared cgroup pressure must not signal the owned consumer');
  assert.deepEqual(row.leaks, []);
  assert.deepEqual(row.inventory.names.map(({name, skip}) => ({name, skip})), expected);
});

// Execute the same supervisor with only its process-telemetry import replaced.
// Inflate RSS rather than allocating >6 GiB on a shared host. Process identities,
// ancestry, child execution, TAP validation and teardown all remain real.
async function overBudgetSupervisor() {
  const url = new URL('./fixtures/nx83/nx83_lifetime.mjs', import.meta.url);
  const processUrl = new URL('../../tools/qa/proc_tree.mjs', import.meta.url).href;
  const boundary = `
    import {listProcesses as realList, terminateProcessGroup} from ${JSON.stringify(processUrl)};
    export {terminateProcessGroup};
    export function listProcesses(options) {
      const rows = realList(options), owned = new Set([process.pid]);
      for (let size = -1; size !== owned.size;) {
        size = owned.size;
        for (const row of rows.values()) if (owned.has(row.ppid)) owned.add(row.pid);
      }
      for (const row of rows.values()) if (row.pid !== process.pid && owned.has(row.pid)) {
        row.rssKiB = ${budget / 1024 + 1};
      }
      return rows;
    }
  `;
  const dataUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  const source = fs.readFileSync(url, 'utf8');
  const procImport = "'../../../../tools/qa/proc_tree.mjs'";
  const gateImport = "'../../../helpers/env_gate.mjs'";
  assert.ok(source.includes(procImport) && source.includes(gateImport));
  const isolated = source.replace(procImport, JSON.stringify(dataUrl(boundary)))
    .replace(gateImport, JSON.stringify(new URL('../../../helpers/env_gate.mjs', url).href))
    .replaceAll('import.meta.url', JSON.stringify(url.href));
  return (await import(dataUrl(isolated))).runTest;
}

// Windows kills without POSIX signals, so the SIGTERM/exit-status asserts only hold on Linux/macOS (CI runs Linux).
test('CIFIX113 NX83 still aborts and reaps its own over-budget child when cgroup usage is low', {skip: process.platform === 'win32'}, async t => {
  const input = fixture(t, 1);
  const run = await overBudgetSupervisor();
  const row = await run(input.file, expected, {
    evidence: path.join(input.root, 'evidence'), observe: false, deadlineMs: 10000,
  });
  assert.equal(row.resources.maxMemoryCurrent, 1);
  assert.ok(row.resources.maxTreeRss > budget, 'the injected owned RSS exceeds the unchanged budget');
  assert.equal(row.abortReason, '6656 MiB exceeded');
  assert.ok(row.code !== 0 || row.signal, 'resource interruption cannot be accepted as a successful exit');
  assert.equal(row.ok, false);
  assert.ok(row.issues.includes('nonzero exit/signal'));
  assert.ok(input.signals.some(({signal}) => signal === 'SIGTERM'), 'the real owned abort path sends SIGTERM');
  assert.deepEqual(row.leaks, []);
  assert.equal(fs.existsSync(row.owned), false, 'remove owned scratch only after child close and reaping');
});
