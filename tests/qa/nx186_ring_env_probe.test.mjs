// CPU-only allocation and ledger controls. Never launches a browser or takes a GPU lease.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { deriveRows, TIERMAP } from '../../tools/gfx/ring_budget.mjs';
import * as Three from '../../lib/three.core.js';
import {
  RING_ENV_MAC_SCHEMA, allocationVerdict, toLedgerProfiles, withDarwinResourceAdapter, instrumentAllocationSource,
  collectEnvironmentAllocation,
  annotateMacRows, createAssetFallback,
  allowStartupFrames,
} from '../../tools/qa/mac/ring_env_probe.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const feed = () => ({
  allocations: [
    ...['water', 'sky', 'hlod'].flatMap(subsystem => [
      { id: subsystem + '-geometry', subsystem, kind: 'geometry', bytes: 1200 },
      { id: subsystem + '-texture', subsystem, kind: 'texture', bytes: 4096 },
    ]),
    { id: 'cubeUV', subsystem: 'sky', kind: 'pmrem', bytes: 65536 },
    { id: 'cube-depth', subsystem: 'sky', kind: 'depth', bytes: 24576 },
    { id: 'water-target', subsystem: 'water', kind: 'target', bytes: 16384 },
  ],
  expected: ['water:geometry', 'water:texture', 'sky:geometry', 'sky:texture',
    'hlod:geometry', 'hlod:texture', 'sky:pmrem', 'sky:depth', 'water:target'],
  unknown: [],
  rendererInfo: { memory: { geometries: 3, textures: 6 }, render: { calls: 9, triangles: 20 } },
});
const fixture = () => ({
  schema: RING_ENV_MAC_SCHEMA,
  gpuLease: { held: true, provider: 'tools/qa/gpulock.mjs' },
  profiles: Object.fromEntries(Object.entries(TIERMAP).map(([profile, tier]) => [profile, {
    profile, tier, renderer: 'ANGLE Metal', gpu: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra)',
    complete: true, leaseHeld: true,
    views: ['C8', 'compass_0', 'compass_1', 'compass_2', 'compass_3', 'aerial']
      .map(id => ({ id, frames: 4 })),
    frames: Array.from({ length: 24 }, () => Object.fromEntries(
      ['water', 'sky', 'hlod'].map(s => [s, { calls: 2, tris: 30 }]))),
    allocationFeed: feed(),
    stream: { complete: true, ringMs: Array(10).fill(3), legacyMs: Array(10).fill(4),
      method: 'paired local transport/decode/build/publish; excludes GPU upload/material compile' },
    errors: [],
  }])),
});

test('Mac schema and ledger mapping satisfy the real deriveRows environment/stream contract', () => {
  assert.equal(RING_ENV_MAC_SCHEMA, 'hp.gfx.ring-env-mac/1');
  const profiles = toLedgerProfiles(fixture());
  const ledger = JSON.parse(fs.readFileSync(path.join(root, 'docs/gfx/xb8c1_ledger.json')));
  for (const [profile, row] of Object.entries(profiles)) {
    assert.equal(row.environment.frames.length, 24);
    assert.equal(row.environment.profile, profile);
    assert.equal(row.environment.tier, TIERMAP[profile]);
    assert.equal(row.environment.complete, true);
    assert.equal(row.environment.allocationComplete, true);
    assert.equal(row.environment.allocatedBytes, 122384);
    assert.match(row.environment.gpu, /Metal/);
    assert.match(row.environment.method, /unique/);
    assert.equal(row.stream.ringMs.length, 10);
    assert.equal(row.stream.legacyMs.length, 10);
    assert.equal(row.stream.complete, true);
    assert.equal(row.device, 'Apple M5 Ultra (Mac Studio), not phone, not laptop');
    assert.equal(row.renderer, 'ANGLE Metal');
    Object.assign(ledger.profiles[profile], row);
  }
  for (const row of Object.values(deriveRows(ledger))) {
    assert.deepEqual(row.source.environmentP95, { calls: 6, tris: 90 });
    assert.equal(row.streamInMsPerCell, 3);
    assert.ok(!row.source.errors.some(e => /environment|paired ring|legacy stream|measurement samples/.test(e)),
      row.source.errors.join('; '));
  }
});

