import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { register } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));

// Keep this case independent of the candidate helper so BASE reaches E15's oracle.
test('NX36b legitimate current vendor passes the original E15 shader assertion', { timeout: 30000 }, () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, [
    '--test', '--test-reporter=tap', '--test-name-pattern=E15 allowed shader', 'tests/e15_vehicle_lamps.test.mjs',
  ], { cwd: root, env, encoding: 'utf8', timeout: 20000, maxBuffer: 4 << 20 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.match(result.stdout, /E15 allowed shader statements are pinned/);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

// Load candidate dependencies inside the controls, after the independent BASE case.
let runtime;
async function loadRuntime() {
  if (!runtime) {
    register('./net/loader.mjs', import.meta.url);
    runtime = Promise.all([
      import('../js/models_kit.js'), import('../lib/three.module.js'),
      import('./helpers/nx36b_lamp_contract.mjs'), import('../js/gfx/actors/look.js'),
    ]).then(([M, T, { assertLampDelta }, { actorLook }]) => {
      assert.equal(actorLook(), null, 'gfx2/actors opt-in must be absent');
      const old = JSON.parse(readFileSync(new URL('../tools/qa/e15/lamp_shader_base.json', import.meta.url)));
      const history = JSON.parse(readFileSync(new URL('./fixtures/nx36b/history_interface.json', import.meta.url)));
      function capturePair(std, changeVendor = () => {}) {
        const vendor = T.ShaderLib[std ? 'standard' : 'lambert'];
        const before = { vertexShader: vendor.vertexShader, fragmentShader: vendor.fragmentShader, uniforms: vendor.uniforms };
        const unpatched = { uniforms: {}, vertexShader: vendor.vertexShader, fragmentShader: vendor.fragmentShader };
        changeVendor(unpatched);
        const patched = { ...unpatched, uniforms: {} };
        const material = M.kitMaterial({ std, name: 'nx36b_scope' });
        assert.ok(std ? material.isMeshStandardMaterial : material.isMeshLambertMaterial);
        material.onBeforeCompile(patched);
        assert.equal(vendor.vertexShader, before.vertexShader);
        assert.equal(vendor.fragmentShader, before.fragmentShader);
        assert.equal(vendor.uniforms, before.uniforms);
        assert.deepEqual(unpatched.uniforms, {});
        return { unpatched, patched };
      }
      const contract = (std, pair = capturePair(std)) => ({
        ...pair, historicalPatched: old[std], historicalVendor: history.rows[std], label: std ? 'standard' : 'lambert',
      });
      return { M, T, old, history, assertLampDelta, capturePair, contract };
    });
  }
  return runtime;
}

test('NX36b Provides assertLampDelta is exported, pure and used by the original E15 test on both real paths', async () => {
  const helper = readFileSync(new URL('./helpers/nx36b_lamp_contract.mjs', import.meta.url), 'utf8');
  assert.match(helper, new RegExp('^export function assertLampDelta\\b', 'm'));
  const e15 = readFileSync(new URL('./e15_vehicle_lamps.test.mjs', import.meta.url), 'utf8');
  assert.match(e15, /import \{assertLampDelta\} from '\.\/helpers\/nx36b_lamp_contract\.mjs';/);
  assert.match(e15, /for\(const std of \[false,true\]\)assertLampDelta\(/);
  const { assertLampDelta, contract } = await loadRuntime();
  for (const std of [false, true]) {
    const input = contract(std), before = JSON.stringify(input);
    Object.freeze(input.unpatched.uniforms); Object.freeze(input.unpatched);
    Object.freeze(input.patched.uniforms); Object.freeze(input.patched);
    const result = assertLampDelta(input);
    assert.equal(typeof result?.then, 'undefined', 'checker is synchronous');
    assert.equal(JSON.stringify(input), before, 'checker leaves inputs intact');
    assert.equal(result.expectedDelta.length, 19);
    assert.deepEqual(result.actualDelta, result.expectedDelta);
    assert.ok(result.actualDelta.some(([token, count]) => token === 'varying float vKitLamp;' && count === 2));
    assert.deepEqual(result.actualUniformKeys, input.historicalPatched.uniforms);
    assert.deepEqual(result.actualUniformKeys, input.historicalVendor.uniformKeys);
  }
});

test('NX36b historical interface and original E15 fixtures retain provenance after CRLF normalization', () => {
  const provenance = JSON.parse(readFileSync(new URL('./fixtures/nx36b/provenance.json', import.meta.url)));
  const checks = [
    [new URL('./fixtures/nx36b/history_interface.json', import.meta.url), provenance.historyInterface],
    ...[provenance.originalPatchedFixture, provenance.originalStatementPins]
      .map(row => [new URL('../' + row.path, import.meta.url), row]),
  ];
  for (const [url, expected] of checks) {
    const bytes = Buffer.from(readFileSync(url, 'utf8').replace(/\r\n/g, '\n'));
    assert.equal(bytes.length, expected.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256);
  }
});

function replaceOnce(source, from, to) {
  assert.equal(source.split(from).length, 2, `one mutation anchor: ${from}`);
  return source.replace(from, to);
}

for (const std of [false, true]) {
  const path = std ? 'standard' : 'lambert';
  test(`NX36b ${path}: benign vendor declaration before the real kit patch is accepted`, async () => {
    const { assertLampDelta, capturePair, contract } = await loadRuntime();
    const pair = capturePair(std, sh => { sh.vertexShader += '\nuniform float nx36bVendorInput;\n'; });
    assert.match(pair.unpatched.vertexShader, /uniform float nx36bVendorInput;/);
    assert.match(pair.patched.vertexShader, /uniform float nx36bVendorInput;/);
    assertLampDelta(contract(std, pair));
  });

  const mutations = [
    ['patch-only uniform declaration', pair => { pair.patched.vertexShader += '\nuniform float nx36bPatchOnly;\n'; }],
    ['patch-only uniform key', pair => { pair.patched.uniforms.nx36bPatchOnly = { value: 1 }; }, /exact added uniform keys/],
    ['patch-only uniform and key', pair => {
      pair.patched.vertexShader += '\nuniform float nx36bPatchOnly;\n';
      pair.patched.uniforms.nx36bPatchOnly = { value: 1 };
    }],
    ['texture read', pair => { pair.patched.fragmentShader += '\nvec4 nx36bRead = texture2D(nx36bMap, vec2(0.0));\n'; }],
    ['discard', pair => { pair.patched.fragmentShader += '\nvoid nx36bReject() { discard; }\n'; }],
    ['duplicate interface declaration', pair => { pair.patched.fragmentShader += '\nvarying float vKitLamp;\n'; }],
    ['removal of a vendor declaration', pair => {
      pair.patched.fragmentShader = replaceOnce(pair.patched.fragmentShader, 'uniform vec3 diffuse;', '');
    }, /signed lamp interface\/texture\/discard delta/, ['uniform vec3 diffuse;', -1]],
    ['removal of one repeated lamp declaration', pair => {
      pair.patched.vertexShader = replaceOnce(pair.patched.vertexShader, 'varying float vKitLamp;', '');
    }],
  ];
  for (const [name, mutate, message = /signed lamp interface\/texture\/discard delta/, signedRow] of mutations) {
    test(`NX36b ${path}: rejects ${name} on real patched output`, async () => {
      const { assertLampDelta, capturePair, contract } = await loadRuntime();
      const pair = capturePair(std); mutate(pair);
      assert.throws(() => assertLampDelta(contract(std, pair)), error => {
        assert.equal(error.code, 'ERR_ASSERTION');
        assert.match(error.message, message);
        if (signedRow) assert.ok(error.actual.some(row => row[0] === signedRow[0] && row[1] === signedRow[1]));
        return true;
      });
    });
  }
  test(`NX36b ${path}: vendor declaration cannot hide an identical patch-only addition by deduplication`, async () => {
    const { assertLampDelta, capturePair, contract } = await loadRuntime();
    const declaration = '\nuniform float nx36bVendorInput;\n';
    const pair = capturePair(std, sh => { sh.vertexShader += declaration; });
    assertLampDelta(contract(std, pair));
    pair.patched.vertexShader += declaration;
    assert.throws(() => assertLampDelta(contract(std, pair)), /signed lamp interface\/texture\/discard delta/);
  });
  test(`NX36b ${path}: signed comparison retains a historical removal with a negative count`, async () => {
    const { assertLampDelta, capturePair, contract } = await loadRuntime();
    const token = 'uniform float nx36bHistoricalRemoval;';
    const pair = capturePair(std, sh => { sh.vertexShader += '\n' + token; });
    pair.patched.vertexShader = replaceOnce(pair.patched.vertexShader, token, '');
    const input = contract(std, pair);
    input.historicalVendor = { ...input.historicalVendor,
      vendorInterface: [...input.historicalVendor.vendorInterface, token] };
    const result = assertLampDelta(input);
    assert.ok(result.expectedDelta.some(([row, count]) => row === token && count === -1));
    assert.deepEqual(result.actualDelta, result.expectedDelta);
    pair.patched.vertexShader += '\n' + token;
    assert.throws(() => assertLampDelta(input), /signed lamp interface\/texture\/discard delta/);
  });
}

const statementTest = 'E15 allowed shader statements are pinned; interfaces and texture reads equal base';
const decoderTest = 'E15 every emitted geometry channel decodes through the PARKED gate; amber stays off';
const shaderTest = 'E15 shader: parked/night gates, core contrast and legacy emission';

// Execute the retained E15 callback itself with isolated in-memory inputs.
// Only import.meta.url is substituted to let the ESM callback run as a function.
function retainedCase(start, end, bindings) {
  const url = new URL('./e15_vehicle_lamps.test.mjs', import.meta.url);
  const source = readFileSync(url, 'utf8');
  const lo = source.indexOf(start), hi = end ? source.indexOf(end, lo + start.length) : source.length;
  assert.ok(lo >= 0 && hi > lo, 'retained E15 case boundaries');
  const callbacks = new Map();
  const context = { assert, URL, moduleURL: url.href, readFileSync,
    test: (name, callback) => callbacks.set(name, callback), ...bindings };
  // Compile in this realm so deepStrictEqual sees the real geometry arrays normally.
  const run = vm.compileFunction(source.slice(lo, hi).replaceAll('import.meta.url', 'moduleURL'), Object.keys(context), {
    filename: fileURLToPath(url), lineOffset: source.slice(0, lo).split('\n').length - 1,
  });
  run(...Object.values(context));
  return callbacks;
}

for (const [name, mutate, message] of [
  ['PARKED decoder', sh => { sh.vertexShader = replaceOnce(sh.vertexShader,
    'vKitLamp = kitBit(12.0) > 0.5 ? 0.0', 'vKitLamp = kitBit(12.0) > 0.5 ? 1.0'); }, /1 !== 0/],
  ['amber emission branch', sh => { sh.fragmentShader = replaceOnce(sh.fragmentShader,
    'if (vKitLamp > 4.5 && vKitLamp < 5.5)', 'if (vKitLamp > 3.5 && vKitLamp < 4.5)'); }, /!additions\.some/],
  ['night multiplier', sh => { sh.fragmentShader = replaceOnce(sh.fragmentShader,
    'vec3(3.4, 3.2, 2.8) * uNight;', 'vec3(3.4, 3.2, 2.8) * 1.0;'); }, /additions\.every/],
]) {
  test(`NX36b retained E15 assertion rejects mutated ${name}`, async () => {
    const { M, capturePair } = await loadRuntime();
    const sh = capturePair(true).patched;
    const original = retainedCase(`test('${decoderTest}'`, null, { M, capture: () => sh }).get(decoderTest);
    assert.equal(typeof original, 'function');
    original();
    mutate(sh);
    assert.throws(original, error => error.code === 'ERR_ASSERTION' && message.test(error.message));
  });
}

test('NX36b retained E15 assertion rejects reduced core contrast and changed legacy emission', async () => {
  const { capturePair } = await loadRuntime();
  for (const [from, to] of [
    ['vec3(3.4, 3.2, 2.8)', 'vec3(0.001, 0.001, 0.001)'],
    ['vec3(2.6, 2.4, 2.0)', 'vec3(2.7, 2.4, 2.0)'],
  ]) {
    retainedCase(`test('${shaderTest}'`, `test('${statementTest}'`, {
      capture: std => capturePair(std).patched,
    }).get(shaderTest)();
    const capture = std => {
      const sh = capturePair(std).patched;
      sh.fragmentShader = replaceOnce(sh.fragmentShader, from, to); return sh;
    };
    const original = retainedCase(`test('${shaderTest}'`, `test('${statementTest}'`, { capture }).get(shaderTest);
    assert.throws(original, { code: 'ERR_ASSERTION' });
  }
});

for (const crlf of [false, true]) {
  test(`NX36b retained E15 statement pins ${crlf ? 'accept CRLF normalization' : 'reject a changed lamp statement'}`, async () => {
    const { assertLampDelta, capturePair } = await loadRuntime();
    const models = new URL('../js/models_kit.js', import.meta.url);
    const source = readFileSync(models, 'utf8');
    const candidate = crlf ? source.replace(/\r?\n/g, '\r\n')
      : replaceOnce(source, 'vec3(3.4, 3.2, 2.8)', 'vec3(3.5, 3.2, 2.8)');
    const read = (url, encoding) => url.href === models.href ? candidate : readFileSync(url, encoding);
    const original = retainedCase(`test('${statementTest}'`, `test('${decoderTest}'`, {
      readFileSync: read, assertLampDelta, capturePair,
    }).get(statementTest);
    if (crlf) original();
    else assert.throws(original, error => error.code === 'ERR_ASSERTION' && error.operator === 'strictEqual'
      && error.message.includes('const GL_LAMP ='));
  });
}

for (const [name, type, bike, cap] of [
  ['sedan', 'sedan', false, 2124], ['truck', 'truck', false, 1014],
  ['underbone_2', 'underbone', true, 1200], ['underbone_2', 'underbone', true, 1196],
]) {
  test(`NX36b retained E15 geometry assertion rejects ${name} cost ${cap + 1} beyond cap ${cap}`, async () => {
    const { M, T } = await loadRuntime();
    const g = bike ? M.motorbikeGeometry(type, { det: 2 }) : M.carGeometry(type);
    try {
      const title = `E15 ${name}: structured proud head/tail lenses and fixed budget`;
      // Build the unchanged geometry loop with its original BASE constants and one fixture factory.
      const callbacks = retainedCase('for(const [name,make,bike] of cases)', 'function capturePair(', {
        M, T, cases: [[name, () => g, bike]],
        BASE: vm.runInNewContext('(' + readFileSync(new URL('./e15_vehicle_lamps.test.mjs', import.meta.url), 'utf8')
          .match(/const BASE=(\{[^;]+\});/)[1] + ')', {}, { timeout: 1000 }),
      });
      callbacks.get(title)();
      const indices = g.index.array;
      g.setIndex(new T.BufferAttribute(Uint32Array.from({ length: (cap + 1) * 3 }, (_, i) => indices[i % indices.length]), 1));
      assert.throws(callbacks.get(title), error => error.code === 'ERR_ASSERTION'
        && (cap === 1196 ? error.operator === '==' : error.message.includes(`${name}: ${cap + 1} > ${cap}`)));
    } finally { g.dispose(); }
  });
}
