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
import * as ringEnvMac from '../../tools/qa/mac/ring_env_probe.mjs';
import { createBootSession } from '../../js/boot_session.js';
import { NAV_INTENT_KEY } from '../../js/reloadloop.js';
import {
  RING_ENV_MAC_SCHEMA, allocationVerdict, toLedgerProfiles, withDarwinResourceAdapter, instrumentAllocationSource,
  collectEnvironmentAllocation,
  annotateMacRows, createAssetFallback,
  allowStartupFrames,
} from '../../tools/qa/mac/ring_env_probe.mjs';
const { attachStartupDiagnostics, observeTextureStorage } = ringEnvMac;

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

test('startup failures retain console, page errors, failed requests, GLB statuses and last hp keys', async () => {
  const listeners = new Map(), saved = new Map();
  const out = path.join('/owned', 'probe');
  const page = { on(event, fn) { listeners.set(event, fn); },
    async evaluate() { return { hpKeys: ['boot'], renderer: false, profile: null, tier: null, gpu: null }; } };
  const diagnostic = attachStartupDiagnostics(page, { out, save: (file, value) => saved.set(file, value) });
  diagnostic.begin('http://127.0.0.1:1234/index.html?qaProfile=T1&qaTier=1');
  listeners.get('console')({ type: () => 'error', text: () => 'fabric_mat duplicate declaration',
    location: () => ({ url: 'http://127.0.0.1:1234/js/gfx/materials/fabric.js', lineNumber: 8 }) });
  listeners.get('pageerror')(new Error('startup material failed'));
  listeners.get('requestfailed')({ url: () => 'http://127.0.0.1:1234/assets/missing.glb',
    failure: () => ({ errorText: 'net::ERR_FAILED' }) });
  listeners.get('response')({ url: () => 'http://127.0.0.1:1234/assets/model.glb.part0', status: () => 200 });
  listeners.get('response')({ url: () => 'http://127.0.0.1:1234/assets/missing.glb', status: () => 404 });
  await diagnostic.capture(new Error('renderer startup timed out'));
  const row = saved.get(path.join(out, 'T1-startup.json'));
  assert.equal(row.profile, 'T1');
  assert.match(row.error, /renderer startup timed out/);
  assert.match(row.console[0].text, /fabric_mat/);
  assert.match(row.pageErrors[0], /startup material failed/);
  assert.equal(row.requestFailures[0].path, '/assets/missing.glb');
  assert.deepEqual(row.assetGlbResponses.map(r => r.status), [200, 404]);
  assert.deepEqual(row.lastWindowHp.hpKeys, ['boot']);
  diagnostic.begin('http://127.0.0.1:1234/index.html?qaProfile=T0');
  await diagnostic.capture(new Error('next profile'));
  assert.deepEqual(saved.get(path.join(out, 'T0-startup.json')).console, []);
  assert.match(row.console[0].text, /fabric_mat/, 'next navigation must not mutate retained evidence');
  assert.deepEqual([...saved.keys()], ['T1-startup.json', 'T0-startup.json'].map(file => path.join(out, file)),
    'startup diagnostics use only default profile filenames under <out>/probe/');
});

test('unuploaded water texture is named; explicit upload counts actual GL storage once', async () => {
  const control = allocationControls();
  const water = { isTexture: true, uuid: 'water-unuploaded', name: 'city lights',
    image: { width: 8, height: 4 }, format: Three.RGBAFormat, type: Three.UnsignedByteType, generateMipmaps: false };
  control.hp.scene.traverse(o => { if (o.sys === 'water') control.get(o.material).uniforms = { tCityLights: { value: water } }; });
  const absent = await collectEnvironmentAllocation(control), verdict = allocationVerdict(absent);
  assert.equal(verdict.allocationComplete, false);
  assert.ok(verdict.missing.some(e => /water:texture not uploaded:.*city lights.*tCityLights/.test(e)), verdict.missing.join('; '));
  const uploaded = [];
  control.hp.renderer.initTexture = t => { uploaded.push(t); control.get(t).__webglTexture = { kind: 'texture' }; };
  const present = await collectEnvironmentAllocation(control), counted = allocationVerdict(present);
  assert.equal(counted.allocationComplete, true, counted.missing.join('; '));
  assert.deepEqual(uploaded, [water]);
  assert.equal(counted.allocatedBytes, 4396 + 128);
  assert.ok(present.textureUploads.some(t => t.uploaded && /tCityLights/.test(t.uniform)));
});

test('texture observer sizes immutable storage, cube faces and mip levels using actual bound GL objects', () => {
  class FakeGL {
    constructor() { Object.assign(this, { TEXTURE_2D: 3553, TEXTURE_CUBE_MAP: 34067,
      TEXTURE_CUBE_MAP_POSITIVE_X: 34069, TEXTURE_BINDING_2D: 32873,
      TEXTURE_BINDING_CUBE_MAP: 34068, TEXTURE_3D: 32879, TEXTURE_BINDING_3D: 32874,
      TEXTURE_2D_ARRAY: 35866, TEXTURE_BINDING_2D_ARRAY: 35869 }); }
    getParameter() { return this.bound; }
    texStorage2D(...args) { this.lastCall = args; }
    texStorage3D(...args) { this.lastCall = args; }
    texImage2D(...args) { this.lastCall = args; }
    texImage3D(...args) { this.lastCall = args; }
    deleteTexture() {}
    generateMipmap() {}
  }
  const scope = { WebGL2RenderingContext: FakeGL }, observer = observeTextureStorage(scope), gl = new FakeGL();
  const texture = {}; gl.bound = texture;
  gl.texStorage2D(gl.TEXTURE_2D, 4, 32856, 8, 4);
  assert.deepEqual(gl.lastCall, [3553, 4, 32856, 8, 4], 'native call remains unchanged');
  assert.deepEqual(observer.textures.get(texture), { target: 3553, levels: 4, internalFormat: 32856, width: 8, height: 4, depth: 1, method: 'texStorage2D' });
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, 34842, 4, 4);
  assert.equal(observer.textures.get(texture).target, gl.TEXTURE_CUBE_MAP);
  assert.equal(observeTextureStorage(scope), observer, 'install once per realm');
  gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.log2(4500), 35907, 4500, 2750);
  assert.equal(observer.textures.get(texture).levels, 13, 'GLsizei truncates the NPOT mip-level argument');
  assert.equal(gl.lastCall[1], 1 + Math.log2(4500), 'observation does not alter the original native arguments');
  gl.deleteTexture(texture);
  assert.equal(observer.textures.has(texture), false);
});

