import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { geometryBytes, textureBytes, targetBytes, createStats } from '../js/gfx/stats.js';

const MIB = 1048576;
// Native buffer identities are opaque: accounting must never inspect their contents.
const bufferIdentity = () => new Proxy(Object.create(null), {
  get() { throw new Error('Native buffer contents are opaque'); },
  ownKeys() { throw new Error('Native buffer contents are opaque'); },
});
const external = (buffer, count = 10, itemSize = 3, elementSize = 4) =>
  new THREE.GLBufferAttribute(buffer, 5126, itemSize, elementSize, count);
function geometry(...attributes) {
  const g = new THREE.BufferGeometry();
  attributes.forEach((attribute, i) => g.setAttribute(`attribute${i}`, attribute));
  return g;
}
const depthTexture = (type = THREE.FloatType, format = THREE.DepthStencilFormat, layers = 1) =>
  new THREE.DepthTexture(16, 16, type, undefined, undefined, undefined, undefined, undefined, undefined, format, layers);
const cubeDepthTexture = () => new THREE.CubeDepthTexture(16, THREE.FloatType,
  undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat);
function scanner(root) {
  let clock = 0;
  const renderer = Object.freeze({}), hooks = Object.freeze({});
  const stats = createStats({ renderer, hooks, scene: root, now: () => clock });
  function finish() {
    for (let i = 0; i < 10000; i++) {
      const bytes = stats.bytes();
      if (!bytes.pending) return bytes;
    }
    assert.fail('Cooperative allocation scan did not complete');
  }
  return { stats, finish, at: value => { clock = value; } };
}

test('NX243 first regression: ten vec3 float vertices in an external VBO occupy 120 bytes', () => {
  assert.equal(geometryBytes(geometry(external(bufferIdentity()))), 120);
});

test('NX243 float depth-stencil texture occupies eight bytes per texel', () => {
  assert.equal(textureBytes(depthTexture()), 2048);
});

test('NX243 aliases use native VBO identity across attributes, index and morphs', t => {
  const buffer = bufferIdentity(), otherBuffer = bufferIdentity();
  const a = external(buffer), alias = external(buffer), independent = external(otherBuffer);
  Object.defineProperty(a, 'array', { get() { throw new Error('External VBO needs no CPU array'); } });
  const g = geometry(a, alias, independent);
  g.setIndex(external(buffer, 15, 1, 2));
  g.morphAttributes.position = [external(buffer), external(otherBuffer)];
  const seen = new Set();
  assert.equal(geometryBytes(g, seen), 240);
  assert.equal(geometryBytes(g, seen), 0);
  assert.deepEqual([...seen], [buffer, otherBuffer]);
  t.diagnostic('BYTES shared aliases+index+morphs=120 independent VBO=120 total=240 repeat=0');
});

test('NX243 largest VBO extent is order independent within and across geometries', t => {
  for (const counts of [[10, 20, 5], [20, 5, 10], [5, 10, 20]]) {
    const buffer = bufferIdentity(), attributes = counts.map(n => external(buffer, n));
    assert.equal(geometryBytes(geometry(...attributes)), 240, `one geometry ${counts}`);
    const sentinel = {}, seen = Object.freeze(new Set([sentinel]));
    const ownKeys = Reflect.ownKeys(seen);
    const contributions = attributes.map(a => geometryBytes(geometry(a), seen));
    assert.equal(contributions.reduce((sum, n) => sum + n, 0), 240, `shared seen ${counts}`);
    assert.deepEqual(contributions, counts[0] === 20 ? [240, 0, 0] : counts[0] === 10 ? [120, 120, 0] : [60, 60, 120]);
    assert.deepEqual([...seen], [sentinel, buffer]);
    assert.deepEqual(Reflect.ownKeys(seen), ownKeys, 'No metadata properties on the caller Set');
    assert.equal(geometryBytes(geometry(...attributes), seen), 0);
    t.diagnostic(`BYTES alias order=${counts.join(',')} increments=${contributions.join(',')} total=240 identities=1`);
  }
});

test('NX243 supplied allocation identities and independent seen Sets retain their meaning', () => {
  const buffer = bufferIdentity(), g = geometry(external(buffer));
  const seen = new Set([buffer]);
  assert.equal(geometryBytes(g, seen), 0, 'Caller already accounted for this allocation');
  seen.clear();
  assert.equal(geometryBytes(g, seen), 120);
  seen.delete(buffer);
  assert.equal(geometryBytes(g, seen), 120);
  assert.equal(geometryBytes(g, new Set()), 120);
});

