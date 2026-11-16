await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {spawnSync} = await import('node:child_process');
const {fileURLToPath} = await import('node:url');
const {parse, walk} = await import('../tools/gfx/patch_audit.mjs');
const probe = await import('../tools/qa/nqcampus/layout_probe.mjs');

if (!process.env.CIFIX119_CHILD) {
  for (const tier of [1, 3]) test('CIFIX119 real night oracle T' + tier, () => {
    const env = {...process.env, HP_TIER: String(tier), CIFIX119_CHILD: '1'};
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, ['--test', fileURLToPath(import.meta.url)], {
      cwd: probe.ROOT, env, encoding: 'utf8', timeout: 180000, maxBuffer: 8 << 20,
    });
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    console.log(result.stdout);
  });
} else {
  // Replay the complete existing yard assertion against production geometry
  // and materials, then change only the material inputs for negative controls.
  const source = readFileSync(new URL('./nqcampus4c_detail.test.mjs', import.meta.url), 'utf8');
  const callbacks = [];
  walk(parse(source), node => {
    if (node.type === 'CallExpression' && node.callee.name === 'test' &&
      node.arguments[0]?.value === 'yard props extend U1-U4 and existing lamps, without duplicating R1 or stairs') {
      callbacks.push(node.arguments[1]);
    }
  });
  assert.equal(callbacks.length, 1, 'replay exactly one real yard callback');
  const callback = callbacks[0];
  const replay = Function('assert', 'probe', 'b', 'C', 'E', 'get', 'pts',
    'return (' + source.slice(callback.start, callback.end) + ')();');
  const b = await probe.buildLayout(), C = b.info.campus, E = C.elements;
  const get = id => C.features.find(feature => feature.id === id);
  const check = () => replay(assert, probe, b, C, E, get, id => probe.points(b, get(id)));
  const paving = b.pend.builders[0].custom.get('nq_paving').m;

  test('the real yard oracle accepts the final NQCAMPUS4M night tuning', check);
  test('the real yard oracle rejects dimming, channel drift and lost night wiring', () => {
    check();
    const emission = paving.emissive.clone();
    // c7c0ec7b8 deliberately supersedes the first [1.25, 1, .65] tuning.
    const controls = [[1.25, 1, .65], [.025, .023, .018], [0, 0, 0],
      [1.74, 1.4, .9], [1.76, 1.4, .9], [1.75, 1.39, .9], [1.75, 1.41, .9],
      [1.75, 1.4, .89], [1.75, 1.4, .91]];
    try {
      for (const rgb of controls) {
        paving.emissive.setRGB(...rgb);
        assert.throws(check, {code: 'ERR_ASSERTION'}, 'incorrect emission ' + rgb);
      }
    } finally {
      paving.emissive.copy(emission);
    }
    const map = paving.emissiveMap, name = map.name;
    try {
      map.name = 'incorrect_night_map';
      assert.throws(check, {code: 'ERR_ASSERTION'}, 'lost baked night map');
    } finally {
      map.name = name;
    }
    const night = b.k.world.facadeMats;
    try {
      b.k.world.facadeMats = night.filter(material => material !== paving);
      assert.throws(check, {code: 'ERR_ASSERTION'}, 'paving disconnected from day/night switch');
    } finally {
      b.k.world.facadeMats = night;
    }
    check();
    console.log('CIFIX119_ORACLE ' + JSON.stringify({tier: b.k.tier, emission: emission.toArray(), controls: controls.length + 2}));
  });
}