test('unique allocation IDs count shared buffers and target textures once', () => {
  const input = feed();
  input.allocations.push({ ...input.allocations[0] });
  const result = allocationVerdict(input);
  assert.equal(result.allocationComplete, true);
  assert.equal(result.allocatedBytes, 122384);
  input.allocations.push({ ...input.allocations[0], bytes: 2 });
  assert.throws(() => allocationVerdict(input), /conflicting allocation/);
});

test('missing PMREM or depth remains a named allocation lower bound', () => {
  for (const kind of ['pmrem', 'depth']) {
    const result = fixture();
    result.profiles.T3.allocationFeed.allocations = result.profiles.T3.allocationFeed.allocations
      .filter(a => a.kind !== kind);
    const row = toLedgerProfiles(result).T3;
    assert.equal(row.environment.allocationComplete, false);
    assert.ok(row.environment.missing.includes('sky:' + kind));
  }
  const input = feed();
  input.unknown.push('water private reflection target');
  assert.deepEqual(allocationVerdict(input).missing, ['water private reflection target']);
});

test('bad counts, tags, numeric samples, renderer and missing lease are refused', () => {
  const mutations = [
    [r => r.profiles.T3.frames.pop(), /24 synchronized/],
    [r => r.profiles.T3.views[0].frames = 3, /6 views x 4/],
    [r => r.profiles.T3.frames[0].sky.tris = NaN, /finite/],
    [r => r.profiles.T3.stream.ringMs.pop(), /ten paired/],
    [r => r.profiles.T3.stream.legacyMs[0] = NaN, /finite/],
    [r => r.profiles.T3.allocationFeed.allocations[0].bytes = NaN, /allocation bytes/],
    [r => r.profiles.T3.allocationFeed.rendererInfo.render.calls = NaN, /finite renderer/],
    [r => r.profiles.T3.tier = 1, /profile.*tier/],
    [r => r.profiles.T3.profile = 'T2', /profile.*tier/],
    [r => r.profiles.T3.renderer = 'ANGLE OpenGL', /Metal/],
    [r => r.profiles.T3.gpu = 'SwiftShader', /Metal/],
    [r => r.gpuLease.held = false, /gpulock lease/],
    [r => r.profiles.T3.leaseHeld = false, /gpulock lease/],
  ];
  for (const [mutate, pattern] of mutations) {
    const result = fixture(); mutate(result);
    assert.throws(() => toLedgerProfiles(result), pattern);
  }
});

test('failed profiles stay present with named errors and no extrapolated frames or streams', () => {
  const result = fixture();
  Object.assign(result.profiles.T1, { complete: false, frames: [], views: [],
    stream: { complete: false, ringMs: [], legacyMs: [] }, errors: ['boot shader error'] });
  const rows = toLedgerProfiles(result);
  assert.equal(Object.keys(rows).length, 5);
  assert.equal(rows.T1.environment.complete, false);
  assert.equal(rows.T1.stream.complete, false);
  assert.deepEqual(rows.T1.environment.frames, []);
});

test('subset Mac derivation never relabels inherited software rows and retains selected failures', () => {
  const result = fixture();
  for (const p of ['T2', 'T2M', 'T0']) delete result.profiles[p];
  Object.assign(result.profiles.T1, { complete: false, frames: [], views: [], errors: ['environment boot error'] });
  const ledger = JSON.parse(fs.readFileSync(path.join(root, 'docs/gfx/xb8c1_ledger.json')));
  for (const [p, row] of Object.entries(toLedgerProfiles(result))) Object.assign(ledger.profiles[p], row);
  const original = deriveRows(ledger), saved = structuredClone(original);
  const rows = annotateMacRows(original, result, ['stale fingerprint: environment', 'literal RING_BUDGET does not reproduce ledger']);
  assert.deepEqual(Object.keys(rows), ['T3', 'T1']);
  assert.ok(rows.T1.source.errors.mac.includes('environment boot error'));
  assert.ok(rows.T3.source.errors.inherited.includes('stale fingerprint: environment'));
  assert.match(rows.T3.source.provisional, /Apple M5/);
  assert.deepEqual(original, saved);
  assert.match(original.T2.source.provisional, /CPU SwiftShader/);
});