test('NX243 ordinary upload views and interleaved storage preserve allocation identities', t => {
  const cpu = new Float32Array(30);
  const first = new THREE.BufferAttribute(cpu, 3), second = new THREE.BufferAttribute(cpu, 3);
  assert.equal(geometryBytes(geometry(first, first, second)), 240, 'Separate uploads may use the same CPU array');
  const views = geometry(new THREE.BufferAttribute(cpu.subarray(0, 15), 3), new THREE.BufferAttribute(cpu.subarray(15), 3));
  assert.equal(geometryBytes(views), 120, 'Distinct typed views keep their own byte lengths');
  const storage = new THREE.InterleavedBuffer(cpu, 6), other = new THREE.InterleavedBuffer(cpu, 6);
  const interleaved = geometry(new THREE.InterleavedBufferAttribute(storage, 3, 0),
    new THREE.InterleavedBufferAttribute(storage, 3, 3), new THREE.InterleavedBufferAttribute(other, 3, 0));
  const seen = new Set();
  assert.equal(geometryBytes(interleaved, seen), 240);
  assert.deepEqual([...seen], [storage, other]);
  assert.equal(geometryBytes(interleaved, seen), 0);
  const indexed = geometry(first);
  indexed.setIndex(new THREE.BufferAttribute(new Uint16Array(6), 1));
  indexed.morphAttributes.position = [first, second];
  assert.equal(geometryBytes(indexed), 252);
  t.diagnostic('BYTES ordinary same CPU array=240 separate views=120 interleaved two uploads=240 indexed+morph=252');
});

test('NX243 malformed external extents contribute zero without obscuring valid aliases', t => {
  const cases = [
    ['count', -1], ['count', NaN], ['count', Infinity], ['count', undefined], ['count', '10'], ['count', 1.5],
    ['itemSize', 0], ['itemSize', -3], ['itemSize', NaN], ['itemSize', Infinity], ['itemSize', '3'], ['itemSize', 1.5],
    ['elementSize', 0], ['elementSize', -4], ['elementSize', NaN], ['elementSize', Infinity], ['elementSize', '4'], ['elementSize', 1.5],
    ['count', Number.MAX_SAFE_INTEGER], ['buffer', null], ['buffer', undefined],
  ];
  for (const [field, value] of cases) {
    const buffer = bufferIdentity(), bad = external(buffer);
    bad[field] = value;
    assert.equal(geometryBytes(geometry(bad)), 0, `${field}=${String(value)}`);
    for (const attributes of [[bad, external(buffer)], [external(buffer), bad]]) {
      assert.equal(geometryBytes(geometry(...attributes)), 120, `${field}=${String(value)} mixed aliases`);
      const bytes = scanner(attributes).finish();
      assert.equal(bytes.geoMiB * MIB, 120);
      assert.ok(Object.values(bytes).filter(v => typeof v === 'number').every(v => Number.isFinite(v) && v >= 0));
    }
  }
  assert.equal(geometryBytes(geometry(external(bufferIdentity(), 0))), 0);
  t.diagnostic(`BYTES malformed external descriptors=${cases.length} each=0 healthy alias=120 zero vertices=0`);
});

test('NX243 real r186 depth descriptors follow renderer storage classification', t => {
  assert.equal(THREE.REVISION, '186');
  const cases = [
    ['float depth-stencil 16x16', depthTexture(), 2048],
    ['packed depth24/stencil8 16x16', depthTexture(THREE.UnsignedInt248Type), 1024],
    ['uint depth-stencil 16x16', depthTexture(THREE.UnsignedIntType), 1024],
    ['ushort stencil fallback 16x16', depthTexture(THREE.UnsignedShortType), 1024],
    ['float depth-only 16x16', depthTexture(THREE.FloatType, THREE.DepthFormat), 1024],
    ['uint depth-only 16x16', depthTexture(THREE.UnsignedIntType, THREE.DepthFormat), 1024],
    ['ushort depth-only 16x16', depthTexture(THREE.UnsignedShortType, THREE.DepthFormat), 512],
    ['float depth-stencil cube 16x16x6', cubeDepthTexture(), 12288],
    ['float depth-stencil array 16x16x3', depthTexture(THREE.FloatType, THREE.DepthStencilFormat, 3), 6144],
  ];
  for (const [descriptor, texture, expected] of cases) {
    assert.equal(textureBytes(texture), expected, descriptor);
    t.diagnostic(`BYTES texture ${descriptor}=${expected}`);
  }
});

