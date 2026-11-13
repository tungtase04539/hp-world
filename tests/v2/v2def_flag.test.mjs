await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: path } = await import('node:path');
const { fileURLToPath } = await import('node:url');
const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const flag = await import('../../js/v2/flag.js').catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.message.includes('/js/v2/flag.js')) {
    assert.fail('V2DEF flag.js missing');
  }
  throw error;
});
const { V2_DEFAULT, v2From, v2Requested } = flag;

test('V2DEF noibo default is the single release expectation', () => {
  assert.equal(V2_DEFAULT, false, 'V2DEF noibo default');
});

test('V2DEF explicit on/off, default fallback, duplicate order and strict input table', () => {
  const fallback = Symbol('default');
  const rows = [
    [undefined, fallback], ['', fallback], ['?', fallback], ['?a=1', fallback],
    ['?v2=1', true], ['v2=1', true], ['?a=1&v2=1', true],
    ['?v2=0', false], ['v2=0', false], ['?v2=true', fallback],
    ['?v2=', fallback], ['?v2=false', fallback], ['?v2=01', fallback],
    ['?a=1&v2=0&v2=1', false], ['?v2=1&v2=0', true],
    ['?v2=true&v2=1', fallback], [null, fallback], [1, fallback],
    [false, fallback], [{ toString() { throw Error('must not coerce'); } }, fallback],
  ];
  for (const defaultOn of [false, true, undefined, 1, 'true']) {
    for (const [search, value] of rows) {
      assert.equal(v2From(search, defaultOn), value === fallback ? defaultOn === true : value);
    }
  }
  for (const [search] of rows) assert.equal(v2Requested(search), v2From(search, V2_DEFAULT));
  const previous = globalThis.location;
  try {
    for (const search of ['?v2=0', '?v2=1', '']) {
      globalThis.location = { search };
      assert.equal(v2Requested(), v2From(search, V2_DEFAULT));
    }
    delete globalThis.location;
    assert.equal(v2Requested(), V2_DEFAULT);
  } finally { globalThis.location = previous; }
});

test('V2DEF all routed public gates agree and preserve explicit override precedence', async () => {
  const registry = await import('../../js/v2/registry.js');
  const { gameClockRequested } = await import('../../js/game_time.js');
  const { clientV2Enabled } = await import('../../js/dot3q.js');
  const { isI1V2Enabled } = await import('../../js/v2/integration/boot.js');
  const { worldEnabled } = await import('../../js/v2/world.js');
  for (const search of ['', '?a=1', '?v2=1', 'v2=1', '?v2=0', '?v2=true', '?v2=', '?a=1&v2=0&v2=1', '?v2=1&v2=0']) {
    const expected = v2Requested(search), game = { v2: { search } };
    for (const [site, actual] of [
      ['registry', registry.isV2Enabled({ search })], ['clock', gameClockRequested(search)],
      ['dot3q', clientV2Enabled(game)], ['boot', isI1V2Enabled(game)], ['world', worldEnabled(game)],
    ]) assert.equal(actual, expected, `${site}: ${search}`);
    assert.equal(registry.isV2Enabled({ search, buildFlag: true }), true);
    assert.equal(clientV2Enabled({ v2: { search, buildFlag: true } }), true);
    assert.equal(isI1V2Enabled({ v2: { search, buildFlag: true } }), true);
    assert.equal(worldEnabled({ v2: { search, buildFlag: true } }), true);
  }
  for (const opts of [null, false, 1, 'v2=1']) assert.equal(registry.isV2Enabled(opts), false);
  for (const search of [null, false, 1, {}]) {
    assert.equal(registry.isV2Enabled({ search }), false);
    assert.equal(registry.isV2Enabled({ search, buildFlag: true }), true);
    assert.equal(gameClockRequested(search), false);
  }
  assert.equal(clientV2Enabled({ v2: { search: '?v2=1', getV2Enabled: () => false } }), false);
  assert.equal(isI1V2Enabled({ v2: { search: '?v2=0', getV2Enabled: () => true } }), true);
});

