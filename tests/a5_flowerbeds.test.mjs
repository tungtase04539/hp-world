import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { brandHits } from '../tools/ci_brand_grep.mjs';
// Cùng three.js cục bộ như game; chạy lệnh test độc lập không cần npm/browser.
await import('./net/register.mjs');
const { buildFlowerBeds, FLOWERBED_PARTS, FLOWERBED_LOD } = await import('../js/flowerbeds.js');
const THREE = await import('three');

const tri = mesh => (mesh.geometry.index?.count || mesh.geometry.attributes.position.count) / 3;
const footprints = [3.4, 4.3, 5.2, 7, 10, 14].map((diam, i) => ({ x: i * 120, y: 2.02, z: 0, diam }));
footprints.push({ x: 720, y: 2.05, z: 0, diam: 4, kind: 'planter' });

for (const tier of [0, 1, 2, 3]) test(`TIER ${tier}: footprint thật, ngân sách tam giác và batch toàn vườn`, () => {
  const kit = buildFlowerBeds({ beds: footprints, tier });
  assert.ok(kit.meshes.length <= FLOWERBED_PARTS.length);
  assert.equal(new Set(kit.meshes.map(m => m.userData.part)).size, kit.meshes.length);
  assert.ok(kit.meshes.every(m => m.isInstancedMesh && !Array.isArray(m.material)));
  for (const [i, bed] of kit.stats.beds.entries()) {
    assert.ok(bed.triangles <= (tier < 2 ? 800 : 3000), JSON.stringify(bed));
    assert.ok(bed.trianglesPerM2 <= 400, JSON.stringify(bed));
    assert.equal(bed.diam, footprints[i].diam);
    kit.update({ position: { x: bed.x, z: bed.z } });
    const count = kit.meshes.filter(m => m.userData.part !== 'impostor').reduce((s, m) => s + m.count * tri(m), 0);
    assert.equal(count, bed.triangles - bed.parts.impostor, 'đếm trực tiếp từ mesh đang vẽ');
    const kerb = kit.meshes.find(m => m.userData.part === 'kerb');
    const box = new THREE.Box3().setFromBufferAttribute(kerb.geometry.attributes.position);
    const matrix = new THREE.Matrix4(); kerb.getMatrixAt(0, matrix); box.applyMatrix4(matrix);
    assert.ok(Math.abs(box.max.y - box.min.y - (bed.kind === 'planter' ? .38 : .15)) < 1e-5);
    assert.ok(Math.abs(box.max.x - box.min.x - bed.diam) < 1e-5);
  }
  for (const texture of Object.values(kit.textures)) {
    assert.equal(texture.image.width, 256); assert.equal(texture.image.height, 256);
    assert.equal(texture.colorSpace, THREE.SRGBColorSpace);
  }
  for (const mesh of kit.meshes) { assert.equal(mesh.material.map.image.width, 256); assert.equal(mesh.material.map.image.height, 256); }
  const flowers = kit.meshes.find(m => m.userData.part === 'flowers');
  assert.ok(flowers.material.alphaTest > 0 && !flowers.material.transparent);
  assert.equal(tri(flowers), 6, 'hai thẻ chéo + một thẻ tán nằm ngang');
  kit.dispose();
});

test('LOD 48–60 m chồng vùng chuyển, không mất bồn; trở về gần khôi phục đúng instance', () => {
  const kit = buildFlowerBeds({ beds: [{ x: 0, z: 0, diam: 14 }], tier: 3 });
  const near = () => kit.meshes.filter(m => m.userData.part !== 'impostor').reduce((n, m) => n + m.count, 0);
  const far = kit.meshes.find(m => m.userData.part === 'impostor');
  kit.update({ position: { x: 0, z: 0 } }); const count = near();
  assert.ok(count > 0); assert.equal(far.count, 0);
  kit.update({ position: { x: (FLOWERBED_LOD.start + FLOWERBED_LOD.end) / 2, z: 0 } });
  assert.equal(near(), count); assert.equal(far.count, 1);
  kit.update({ position: { x: 61, z: 0 } }); assert.equal(near(), 0); assert.equal(far.count, 1);
  kit.update({ position: { x: 0, z: 0 } }); assert.equal(near(), count); assert.equal(far.count, 0);
  for (const mesh of kit.meshes) assert.ok([...mesh.instanceMatrix.array].every(Number.isFinite));
  kit.dispose();
});

for (const tier of [0, 1]) test(`ASSET1 TIER ${tier}: dense low foliage covers large beds within the original budget`, () => {
  const kit = buildFlowerBeds({beds: footprints, tier});
  const flowers = kit.meshes.find(m => m.userData.part === 'flowers'), matrix = new THREE.Matrix4();
  for (const bed of kit.stats.beds.filter(b => b.kind === 'flowers')) {
    const count = bed.parts.flowers / 6;
    if (bed.diam >= 7) assert.ok(count >= 90 && count <= 120, `${bed.diam} m: ${count} clusters`);
    else assert.ok(count >= 8 && count < 90, `${bed.diam} m: scaled density`);
    assert.ok(bed.triangles <= 800);
    kit.update({position: {x: bed.x, z: bed.z}}); flowers.getMatrixAt(0, matrix);
    const scale = new THREE.Vector3().setFromMatrixScale(matrix); assert.ok(scale.x <= 1.50001);
  }
  assert.equal(kit.meshes.find(m => m.userData.part === 'soil').material.map.name, 'flowerbeds_ground_atlas');
  kit.dispose();
});

