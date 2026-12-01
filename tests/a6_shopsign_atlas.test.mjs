import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from '../lib/three.module.js';
import { SHOP_SIGNS } from '../js/shopsigns.js';
import { isBrand, brandWatchHit } from '../js/brands.js';
import { signAtlasLayout, prepareShopSigns, SignCellLRU, SignResidency, createSignPainter, createShopSignAtlas } from '../js/shopsign_atlas.js';

const hash = v => createHash('sha256').update(v).digest('hex');
// Captured from the unmodified box base 4f74263, real FABRIC, default photo-ray
// rule. Only [catalogue index, anchored X mm, anchored Z mm], no texture/assets.
// Coordinates rounded to mm; exact-radius boundary cases are tested separately.
const BASE_POSITIONS = JSON.parse(fs.readFileSync(new URL('./fixtures/a6_base_positions.json', import.meta.url), 'utf8'));
assert.equal(hash(JSON.stringify(BASE_POSITIONS)), 'e00dc59338d79e8c9bcdf97a4098a4a15e872cd7eaa32fbbd0b7b9c8dcb58174');
assert.equal(BASE_POSITIONS.length, 1046);
const anchors = Array(SHOP_SIGNS.length).fill(null);
for (const [id, x, z] of BASE_POSITIONS) anchors[id] = [x / 1000, 5.4, z / 1000, SHOP_SIGNS[id][2], 4.2, 0];
const signs = prepareShopSigns(SHOP_SIGNS, anchors, () => null, () => true, () => 2);
const cameras = [
  ['Điện Biên Phủ', -200, -461], ['Điện Biên Phủ', -70, -460], ['Điện Biên Phủ', 53, -459], ['Điện Biên Phủ', 250, -456],
  ['Cầu Đất', -20, 162], ['Cầu Đất', 104.7, 302.2], ['Cầu Đất', 220, 401],
  ['Lạch Tray', 478, 624], ['Lạch Tray', 650, 771], ['Lạch Tray', 805, 905],
];
function fakeCanvas(drawn = new Set(), calls = []) {
  const cv = { width: 0, height: 0 };
  const ctx = {
    font: '', fillStyle: '', textAlign: '', textBaseline: '',
    setTransform(...v) { calls.push(['transform', ...v]); },
    fillRect(...v) { calls.push(['rect', this.fillStyle, ...v]); },
    fillText(text, ...v) { drawn.add(text); calls.push(['text', text, this.font, this.fillStyle, ...v]); },
    measureText(text) { return { width: text.length * 28 }; },
    getImageData(_x, _y, w, h) { const data = new Uint8ClampedArray(w * h * 4); for (let p = 0; p < data.length; p += 4) { data[p] = 168; data[p + 1] = 70; data[p + 2] = 62; data[p + 3] = 255; } return { data, width: w, height: h }; },
  };
  cv.getContext = () => ctx;
  return cv;
}

test('TIER atlas budgets, aligned cells and independent mip rectangles', () => {
  for (const tier of [0, 1, 2, 3]) {
    const l = signAtlasLayout(tier);
    assert.equal(l.size, tier >= 2 ? 2048 : 1024);
    assert.equal(l.capacity, 336);
    assert.ok(l.rows * l.cellH <= l.size);
    assert.ok(l.bytes <= l.estimateBytes);
    assert.ok(l.estimateBytes <= (tier >= 2 ? 48 : 12) * 1024 ** 2);
    for (let m = 0; m <= l.maxMip; m++) {
      assert.equal(l.cellW % 2 ** m, 0);
      assert.equal(l.cellH % 2 ** m, 0);
    }
  }
  const before = 3 * 4096 * 4081 * 4 * 4 / 3;
  assert.ok(before - signAtlasLayout(2).estimateBytes >= 200 * 1024 ** 2);
});

