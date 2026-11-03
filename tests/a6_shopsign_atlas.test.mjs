import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import * as THREE from '../lib/three.module.js';
import { SHOP_SIGNS } from '../js/shopsigns.js';
import { isBrand, brandWatchHit } from '../js/brands.js';
import { signAtlasLayout, prepareShopSigns, SignCellLRU, SignResidency, createSignPainter, createShopSignAtlas } from '../js/shopsign_atlas.js';

const hash = v => createHash('sha256').update(v).digest('hex');
// Captured from the unmodified box base 4f74263, real FABRIC, default photo-ray
// rule. Only [catalogue index, anchored X mm, anchored Z mm], no texture/assets.
// Coordinates rounded to mm; exact-radius boundary cases are tested separately.
const BASE_POSITIONS = JSON.parse(gunzipSync(Buffer.from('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', 'base64')));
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
  const renderer = { copyTextureToTexture(offset, src, dst, level) {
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