test('pinned asset fallback preserves local/LITE files, serves exact parts and rejects unsafe URLs', () => {
  const bytes = Buffer.from('0123456789abcdef'), read = [];
  const fallback = createAssetFallback({ pin: 'f'.repeat(40), partBytes: 4,
    exists: p => ['assets/local.png', 'assets_lite/fallback.glb'].includes(p),
    readBlob(p) { read.push(p); if (p !== 'assets/packed.glb') throw Error('missing'); return bytes; } });
  for (const url of ['http://127.0.0.1/assets/local.png', 'http://127.0.0.1/assets/fallback.glb',
    'https://outside.invalid/assets/packed.glb', 'http://127.0.0.1/js/main.js',
    'http://127.0.0.1/assets/%2f..%2fprivate', 'http://127.0.0.1/assets/a%00.glb',
    'http://127.0.0.1/assets/a%5cb.glb']) assert.equal(fallback.resolve(url), null);
  assert.deepEqual(read, []);
  assert.deepEqual(fallback.resolve('http://127.0.0.1/assets/packed.glb').body, bytes);
  const part = fallback.resolve('http://127.0.0.1/assets/packed.glb.part2?v=pin');
  assert.equal(part.body.toString(), '89ab');
  assert.equal(part.contentType, 'application/octet-stream');
  assert.equal(read.at(-1), 'assets/packed.glb');
  assert.equal(fallback.served.get('assets/packed.glb.part2').bytes, 4);
  assert.equal(fallback.resolve('http://127.0.0.1/assets/packed.glb.part99'), null);
  assert.ok(fallback.missing.has('assets/packed.glb.part99'));
  assert.equal(fallback.resolve('http://127.0.0.1/assets/missing.glb'), null);
  assert.ok(fallback.missing.has('assets/missing.glb'));
  assert.throws(() => createAssetFallback({ pin: 'HEAD', partBytes: 4 }), /pin/);
});

test('native startup rendering is allowed until readiness and its gate closes on success or failure', async () => {
  const control = { window: { __hp: { teleport() {}, gfx: { profile: { id: 'T1' } }, tier: 1, gpu: 'fake Metal control' },
    __xb8c1RenderGate: { allow: false, submitted: 0 } },
  document: { getElementById: id => id === 'startBtn' ? { classList: { contains: () => loading } } : null } };
  let loading = true;
  const context = vm.createContext(control);
  const page = {
    async evaluate(fn) { return vm.runInContext('(' + fn.toString() + ')()', context); },
    async waitForFunction(predicate) {
      assert.equal(control.window.__xb8c1RenderGate.allow, true);
      assert.equal(vm.runInContext('(' + predicate.toString() + ')()', context), undefined);
      control.window.__xb8c1RenderGate.submitted += 3; loading = false;
      assert.equal(vm.runInContext('(' + predicate.toString() + ')()', context), true);
    },
  };
  const ready = await allowStartupFrames(page);
  assert.equal(ready.profile, 'T1'); assert.equal(ready.startupSubmissions, 3);
  assert.equal(control.window.__xb8c1RenderGate.allow, false);
  page.waitForFunction = async () => { assert.equal(control.window.__xb8c1RenderGate.allow, true); throw Error('warm failure'); };
  await assert.rejects(allowStartupFrames(page), /warm failure/);
  assert.equal(control.window.__xb8c1RenderGate.allow, false);
  const probe = fs.readFileSync(path.join(root, 'tools/qa/gfx/xb8c1_probe.mjs'), 'utf8');
  assert.equal(probe.split('window.__xb8c1RenderGate={allow:false').length, 2);
});

