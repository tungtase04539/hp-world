await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { spawnSync } = await import('node:child_process');
const { readFileSync } = await import('node:fs');
const { fileURLToPath } = await import('node:url');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');

// Execute the assertions in the existing tests, so their negative controls
// exercise the reviewed oracles instead of a second implementation of them.
async function metadataProbe() {
  const source = read('tests/lm/cifix93_profile_budget.test.mjs');
  const start = source.includes('    const expectedInfo =')
    ? source.indexOf('    const expectedInfo =')
    : source.indexOf('    assert.deepEqual(after.info,');
  const end = source.indexOf('    assert.equal(after.profiles.length', start);
  assert.ok(start >= 0 && end > start, 'locate the real metadata assertion');
  const check = new Function('assert', 'name', 'before', 'after', source.slice(start, end));
  const { readBaseline } = await import('./cifix93_baseline.mjs');
  const { makeCtx, TARGETS } = await import('../../js/lm/index.js');
  const { initKit } = await import('../../js/lm/kit.js');
  const { groundHeightNoDeck } = await import('../../js/terrain.js');
  const capture = (name, mod) => {
    const world = { lmMasses: [], facadeMats: [], roadNet: null };
    initKit(world);
    const { k } = makeCtx(name, TARGETS[name], { world, LAND_H: 2, groundHeightNoDeck }, null);
    return { info: mod.build(k) };
  };
  let rejected = 0;
  for (const name of ['nhnn', 'nhahat']) {
    const file = 'js/lm/' + name + '.js', url = new URL('../../' + file, import.meta.url);
    const original = readBaseline(file).replace(/from\s+(['"])(\.[^'"]+)\1/g,
      (_, quote, relative) => 'from ' + quote + new URL(relative, url).href + quote);
    const oldModule = (await import('data:text/javascript;base64,' + Buffer.from(original).toString('base64'))).default;
    const newModule = (await import(url.href)).default;
    const before = capture(name, oldModule), after = capture(name, newModule);
    check(assert, name, before, after);
    for (const field of Object.keys(after.info)) {
      const missing = structuredClone(after); delete missing.info[field];
      assert.throws(() => check(assert, name, before, missing), { code: 'ERR_ASSERTION' }, name + ' missing ' + field);
      const changed = structuredClone(after);
      changed.info[field] = typeof changed.info[field] === 'number' ? changed.info[field] + 1 : null;
      assert.throws(() => check(assert, name, before, changed), { code: 'ERR_ASSERTION' }, name + ' changed ' + field);
      rejected += 2;
    }
    const extra = structuredClone(after); extra.info.unreviewed = 1;
    assert.throws(() => check(assert, name, before, extra), { code: 'ERR_ASSERTION' });
    rejected++;
  }
  console.log('CIFIX105_METADATA ' + JSON.stringify({ tier: +process.env.HP_TIER, rejected }));
}

async function stripProbe() {
  const source = read('tests/centralstrip_integration.test.mjs');
  const marker = "test('outside installed tree hashes, vegetation budgets and whole-scene costs',()=>{";
  const start = source.indexOf(marker), end = source.indexOf('\n });', start);
  assert.ok(start >= 0 && end > start, 'locate the real installed-cost assertion');
  const check = new Function('assert', 'now', 'base', 'process', 'console', source.slice(start + marker.length, end));
  const base = JSON.parse(read('tools/qa/centralstrip/baseline.json')).tiers[process.env.HP_TIER];
  const { fullWorld, census } = await import('../../tools/qa/centralstrip/world_fixture.mjs');
  const f = await fullWorld(), now = census(f);
  const verify = value => check(assert, value, base, process, { log() {} });
  verify(now);

  const recs = f.world.trees.recs;
  const outside = r => r.x < -340 || r.x > 560 || r.z < -240 || r.z > 260;
  const indices = recs.flatMap((r, i) => outside(r) ? [i] : []);
  assert.ok(indices.length > 1, 'real installed outside trees');
  const tree = recs[indices[0]];
  for (const field of ['H', 'x']) {
    const old = tree[field];
    try {
      tree[field] += .25;
      assert.throws(() => verify(census(f)), { code: 'ERR_ASSERTION' }, 'outside tree ' + field);
    } finally { tree[field] = old; }
  }
  const [a, b] = indices;
  try {
    [recs[a], recs[b]] = [recs[b], recs[a]];
    assert.throws(() => verify(census(f)), { code: 'ERR_ASSERTION' }, 'outside tree order');
  } finally { [recs[a], recs[b]] = [recs[b], recs[a]]; }
  try {
    recs.push({ ...tree });
    assert.throws(() => verify(census(f)), { code: 'ERR_ASSERTION' }, 'outside tree count');
  } finally { recs.pop(); }
  for (const field of ['triangles', 'calls']) {
    const changed = structuredClone(now);
    changed.vegetation[field] = base.vegetation[field] + 1;
    assert.throws(() => verify(changed), { code: 'ERR_ASSERTION' }, 'vegetation ' + field);
    const whole = structuredClone(now);
    whole.wholeScene[field] = base.wholeScene[field] + (field === 'calls' ? 2 : +process.env.HP_TIER === 1 ? 6000 : 14000) + 1;
    assert.throws(() => verify(whole), { code: 'ERR_ASSERTION' }, 'whole scene ' + field);
  }
  verify(census(f));
  console.log('CIFIX105_STRIP ' + JSON.stringify({ tier: +process.env.HP_TIER, rejected: 8, outsideTrees: now.outsideTrees }));
}

const probe = process.argv.indexOf('--probe');
if (probe >= 0) {
  if (process.argv[probe + 1] === 'metadata') await metadataProbe();
  else if (process.argv[probe + 1] === 'strip') await stripProbe();
  else assert.fail('unknown probe');
} else for (const tier of [1, 3]) for (const mode of ['metadata', 'strip']) {
  test(`CIFIX105 T${tier}: real ${mode} oracle accepts approved data and rejects damage`, () => {
    const env = { ...process.env, HP_TIER: String(tier) }; delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, [SELF, '--probe', mode],
      { cwd: ROOT, env, encoding: 'utf8', timeout: 180000, maxBuffer: 12 << 20 });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    for (const line of result.stdout.split('\n')) if (line.startsWith('CIFIX105_')) console.log(line);
  });
}
