import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as THREE from '../lib/three.module.js';
import { buildFacadeAtlas } from '../js/facade_atlas.js';
import { applyFacadePixels, overlayFacadeImages, glassMembership } from '../js/facade_image.js';
import { repackFacades } from '../tools/facade_repack.mjs';

const require = createRequire(import.meta.url);
let sharp;
try { sharp = require('sharp'); }
catch { sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp'); }
const DIR = fileURLToPath(new URL('../assets/facades/', import.meta.url));
const manifest = JSON.parse(await fs.readFile(path.join(DIR, 'manifest.json'), 'utf8'));
// Independently recorded BEFORE repacking: SHA256 of the complete old cell's
// RGBA colour rows followed by RGBA mask rows (including every border pixel).
// Source: supplied tonghop snapshot (box commit 18a8742; upstream 3df64070).
const OLD_PIXELS = {
  "full": {
    "U_SLIDE0": "44f7c9c0ecb82b07c476902ce9c77d244ef0f821de5045e43ceaa9acc2424a61",
    "U_SLIDE1": "e9833b19c45ce7701f0bc8e64fe467fe35a5d6284314f82617073239fd909cfa",
    "U_BALC0": "d61aff2521d5d982ce090d7cdc9a608ac6e806af02253c8698ada53ba63f987e",
    "U_BALC1": "1ce6cd90246f970f229619107e94720784d20e1460246b8328d9244f9b403ee3",
    "U_CAGE": "b08baf85180497fc888bacee97a9de748ae86ed51583b3f7b18510abe4e069f7",
    "U_LOG": "2773743ea5b0d016d3ffcd301703f7ff58161d88ff65dd42dffa58e7f189adb6",
    "U_SHUT0": "1f6dc04fac318b44382b11683cd3991610edf73acff11ed7c24841dbd320a719",
    "U_SHUT1": "1c6505e75190aa64034ce823e79c4f1363a1259bf4fa9104ee575944b33ab8b5",
    "U_ARCH": "02789139bdefa85c479933aeb57ab11dd45b56c09db236fa43dabb768df5177b",
    "U_BALU": "cdef9f413f0ba02a4810d7875b684e28a8512c8835ab6718de50e0bde5862d70",
    "U_KTT0": "1183814e3e261f19c9bfbe458db8a3398b596d10e6935225c8b0b736d6c0f69d",
    "U_LOUV_RAIL": "06338b85b9091a4ac21bf784cd954a7a06b8b9ca671f80d42d694186ffee2712",
    "U_FRENCH": "e63d4fce1fbbd48be5ecceff57844f2f2e3a2003a12bfdfda9702913e530c301",
    "U_LOUV_TUBE": "a7943b309b6fb3fe34170398782f6c86cd26cdb9f89fd7137eacbeaff8d1d65f",
    "U_RIB": "fdb26917908a842d69a497d0b1ca069299b10ed996c55760eec39b148e372a0f",
    "U_VILLA": "3d045f12875db9e490e5595c18dbbc3bcde45d6caf5d04965d5177cfb6df311a",
    "U_CIVIC": "0b1eb1e67eeff51d719c35adc661e578df677372d014749660e18819f5528aa3",
    "U_COL0": "5e272ff4d7a1ceb75afc35a2800b2e3c28d36955fde012164e1608393178c0aa",
    "U_COL1": "008c9b135cea06aa343a22061ccc6abf2ad6c2f79a78abe87959632f2e7e7575",
    "U_NEO": "ee1117c5a39a8496702b93795a24ae46f5baaac071688cb6d682c91f58af4381",
    "U_TEN": "a2729e053c5d0ce6ab08a0a1f6fd002f2c97135c7ee0812cc1550c44fda274af",
    "U_CURT2": "67d9a1b17e300d3ff7c2bbe588f6a69b4e326e849bebb0d090436624705d2280",
    "U_CURT3": "3932ad740ede0b4dcd4b9bf07ac47aa03d78b04bfb07e0d465da8f356bcec27e",
    "U_ACP": "6941c8747a6eeaae00b83cc073287a3a09876bb5732ff88d86371fe24c1fb19b",
    "U_TOWER": "64149c732abc426499a128479c2c878cce7f8f61414a5057255865e20125ce98",
    "U_HOTEL": "065557568c761def9e31530b4bf9e6f8e82abd4575e555f663b20af3e27c34d4",
    "U_COL2": "3b02b5cd122c665b84a30c00ca2fc7c543c806645f3b6ff2d22073be570e1487",
    "U_VILLA2": "25e173abc1fa0db15bbbba3177789d06ef587765dc897aa079d5731a3c20865f",
    "U_ARCH_LOUV": "cb760faa93dd9c65a48dce45303406e3380fbf654467506228d0b71248d12754"
  },
  "lite": {
    "U_SLIDE0": "4b94ea22972ac6e05b28c228d7839c37495d0dd9b7430d59eb16998cf81a663f",
    "U_SLIDE1": "642757329eac952117d5a32daae7ee9ca56a84928aaf874eb29a13a264fd529c",
    "U_BALC0": "b8758e822be64ec006eab7984220da341357740fe8b77dd9fa0b6dcc63cfedd1",
    "U_BALC1": "17b7caa8b132dab0697d6c61e203ce589984a109d710843223bbd7f1c5668a8d",
    "U_CAGE": "e5bee10aa2754e8ec183978b91b1d62b107176fc41713408af2e2a45b7ec8872",
    "U_LOG": "882248b600af504fa5f846672033aaa5ee3a10080198991f55c8ec7682083baf",
    "U_SHUT0": "31014aa31f5bcecc0fddf4277989f6fed19d25046644a0b898753576b3147aaa",
    "U_SHUT1": "42481e37dd044cb836347bfe087bc00e6d84a1ac1c069782bc57c87aa5b216d0",
    "U_ARCH": "b8befee363a62fc2021553322efebb76543d2e31eba149caaa2ae118d857e4e5",
    "U_BALU": "4e84b63b45ab111d611d115087febdffafdcab0f75b386de0f4277873b899027",
    "U_KTT0": "aa4cd402b737d3ce9adf9b2511cfb4b8a818c5bd32fb3dc959253cacf645ccc4",
    "U_LOUV_RAIL": "03ce30d5ace76824cde1098939430fefb379a740e74f7974f12915d9dbfcc82f",
    "U_FRENCH": "146cf5d2726e4ac8b8bda52f84fae7cdfe303c3e42d6cf8c2f8e41744bd60466",
    "U_LOUV_TUBE": "4c8a7bd9d0f2a6daa9d5927f35fab1227385387b0750e39f2d7ef0841850075e",
    "U_RIB": "acb37b378f6844cb9abd046b8ef5c3616b71df3922d97af727a0a7c0c525864e",
    "U_VILLA": "78fe86f463725a1706fcdee2a5ba9354adbe85c0e055030539c1bd32b0c5b1d1",
    "U_CIVIC": "61f748b9acfa86bc44158c6edfc5c41f51f6e7d0d2fac3a9f01feede1b1f6dee",
    "U_COL0": "b1b9db90083b00a17f7ae2f23c194053a944136dffc72178b854522b637f7bcc",
    "U_COL1": "49ec8980033ec3791dfac6ab994cd86860d3d9121df36417eaab65b74cb34a6a",
    "U_NEO": "599338f9a760cade5353b26349eeca908812d9f07909f2f58cd593d3d0c150a2",
    "U_TEN": "300042682d29a6292ff866d873b8018da956a022719639969583b0b27a7075ef",
    "U_CURT2": "027ac1c3c7be9b430fa90bbdb3abb8009f8084c7a3c0c8c9b2f49e580c90b4fd",
    "U_CURT3": "336dde8428ba4f1670deab17a284ce4dec02b1e62339eae0f89e50dc5c5b8e69",
    "U_ACP": "b9d17f032d2b0198565fc1f67de6cbeb95fee039bea49ce19c6cae9f81e730a2",
    "U_TOWER": "953c017c626b23625a79cd45a9de69584e060ff9b667e7e9fe5c9c64f544e86a",
    "U_HOTEL": "ab4234252f5d1603df945ad060330f706ce137cfc9da12432ebfb97f799c7903",
    "U_COL2": "7381bcafeebdfd116fd6b95b175aaebaf780005210de157f8f71d4ab93c39b0c",
    "U_VILLA2": "63223c617a0a6b5e0c787e38c845d57fd2d674ed1c07095be21c38443eeae651",
    "U_ARCH_LOUV": "b030e0f944fa6a6a7da96d28053e03943a97fa02bf0d78c216f23d31bf6fdb27"
  }
};
const OLD_IDS = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 63, 64, 65, 66, 69, 70, 71, 72, 95, 100, 101, 111];
const decoded = new Map();
async function pixels(tier) {
  if (!decoded.has(tier)) {
    const t = manifest.tiers[tier];
    decoded.set(tier, Promise.all([t.rgb, t.mask].map(n => sharp(path.join(DIR, n)).ensureAlpha().raw().toBuffer())));
  }
  return decoded.get(tier);
}
function tileHash(buffers, width, r) {
  const h = createHash('sha256');
  for (const b of buffers) for (let y = r.y; y < r.y + r.h; y++) h.update(b.subarray((y * width + r.x) * 4, (y * width + r.x + r.w) * 4));
  return h.digest('hex');
}