test('LRU never aliases a cell, protects resident and pending cells, evicts least recently used', () => {
  const lru = new SignCellLRU(3, 8), pins = new Uint8Array(8), busy = new Uint8Array(3);
  assert.equal(lru.acquire(0, pins, busy), 0); assert.equal(lru.acquire(1, pins, busy), 1); assert.equal(lru.acquire(2, pins, busy), 2);
  pins[0] = 1; lru.touch(1);
  assert.equal(lru.acquire(3, pins, busy), 2); assert.equal(lru.evicted, 2); assert.equal(lru.slot[2], -1);
  busy[1] = 1; pins[3] = 1;
  assert.equal(lru.acquire(4, pins, busy), -1);
  assert.deepEqual([...lru.owner], [0, 1, 3]);
  pins[0] = 0;
  const version = lru.version[0]; assert.equal(lru.acquire(4, pins, busy), 0); assert.ok(lru.version[0] > version);
  // A speculative prefetch must choose an unused far cell even if another
  // prefetched cell is older: no paint/evict/repaint loop while standing still.
  const warm = new SignCellLRU(3, 5), wanted = new Uint8Array([2, 0, 1, 2, 0]);
  warm.acquire(0, wanted); warm.acquire(1, wanted); warm.acquire(2, wanted);
  assert.equal(warm.acquire(3, wanted, null, true), 1);
  assert.equal(warm.slot[0], 0);
  let seed = 19;
  for (let i = 0; i < 10000; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const id = seed % 8; pins[(seed >>> 8) % 8] ^= 1;
    lru.acquire(id, pins, busy);
    const occupied = new Set();
    for (let c = 0; c < 3; c++) { assert.ok(!occupied.has(lru.owner[c])); occupied.add(lru.owner[c]); assert.equal(lru.slot[lru.owner[c]], c); }
    for (let j = 0; j < 8; j++) if (lru.slot[j] >= 0) assert.equal(lru.owner[lru.slot[j]], j);
  }
});

test('exact 250 m resident set at 10 street cameras, using baseline facade anchors', () => {
  const r = new SignResidency(signs);
  for (const [street, x, z] of cameras) {
    r.select(x, z);
    const expected = signs.flatMap((s, i) => (s.x - x) ** 2 + (s.z - z) ** 2 <= 250 ** 2 ? [i] : []);
    assert.deepEqual([...r.wanted].flatMap((v, i) => v === 1 ? [i] : []), expected, street);
    assert.equal(r.required, expected.length); assert.ok(expected.length > 0); assert.ok(expected.length < 336);
  }
  const boundary = new SignResidency([{ x: 250, z: 0 }, { x: 250.001, z: 0 }, { x: -250, z: 0 }, { x: 0, z: -250.001 }]);
  boundary.select(0, 0); assert.deepEqual([...boundary.wanted], [1, 2, 1, 2]);
  boundary.select(0.002, 0); assert.deepEqual([...boundary.wanted], [1, 1, 2, 2]);
});

