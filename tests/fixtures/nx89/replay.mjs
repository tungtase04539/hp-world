// NX89: real private consumers; raw historical artifacts remain outside the repository.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const expected = JSON.parse(fs.readFileSync(new URL('./witness.json', import.meta.url), 'utf8'));
import { loadConsumer, hash, assertFailureSplit, cycleFailures, assertResourceCycle } from './consumer.mjs';

function verifyInputs(input) {
  for (const row of expected.inputs) {
    const bytes = fs.readFileSync(path.join(input, row.path));
    assert.equal(bytes.length, row.bytes, row.path);
    assert.equal(hash(bytes), row.sha256, row.path);
  }
  const plan = JSON.parse(fs.readFileSync(path.join(input, 'ecdbef7/plan.json'), 'utf8'));
  assert.deepEqual(plan.entries, expected.entries, 'n/id/cwd/args and original schedule are frozen');
  assert.equal(plan.entries.length, 118);
  assert.equal(expected.inputs.filter((x) => /\/j\/.*\.xml$/.test(x.path)).length, 118);
  assert.equal(expected.inputs.filter((x) => /\/f\/.*\.log$/.test(x.path)).length, 48);
  return plan;
}

function historicalCollect(M, input) {
  verifyInputs(input);
  return M.nx89Witness.collect(path.join(input, 'ecdbef7'), expected.entries);
}

async function main() {
  const args = process.argv.slice(2), get = (name) => args[args.indexOf(name) + 1];
  assert.ok(args.includes('--source') && args.includes('--out'), '--source and --out required');
  const input = path.resolve(args.includes('--input') ? get('--input') : '/work/attach/NX89-in');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx89-replay-'));
  const out = { source: path.resolve(get('--source')), input, inputs: expected.inputs, checks: [] };
  try {
    const loaded = await loadConsumer(out.source, root), { M, ...provenance } = loaded;
    Object.assign(out, provenance);
    out.info = historicalCollect(M, input);
    const run = async (name, fn) => { try { await fn(); out.checks.push({ name, pass: true }); } catch (e) { out.checks.push({ name, pass: false, error: e.message }); } };
    await run('33/2/1/12 raw collect split', () => assertFailureSplit(out.info, expected));
    out.cycle = await cycleFailures(M, root, out.info, expected);
    await run('successful reruns preserve resource failures', () => assertResourceCycle(out.cycle, expected));
    out.pass = out.checks.every((x) => x.pass);
    process.exitCode = out.pass ? 0 : 1;
  } finally {
    fs.writeFileSync(get('--out'), JSON.stringify(out, null, 2) + '\n');
    fs.rmSync(root, { recursive: true, force: true });
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