test('Darwin resource adapter maps exactly two paths and restores after a throw', async () => {
  const calls = [];
  const fake = {
    statfsSync(...args) { calls.push(['statfs', ...args]); return { blocks: 100, bfree: 90, bsize: 4096 }; },
    readFileSync(...args) { calls.push(['read', ...args]); return 'native'; },
    readdirSync() { return [{ name: 'payload', isDirectory: () => false }]; },
    lstatSync() { return { blocks: 16 }; },
  };
  const original = { ...fake }, scaleDir = '/owned/scale';
  await assert.rejects(withDarwinResourceAdapter({ scaleDir, platform: 'darwin', fsModule: fake }, async () => {
    assert.equal(fake.statfsSync('/work').bfree, 98);
    fake.statfsSync('/work/other');
    assert.match(fake.readFileSync('/sys/fs/cgroup/memory.current', 'utf8'), /^\d+$/);
    assert.equal(fake.readFileSync('/sys/fs/cgroup/memory.max', 'utf8'), 'native');
    throw Error('callback failed');
  }), /callback failed/);
  assert.deepEqual(calls, [['statfs', scaleDir], ['statfs', '/work/other'],
    ['read', '/sys/fs/cgroup/memory.max', 'utf8']]);
  assert.equal(fake.statfsSync, original.statfsSync);
  assert.equal(fake.readFileSync, original.readFileSync);
  await withDarwinResourceAdapter({ scaleDir, platform: 'linux', fsModule: fake }, async () => {
    assert.equal(fake.statfsSync, original.statfsSync);
    assert.equal(fake.readFileSync, original.readFileSync);
  });
  const nativeStat = fs.statfsSync, nativeRead = fs.readFileSync;
  await assert.rejects(withDarwinResourceAdapter({ scaleDir: root }, async () => { throw Error('native throw'); }), /native throw/);
  assert.equal(fs.statfsSync, nativeStat);
  assert.equal(fs.readFileSync, nativeRead);
});

function allocationControls() {
  const properties = new Map(), get = object => {
    if (!properties.has(object)) properties.set(object, {});
    return properties.get(object);
  };
  let bound = null;
  const gl = {
    RENDERER: 1, RENDERBUFFER_BINDING: 2, RENDERBUFFER: 3,
    RENDERBUFFER_WIDTH: 4, RENDERBUFFER_HEIGHT: 5, RENDERBUFFER_INTERNAL_FORMAT: 6, RENDERBUFFER_SAMPLES: 7,
    DEPTH_COMPONENT16: 33189, DEPTH_COMPONENT24: 33190, DEPTH_COMPONENT32F: 36012,
    DEPTH24_STENCIL8: 35056, DEPTH32F_STENCIL8: 36013,
    RGBA8: 32856, SRGB8_ALPHA8: 35907, RGBA16F: 34842, RGBA32F: 34836,
    R8: 33321, R16F: 33325, RG16F: 33327, RG32F: 33328, RGB8: 32849,
    getExtension: () => null,
    getParameter: name => name === 1 ? 'ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra)' : bound,
    isTexture: object => object?.kind === 'texture',
    isRenderbuffer: object => object?.kind === 'renderbuffer',
    bindRenderbuffer: (_, object) => { bound = object; },
    getRenderbufferParameter: (_, name) => ({ 4: bound.width, 5: bound.height, 6: bound.format, 7: bound.samples ?? 0 })[name],
  };
  const renderer = { properties: { get }, getContext: () => gl,
    info: { memory: { geometries: 3, textures: 4 }, render: { calls: 1, triangles: 3 }, programs: [] } };
  const makeTexture = (width, height, type = Three.HalfFloatType) => {
    const t = { isTexture: true, image: { width, height }, type, format: Three.RGBAFormat,
      generateMipmaps: false, mapping: Three.CubeUVReflectionMapping };
    get(t).__webglTexture = { kind: 'texture' }; return t;
  };
  const cubeTexture = makeTexture(4, 4);
  cubeTexture.isCubeTexture = true;
  cubeTexture.image = Array.from({ length: 6 }, () => ({ width: 4, height: 4 }));
  const cube = { isWebGLCubeRenderTarget: true, textures: [cubeTexture], depthBuffer: true };
  get(cube).__webglDepthbuffer = Array.from({ length: 6 }, () =>
    ({ kind: 'renderbuffer', width: 4, height: 4, format: gl.DEPTH_COMPONENT24 }));
  const pmrem = { textures: [makeTexture(12, 16)], depthBuffer: false };
  const pingpong = { textures: [makeTexture(12, 16)], depthBuffer: false };
  const registry = { targets: new Map([cube, pmrem, pingpong].map(t => [t, { renderer, disposed: false }])),
    pmrems: new Set([pmrem]), generators: new Set() };
  const objects = ['water', 'sky', 'hlod'].map(sys => ({ sys, userData: {},
    geometry: { attributes: { position: { array: new Float32Array(9) } } }, material: { isMaterial: true } }));
  const windowTexture = makeTexture(4, 4, Three.UnsignedByteType);
  get(objects[2].material).uniforms = { uHlodWin: { value: windowTexture } };
  const hp = { renderer, tier: 3, gfx: { profile: { id: 'T3' } },
    scene: { traverse: fn => objects.forEach(fn), environment: pmrem.textures[0] } };
  return { hp, registry, three: Three, subsystems: { subsystemOf: o => o.sys, tagRoots() {} },
    cube, gl, get, pmrem, pingpong };
}

