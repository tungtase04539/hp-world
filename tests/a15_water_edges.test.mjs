import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../lib/three.module.js';
import { WATER, waterSD, LAKE_POLY } from '../js/terrain.js';
import { grassEdgeAttributes, patchGrassEdges, prepareGrassEdges, makeGroundSystem } from '../js/landuse.js';

// Chạy mã nước thật với phụ thuộc trình duyệt truyền vào, không kéo
// assets/Worker qua daynight. Không cần npm hay lịch sử Git ngoài snapshot.
const waterSource = readFileSync(new URL('../js/water.js', import.meta.url), 'utf8');
const NIGHT_U = { value: 0 };
const canvas = () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
const water = new Function('THREE', 'WATER', 'waterSD', 'LAKE_POLY', 'NIGHT_U', 'TIER', 'document',
  waterSource.replace(/^import .*;\r?\n/gm, '').replace(/\bexport /g, '') + '\nreturn { makeWaterMaterial, makeCityLightTexture, WATER_NIGHT_GLSL, stabilizeWaterPlane };')(
    THREE, WATER, waterSD, LAKE_POLY, NIGHT_U, 1, { createElement: canvas });

test('A15 nước: chỉ thêm một mẫu, dùng chung NIGHT_U, bằng không ban ngày', () => {
  const { mat } = water.makeWaterMaterial(100, 100);
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  mat.onBeforeCompile(sh);
  assert.equal(sh.uniforms.uNight, NIGHT_U);
  const samples = [...sh.fragmentShader.matchAll(/texture(?:2D|Lod|Grad)?\s*\(\s*(\w+)/g)].map(m => m[1]);
  assert.deepEqual(samples.sort(), ['tCityLights', 'tShore']);
  assert.match(water.WATER_NIGHT_GLSL, /if\s*\(uNight > 0\.0\)/);
  assert.match(water.WATER_NIGHT_GLSL, /totalEmissiveRadiance\s*\+=.*uNight/);
  assert.match(water.WATER_NIGHT_GLSL, /reflect\(-hpView, normal\)/);
  assert.ok(sh.fragmentShader.indexOf('normal_fragment_maps') < sh.fragmentShader.indexOf('vec3 hpRay'));
  assert.equal(mat.transparent, false);
  assert.equal(mat.roughness, 0.2);
  assert.doesNotMatch(water.WATER_NIGHT_GLSL, /sin\(|fract\(|time|texture.*normalMap/);
  NIGHT_U.value = 0.5; assert.equal(sh.uniforms.uNight.value, 0.5); NIGHT_U.value = 0;
});

test('A15 dải đèn: tất định, tuyến tính, tông ấm, lọc sẵn và không thêm mip/read', () => {
  const a = water.makeCityLightTexture(), b = water.makeCityLightTexture();
  assert.deepEqual(a.image.data, b.image.data);
  assert.equal(a.image.width * a.image.height * 4, 16384);
  assert.equal(a.colorSpace, THREE.NoColorSpace);
  assert.equal(a.wrapS, THREE.RepeatWrapping); assert.equal(a.magFilter, THREE.LinearFilter);
  assert.equal(a.generateMipmaps, false);
  const px = a.image.data, stride = a.image.width * 4;
  let warm = 0, cool = 0;
  for (let x = 0; x < a.image.width; x++) {
    if (px[x * 4] > px[x * 4 + 2]) warm++; else if (px[x * 4] < px[x * 4 + 2]) cool++;
    for (let y = 1; y < a.image.height; y++) assert.ok(px[y * stride + x * 4] <= px[(y - 1) * stride + x * 4]);
    assert.equal(px[(a.image.height - 1) * stride + x * 4], 0);
  }
  assert.ok(warm > cool && cool > 0, `warm ${warm}, cool ${cool}`);
});

function slab(points, y = 2) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: .12, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
const segDist = ([x, z], e) => {
  const dx = e[2] - e[0], dz = e[3] - e[1];
  const t = Math.max(0, Math.min(1, ((x - e[0]) * dx + (z - e[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - e[0] - t * dx, z - e[1] - t * dz);
};
function area(g) {
  const p = g.attributes.position, n = g.attributes.normal; let a = 0;
  for (let t = 0; t < p.count; t += 3) if (n.getY(t) > .9) a += Math.abs((p.getX(t + 1) - p.getX(t)) * (p.getZ(t + 2) - p.getZ(t)) - (p.getZ(t + 1) - p.getZ(t)) * (p.getX(t + 2) - p.getX(t))) / 2;
  return a;
}
for (const [name, poly] of [
  ['rectangle', [[0, 0], [12, 0], [12, 10], [0, 10]]],
  ['concave', [[0, 0], [15, 0], [15, 5], [5, 5], [5, 15], [0, 15]]],
  ['reverse winding', [[0, 10], [12, 10], [12, 0], [0, 0]]],
  ['oblique', [[-11, 4], [8, -3], [17, 12], [-5, 18]]],
]) test(`A15 SDF ${name}: khoảng cách đúng, giữ diện tích và cao độ`, () => {
  const original = slab(poly), built = grassEdgeAttributes(THREE, [original]), g = built.geometries[0];
  assert.equal(built.geometries.length, 1); assert.ok(built.segments.length >= poly.length);
  assert.ok(Math.abs(area(original) - area(g)) < 1e-4);
  for (let k = 0; k < 3; k++) assert.equal(g.attributes['aGrassEdge' + k].count, g.attributes.position.count);
  assert.ok([...g.attributes.position.array].every(Number.isFinite));
  assert.ok(g.boundingBox.min.y > 1.999 && g.boundingBox.max.y < 2.121);
  const p = g.attributes.position, n = g.attributes.normal;
  let near = 0;
  for (let t = 0; t < p.count; t += 3) if (n.getY(t) > .9) {
    for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10 - a; b++) {
      const weights = [a / 10, b / 10, 1 - (a + b) / 10];
      const q = [0, 0]; weights.forEach((w, j) => { q[0] += w * p.getX(t + j); q[1] += w * p.getZ(t + j); });
      const expected = Math.min(...built.segments.map(e => segDist(q, e)));
      const actual = Math.min(...[0, 1, 2].map(k => segDist(q, Array.from(g.attributes['aGrassEdge' + k].array.slice(t * 4, t * 4 + 4)))));
      if (expected < .95) { near++; assert.ok(Math.abs(actual - expected) < .035, `${q}: ${actual} != ${expected}`); }
      else assert.ok(actual >= .93);
    }
  }
  assert.ok(near > 20);
});

test('A15 lối đi gộp: không có viền giả ở chỗ quad chồng 2 cm', () => {
  const quad = (x0, x1) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, 2.15, 0, x1, 2.15, 4, x1, 2.15, 0, x0, 2.15, 0, x0, 2.15, 4, x1, 2.15, 4], 3)); g.computeVertexNormals(); return g;
  };
  const built = grassEdgeAttributes(THREE, [quad(0, 2.02), quad(2, 4.02), quad(4, 6.02)], .75, true);
  assert.equal(built.geometries.length, 3, 'same mesh/draw-call count');
  assert.equal(built.segments.length, 4);
  assert.ok(Math.min(...built.segments.map(e => segDist([2, 2], e))) > 1.9);
});

test('A15F SDF không bị cắt tại bán kính tìm kiếm; giữ ba thuộc tính và số đỉnh', () => {
  // Cap có tam giác nằm hoàn toàn ngoài dải 0,75 + 0,25 m. Khi nhìn xa,
  // fwidth còn phủ các tam giác này: sentinel sẽ tạo đường nối theo tam giác.
  const pos = [];
  for (let x = 0; x < 20; x += 2) for (let z = 0; z < 8; z += 2) {
    pos.push(x, 2.15, z, x + 2, 2.15, z + 2, x + 2, 2.15, z,
      x, 2.15, z, x, 2.15, z + 2, x + 2, 2.15, z + 2);
  }
  const source = new THREE.BufferGeometry();
  source.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); source.computeVertexNormals();
  const built = grassEdgeAttributes(THREE, [source], .75, true), g = built.geometries[0], p = g.attributes.position;
  assert.equal(built.geometries.length, 1, 'không thêm mesh/draw');
  assert.equal(built.segments.length, 4);
  assert.deepEqual(g.attributes.position.array, source.attributes.position.array, 'không chia thêm tam giác');
  assert.deepEqual(Object.keys(g.attributes).sort(), ['position', 'normal', 'aGrassEdge0', 'aGrassEdge1', 'aGrassEdge2'].sort());
  for (let t = 0; t < p.count; t += 3) {
    const edges = [0, 1, 2].map(k => {
      const a = g.attributes['aGrassEdge' + k];
      assert.equal(a.itemSize, 4); assert.equal(a.count, p.count);
      const e = Array.from(a.array.slice(t * 4, t * 4 + 4));
      for (let j = 1; j < 3; j++) assert.deepEqual(Array.from(a.array.slice((t + j) * 4, (t + j + 1) * 4)), e, 'đoạn không nội suy giữa đầu mút khác nhau');
      return e;
    });
    for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) {
      const weights = [a / 4, b / 4, 1 - (a + b) / 4], q = [0, 0];
      weights.forEach((w, j) => { q[0] += w * p.getX(t + j); q[1] += w * p.getZ(t + j); });
      const expected = Math.min(...built.segments.map(e => segDist(q, e)));
      const actual = Math.min(...edges.map(e => segDist(q, e)));
      assert.ok(Math.abs(actual - expected) < 1e-5, `${q}: ${actual} != ${expected}`);
    }
  }
});