test('29 cell IDs/order and all old tile pixels survive lossless packing at both tiers', async () => {
  assert.deepEqual(manifest.cells, Object.keys(OLD_PIXELS.full));
  const { MOD } = buildFacadeAtlas(2048, { layoutOnly: true });
  assert.deepEqual(manifest.cells.map(n => MOD[n]), OLD_IDS);
  for (const [key, expectedSize] of [['full', [2048, 1024]], ['lite', [1024, 512]]]) {
    const t = manifest.tiers[key], c = t.width / 8, buffers = await pixels(key);
    assert.deepEqual([t.width, t.height], expectedSize);
    for (const file of [t.rgb, t.mask]) {
      const meta = await sharp(path.join(DIR, file)).metadata();
      assert.deepEqual([meta.width, meta.height], expectedSize);
    }
    for (const [i, name] of manifest.cells.entries()) {
      const r = t.rects[name];
      assert.ok(Object.values(r).every(Number.isSafeInteger));
      assert.equal(r.w, c); assert.equal(r.h, c);
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= t.width && r.y + r.h <= t.height);
      for (const other of manifest.cells.slice(0, i)) {
        const q = t.rects[other];
        assert.ok(!(r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y), `${key}: ${name}/${other} overlap`);
      }
      assert.equal(tileHash(buffers, t.width, r), OLD_PIXELS[key][name], `${key}/${name}: old RGB or mask pixels changed`);
    }
  }
});

