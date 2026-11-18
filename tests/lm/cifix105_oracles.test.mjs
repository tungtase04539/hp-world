await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { spawnSync } = await import('node:child_process');
const { readFileSync } = await import('node:fs');
const { fileURLToPath } = await import('node:url');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');

// The census must ignore last-ulp and property insertion-order differences,
// while keeping the existing order/shape/count and installed-cost oracles.
async function treeHashProbe(records) {
  const { census } = await import('../../tools/qa/centralstrip/world_fixture.mjs');
  return census({
    scene: { traverse() {} }, roadmarks: { OSM_CROSSINGS: [] },
    world: {
      trees: { recs: records, stats: () => ({ kitTris: {}, drawGroups: 0 }) },
      roadNet: { signals: [], stats: { zebraArms: 0 } }, updaters: []
    }
  }).outsideTrees;
}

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
  // PARK1 owner tasks 2/4: replay the approved park allowance and keep the
  // negative controls one unit beyond that allowance, not inside it.
  const parkDelta = JSON.parse(source.match(/const PARK1_DELTA = (.+);/)?.[1] || '{}');
  const check = new Function('assert', 'now', 'base', 'process', 'console', 'w', 'PARK1_DELTA', source.slice(start + marker.length, end));
  const {cvhFlagStripBaseline}=await import('../cvhflag1_oracles.mjs');
  const base = cvhFlagStripBaseline().tiers[process.env.HP_TIER];
  const { fullWorld, census } = await import('../../tools/qa/centralstrip/world_fixture.mjs');
  const f = await fullWorld(), now = census(f);
  const delta = f.world.trienlamPark ? parkDelta[process.env.HP_TIER] : { vegetation: 0, triangles: 0, calls: 0 };
  const verify = value => check(assert, value, base, process, { log() {} }, f.world, parkDelta);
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
    changed.vegetation[field] = base.vegetation[field] + (field === 'triangles' ? delta.vegetation : 0) + 1;
    assert.throws(() => verify(changed), { code: 'ERR_ASSERTION' }, 'vegetation ' + field);
    const whole = structuredClone(now);
    whole.wholeScene[field] = base.wholeScene[field] + delta[field] + (field === 'calls' ? 2 : +process.env.HP_TIER === 1 ? 6000 : 14000) + 1;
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
} else {
  test('CIFIX105F census is stable across last-ulp and property-order differences', async () => {
    const original = { x: 1000.123456789, y: 2, z: -300.987654321, sp: 2, H: 9.87654321, wash: 1 };
    const lastUlp = Object.fromEntries(Object.entries(original).map(([key, value]) =>
      [key, ['x', 'z', 'H'].includes(key) ? value + 4 * Number.EPSILON * Math.abs(value) : value]));
    const equivalent = Object.fromEntries(Object.entries(lastUlp).reverse());
    assert.deepEqual(await treeHashProbe([original]), await treeHashProbe([lastUlp]));
    assert.deepEqual(await treeHashProbe([original]), await treeHashProbe([equivalent]));
    assert.deepEqual(await treeHashProbe([{ ...original, y: -0, ms: 1 }]),
      await treeHashProbe([{ ...equivalent, y: 0, ms: 999 }]));
  });
  test('CIFIX105F census retains sub-millimetre shape changes and refuses invalid numbers', async () => {
    const tree = { x: 1000.1234, y: 2, z: -301.9876, H: 10.1234, sp: 2 };
    const before = await treeHashProbe([tree]);
    for (const field of ['x', 'y', 'z', 'H', 'sp']) {
      assert.notDeepEqual(await treeHashProbe([{ ...tree, [field]: tree[field] + .0002 }]), before, field);
    }
    assert.notDeepEqual(await treeHashProbe([{ ...tree, extra: 0 }]), before);
    for (const value of [NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER]) {
      await assert.rejects(treeHashProbe([{ ...tree, H: value }]), RangeError);
    }
  });
  for (const tier of [1, 3]) for (const mode of ['metadata', 'strip']) {
    test(`CIFIX105 T${tier}: real ${mode} oracle accepts approved data and rejects damage`, () => {
      const env = { ...process.env, HP_TIER: String(tier) }; delete env.NODE_TEST_CONTEXT;
      const result = spawnSync(process.execPath, [SELF, '--probe', mode],
        { cwd: ROOT, env, encoding: 'utf8', timeout: 180000, maxBuffer: 12 << 20 });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      for (const line of result.stdout.split('\n')) if (line.startsWith('CIFIX105_')) console.log(line);
    });
  }
}