test('current catalogue filtering equals the old world regex; unchanged facade/photo-none/strict rules', () => {
  // SHA of ALL indices accepted by the base _BRAND predicate, evaluated before
  // its removal. Do not copy brand names/regex into another source of truth.
  const accepted = SHOP_SIGNS.flatMap((row, id) => isBrand(row[3]) || brandWatchHit(row[3]) ? [] : [id]);
  assert.equal(hash(JSON.stringify(accepted)), 'e30481c12d5f59a85050603cb71f1f00dee847d2a356d9f1bfed9265d2af1217');
  assert.equal(signs.length, 1046);
  assert.equal(new Set(signs.map(s => s.text)).size, 90);
  const world = fs.readFileSync(new URL('../js/world.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const start = world.indexOf('    // ĐỢT 3 (FABRIC', world.indexOf('BIỂN HIỆU TÊN THẬT'));
  const end = world.indexOf('    world.shopSignAtlas =', start);
  assert.equal(hash(world.slice(start, end)), '837656b96f4ebedfe45ed50a42637f20f5f153f9790a40ece1995b6ce35cc03a');
  assert.doesNotMatch(world.slice(world.indexOf('BIỂN HIỆU TÊN THẬT'), end), /_BRAND/);
});

test('same palette index, fingerprint ink contrast, null anchors and procedural guards', () => {
  const rows = Array.from({ length: 427 }, () => [0, 0, 0, 'CÀ PHÊ']);
  const a = rows.map(() => [1, 2, 3, 0.7, 3.1, 0]); a[0] = null;
  const s = prepareShopSigns(rows, a, () => null, () => false, () => 10);
  assert.equal(s.length, 426); assert.equal(s[0].id, 1);
  assert.equal(s[0].background, s[424].background);
  assert.deepEqual([s[0].x, s[0].y, s[0].z, s[0].rot, s[0].width], [1, 2, 3, 0.7, 3.1]);
  const light = prepareShopSigns(rows.slice(0, 1), [a[1]], () => [240, 230, 220], () => true, () => 10)[0];
  assert.equal(light.background, 'rgb(240,230,220)'); assert.equal(light.ink, '#2a2622');
  assert.equal(prepareShopSigns(rows, null, () => null, () => false, () => 10).length, 0);
  const proc = prepareShopSigns(rows.slice(0, 1), null, () => null, () => true, () => 10)[0];
  assert.equal(proc.y, 13.35); assert.equal(proc.ink, '#f2efe6');
});

test('fake canvas preserves text, faded board, font fit and per-cell emissive mip masks', () => {
  const calls = [], drawn = new Set(), l = signAtlasLayout(3);
  const paint = createSignPainter(l, signs, fakeCanvas(drawn, calls));
  const pixels = paint(0);
  assert.equal(drawn.size, 1); assert.ok(drawn.has(signs[0].text));
  assert.ok(calls.some(c => c[0] === 'rect' && c[1] === 'rgba(20,16,10,0.14)'));
  const text = calls.find(c => c[0] === 'text'); assert.equal(text.length, 6); // no maxWidth text squash
  assert.match(text[2], /^bold \d+px system-ui, sans-serif$/);
  assert.equal(pixels.length, l.maxMip + 1);
  for (let m = 0; m < pixels.length; m++) {
    assert.equal(pixels[m].length, (l.cellW >> m) * (l.cellH >> m) * 4);
    assert.equal(pixels[m][0], 168); assert.equal(pixels[m][1], 70); // gamma-correct constant colour stays unchanged
    assert.ok(pixels[m][3] >= 217 && pixels[m][3] < 255);
  }
});

function frameFunctions(source) {
  return [...source.matchAll(/\/\/ @frame\n([\s\S]*?)\/\/ @endframe/g)].map(m => m[1]);
}
function assertNoFrameAllocations(body) {
  const noComments = body.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  assert.doesNotMatch(noComments, /\bnew\s|\.map\s*\(|\.filter\s*\(|`/);
  const code = noComments.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, "''");
  assert.doesNotMatch(code, /(?:[=(:,?]|\breturn)\s*\[|(?:[=(:,?]|\breturn)\s*\{(?!\s*\/)/);
  assert.doesNotMatch(code, /\b(?:const|let|var)\s*[\[{]/);
}
test('all render/allocator/selection/update functions marked @frame allocate no literals or collections', () => {
  const source = fs.readFileSync(new URL('../js/shopsign_atlas.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const bodies = frameFunctions(source); assert.equal(bodies.length, 8);
  for (const body of bodies) assertNoFrameAllocations(body);
  for (const bad of ['const x = [];', 'return {};', 'const x = new Set();', 'foo.map(f);', 'foo.filter(f);', 'const t = `x`;', 'const { x } = value;']) assert.throws(() => assertNoFrameAllocations(bad), bad);
});

test('actual update + fake canvas: full walk draws exactly the base text set, one mesh and dirty mips only', async t => {
  const oldDocument = globalThis.document, drawn = new Set(), calls = [];
  globalThis.document = { createElement: () => fakeCanvas(drawn, calls) };
  t.after(() => { globalThis.document = oldDocument; });
  let now = 1000;
  const scene = new THREE.Scene(), atlas = await createShopSignAtlas({ THREE, scene, tier: 1, gpu: 'fake-canvas (no GPU measurement)',
    night: { value: 1 }, signGlow: 0.35, rows: SHOP_SIGNS, anchors, photoBackground: () => null, allowProc: () => true,
    groundHeight: () => 2, initialX: cameras[0][1], initialZ: cameras[0][2], noWorker: true, clock: { now: () => now } });
  t.after(() => atlas.dispose());
  assert.equal(scene.children.length, 1); assert.equal(atlas.mesh.isInstancedMesh, true);
  assert.equal(atlas.mesh.material.side, THREE.FrontSide); assert.equal(atlas.mesh.material.forceSinglePass, true);
  const textureVersion = atlas.texture.version, matrixArray = atlas.mesh.instanceMatrix.array, rectArray = atlas.mesh.geometry.attributes.aSignRect.array;
  let uploads = 0, largest = 0;
  // r186.1 separates source and destination mip levels. Each dirty rectangle
  // is a standalone level-0 DataTexture copied into the atlas destination mip.
  const renderer = { copyTextureToTexture(src, dst, srcRegion, offset, srcLevel, level) {
    assert.equal(srcRegion, null); assert.equal(srcLevel, 0);
    assert.ok(Number.isInteger(level) && level >= 0 && level <= atlas.layout.maxMip);
    uploads++; largest = Math.max(largest, src.image.width * src.image.height);
    assert.equal(dst, atlas.texture); assert.equal(dst.generateMipmaps, false);
    assert.equal(src.image.width, atlas.layout.cellW >> level); assert.equal(src.image.height, atlas.layout.cellH >> level);
    assert.equal(offset.x % src.image.width, 0); assert.equal(offset.y % src.image.height, 0);
    assert.ok(offset.x + src.image.width <= atlas.layout.size >> level); assert.ok(offset.y + src.image.height <= atlas.layout.size >> level);
  } };
  const camera = new THREE.PerspectiveCamera();
  async function settle(x, z) {
    camera.position.set(x, 5, z);
    for (let frame = 0; frame < 1000; frame++) {
      now += 16; scene.onBeforeRender(renderer, scene, camera, null);
      assert.ok(atlas.stats.frameJobs <= 2);
      if (atlas.stats.resident === atlas.stats.required && atlas.stats.pending === 0) return;
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    assert.fail('stream did not settle');
  }
  for (const [, x, z] of cameras) {
    await settle(x, z);
    const expected = signs.filter(s => (s.x - x) ** 2 + (s.z - z) ** 2 <= 250 ** 2);
    assert.equal(atlas.stats.resident, expected.length);
  }
  // 6 m/s at 60 updates/s, eight grid borders: warm-ahead must prevent even
  // a single missing required sign during a continuous run, including new cells.
  await settle(-460, -459);
  let runningBorders = 0, lastBucket = Math.floor(-460 / 64), runningPendingMax = 0;
  for (let frame = 1; frame <= 5200; frame++) {
    camera.position.set(-460 + frame / 10, 5, -459); now += 1000 / 60;
    scene.onBeforeRender(renderer, scene, camera, null);
    assert.equal(atlas.stats.resident, atlas.stats.required, 'prefetch finished before the sign enters 250 m');
    assert.ok(atlas.stats.frameJobs <= 2);
    runningPendingMax = Math.max(runningPendingMax, atlas.stats.pending);
    const bucket = Math.floor(camera.position.x / 64);
    if (bucket !== lastBucket) { runningBorders++; lastBucket = bucket; }
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  assert.equal(runningBorders, 8);
  const bucketCameras = new Map();
  for (const s of signs) { const x = Math.floor(s.x / 64), z = Math.floor(s.z / 64); bucketCameras.set(x + ',' + z, [x * 64 + 32, z * 64 + 32]); }
  const walk = [...bucketCameras.values()].sort((a, b) => a[1] - b[1] || (Math.floor(a[1] / 64) % 2 ? b[0] - a[0] : a[0] - b[0]));
  for (const [x, z] of walk) await settle(x, z);
  assert.deepEqual([...drawn].sort(), [...new Set(signs.map(s => s.text))].sort());
  assert.equal(drawn.size, 90); assert.ok(atlas.stats.evictions > 0); assert.equal(atlas.stats.overflow, 0);
  assert.ok(uploads > 0); assert.equal(largest, atlas.layout.cellW * atlas.layout.cellH);
  assert.equal(atlas.texture.version, textureVersion); // never requests a full-atlas upload while walking
  assert.equal(atlas.mesh.instanceMatrix.array, matrixArray); assert.equal(atlas.mesh.geometry.attributes.aSignRect.array, rectArray);
  assert.equal(atlas.texture.mipmaps[0].data, atlas.texture.image.data); // context restore uses current pixels
  assert.equal(atlas.mesh.castShadow, false);
  assert.ok(atlas.mesh.count <= atlas.layout.capacity);
  for (let cell = 0; cell < atlas.layout.capacity; cell++) assert.equal(atlas.mesh.instanceMatrix.array[cell * 16 + 15], 1, 'finite homogeneous position, including pending cells');
  assert.equal([...atlas.mesh.geometry.attributes.aSignReady.array].filter(Boolean).length, atlas.stats.cached);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  atlas.mesh.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uSignNight.value, 1); assert.match(shader.fragmentShader, /HP_UNLIT_K/); assert.match(shader.fragmentShader, /sampledDiffuseColor.a/);
  assert.match(shader.vertexShader, /if \(aSignReady < 0.5\) gl_Position = vec4\(2.0, 2.0, 2.0, 1.0\)/);
  t.diagnostic(JSON.stringify({ tier: 1, gpu: atlas.stats.gpu, walkCameras: walk.length, runningBorders, runningPendingMax, texts: drawn.size, evictions: atlas.stats.evictions, uploadedRectangles: uploads }));
});
