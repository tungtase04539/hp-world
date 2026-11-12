import test from 'node:test';
import assert from 'node:assert/strict';
import { CompressedTexture, FloatType, NearestFilter, RGBAFormat, UnsignedByteType } from 'three';
import { createPool, TABLE_ROWS, writeLayerTable } from '../js/gfx/materials/pool.js';
import { levelBytes, predictFormat } from '../js/gfx/tex_formats.js';

function sourceFor(target, seed, levels = 3) {
  const mipmaps = Array.from({ length: levels }, (_, level) => {
    const width = Math.max(1, 4 >> level), height = Math.max(1, 4 >> level);
    const data = Uint8Array.from({ length: levelBytes(width, height, target) }, (_, i) => (seed + level * 19 + i) % 128);
    return { width, height, data };
  });
  const source = new CompressedTexture(mipmaps, 4, 4, target.format);
  source.image.data = new Uint8Array([seed, seed + 1]);
  const observed = {
    source, mipmaps, data: mipmaps.map(mip => mip.data), bytes: mipmaps.map(mip => mip.data.slice()),
    imageData: source.image.data, imageBytes: source.image.data.slice(), disposals: 0, disposedMipmaps: [],
  };
  source.addEventListener('dispose', () => {
    observed.disposals++;
    observed.disposedMipmaps.push(source.mipmaps);
  });
  return observed;
}

function assertOriginalBytes(observed) {
  observed.data.forEach((data, level) => assert.deepEqual(data, observed.bytes[level]));
  assert.deepEqual(observed.imageData, observed.imageBytes);
}

function assertRetained(observed, disposals = 0) {
  assert.equal(observed.disposals, disposals);
  assert.equal(observed.source.mipmaps, observed.mipmaps);
  observed.mipmaps.forEach((mip, level) => assert.equal(mip.data, observed.data[level]));
  assert.equal(observed.source.image.data, observed.imageData);
  assertOriginalBytes(observed);
}

function assertCompleted(observed, releaseCpuAfterUpload) {
  assert.equal(observed.disposals, 1);
  assert.deepEqual(observed.disposedMipmaps, [observed.mipmaps]);
  if (releaseCpuAfterUpload) {
    assert.deepEqual(observed.source.mipmaps, []);
    assert.equal(observed.source.image.data, null);
    assertOriginalBytes(observed);
  } else assertRetained(observed, 1);
}

// A byte model for the renderer stub; no browser or GPU is involved.
function copyHarness(target) {
  const state = {
    target, failLevel: null, error: new Error('nx280-copy'), inits: [], copies: [], temporaries: [],
    layers: Array.from({ length: 3 }, (_, level) => Array.from({ length: 3 }, () =>
      new Uint8Array(levelBytes(Math.max(1, 4 >> level), Math.max(1, 4 >> level), target)).fill(205))),
  };
  state.renderer = {
    initTexture(texture) { state.inits.push(texture); },
    copyTextureToTexture(...args) {
      const [source, , , position, , level] = args;
      const call = { args, disposals: 0 };
      state.copies.push(call);
      if (source.isDataTexture) {
        state.temporaries.push(call);
        source.addEventListener('dispose', () => { call.disposals++; });
      }
      if (level === state.failLevel) throw state.error;
      state.layers[level][position.z].set(source.isDataTexture ? source.image.data : source.mipmaps[level].data);
    },
  };
  return state;
}

function assertCopies(calls, pool, observed, layer, levels) {
  assert.equal(calls.length, levels.length);
  calls.forEach(({ args }, i) => {
    const level = levels[i], [source, destination, region, position, srcLevel, dstLevel] = args;
    assert.equal(args.length, 6);
    assert.equal(destination, pool.texture);
    assert.equal(region, null);
    assert.equal(position.isVector3, true);
    assert.deepEqual(position.toArray(), [0, 0, layer]);
    assert.equal(srcLevel, 0);
    assert.equal(dstLevel, level);
    if (pool.target.format === RGBAFormat) {
      assert.notEqual(source, observed.source);
      assert.equal(source.isDataTexture, true);
      assert.equal(source.image.data, observed.data[level]);
      assert.equal(source.image.width, observed.mipmaps[level].width);
      assert.equal(source.image.height, observed.mipmaps[level].height);
      assert.equal(source.format, RGBAFormat);
      assert.equal(source.type, UnsignedByteType);
      assert.equal(source.flipY, false);
    } else assert.equal(source, observed.source);
  });
}