test('provenance fields exist and can later receive the owner record', () => {
  assert.ok(manifest.provenance && typeof manifest.provenance === 'object');
  for (const key of ['tool', 'terms', 'inputs', 'mapImageryInputs', 'status']) assert.ok(Object.hasOwn(manifest.provenance, key), key);
  assert.equal(typeof manifest.provenance.status, 'string');
  assert.ok(manifest.provenance.status.trim());
  assert.ok(manifest.provenance.mapImageryInputs === null || typeof manifest.provenance.mapImageryInputs === 'boolean');
  assert.ok(!Object.hasOwn(manifest.provenance, 'googleInputs'));
});

test('packed loader and legacy grid produce byte-identical runtime colour, classes and glass', async () => {
  for (const key of ['full', 'lite']) {
    const t = manifest.tiers[key], size = t.width, height = size / 8 * 14;
    const layout = buildFacadeAtlas(size, { layoutOnly: true }), original = new Uint8Array(size * height * 4).fill(72);
    const a = { ...layout, data: original.slice() }, b = { ...layout, data: original.slice() };
    const buffers = await pixels(key), grid = buffers.map(() => new Uint8Array(original.length).fill(255));
    for (const name of manifest.cells) {
      const r = t.rects[name], idx = layout.MOD[name], ox = idx % 8 * r.w, oy = Math.floor(idx / 8) * r.h;
      for (let k = 0; k < 2; k++) for (let y = 0; y < r.h; y++) {
        const p = ((r.y + y) * t.width + r.x) * 4;
        grid[k].set(buffers[k].subarray(p, p + r.w * 4), ((oy + y) * size + ox) * 4);
      }
    }
    applyFacadePixels(a, manifest, ...buffers);
    applyFacadePixels(b, { cells: manifest.cells, flipY: false }, ...grid);
    assert.deepEqual(a.data, b.data);
    assert.deepEqual(glassMembership(a.data), glassMembership(b.data));
    const loaded = { ...layout, data: original.slice() }, calls = [];
    const result = await overlayFacadeImages(loaded, {
      fetcher: async () => ({ ok: true, json: async () => manifest }),
      decode: async (url, w, h) => { calls.push([w, h]); return buffers[url.pathname.endsWith('-mask.png') ? 1 : 0]; },
    });
    assert.deepEqual(result, { applied: true, cells: 29 });
    assert.deepEqual(calls, [[t.width, t.height], [t.width, t.height]]);
    assert.deepEqual(loaded.data, b.data);
  }
});