test('NX243 color, packed, compressed and four-thirds mip estimates remain byte compatible', t => {
  const color = (type = THREE.UnsignedByteType) => new THREE.DataTexture(null, 16, 16, THREE.RGBAFormat, type);
  const mipped = color(THREE.FloatType); mipped.generateMipmaps = true;
  const cube = new THREE.CubeTexture(Array.from({ length: 6 }, () => ({ width: 16, height: 16 })));
  cube.generateMipmaps = false;
  const cases = [
    ['RGBA8', color(), 1024], ['RGBA32F', color(THREE.FloatType), 4096],
    ['RGBA16F', color(THREE.HalfFloatType), 2048], ['RGBA32F mips', mipped, 4096 * 4 / 3],
    ['RGBA4444', color(THREE.UnsignedShort4444Type), 512], ['RGBA5551', color(THREE.UnsignedShort5551Type), 512],
    ['RGBA8 cube', cube, 6144], ['RGBA8 array', new THREE.DataArrayTexture(null, 16, 16, 5), 5120],
    ['ETC2 rounded blocks', new THREE.CompressedTexture([], 17, 9, THREE.RGB_ETC2_Format), 120],
    ['ASTC blocks', new THREE.CompressedTexture([], 16, 16, THREE.RGBA_ASTC_4x4_Format), 256],
    ['BPTC blocks', new THREE.CompressedTexture([], 16, 16, THREE.RGBA_BPTC_Format), 256],
    ['exact compressed mip data', new THREE.CompressedTexture([{ data: new Uint8Array(31) }, { data: new Uint8Array(7) }], 16, 16, THREE.RGB_ETC2_Format), 38],
  ];
  const exact = color(); exact.mipmaps = [{ data: new Uint8Array(13) }, { data: new Uint8Array(5) }];
  cases.push(['exact color mip data', exact, 18]);
  for (const [descriptor, texture, expected] of cases) {
    assert.equal(textureBytes(texture), expected, descriptor);
    t.diagnostic(`BYTES compatible ${descriptor}=${expected}`);
  }
});

function targets() {
  return [
    ['default depth', new THREE.WebGLRenderTarget(16, 16), 2048],
    ['float depth-only', new THREE.WebGLRenderTarget(16, 16, { depthTexture: depthTexture(THREE.FloatType, THREE.DepthFormat) }), 2048],
    ['float depth-stencil', new THREE.WebGLRenderTarget(16, 16, { stencilBuffer: true, depthTexture: depthTexture() }), 3072],
    ['stencil flag with float depth-only texture', new THREE.WebGLRenderTarget(16, 16, { stencilBuffer: true, depthTexture: depthTexture(THREE.FloatType, THREE.DepthFormat) }), 3072],
    ['depth-stencil texture with default stencil flag', new THREE.WebGLRenderTarget(16, 16, { depthTexture: depthTexture() }), 3072],
    ['packed depth-stencil', new THREE.WebGLRenderTarget(16, 16, { stencilBuffer: true, depthTexture: depthTexture(THREE.UnsignedInt248Type) }), 2048],
    ['ushort depth-only', new THREE.WebGLRenderTarget(16, 16, { depthTexture: depthTexture(THREE.UnsignedShortType, THREE.DepthFormat) }), 1536],
    ['ushort with stencil fallback', new THREE.WebGLRenderTarget(16, 16, { stencilBuffer: true, depthTexture: depthTexture(THREE.UnsignedShortType, THREE.DepthFormat) }), 2048],
    ['float stencil MSAA4', new THREE.WebGLRenderTarget(16, 16, { stencilBuffer: true, depthTexture: depthTexture(), samples: 4 }), 15360],
    ['color only MSAA4', new THREE.WebGLRenderTarget(16, 16, { depthBuffer: false, depthTexture: depthTexture(), samples: 4 }), 5120],
    ['cube float stencil', new THREE.WebGLCubeRenderTarget(16, { stencilBuffer: true, depthTexture: cubeDepthTexture() }), 18432],
    ['cube float stencil MSAA2', new THREE.WebGLCubeRenderTarget(16, { stencilBuffer: true, depthTexture: cubeDepthTexture(), samples: 2 }), 55296],
    ['array float stencil MSAA2', new THREE.WebGLArrayRenderTarget(16, 8, 3, { stencilBuffer: true, depthTexture: depthTexture(THREE.FloatType, THREE.DepthStencilFormat, 3), samples: 2 }), 13824],
    ['two float colors and float stencil MSAA4', new THREE.WebGLRenderTarget(16, 16, { count: 2, type: THREE.FloatType, stencilBuffer: true, depthTexture: depthTexture(), samples: 4 }), 51200],
  ];
}