function assertTemporaryLifetimes(harness, count) {
  assert.equal(harness.temporaries.length, count);
  assert.equal(new Set(harness.temporaries.map(call => call.args[0])).size, count);
  harness.temporaries.forEach(call => assert.equal(call.disposals, 1));
}

function assertLayers(harness, uploads = []) {
  harness.layers.forEach((layers, level) => layers.forEach((data, layer) => {
    const upload = uploads.find(item => item.layer === layer && level < item.count);
    assert.deepEqual(data, upload ? upload.observed.bytes[level] : new Uint8Array(data.length).fill(205));
  }));
}

test('NX280 failing RGBA32 copy disposes its temporary and retains the owned source until retry', t => {
  const target = predictFormat('albedo', {});
  assert.equal(target.name, 'RGBA32');
  const data = new Uint8Array(64).fill(37);
  const source = new CompressedTexture([{ width: 4, height: 4, data }], 4, 4, target.format);
  const originalMipmaps = source.mipmaps, temporaries = [], error = new Error('nx280-copy');
  let temporaryDisposals = 0, originalSourceDisposals = 0, fail = true;
  source.addEventListener('dispose', () => { originalSourceDisposals++; });
  const renderer = {
    initTexture() {},
    copyTextureToTexture(temporary) {
      temporaries.push(temporary);
      temporary.addEventListener('dispose', () => { temporaryDisposals++; });
      if (fail) throw error;
    },
  };
  const pool = createPool({ key: 'nx280-rgba', capacity: 1, profile: 'T3', renderer, target, releaseCpuAfterUpload: true });
  t.after(() => pool.dispose());
  pool.enqueue(pool.acquire('row'), source);
  assert.throws(() => pool.tick(), thrown => thrown === error);
  assert.equal(temporaryDisposals, 1);
  assert.equal(originalSourceDisposals, 0);
  assert.equal(pool.bytes().pending, 1);
  assert.equal(pool.bytes().cpuPendingBytes, 64);
  assert.equal(source.mipmaps, originalMipmaps);
  assert.equal(source.mipmaps[0].data, data);
  assert.deepEqual(data, new Uint8Array(64).fill(37));
  assert.equal(temporaries.length, 1);
  assert.equal(temporaries[0].isDataTexture, true);
  fail = false;
  assert.equal(pool.tick(), 1);
  assert.equal(temporaryDisposals, 2);
  assert.equal(new Set(temporaries).size, 2);
  assert.equal(originalSourceDisposals, 1);
  assert.deepEqual(source.mipmaps, []);
  assert.equal(pool.bytes().pending, 0);
  assert.equal(pool.bytes().cpuPendingBytes, 0);
  assert.equal(pool.tick(), 0);
  pool.dispose();
  assert.equal(temporaryDisposals, 2);
  assert.equal(originalSourceDisposals, 1);
});

