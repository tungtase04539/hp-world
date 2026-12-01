await import('../net/register.mjs');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: path } = await import('node:path');
const { default: test } = await import('node:test');
const { parse, walk } = await import('../../tools/gfx/patch_audit.mjs');

const daySource = fs.readFileSync(new URL('../../js/daynight.js', import.meta.url), 'utf8');
const tourSource = fs.readFileSync(new URL('../../tools/tour.mjs', import.meta.url), 'utf8');
function namedSource(source, name, method = false) {
  let found;
  walk(parse(source), node => {
    if (method ? node.type === 'Property' && node.method && node.key.name === name
      : node.type === 'FunctionDeclaration' && node.id.name === name) found = source.slice(node.start, node.end);
  });
  return found;
}

function aerialFixture(originalSize, cached = true, xb4 = null) {
  let disposals = 0, api;
  const map = { width: originalSize, height: originalSize, dispose() { disposals++; } };
  const SH = { updateProjectionMatrix() {} };
  const shadow = { camera: SH, map: cached ? map : null,
    mapSize: { x: originalSize, y: originalSize, set(x, y) { this.x = x; this.y = y; } } };
  const scene = { fog: { density: .00075 } }, center = { set(...value) { this.value = value; } };
  const method = namedSource(daySource, 'setAerial', true);
  assert.ok(method, 'real daynight.setAerial source is required');
  api = new Function('sun', 'SH', 'GFX', 'xb4', 'scene', 'fogDensity', '_shPos', 'SB',
    `let aerial = null; return { ${method}, get area() { return aerial; } };`
  )({ shadow }, SH, { shadowMap: originalSize }, xb4, scene, () => api?.area ? 0 : .00075, center, 70);
  return { api, shadow, map, scene, SH, center, disposals: () => disposals };
}

test('QA13AR_SHADOW_CACHE: entering aerial retains the sampled map while covered sun suppresses refresh', () => {
  for (const size of [1024, 2048, 4096]) {
    const f = aerialFixture(size);
    f.api.setAerial({ cx: -71, cz: 13, half: 340, asp: 16 / 9 });
    assert.equal(f.shadow.map, f.map,
      'QA13AR_SHADOW_CACHE: aerial must not null sun.shadow.map when main skips covered-sun refresh');
    assert.equal(f.disposals(), 0, 'cached shadow texture must stay valid until renderer refresh');
    assert.equal(f.shadow.mapSize.x, 4096);
    assert.equal(f.map.width, size, 'physical resize is deferred to a real shadow refresh');
    assert.equal(f.scene.fog.density, 0);
    assert.equal(f.SH.right, Math.hypot(340 * 16 / 9, 340) + 30);
  }
});

test('QA13AR_SHADOW_CACHE: leaving aerial retains the last map and requests the player resolution', () => {
  for (const size of [1024, 2048]) {
    const f = aerialFixture(size);
    f.api.setAerial({ cx: -71, cz: 13, half: 340, asp: 1 });
    // Model the real renderer refresh while the sun is visible, then a covered exit.
    f.shadow.map = f.map; f.map.width = f.map.height = 4096;
    f.api.setAerial(null);
    assert.equal(f.shadow.map, f.map, 'QA13AR_SHADOW_CACHE: aerialOff must keep a valid shadow sampler too');
    assert.equal(f.disposals(), 0);
    assert.equal(f.shadow.mapSize.x, size);
    assert.equal(f.api.area, null);
    assert.equal(f.scene.fog.density, .00075);
    assert.equal(f.SH.right, 70);
    assert.deepEqual(f.center.value, [1e9, 0, 1e9]);
  }
});

test('QA13AR_SHADOW_CACHE: disabled shadows stay unallocated and XB4 keeps its own cache', () => {
  const disabled = aerialFixture(1024, false);
  disabled.api.setAerial({ cx: 0, cz: 0, half: 100 }); disabled.api.setAerial(null);
  assert.equal(disabled.shadow.map, null);
  const calls = [], xb4 = { shadows: { cache: { setAerial(a) { calls.push(a); } } } };
  const optIn = aerialFixture(1024, true, xb4), area = { cx: 1, cz: 2, half: 100 };
  optIn.api.setAerial(area); optIn.api.setAerial(null);
  assert.deepEqual(calls, [area, null]);
  assert.equal(optIn.shadow.map, optIn.map); assert.equal(optIn.disposals(), 0);
  assert.equal(optIn.shadow.mapSize.x, 1024);
});