test('NX243 actual render targets retain cube, layer, attachment and resolve-plus-sample policies', t => {
  for (const [descriptor, target, expected] of targets()) {
    assert.equal(targetBytes(target), expected, descriptor);
    t.diagnostic(`BYTES target ${descriptor}=${expected}`);
  }
});

test('NX243 scanner matches standalone helpers and deduplicates direct VBO references in either order', t => {
  for (const reverse of [false, true]) {
    const buffer = bufferIdentity(), small = external(buffer), large = external(buffer, 20);
    const independent = external(bufferIdentity());
    const ordinary = new THREE.BufferAttribute(new Float32Array(30), 3);
    const storage = new THREE.InterleavedBuffer(new Float32Array(60), 6);
    const view = new THREE.InterleavedBufferAttribute(storage, 3, 0);
    const g = geometry(small, ordinary, view), other = geometry(large);
    const standalone = depthTexture(); standalone.userData.gfx2 = true;
    const rtCases = targets(), renderTargets = rtCases.map(([, target]) => target);
    const attachments = renderTargets.flatMap(target => [...target.textures, target.depthTexture].filter(Boolean));
    const refs = [g, other, large, small, independent, ordinary, view, storage, standalone, ...attachments, ...renderTargets];
    const seen = new Set();
    const expectedGeometry = geometryBytes(g, seen) + geometryBytes(other, seen) + geometryBytes(geometry(independent), seen);
    assert.equal(expectedGeometry, 720);
    if (reverse) refs.reverse();
    const s = scanner(refs), bytes = s.finish();
    assert.equal(bytes.geoMiB * MIB, expectedGeometry);
    assert.equal(bytes.texMiB * MIB, textureBytes(standalone));
    assert.equal(bytes.gfx2TexMiB * MIB, 2048);
    assert.equal(bytes.rtMiB * MIB, renderTargets.reduce((sum, rt) => sum + targetBytes(rt), 0));
    assert.equal(bytes.unknownTextures, 0);
    assert.deepEqual(Object.keys(bytes).sort(), ['texMiB', 'geoMiB', 'rtMiB', 'gfx2TexMiB', 'unknownTextures', 'pending', 'measuredAt'].sort());
    assert.equal(s.stats.active, false);
    assert.equal(s.stats.diagnostics().bufferAllocations, 0);
    assert.equal(s.stats.diagnostics().hookSubscriptions, 0);
    t.diagnostic(`BYTES scanner reverse=${reverse} geo=${bytes.geoMiB * MIB} tex=${bytes.texMiB * MIB} rt=${bytes.rtMiB * MIB} gfx2=${bytes.gfx2TexMiB * MIB} unknown=0`);
  }
});

test('NX243 scanner shares maximum VBO extents across slices and starts fresh after five seconds', t => {
  const buffer = bufferIdentity(), small = external(buffer), large = external(buffer, 20);
  let reads = 0;
  const refs = [small, ...Array.from({ length: 96 }, () => {
    const attribute = external(buffer);
    Object.defineProperty(attribute, 'count', { get() { reads++; return 10; } });
    return attribute;
  }), large];
  const s = scanner(refs), first = s.stats.bytes();
  assert.equal(first.pending, true);
  assert.ok(reads > 0 && reads <= 32, 'At most 32 small operations in one call');
  const complete = s.finish();
  assert.equal(complete.geoMiB * MIB, 240);
  assert.equal(reads, 96);
  large.setCount(5);
  s.at(4999);
  assert.equal(s.stats.bytes(), complete);
  assert.equal(reads, 96);
  s.at(5000);
  assert.equal(s.stats.bytes().pending, true);
  const rescanned = s.finish();
  assert.equal(rescanned.geoMiB * MIB, 120);
  assert.equal(reads, 192);
  assert.equal(rescanned.measuredAt, 5000);
  t.diagnostic('BYTES scanner first scan=240 cached before 5000ms=240 fresh scan at 5000ms=120; no sampling start');
});

test('NX243 unknown texture dimensions retain the scanner convention and never corrupt totals', t => {
  const textures = [NaN, -16, Infinity, '16'].map(width => {
    const texture = depthTexture(); texture.image.width = width; return texture;
  });
  const missing = depthTexture(); missing.image = null; textures.push(missing);
  const healthy = depthTexture();
  for (const texture of textures) assert.equal(textureBytes(texture), 0);
  const bytes = scanner([...textures, healthy]).finish();
  assert.equal(bytes.unknownTextures, textures.length);
  assert.equal(bytes.texMiB * MIB, 2048);
  t.diagnostic(`BYTES unknown textures=${textures.length} unknown contribution=0 healthy texture=2048`);
});