const targets = [predictFormat('albedo', {}), predictFormat('albedo', { bptc: true })];
for (const target of targets) for (const releaseCpuAfterUpload of [false, true]) for (const failLevel of [0, 1, 2]) {
  test('NX280 ' + target.name + ' failure at mip ' + failLevel + ', CPU release ' + releaseCpuAfterUpload + ', preserves queue order and copy bytes', t => {
    const harness = copyHarness(target);
    const pool = createPool({ key: 'nx280-mips', capacity: 3, profile: 'T3', renderer: harness.renderer, target, levels: 3, releaseCpuAfterUpload, withTable: false });
    t.after(() => pool.dispose());
    const head = sourceFor(target, 7), tail = sourceFor(target, 41);
    const headLayer = pool.acquire('head', 1), tailLayer = pool.acquire('tail', 2);
    pool.enqueue(headLayer, head.source);
    pool.enqueue(tailLayer, tail.source);
    const before = pool.bytes(), slots = structuredClone(pool.slots), destinationMipmaps = pool.texture.mipmaps;
    assert.equal(before.cpuPendingBytes, target.format === RGBAFormat ? 168 : 96);
    assert.equal(before.cpuBytes, 0);
    assert.equal(before.uploadPath, 'copyTextureToTexture');
    harness.failLevel = failLevel;
    assert.throws(() => pool.tick(2), thrown => thrown === harness.error);
    assert.deepEqual(pool.bytes(), before);
    assert.deepEqual(pool.slots, slots);
    assertRetained(head);
    assertRetained(tail);
    assert.equal(harness.inits.length, 1);
    assertCopies(harness.copies, pool, head, headLayer, Array.from({ length: failLevel + 1 }, (_, i) => i));
    assertTemporaryLifetimes(harness, target.format === RGBAFormat ? failLevel + 1 : 0);
    assertLayers(harness, [{ layer: headLayer, observed: head, count: failLevel }]);
    assert.equal(pool.texture.mipmaps, destinationMipmaps);
    assert.ok(destinationMipmaps.every(mip => mip.data === undefined));
    const attempted = harness.copies.length;
    assert.equal(pool.tick(0), 0);
    assert.equal(harness.copies.length, attempted);
    harness.failLevel = null;
    assert.equal(pool.tick(1), 1);
    assertCopies(harness.copies.slice(attempted), pool, head, headLayer, [0, 1, 2]);
    assertCompleted(head, releaseCpuAfterUpload);
    assertRetained(tail);
    assert.equal(pool.bytes().pending, 1);
    assert.equal(pool.bytes().cpuPendingBytes, target.format === RGBAFormat ? 84 : 48);
    assertLayers(harness, [{ layer: headLayer, observed: head, count: 3 }]);
    const secondStart = harness.copies.length;
    assert.equal(pool.tick(2), 1);
    assertCopies(harness.copies.slice(secondStart), pool, tail, tailLayer, [0, 1, 2]);
    assertCompleted(tail, releaseCpuAfterUpload);
    assert.equal(pool.bytes().pending, 0);
    assert.equal(pool.bytes().cpuPendingBytes, 0);
    assert.equal(pool.tick(2), 0);
    assert.equal(harness.inits.length, 3);
    assertTemporaryLifetimes(harness, target.format === RGBAFormat ? attempted + 6 : 0);
    assertLayers(harness, [{ layer: headLayer, observed: head, count: 3 }, { layer: tailLayer, observed: tail, count: 3 }]);
    assert.deepEqual(pool.slots, slots);
    pool.dispose();
    assert.equal(head.disposals, 1);
    assert.equal(tail.disposals, 1);
    assertTemporaryLifetimes(harness, target.format === RGBAFormat ? attempted + 6 : 0);
  });
}

for (const releaseCpuAfterUpload of [false, true]) {
  test('NX280 repeated RGBA failures each clean up before a later successful tick, CPU release ' + releaseCpuAfterUpload, t => {
    const target = targets[0], harness = copyHarness(target), observed = sourceFor(target, 13);
    const pool = createPool({ key: 'nx280-repeat', capacity: 3, profile: 'T3', renderer: harness.renderer, target, levels: 3, releaseCpuAfterUpload });
    t.after(() => pool.dispose());
    const layer = pool.acquire('row', 1);
    pool.enqueue(layer, observed.source);
    const before = pool.bytes();
    harness.failLevel = 1;
    for (let attempt = 0; attempt < 3; attempt++) {
      assert.throws(() => pool.tick(), thrown => thrown === harness.error);
      assert.equal(harness.inits.length, attempt + 1);
      assert.equal(harness.copies.length, (attempt + 1) * 2);
      assertCopies(harness.copies.slice(attempt * 2), pool, observed, layer, [0, 1]);
      assertTemporaryLifetimes(harness, (attempt + 1) * 2);
      assertRetained(observed);
      assert.deepEqual(pool.bytes(), before);
      assertLayers(harness, [{ layer, observed, count: 1 }]);
    }
    harness.failLevel = null;
    assert.equal(pool.tick(), 1);
    assertCopies(harness.copies.slice(6), pool, observed, layer, [0, 1, 2]);
    assertTemporaryLifetimes(harness, 9);
    assertCompleted(observed, releaseCpuAfterUpload);
    assertLayers(harness, [{ layer, observed, count: 3 }]);
    assert.equal(pool.bytes().pending, 0);
    assert.equal(pool.bytes().cpuPendingBytes, 0);
  });
}