test('version-zero rain roof mask is marked for upload and sized from GL storage rather than CPU metadata', async () => {
  const control = allocationControls(), mask = new Three.DataTexture(new Uint8Array(9 * 9 * 4), 9, 9);
  mask.name = 'rain roof mask';
  assert.equal(mask.version, 0, 'production clear-weather mask has not requested upload');
  control.hp.scene.traverse(o => { if (o.sys === 'water') control.get(o.material).uniforms = { uRoof: { value: mask } }; });
  control.textureStorage = { textures: new Map() };
  control.hp.renderer.initTexture = t => {
    if (!t.version) return;
    const actual = { kind: 'texture' }; control.get(t).__webglTexture = actual;
    // Deliberately differ from CPU image dimensions: the allocation call wins.
    control.textureStorage.textures.set(actual, { target: 3553, levels: 4, internalFormat: control.gl.RGBA8,
      width: 8, height: 4, depth: 1, method: 'texStorage2D' });
  };
  const result = await collectEnvironmentAllocation(control), verdict = allocationVerdict(result);
  assert.equal(verdict.allocationComplete, true, verdict.missing.join('; '));
  assert.equal(verdict.allocatedBytes, 4396 + (32 + 8 + 2 + 1) * 4);
  assert.ok(result.textureUploads.some(t => t.forcedNeedsUpdate && t.uploaded && /uRoof/.test(t.uniform)));
});

test('startup snapshot recognizes the production div reload dialog before __hp exists', async () => {
  const saved = [], context = vm.createContext({ window: {}, document: {
    readyState: 'complete', querySelectorAll: () => [], getElementById: id => id === 'bootLoopDialog'
      ? { isConnected: true, innerText: 'Repeated reloads' } : null,
  } });
  const page = { on() {}, async evaluate(fn) { return vm.runInContext('(' + fn.toString() + ')()', context); } };
  const diagnostics = attachStartupDiagnostics(page, { out: '/owned/probe', save: (_, row) => saved.push(row) });
  diagnostics.begin('http://127.0.0.1/index.html?qaProfile=T1');
  await diagnostics.capture(new Error('renderer wait failed'));
  assert.equal(saved[0].lastWindowHp.bootError, 'Repeated reloads');
  assert.equal(saved[0].lastWindowHp.renderer, false);
  assert.deepEqual(Array.from(saved[0].lastWindowHp.hpKeys), []);
});

test('five deliberate profile navigations use the real boot-session intent contract without clearing storage', async () => {
  const data = new Map(), storage = { getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
  let now = 1000000;
  const context = vm.createContext({ window: { __hp: { gfx: { profile: { id: 'T3' } } } },
    location: { pathname: '/index.html' }, sessionStorage: storage, Date: { now: () => now } });
  const page = { async evaluate(fn, key) {
    context.navKey = key; return vm.runInContext('(' + fn.toString() + ')(navKey)', context);
  } };
  storage.setItem('unrelated-preference', 'kept');
  for (let i = 0; i < 5; i++) {
    const session = createBootSession({ storage, now: () => now });
    assert.equal(session.recover().loop, false, 'T1 must not become the fourth interrupted boot');
    session.begin();
    const observation = await ringEnvMac.markProbeNavigation(page);
    assert.equal(observation.marked, true);
    assert.equal(storage.getItem(NAV_INTENT_KEY), String(now));
    now += 1000;
  }
  assert.equal(storage.getItem('unrelated-preference'), 'kept');
  const unmarked = new Map(), raw = { getItem: key => unmarked.get(key) ?? null,
    setItem: (key, value) => unmarked.set(key, value), removeItem: key => unmarked.delete(key) };
  for (let i = 0; i < 4; i++) {
    const session = createBootSession({ storage: raw, now: () => now });
    assert.equal(session.recover().loop, i === 3, 'unmarked control reproduces the original fourth-profile blocker');
    session.begin(); now += 1000;
  }
});

test('renderer readiness refuses the connected boot-failure div immediately and keeps the original deadline', async () => {
  let dialog = { isConnected: true, innerText: 'Repeated reloads' };
  const context = vm.createContext({ window: {}, document: { getElementById: () => dialog } });
  const page = {
    async waitForFunction(fn, arg, options) {
      assert.equal(arg, null); assert.equal(options.timeout, 600000);
      assert.equal(vm.runInContext('!!(' + fn.toString() + ')()', context), true);
    },
    async evaluate(fn) { return vm.runInContext('(' + fn.toString() + ')()', context); },
  };
  await assert.rejects(ringEnvMac.waitForRendererOrBootFailure(page, { timeout: 600000 }), /startup blocked: Repeated reloads/);
  dialog = null; context.window.__hp = { renderer: {} };
  await ringEnvMac.waitForRendererOrBootFailure(page, { timeout: 600000 });
});