test('allocation pass finds closure uniforms, cubeUV, all six private depth faces and shared identities', async () => {
  const control = allocationControls();
  const feed = await collectEnvironmentAllocation(control), verdict = allocationVerdict(feed);
  assert.equal(verdict.allocationComplete, true, verdict.missing.join('; '));
  assert.equal(verdict.allocatedBytes, 4396);
  assert.equal(verdict.byKind.depth, 384);
  assert.equal(verdict.byKind.pmrem, 1536);
  assert.ok(feed.allocations.some(a => a.kind === 'texture' && a.owners.includes('hlod') && a.bytes === 64));
  assert.equal(control.gl.getParameter(control.gl.RENDERBUFFER_BINDING), null);
  control.get(control.cube).__webglDepthbuffer.pop();
  const missingDepth = allocationVerdict(await collectEnvironmentAllocation(control));
  assert.equal(missingDepth.allocationComplete, false);
  assert.ok(missingDepth.missing.some(e => /depth faces 5\/6/.test(e)));
  control.registry.targets.delete(control.pmrem); control.hp.scene.environment = null;
  const missingPmrem = allocationVerdict(await collectEnvironmentAllocation(control));
  assert.equal(missingPmrem.allocationComplete, false);
  assert.ok(missingPmrem.missing.includes('sky:pmrem'));
});

test('queried stencil and multisample storage is counted once; unknown formats stay named', async () => {
  const control = allocationControls(), props = control.get(control.pingpong);
  props.__webglColorRenderbuffer = [{ kind: 'renderbuffer', width: 4, height: 4,
    format: control.gl.RGBA16F, samples: 4 }];
  props.__webglDepthRenderbuffer = { kind: 'renderbuffer', width: 4, height: 4,
    format: control.gl.DEPTH32F_STENCIL8, samples: 4 };
  control.pingpong.samples = 4;
  const verdict = allocationVerdict(await collectEnvironmentAllocation(control));
  assert.equal(verdict.allocationComplete, true);
  assert.equal(verdict.allocatedBytes, 4396 + 1024);
  props.__webglDepthRenderbuffer.format = 999;
  const bad = allocationVerdict(await collectEnvironmentAllocation(control));
  assert.equal(bad.allocationComplete, false);
  assert.ok(bad.missing.some(e => /unknown renderbuffer format 999/.test(e)));
});

test('observation seam preserves the original Three source and fails closed if it drifts', () => {
  const original = fs.readFileSync(path.join(root, 'lib/three.module.js'), 'utf8');
  const observed = instrumentAllocationSource(original);
  assert.equal(observed.split('globalThis.__nx186Allocation?.record(this, renderTarget);').length, 2);
  assert.match(observed, /nx186FromCubemap\.apply\(this,args\)/);
  assert.match(observed, /this\._pingPongRenderTarget/);
  assert.throws(() => instrumentAllocationSource('no matching renderer'), /seam changed/);
});

test('CLI help and bad arguments do not start scale or GPU work', () => {
  const file = path.join(root, 'tools/qa/mac/ring_env_probe.mjs');
  const run = args => spawnSync(process.execPath, [file, ...args], { cwd: root, encoding: 'utf8', timeout: 15000 });
  const help = run(['--help']);
  assert.equal(help.status, 0, help.stderr); assert.match(help.stdout, /--input.*--out/);
  for (const args of [[], ['--wat'], ['--input'], ['--input', root, '--out', root, '--profiles', 'T9'],
    ['--input', root, '--out', root, '--sample-cells', 'NaN'],
    ['--input', root, '--out', root, '--sample-cells', '9'],
    ['--input', root, '--out', root, '--profiles', 'T3,T3']]) {
    const bad = run(args); assert.equal(bad.status, 1, bad.stdout); assert.match(bad.stderr, /input|out|argument|profile|sample/i);
  }
});
