await import('../net/register.mjs');
const {default: test} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const {readFileSync} = await import('node:fs');
const {spawnSync} = await import('node:child_process');
const {fileURLToPath} = await import('node:url');
const {runInNewContext} = await import('node:vm');

const root = fileURLToPath(new URL('../../', import.meta.url));
const target = new URL('./nhaken2g_caps.test.mjs', import.meta.url);
const source = readFileSync(target, 'utf8');
const start = source.indexOf('\nfunction run(');
assert.ok(start >= 0, 'replay the complete existing gate after its imports');
const gate = source.slice(start);
const checkerArgs = tier => ['tools/lm_check.mjs', '--tier', String(tier), '--machine'];
const hookArgs = ['--import', './tests/net/register.mjs', 'tests/lm/nx142_wave3_register.test.mjs', '--hook-probe'];

function capture(args, tier, prefix) {
  const result = spawnSync(process.execPath, args, {
    cwd: root, env: {...process.env, HP_TIER: String(tier)}, encoding: 'utf8',
    timeout: 120000, maxBuffer: 8 << 20,
  });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const line = result.stdout.split('\n').find(s => s.startsWith(prefix));
  assert.ok(line, 'missing real producer output: ' + prefix);
  return JSON.parse(line.slice(prefix.length));
}

// Execute every assertion in the real NHAKEN2G gate. Only the subprocess
// boundary is replaced, first with real output, then with one faulty field.
function replay(tier, report, hook) {
  let cases = 0, calls = 0;
  runInNewContext(gate, {
    root, assert, process, console: {log() {}},
    test(name, callback) {
      if (name.startsWith(`NHAKEN2G T${tier}:`)) { cases++; callback(); }
    },
    spawnSync(command, args, options) {
      assert.equal(command, process.execPath);
      assert.equal(options.cwd, root);
      assert.equal(options.env.HP_TIER, String(tier));
      const checker = calls++ === 0;
      assert.deepEqual(Array.from(args), checker ? checkerArgs(tier) : hookArgs);
      return {status: 0, stderr: '', stdout: (checker ? 'A11_JSON ' : 'NX142_HOOK ') +
        JSON.stringify(checker ? report : hook) + '\n'};
    },
  }, {filename: fileURLToPath(target), timeout: 5000});
  assert.equal(cases, 1, 'the actual tier callback executed');
  assert.equal(calls, 2, 'both real producer boundaries exercised');
}

for (const tier of [3, 1]) test(`CIFIX108 T${tier}: approved live ledger passes and invalid ledgers fail the real cap gate`, () => {
  const report = capture(checkerArgs(tier), tier, 'A11_JSON ');
  const hook = capture(hookArgs, tier, 'NX142_HOOK ');
  // This fails on the pinned base's stale two-school-tree assertion. The
  // measurements come from the shipped checker/hook, never the gate's pins.
  assert.doesNotThrow(() => replay(tier, report, hook));
  const controls = [
    ['missing Tran Phu tree', (_r, h) => { h.plants = []; }],
    ['extra school tree', (_r, h) => { h.plants.push(structuredClone(h.plants[0])); }],
    ['wrong species', (_r, h) => { h.plants[0][0] = 'bang'; }],
    ['wrong flame variant', (_r, h) => { h.plants[0][3].variant = 1; }],
    ['inexact flame allocation', (_r, h) => { h.plants[0][3].exact = 0; }],
    ['missing pavilion', r => { delete r.modules.nhaken; }],
    ['unbalanced inventory', r => { r.total++; }],
    ['changed geometry with balanced inventory', r => { r.total++; r.modules.nhaken.tris++; }],
    ['removal credit', r => { r.total--; r.modules.nhaken.tris--; }],
    ['HVT counted as landmarks', r => { r.hvt.countedInLandmarks = true; }],
    ['missing HVT reference', r => { r.hvt.tris = 0; }],
    ['cap below actual ledger', r => { r.limit = r.total; }],
    ['raised owner cap', r => { r.limit++; }],
  ];
  for (const [label, mutate] of controls) {
    const badReport = structuredClone(report), badHook = structuredClone(hook);
    mutate(badReport, badHook);
    assert.throws(() => replay(tier, badReport, badHook), {code: 'ERR_ASSERTION'}, label);
  }
  console.log('CIFIX108_ORACLE ' + JSON.stringify({tier, controls: controls.length,
    modules: report.total, queued: hook.plants.length, limit: report.limit}));
});