test('packed rect validation is atomic; orientation and zero masks retain the old contract', () => {
  const atlas = { size: 16, height: 28, MOD: { U_TEST: 0, U_OTHER: 1 }, data: new Uint8Array(16 * 28 * 4).fill(72) };
  const m = { cells: ['U_TEST', 'U_OTHER'], flipY: false, tiers: { full: { width: 4, height: 2, rects: {
    U_TEST: { x: 0, y: 0, w: 2, h: 2 }, U_OTHER: { x: 2, y: 0, w: 2, h: 2 },
  } } } };
  const rgb = new Uint8Array(4 * 2 * 4).fill(255), mask = rgb.slice(), before = atlas.data.slice();
  rgb.set([21, 31, 41, 255], 0); rgb.set([81, 91, 101, 255], 16);
  for (const bad of [{ x: -1 }, { x: 3 }, { x: 0.5 }, { w: 1 }, { x: 2 }, { y: 1 }]) {
    const broken = structuredClone(m); Object.assign(broken.tiers.full.rects.U_TEST, bad);
    assert.throws(() => applyFacadePixels(atlas, broken, rgb, mask)); assert.deepEqual(atlas.data, before);
  }
  const missing = structuredClone(m); delete missing.tiers.full.rects.U_OTHER;
  assert.throws(() => applyFacadePixels(atlas, missing, rgb, mask)); assert.deepEqual(atlas.data, before);
  mask[28] = 33;
  assert.throws(() => applyFacadePixels(atlas, m, rgb, mask)); assert.deepEqual(atlas.data, before);
  mask[28] = 255; mask[4] = 0;
  applyFacadePixels(atlas, m, rgb, mask);
  assert.deepEqual([...atlas.data.slice(0, 8)], [21, 31, 41, 255, 72, 72, 72, 72]);
  m.flipY = true; atlas.data.set(before);
  applyFacadePixels(atlas, m, rgb, mask);
  assert.deepEqual([...atlas.data.slice(0, 4)], [81, 91, 101, 255]);
});