test('A15F shader: lát chỉ nhận bó đá, fade mềm chỉ ở cỏ, AA theo SDF mỗi pixel', () => {
  for (const path of [true, false]) {
    const mat = new THREE.MeshLambertMaterial(), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    patchGrassEdges(mat, path); mat.onBeforeCompile(sh);
    const fragment = sh.fragmentShader.split('#include <color_fragment>')[1].split('#include <alphamap_fragment>')[0];
    assert.match(fragment, /grassD = sqrt\(min\(grassSegment2/);
    assert.match(fragment, /grassAA = max\(fwidth\(grassD\), 0\.0001\)/);
    assert.doesNotMatch(fragment, /texture(?:2D|Lod)?\s*\(|discard/);
    assert.equal(mat.transparent, false); assert.equal(mat.depthWrite, true);
    if (path) {
      assert.doesNotMatch(sh.fragmentShader, /grassTint|grassCover|0\.93|0\.2126/);
      // Chỉ một phép đổi màu: đá xám trong bó 18 cm + vùng AA. Không cho
      // một tên màu xanh mới hay band khử bão hoà né kiểm grassTint ở trên.
      assert.deepEqual(fragment.match(/diffuseColor\.rgb\s*=[^;]+;/g), ['diffuseColor.rgb = mix(diffuseColor.rgb, grassKerbStone, grassKerb);']);
      assert.match(fragment, /grassKerb = \(1\.0 - smoothstep\(0\.18 - grassAA, 0\.18 \+ grassAA, grassD\)\) \* vGrassTop/);
      assert.match(fragment, /grassKerbStone = vec3\(0\.620, 0\.600, 0\.550\)/);
    } else {
      assert.match(fragment, /grassCover = smoothstep\(0\.18 - grassAA, 0\.93 \+ grassAA, grassD\) \* vGrassTop/);
      assert.match(fragment, /diffuseColor\.rgb = mix\(grassStone, diffuseColor\.rgb, grassCover\)/);
    }
  }
});

test('A15 dựng trong scene: chung vật liệu, không thêm mesh/draw, gọi lại an toàn', () => {
  const scene = new THREE.Scene(), tex = new THREE.Texture(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(.25, .25);
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  for (let k = 0; k < 2; k++) scene.add(new THREE.Mesh(slab([[k * 30, 0], [k * 30 + 12, 0], [k * 30 + 12, 10], [k * 30, 10]]), mat));
  const unrelated = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshLambertMaterial()); scene.add(unrelated);
  const before = scene.children.length, stats = prepareGrassEdges(THREE, scene);
  assert.equal(stats.meshes, 2); assert.equal(stats.extraDrawCalls, 0); assert.equal(scene.children.length, before);
  assert.equal(scene.children[0].material, scene.children[1].material);
  assert.equal(mat.transparent, false); assert.equal(mat.depthWrite, true);
  assert.equal(prepareGrassEdges(THREE, scene).meshes, 0);
  assert.equal(unrelated.geometry.attributes.aGrassEdge0, undefined);
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  mat.onBeforeCompile(sh);
  assert.match(sh.vertexShader, /attribute vec4 aGrassEdge0/);
  assert.match(sh.fragmentShader, /0\.93 \+ grassAA/);
  assert.doesNotMatch(sh.fragmentShader, /texture(?:2D|Lod)?\s*\(|discard/);
});

for (const lite of [false, true]) test(`A15 hook tự động trên nền, lite=${lite}`, () => {
  const system = makeGroundSystem(THREE, { lite, release: false });
  const m = system.material(), scene = new THREE.Scene();
  m.onBeforeRender(null, scene); m.onBeforeRender(null, scene);
  assert.equal(system.stats.grassEdges.extraDrawCalls, 0);
  assert.equal(scene.children.length, 0);
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  m.onBeforeCompile(sh, { capabilities: { isWebGL2: true } });
  assert.equal(sh.uniforms.tLuMap, system.uniforms.tLuMap);
  const path = new THREE.MeshLambertMaterial(); patchGrassEdges(path, true);
  path.onBeforeCompile(sh); assert.match(sh.fragmentShader, /grassKerb/);
});

for (const [w, d, cx, cz] of [[54900, 31600, 20550, 9000], [214900, 191600, 20550, 9000], [20000, 20000, 10000, 0]]) {
  test(`A15 plane ${w}: chia có giới hạn, giữ vị trí/UV và không thêm draw`, () => {
    const g = new THREE.PlaneGeometry(w, d), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 54900 / 2) / 54900, (p.getY(i) + 31600 / 2) / 31600);
    assert.equal(water.stabilizeWaterPlane(g, cx, cz), true);
    assert.ok(g.index.count / 3 <= 72); assert.equal(g.groups.length, 0);
    const q = g.attributes.position, t = g.attributes.uv;
    for (let i = 0; i < q.count; i++) {
      assert.equal(q.getZ(i), 0);
      assert.ok(Math.abs(t.getX(i) - (q.getX(i) + 54900 / 2) / 54900) < 1e-6);
      assert.ok(Math.abs(t.getY(i) - (q.getY(i) + 31600 / 2) / 31600) < 1e-6);
    }
    let area2 = 0;
    for (let k = 0; k < g.index.count; k += 3) {
      const [a, b, c] = [0, 1, 2].map(j => g.index.getX(k + j));
      const cross = (q.getX(b) - q.getX(a)) * (q.getY(c) - q.getY(a)) - (q.getY(b) - q.getY(a)) * (q.getX(c) - q.getX(a));
      assert.ok(cross > 0, 'không tam giác suy biến hoặc đảo mặt'); area2 += cross;
    }
    assert.ok(Math.abs(area2 / 2 - w * d) < 1);
    assert.equal(water.stabilizeWaterPlane(g, cx, cz), false);
  });
}
test('A15 thay geometry sau frame, không trộn VAO cũ với attribute mới', async () => {
  const { mat } = water.makeWaterMaterial(54900, 31600), old = new THREE.PlaneGeometry(54900, 31600);
  const o = new THREE.Mesh(old, mat); o.position.set(20550, 0, 9000);
  mat.onBeforeRender(null, null, null, old, o); mat.onBeforeRender(null, null, null, old, o);
  assert.equal(o.geometry, old);
  await Promise.resolve();
  assert.notEqual(o.geometry, old); assert.equal(o.geometry.userData.a15Stable, true);
  assert.equal(old.index.count, 6, 'không sửa buffer đang vẽ');
});