for (const target of targets) for (const action of ['useTokens', 'dispose']) {
  test('NX280 ' + action + ' after ' + target.name + ' failure releases queued sources once', t => {
    const harness = copyHarness(target), head = sourceFor(target, 5), tail = sourceFor(target, 61);
    const pool = createPool({ key: 'nx280-discard', capacity: 3, profile: 'T3', renderer: harness.renderer, target, levels: 3, releaseCpuAfterUpload: true });
    t.after(() => pool.dispose());
    const layer = pool.acquire('head', 1);
    pool.enqueue(layer, head.source);
    pool.enqueue(pool.acquire('tail', 2), tail.source);
    const originalTexture = pool.texture, table = pool.table, slots = structuredClone(pool.slots);
    let textureDisposals = 0, tableDisposals = 0, tokenDisposals = 0;
    originalTexture.addEventListener('dispose', () => { textureDisposals++; });
    table.addEventListener('dispose', () => { tableDisposals++; });
    harness.failLevel = 2;
    assert.throws(() => pool.tick(2), thrown => thrown === harness.error);
    assertRetained(head);
    assertRetained(tail);
    assert.equal(pool.bytes().pending, 2);
    assert.equal(harness.copies.length, 3);
    assertTemporaryLifetimes(harness, target.format === RGBAFormat ? 3 : 0);
    pool[action]();
    assertRetained(head, 1);
    assertRetained(tail, 1);
    assert.equal(textureDisposals, 1);
    assert.equal(pool.bytes().pending, 0);
    assert.equal(pool.bytes().cpuPendingBytes, 0);
    if (action === 'useTokens') {
      assert.equal(tableDisposals, 0);
      assert.equal(pool.table, table);
      assert.deepEqual(pool.slots, slots);
      assert.equal(pool.slot('head'), layer);
      assert.equal(pool.fallback, true);
      assert.equal(pool.w, 4);
      assert.equal(pool.h, 4);
      assert.equal(pool.levels, 1);
      assert.equal(pool.target.name, 'RGBA32');
      assert.equal(pool.bytes().uploadPath, 'token_rgba8');
      assert.equal(pool.bytes().uploadFallback, null);
      assert.equal(pool.bytes().cpuBytes, 192);
      const tokenTexture = pool.texture, tokenData = tokenTexture.image.data, rgba = [3, 17, 29, 255];
      tokenTexture.addEventListener('dispose', () => { tokenDisposals++; });
      const version = tokenTexture.version;
      pool.fill(layer, rgba);
      assert.equal(tokenTexture.version, version + 1);
      assert.deepEqual([...tokenTexture.layerUpdates], [layer]);
      for (let i = 0; i < 3; i++) assert.deepEqual(tokenData.slice(i * 64, (i + 1) * 64),
        i === layer ? Uint8Array.from(Array.from({ length: 16 }, () => rgba).flat()) : new Uint8Array(64));
      assert.equal(pool.tick(2), 0);
      pool.useTokens();
      assert.equal(pool.texture, tokenTexture);
      assert.equal(pool.texture.image.data, tokenData);
      assert.equal(tokenDisposals, 0);
      assert.throws(() => pool.enqueue(layer, head.source), { message: 'Token fallback cannot accept compressed source' });
    }
    pool.dispose();
    pool.dispose();
    assert.equal(textureDisposals, 1);
    assert.equal(tableDisposals, 1);
    assert.equal(tokenDisposals, action === 'useTokens' ? 1 : 0);
    assert.equal(harness.copies.length, 3);
    assert.equal(head.disposals, 1);
    assert.equal(tail.disposals, 1);
    assertTemporaryLifetimes(harness, target.format === RGBAFormat ? 3 : 0);
    assert.throws(() => pool.tick(), { message: 'Disposed pool nx280-discard' });
  });
}