test('repacking is deterministic and preserves an owner-supplied provenance record', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'a16a-pack-'));
  try {
    await repackFacades({ outDir: dir });
    // autocrlf=true trên Windows: so manifest.json sau khi bỏ CR (blob trong repo là LF)
    const read = async (d, file) => { const buf = await fs.readFile(path.join(d, file)); return file.endsWith('.json') ? Buffer.from(buf.toString('utf8').replaceAll(String.fromCharCode(13), '')) : buf; };
    for (const file of ['manifest.json', 'full.png', 'full-mask.png', 'lite.png', 'lite-mask.png']) assert.deepEqual(await read(dir, file), await read(DIR, file), file);
    const owned = structuredClone(manifest); owned.provenance.status = 'test fixture: owner record';
    await fs.writeFile(path.join(dir, 'manifest.json'), JSON.stringify(owned));
    await repackFacades({ sourceDir: dir });
    assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir, 'manifest.json'))).provenance, owned.provenance);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('external gutters fail clearly at the requested dimensions; larger layout extends edges exactly', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'a16a-gutter-'));
  try {
    for (const gutter of [2, 4]) await assert.rejects(repackFacades({ outDir: dir, gutter }), /capacity 21/);
    assert.deepEqual(await fs.readdir(dir), []);
    const { manifest: roomy } = await repackFacades({ outDir: dir, gutter: 4, fullHeight: 1536 });
    for (const key of ['full', 'lite']) {
      const t = roomy.tiers[key], buffers = await Promise.all([t.rgb, t.mask].map(n => sharp(path.join(dir, n)).ensureAlpha().raw().toBuffer()));
      for (const name of manifest.cells) {
        const r = t.rects[name], pad = t.gutter;
        assert.equal(tileHash(buffers, t.width, r), OLD_PIXELS[key][name]);
        for (const data of buffers) for (let y = -pad; y < r.h + pad; y++) for (let x = -pad; x < r.w + pad; x++) {
          if (x >= 0 && y >= 0 && x < r.w && y < r.h) continue;
          const p = ((r.y + y) * t.width + r.x + x) * 4;
          const q = ((r.y + Math.max(0, Math.min(r.h - 1, y))) * t.width + r.x + Math.max(0, Math.min(r.w - 1, x))) * 4;
          assert.ok(data.subarray(p, p + 4).equals(data.subarray(q, q + 4)), `${key}/${name} gutter`);
        }
      }
    }
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB', { todo: 'A16a2: cần js/citygen.js (ngoài allowlist A16a); xem phaseD/jobs/A16a-FOLLOWUP.md' }, async t => {
  // Exercise the real texture constructors without a WebGL context. Do not
  // substitute the proposed formats for what citygen actually uploads.
  const src = await fs.readFile(new URL('../js/citygen.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function atlasTexture('), src.indexOf('function startAtlas('));
  const { atlasTexture, glassTexture } = new Function('THREE', 'glassMembership', 'LITE_FAB', body + '\nreturn { atlasTexture, glassTexture };')(THREE, glassMembership, false);
  for (const size of [1024, 2048]) {
    const height = size / 8 * 14, data = new Uint8Array(size * height * 4);
    const textures = [atlasTexture(data, size, height, false), glassTexture(data, size, height, false)];
    let total = 0;
    for (const tex of textures) {
      assert.equal(tex.type, THREE.UnsignedByteType);
      const bpp = tex.format === THREE.RGBAFormat ? 4 : tex.format === THREE.RedFormat ? 1 : NaN;
      total += tex.image.width * tex.image.height * bpp * (tex.generateMipmaps ? 4 / 3 : 1);
      tex.dispose();
    }
    const before = size * height * 5 * 4 / 3 / 2 ** 20, after = total / 2 ** 20;
    t.diagnostic(`TIER ${size === 1024 ? '0-1' : '2-3'} WebGL2: before ${before.toFixed(3)} MiB; after ${after.toFixed(3)} MiB; RGB565 API ${THREE.RGBFormat !== undefined && THREE.UnsignedShort565Type !== undefined}`);
    if (size === 2048) assert.ok(after <= 22, `A16a NO-GO: actual RGBA8 + full-size R8 = ${after.toFixed(3)} MiB > 22 MiB. Runtime integration is outside the allowed files; three r160 lacks RGB565.`);
  }
});
