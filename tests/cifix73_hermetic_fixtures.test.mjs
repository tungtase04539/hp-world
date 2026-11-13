await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const {spawnSync} = await import('node:child_process');
const {fileURLToPath, pathToFileURL} = await import('node:url');

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CONTRACT = 'E10 every pinned Git, host or box input declares its environment contract';
const FIXTURES = ['tests/pages/txp2c_modules.test.mjs', 'tests/tools/test_select_core.test.mjs'];

function census(extraSource = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cifix73-census-'));
  try {
    const preload = path.join(dir, 'preload.mjs');
    const reporter = path.join(dir, 'reporter.mjs');
    const additions = Object.fromEntries(Object.entries(extraSource).map(([file, source]) => [path.join(ROOT, file), source]));
    fs.writeFileSync(preload, `import fs from 'node:fs';
      import {syncBuiltinESMExports} from 'node:module';
      const additions = ${JSON.stringify(additions)};
      const read = fs.readFileSync;
      fs.readFileSync = function(file, ...args) {
        const source = read.call(this, file, ...args);
        return Object.hasOwn(additions, file) ? source + '\\n' + additions[file] : source;
      };
      syncBuiltinESMExports();`);
    fs.writeFileSync(reporter, `export default async function* (events) {
      for await (const event of events) if (['test:pass', 'test:fail'].includes(event.type)) {
        const d = event.data;
        yield JSON.stringify({type: event.type, name: d.name, skip: d.skip || false,
          todo: d.todo || false, actual: d.details?.error?.cause?.actual}) + '\\n';
      }
    }`);
    const env = {...process.env};
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, '--test',
      '--test-concurrency=1', '--test-reporter', pathToFileURL(reporter).href,
      'tests/e10_hermetic_census.test.mjs'], {cwd: ROOT, env, encoding: 'utf8', timeout: 30000});
    assert.ifError(r.error);
    assert.equal(r.signal, null, r.stderr);
    const events = r.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    assert.equal(events.length, 3, r.stdout + r.stderr);
    for (const event of events) {
      assert.equal(event.skip, false, r.stdout);
      assert.equal(event.todo, false, r.stdout);
    }
    assert.deepEqual(events.filter(e => e.type === 'test:fail' && e.name !== CONTRACT), [], r.stdout);
    const contracts = events.filter(e => e.name === CONTRACT);
    assert.equal(contracts.length, 1, r.stdout);
    return {status: r.status, contract: contracts[0]};
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

test('CIFIX73 self-contained Git fixtures pass the real E10 census', () => {
  const r = census();
  assert.equal(r.status, 0, JSON.stringify(r.contract));
  assert.equal(r.contract.type, 'test:pass');
});

test('CIFIX73 real external Git pins in either fixture remain ungated errors', async t => {
  const pin = 'abcdef12';
  const external = "execFileSync('git', " + JSON.stringify(['show', [pin, 'old.js'].join(':')]) + ');';
  for (const file of FIXTURES) await t.test(file, () => {
    // Read overlay only: the tracked files and E10's rules stay intact.
    const r = census({[file]: external});
    assert.equal(r.status, 1, JSON.stringify(r.contract));
    assert.equal(r.contract.type, 'test:fail');
    assert.ok(r.contract.actual.includes(file + ': pinned Git input'), JSON.stringify(r.contract));
  });
});