for (const target of targets) for (const releaseCpuAfterUpload of [false, true]) {
  test('NX280 CPU layer updates retain destination and retry source after init failure, ' + target.name + ', CPU release ' + releaseCpuAfterUpload, t => {
    const observed = sourceFor(target, 23), error = new Error('nx280-init');
    let fail = true, inits = 0, copies = 0;
    const renderer = {
      initTexture(texture) {
        assert.equal(texture, pool.texture);
        inits++;
        if (fail) throw error;
      },
      copyTextureToTexture() { copies++; throw new Error('Unexpected copy in CPU layer path'); },
    };
    const pool = createPool({ key: 'nx280-cpu', capacity: 3, profile: 'T3', renderer, target, levels: 3, cpuBacked: true, releaseCpuAfterUpload, withTable: false });
    t.after(() => pool.dispose());
    const layer = pool.acquire('row', 1), buffers = pool.texture.mipmaps.map(mip => mip.data);
    const checkDestination = () => buffers.forEach((data, level) => {
      assert.equal(pool.texture.mipmaps[level].data, data);
      const size = observed.bytes[level].length;
      for (let i = 0; i < 3; i++) assert.deepEqual(data.slice(i * size, (i + 1) * size), i === layer ? observed.bytes[level] : new Uint8Array(size));
    });
    pool.enqueue(layer, observed.source);
    const before = pool.bytes(), version = pool.texture.version;
    assert.equal(before.uploadPath, 'cpu_layer_updates');
    assert.equal(before.cpuBytes, target.format === RGBAFormat ? 252 : 144);
    assert.throws(() => pool.tick(), thrown => thrown === error);
    assert.equal(inits, 1);
    assert.equal(copies, 0);
    assert.equal(pool.texture.version, version + 1);
    assert.deepEqual([...pool.texture.layerUpdates], [layer]);
    assert.deepEqual(pool.bytes(), before);
    assertRetained(observed);
    checkDestination();
    fail = false;
    assert.equal(pool.tick(), 1);
    assert.equal(inits, 2);
    assert.equal(copies, 0);
    assert.equal(pool.texture.version, version + 2);
    assertCompleted(observed, releaseCpuAfterUpload);
    assert.equal(pool.bytes().pending, 0);
    assert.equal(pool.bytes().cpuPendingBytes, 0);
    assert.equal(pool.bytes().cpuBytes, before.cpuBytes);
    checkDestination();
  });
}

test('NX280 writeLayerTable preserves all eight RGBA32F rows and neighbouring layers', t => {
  const pool = createPool({ key: 'nx280-table', capacity: 2, flatSlots: 1, profile: 'T3', fallback: true });
  t.after(() => pool.dispose());
  const table = pool.table, layer = pool.acquire('row', 1), version = table.version;
  assert.equal(TABLE_ROWS, 8);
  assert.equal(table.image.width, 3);
  assert.equal(table.image.height, 8);
  assert.equal(table.image.data instanceof Float32Array, true);
  assert.equal(table.format, RGBAFormat);
  assert.equal(table.type, FloatType);
  assert.equal(table.magFilter, NearestFilter);
  assert.equal(table.minFilter, NearestFilter);
  const params = {
    tileM: [2, 4], roughTyp: 0.5, metal: 1, envMul: 2, lumDark: 0.25, lumLight: 0.75, normalStrength: 3,
    wet: { albedoWetMul: 0.5, satWetMul: 0.75, roughWet: 0.25, puddles: true, dryTimeMul: 2, porosity: 0.5, darkPorosity: 0.25 },
    tiling: true, noTex: true, metalMask: true, cutout: false, detail: true, tint: false, typ: [0.25, 0.5, 0.75], noNrao: true,
  };
  writeLayerTable(table, layer, params);
  assert.equal(table.version, version + 1);
  const rows = [[2, 4, 0.5, 1], [2, 0.25, 0.75, 3], [0.5, 0.75, 0.25, 1], [2, 0.5, 2, 1], [1, 0, 1, 0], [0.25, 0.5, 0.75, 0.25], [1, 0, 0, 0], [0, 0, 0, 0]];
  rows.forEach((row, y) => {
    for (let x = 0; x < 3; x++) assert.deepEqual(Array.from(table.image.data.slice((y * 3 + x) * 4, (y * 3 + x + 1) * 4)), x === layer ? row : [0, 0, 0, 0]);
  });
  assert.throws(() => writeLayerTable(table, -1, params), { message: 'Layer table index out of range' });
  assert.throws(() => writeLayerTable(table, 3, params), { message: 'Layer table index out of range' });
  assert.equal(pool.bytes().tableBytes, 384);
});