test('nối hook scene trước upload GPU, giữ hook cũ và nhả tài nguyên khi dispose', () => {
  const scene = new THREE.Scene(); let calls = 0; const hook = () => calls++; scene.onBeforeRender = hook;
  const kit = buildFlowerBeds({ scene, beds: [{ x: 0, z: 0, diam: 7 }], tier: 0 });
  scene.onBeforeRender(null, scene, { position: { x: 100, z: 0 } });
  assert.equal(calls, 1); assert.equal(kit.meshes.find(m => m.userData.part === 'flowers').count, 0);
  kit.dispose(); assert.equal(scene.onBeforeRender, hook); assert.equal(scene.children.length, 0);
});

test('không còn URL hay hằng asset hoa cũ trong toàn bộ mã runtime', () => {
  const root = new URL('../js/', import.meta.url), banned = ['flowerbed', 'a'].join('_');
  for (const file of fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js'))) {
    assert.ok(!fs.readFileSync(new URL(file, root), 'utf8').includes(banned), file);
  }
});

test('grep dùng ranh giới Unicode, dấu tổ hợp, snake_case và cho phép tên loại chung', () => {
  for (const s of ['vpbank_dbp', 'DoJi', 'Liên Á', 'Liên Á'.normalize('NFD'), 'trankien_hvt', 'ĐIỆN MÁY XANH', 'scots_english', 'solis_hotel']) assert.ok(brandHits(s).length, s);
  for (const s of ['NGÂN HÀNG', 'VIỄN THÔNG', 'TRANG SỨC', 'ĐIỆN MÁY', 'PIZZA', 'xVPBANKy', 'àDoJiế', '𐐀VPBANK', 'SAMSUNGx']) assert.equal(brandHits(s).length, 0, s);
});

test('CLI quét đệ quy, chỉ miễn đúng denylist/generated và nguyên văn một dòng A6', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'a5-grep-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'js/deep'), { recursive: true });
  const baseline = JSON.parse(fs.readFileSync(new URL('../tools/data/brand_grep_baseline.json', import.meta.url), 'utf8'));
  const line = baseline.hits[0]?.text || '';
  fs.writeFileSync(path.join(root, 'js/world.js'), line + '\n');
  fs.writeFileSync(path.join(root, 'js/brands.js'), '// SAMSUNG\n');
  fs.writeFileSync(path.join(root, 'js/shopsigns.js'), '// SAMSUNG\n');
  fs.writeFileSync(path.join(root, 'js/deep/place.js'), '// NGÂN HÀNG, VIỄN THÔNG\n');
  const run = () => spawnSync(process.execPath, [fileURLToPath(new URL('../tools/ci_brand_grep.mjs', import.meta.url)), '--root', root], { encoding: 'utf8' });
  let r = run(); assert.equal(r.status, 0, r.stderr); if (line) assert.match(r.stdout, /chờ A6/);
  fs.appendFileSync(path.join(root, 'js/deep/place.js'), '// SAMSUNG\n');
  r = run(); assert.equal(r.status, 1); assert.match(r.stderr, /js\/deep\/place.js:2:/);
  if (line) {
    fs.writeFileSync(path.join(root, 'js/world.js'), line + ' // altered\n');
    r = run(); assert.equal(r.status, 1); assert.match(r.stderr, /baseline không còn khớp/);
  }
});

test('đổi tên vẫn giữ nhận diện công sở/ngân hàng và giàn giáo của bộ gom ô', async () => {
  const { nameKind } = await import('../js/cellsink.js');
  for (const name of ['bank_minhkhai', 'bank_dbp', 'bank_ndc', 'bank_hoangdieu', 'bank_dbp_civic', 'bank_bachdang', 'tb_hospital', 'tb_hospital_thap']) assert.equal(nameKind(name), 'civic', name);
  assert.equal(nameKind('w5_construction_scaffold'), 'propn');
  const { heroProgOfName } = await import('../js/herokit.js');
  for (const name of ['tb_hospital', 'tb_hospital_thap', 'congty_taichinh_hd_villa', 'tb_congty_taichinh_ntp', 'cb_congty_taichinh_dbp', 'dl_congty_taichinh_villa', 'electronics_lkt', 'thuongmai_venho']) assert.equal(heroProgOfName(name), 0, name);
});

test('biệt danh giống tên người trùng tên cửa hàng vẫn hợp lệ (brands.js không chặn tên thường)', async () => {
  const { checkNickname } = await import('../js/shared/textfilter.js');
  const { isBrand } = await import('../js/brands.js');
  for (const name of ['Hoàng Huy', 'Trần Kiên', 'Duy Hào', 'Cảnh Loan', 'Dung Hưng', 'Thiên Lộc', 'Hoàng Huy 2k', 'Oto Xanh']) {
    assert.equal(isBrand(name), false, `isBrand(${name})`);
    assert.equal(checkNickname(name).ok, true, `checkNickname(${name})`);
  }
  for (const name of ['DUNG HƯNG', 'HOÀNG HUY', 'CẢNH LOAN']) {
    assert.ok(brandHits(`// ${name} từng là nhóm`).length > 0, `grep CI vẫn bắt ${name}`);
  }
});
