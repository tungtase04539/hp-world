import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from '../lib/three.module.js';
import { patchGrassEdges } from '../js/landuse.js';

const sha = s => createHash('sha256').update(s).digest('hex');
function compile(path) {
  const material = new THREE.MeshLambertMaterial();
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  const textures = Object.values(material).filter(v => v?.isTexture);
  patchGrassEdges(material, path); material.onBeforeCompile(shader);
  return { material, shader, textures };
}

test('E8: slab cỏ giữ nguyên byte shader và khóa chương trình của A15F', () => {
  const { material, shader } = compile(false);
  assert.equal(sha(shader.vertexShader), '18e17759e57d20476fdfe6352e5ca0f6eff1430a6383ac6d5e9595a494ec4fa4');
  assert.equal(sha(shader.fragmentShader), '47baf3096ec1ea825f93bf3743c6503e5a03532cc97e1fe719c08212bd23d44c');
  assert.equal(sha(material.customProgramCacheKey()), '387ae29b15e8807a7b186adcac40227e29aafb2bd92d3e8330d47f6f3304da47');
});

test('E8: bó đá sáng riêng trên path, chỉ một mix trong 18 cm + AA', () => {
  const { material, shader, textures } = compile(true);
  const fragment = shader.fragmentShader.split('#include <color_fragment>')[1].split('#include <alphamap_fragment>')[0];
  const stone = fragment.match(/vec3 grassKerbStone = vec3\(([\d., ]+)\);/);
  assert.ok(stone, 'path phải có màu grassKerbStone riêng, không dùng đá tối của slab cỏ');
  const rgb = stone[1].split(',').map(Number);
  assert.ok(rgb.every(c => Number.isFinite(c) && c > .305 && c <= .45));
  assert.ok(Math.max(...rgb) - Math.min(...rgb) < .1, 'đá sáng trung tính, không ngả xanh cỏ');
  assert.deepEqual(fragment.match(/diffuseColor\.rgb\s*=[^;]+;/g), ['diffuseColor.rgb = mix(diffuseColor.rgb, grassKerbStone, grassKerb);']);
  assert.match(fragment, /grassAA = max\(fwidth\(grassD\), 0\.0001\)/);
  assert.match(fragment, /grassKerb = \(1\.0 - smoothstep\(0\.18 - grassAA, 0\.18 \+ grassAA, grassD\)\) \* vGrassTop/);
  assert.doesNotMatch(fragment, /grassTint|grassCover|0\.93|texture(?:2D|Lod)?\s*\(|discard/);
  assert.equal(material.transparent, false); assert.equal(material.depthWrite, true);
  assert.deepEqual(Object.values(material).filter(v => v?.isTexture), textures);
  assert.deepEqual(shader.uniforms, {}, 'không thêm texture/uniform');
  assert.match(material.customProgramCacheKey(), /-e8-edges-path$/);
  // Chạy đúng biểu thức shader đã trích ra, gồm mix/smoothstep, trên màu lát
  // khác nhau: ngoài vùng AA và trên mặt đứng phải giữ từng kênh nguyên vẹn.
  const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const expression = fragment.match(/float grassKerb = ([^;]+);/)[1];
  const coverage = new Function('grassD', 'grassAA', 'vGrassTop', 'smoothstep', `return ${expression}`);
  for (const aa of [.0001, .01, .1, .4]) {
    for (const d of [.18 + aa, .19 + aa, 1 + aa, 100]) {
      const k = coverage(d, aa, 1, smoothstep);
      assert.equal(k, 0, 'không nhuộm mặt lát ngoài bó + AA');
      for (const color of [[.03, .19, .7], [.32, .28, .22], [1, 1, 1]]) assert.deepEqual(color.map((c, i) => c * (1 - k) + rgb[i] * k), color);
    }
    assert.equal(coverage(0, aa, 0, smoothstep), 0, 'không nhuộm mặt đứng');
  }
});