test('V2DEF flag is the sole v2 query reader and main imports only its inert resolver', () => {
  const files = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = path.posix.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : entry.isFile() && file.endsWith('.js') ? [file] : [];
  });
  const parsers = files('js').filter(file => /get\(['"]v2['"]\)/.test(read(file)));
  assert.deepEqual(parsers, ['js/v2/flag.js']);
  const source = read('js/v2/flag.js');
  assert.doesNotMatch(source, /^\s*import\b|\b(?:document|window|fetch|setTimeout|setInterval)\b/m);
  assert.match(read('js/main.js'), /import \{ v2Requested \} from '\.\/v2\/flag\.js';/);
  assert.match(read('js/main.js'), /if \(v2Requested\(location\.search\)\) import\('\.\/v2\/registry\.js'\)/);
  assert.doesNotMatch(read('js/main.js'), /get\(['"]v2['"]\)/);
});

test('V2DEF real solo boot adds v2 state and preserves legacy progress for the old reader', async () => {
  const { createTutorialSolo, SOLO_SAVE_KEY } = await import('../../js/quest3_solo_tutorial.js');
  const { createSoloOrigin } = await import('../../js/v2/solo/origin.js');
  const { createI1Solo } = await import('../../js/v2/integration/solo.js');
  const { createI1Content } = await import('../../js/v2/integration/ports.js');
  const { createV2Registry } = await import('../../js/v2/registry.js');
  const values = new Map(), storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
  const now = () => Date.UTC(2026, 10, 13);
  const legacy = createTutorialSolo({ storage, now });
  assert.equal(legacy.save({ ...legacy.state, wallet: 213500,
    onboarding: { ...legacy.state.onboarding, step: null, finished: true, starterGranted: true },
    quests: { 'daily.saved': { questId: 'daily.saved', status: 'claimed', claims: 2 } },
    claims: { 'saved.reward': true }, entitlements: ['shirt.saved'], outfit: { shirt: 'shirt.saved' },
    pos: { x: 12, y: 3, z: -7 }, jobs: { shipper: { xp: 123 } },
  }).ok, true);
  storage.setItem('hp3d.rp', JSON.stringify({ outfit: 1, prop: 0 }));
  storage.setItem('hp3d.lastPos', JSON.stringify({ x: 12, z: -7, t: now() }));
  const legacyEntries = new Map(values);
  const before = structuredClone(createTutorialSolo({ storage, now }).state);
  const { tables } = await createI1Content({ fetch: async input => new Response(fs.readFileSync(new URL(input))) }).preflight();
  const registry = createV2Registry();
  registry.init({ v2: { search: '?v2=1' } });
  const { loadV2Story } = await import('../../js/v2/story_content.js');
  const story = await loadV2Story({ fetchJson: async file => JSON.parse(read(file.replace(/^\.\//, ''))), content: {} });
  const origin = createSoloOrigin({ getState: () => legacy.state, save: legacy.save, tables: story.tables, now, registry });
  legacy.useV2(origin);
  const game = { pState: { pos: { ...before.pos } }, v2Origin: origin, net: null };
  const solo = await createI1Solo({ registry, game, tables, storage, now, eventTarget: new EventTarget() });
  try {
    assert.equal(solo.current(), true);
    assert.equal(solo.wallet.balance(), before.wallet);
    assert.equal(origin.choose('tho_cang').ok, true);
    assert.equal(legacy.state.v2.origin, 'tho_cang');
    assert.ok([...values.keys()].some(key => key !== SOLO_SAVE_KEY), 'v2 has an additive durable store');
    const oldReader = createTutorialSolo({ storage, now });
    for (const [key, value] of Object.entries(before)) assert.deepEqual(oldReader.state[key], value, `legacy ${key}`);
    for (const [key, value] of legacyEntries) if (key !== SOLO_SAVE_KEY) assert.equal(storage.getItem(key), value, `legacy storage ${key}`);
    assert.deepEqual(game.pState.pos, before.pos);
  } finally { solo.dispose(); }
});