test('QA13AR_SHADOW_CACHE: the shipped renderer resizes an existing directional map on refresh', () => {
  const renderer = fs.readFileSync(new URL('../../lib/three.module.js', import.meta.url), 'utf8');
  assert.match(renderer, /shadow\.map\.width !== _shadowMapSize\.x[\s\S]{0,180}shadow\.map\.setSize\( _shadowMapSize\.x, _shadowMapSize\.y \)/,
    'retaining the cached map requires the shipped renderer to resize it on the next shadow refresh');
});

async function withWeather(run) {
  const previous = globalThis.window;
  const calls = [], weather = { current: { state: 'overcast', cloud: .9, precipitation: 0, fog: .05, wetness: 0 },
    force(state, immediate) { calls.push([state, immediate]); this.current.state = state; return true; } };
  const camera = [], hp = { weather, setTime: value => camera.push(['time', value]),
    teleport: (...args) => camera.push(['teleport', ...args]), aerial: (...args) => camera.push(['aerial', ...args]) };
  globalThis.window = { __hp: hp };
  try { return await run({ weather, calls, camera, hp }); } finally { globalThis.window = previous; }
}

test('QA13AR_TOUR_WEATHER: the real aerial shot pins clear and restores weather on success and failure', async () => {
  const source = namedSource(tourSource, 'captureAerialShot');
  assert.ok(source, 'QA13AR_TOUR_WEATHER: captureAerialShot must pin clear and restore weather in finally');
  for (const failure of [null, 'camera', 'wait', 'capture']) await withWeather(async ({ weather, calls, camera, hp }) => {
    const boom = new Error('owned shot failure'), shots = [];
    if (failure === 'camera') hp.aerial = () => { throw boom; };
    const g = { pg: { evaluate: async (fn, arg) => fn(arg), waitForTimeout: async ms => {
      assert.equal(ms, 2500); if (failure === 'wait') throw boom;
    } } };
    const captureTourShot = async shot => {
      shots.push([shot, weather.current.state]); if (failure === 'capture') throw boom;
    };
    const capture = new Function('g', 'captureTourShot', source + '; return captureAerialShot;')(g, captureTourShot);
    if (failure) await assert.rejects(capture(), error => error === boom); else await capture();
    assert.deepEqual(calls, [['clear', true], ['overcast', true]], 'clear must be restored even after a failed shot');
    assert.equal(weather.current.state, 'overcast');
    if (!failure) {
      assert.deepEqual(shots, [['aerial_center', 'clear']]);
      assert.deepEqual(camera, [['time', .4], ['teleport', -71, 13, 0, .3, 12], ['aerial', -71, 13, 340]]);
    }
  });
});

test('QA13AR_TOUR_WEATHER_METADATA: every existing shot row records weather at capture time', async () => {
  const source = namedSource(tourSource, 'captureTourShot');
  await withWeather(async ({ weather }) => {
    const rows = [], writes = [], g = { pg: { evaluate: async (fn, arg) => fn(arg), screenshot: async () => {} } };
    const capture = new Function('g', 'cleanupRows', 'dismissTourCoach', 'fs', 'path', 'OUT',
      source + '; return captureTourShot;')(g, rows, async () => ({ success: true }),
      { writeFileSync: (_file, text) => writes.push(JSON.parse(text)) }, path, '/owned-fixture');
    await capture('owned');
    assert.equal(rows[0].weather?.state, weather.current.state,
      'QA13AR_TOUR_WEATHER_METADATA: weather must be recorded in the existing JSON row');
    assert.equal(rows[0].weather.cloud, .9); assert.equal(rows[0].captured, true);
    assert.deepEqual(writes.at(-1), rows);
  });
});
