// Bồn hoa Phố Cảng — hình học và mọi nét canvas tự vẽ, đơn vị mét.
// Một InstancedMesh cho mỗi phần trên TOÀN BỘ bồn; không tải mô hình/ảnh ngoài.
import * as THREE from 'three';
import { TIER } from './device.js';

export const FLOWERBED_PARTS = Object.freeze(['kerb', 'soil', 'hedge', 'flowers', 'shrub', 'impostor']);
export const FLOWERBED_LOD = Object.freeze({ start: 48, end: 60 });
const TAU = Math.PI * 2;
const PALETTES = [['#b93246', '#ef6577'], ['#d85f86', '#ffb6c4'], ['#dca52e', '#ffe398']];
const fract = x => x - Math.floor(x);
const noise = (i, salt = 0) => fract(Math.sin(i * 127.1 + salt * 311.7) * 43758.5453);
const triangles = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

// Linear RGB response measured from visible near cards in each concentric
// cell, T1/T3 at 10:00 and 21:00. Same light/tone-map as the game, fixed 46 m
// view; fit albedo only, preserving the day texture in emissiveMap.
// See docs/ASSET1F_REPORT.md and the CPU strip calibration in evidence.
const CANOPY_RESPONSE = Object.freeze([
  [ // T0/T1: day, night
    [[0.346532, 0.915668, 0.596973], [0.362662, 0.528227, 0.310382], [0.393373, 0.390613, 0.752303]],
    [[0.696587, 3.027882, 2.268499], [0.684819, 1.52284, 1.001589], [0.701071, 0.929578, 2.460541]]
  ],
  [ // T2/T3: day, night
    [[0.567688, 0.644125, 0.696913], [0.59335, 0.538974, 0.476284], [0.594516, 0.486989, 0.880963]],
    [[1.28048, 2.111948, 3.261554], [1.388831, 1.677822, 2.185015], [1.335016, 1.317338, 3.906493]]
  ]
]);
export function deriveFlowerbedColour(rgba, tier, palette, night = 0) {
  if (rgba.length % 4 || !Number.isInteger(tier) || tier < 0 || tier > 3 || !Number.isFinite(night) || night < 0 || night > 1 || !Number.isInteger(palette) || palette < 0 || palette > 2) throw new Error('Invalid flowerbed colour sample');
  const sum = [0, 0, 0]; let n = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < .32 * 255) continue;
    for (let k = 0; k < 3; k++) {
      const c = rgba[i + k] / 255;
      sum[k] += c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    }
    n++;
  }
  return sum.map((v, k) => n ? v / n * (CANOPY_RESPONSE[tier < 2 ? 0 : 1][0][palette][k] * (1 - night) + CANOPY_RESPONSE[tier < 2 ? 0 : 1][1][palette][k] * night) : 0);
}

// Share the game's dusk factor without making the Node geometry fixtures
// load the GLB worker. The existing landmark materials use the same binding.
const BED_NIGHT = { value: 0 };
let bedNightSource;
if (typeof Worker !== 'undefined') import('./daynight.js').then(({ NIGHT_U }) => { bedNightSource = NIGHT_U; });

function leaf(c, x, y, size, angle, light = false) {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.fillStyle = light ? '#71904a' : '#37572e';
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-size * .6, -size * .4, -size * .4, -size, 0, -size);
  c.bezierCurveTo(size * .5, -size * .7, size * .45, -size * .2, 0, 0); c.fill();
  c.strokeStyle = light ? '#91a866' : '#627e40'; c.lineWidth = .6;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -size * .86); c.stroke(); c.restore();
}
function bloom(c, x, y, r, style, phase = 0) {
  const pal = PALETTES[style];
  for (let p = 0; p < 8; p++) {
    const a = p * TAU / 8 + phase;
    c.fillStyle = p % 3 ? pal[0] : pal[1];
    c.beginPath(); c.ellipse(x + Math.cos(a) * r * .48, y + Math.sin(a) * r * .48, r * .55, r * .30, a, 0, TAU); c.fill();
  }
  c.fillStyle = '#63392a'; c.beginPath(); c.arc(x, y, r * .26, 0, TAU); c.fill();
  c.fillStyle = '#efcc79'; c.beginPath(); c.arc(x - r * .08, y - r * .09, r * .10, 0, TAU); c.fill();
}
function canvasTexture(name, paint, canvasFactory) {
  const canvas = canvasFactory(); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Bồn hoa cần canvas 2D');
  paint(ctx);
  const t = new THREE.CanvasTexture(canvas); t.name = 'flowerbeds_' + name;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function flowerbedTextures(canvasFactory = () => document.createElement('canvas'), tier = TIER) {
  const leafScale = tier < 2 ? .6 : 1;
  const flowers = canvasTexture('flowers', c => {
    c.clearRect(0, 0, 256, 256);
    for (let style = 0; style < 3; style++) {
      c.save(); c.translate(style * 256 / 3, 0); c.beginPath(); c.rect(1, 1, 256 / 3 - 2, 254); c.clip();
      // Nửa trên: bụi hoa nhìn ngang; nửa dưới: tán nhìn từ trên (thẻ thứ ba).
      for (let i = 0; i < 23; i++) {
        const x = 12 + noise(i, 2) * 60, y = 22 + noise(i, 4) * 65;
        c.strokeStyle = '#4c7139'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(42 + noise(i, 1) * 6, 123); c.quadraticCurveTo(x, 85, x, y); c.stroke();
        leaf(c, x, y + 26, (12 + noise(i) * 6) * leafScale, i % 2 ? .9 : -.8, i % 3 === 0);
        leaf(c, x, y + 40, 14 * leafScale, i % 2 ? -1 : .9);
        // Thẻ là cụm rộng/thấp: bù tỷ lệ pixel để cánh hoa không bị kéo thành đĩa dẹt.
        c.save(); c.translate(x, y); c.scale(.32, 1);
        bloom(c, 0, 0, (5.5 + noise(i, 8) * 2.2) * (tier < 2 ? 1.2 : 1), style, i); c.restore();
      }
      for (let i = 0; i < 28; i++) {
        const a = i * 2.39996, r = Math.sqrt((i + .5) / 28);
        leaf(c, 43 + Math.cos(a) * r * 29, 194 + Math.sin(a) * r * 47, 13 * leafScale, a, i % 4 === 0);
      }
      for (let i = 0; i < 23; i++) {
        const a = i * 2.39996, r = Math.sqrt((i + .5) / 23);
        c.save(); c.translate(43 + Math.cos(a) * r * 26, 192 + Math.sin(a) * r * 43); c.scale(.66, 1);
        bloom(c, 0, 0, tier < 2 ? 5.8 : 4.5, style, i); c.restore();
      }
      c.restore();
    }
  }, canvasFactory);
  const stone = canvasTexture('stone', c => {
    c.fillStyle = '#aba99b'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = i % 2 ? 'rgba(69,66,56,.18)' : 'rgba(244,239,220,.28)';
      c.fillRect(noise(i, 1) * 256, noise(i, 2) * 256, 1 + noise(i, 3) * 2, 1.2);
    }
    c.fillStyle = '#77766a'; c.fillRect(0, 0, 2, 256);
    c.fillStyle = '#c5c0af'; c.fillRect(2, 0, 1, 256);
  }, canvasFactory);
  const soil = canvasTexture('soil', c => {
    c.fillStyle = '#6b5640'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1900; i++) {
      c.fillStyle = i % 3 ? '#66513a' : '#3d3628';
      c.beginPath(); c.ellipse(noise(i, 5) * 256, noise(i, 7) * 256, 1 + noise(i) * 2, 1, i, 0, TAU); c.fill();
    }
  }, canvasFactory);
  const foliage = canvasTexture('foliage', c => {
    c.fillStyle = '#3b522c'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1200; i++) leaf(c, noise(i, 3) * 272 - 8, noise(i, 8) * 272 - 8, 3 + noise(i) * 6, i, i % 4 === 0);
  }, canvasFactory);
  const top = canvasTexture('top', c => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#aaa899'; c.beginPath(); c.arc(128, 128, 126, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(128, 128, 116, 0, TAU); c.clip(); c.drawImage(foliage.image, 12, 12, 232, 232); c.restore();
    c.strokeStyle = '#586f39'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 111, 0, TAU); c.stroke();
    // Measure only texels that survive the near-card alpha test. The measured
    // per-tier response includes overlap, lit card faces and tone mapping;
    // transparent texels are not another layer of foliage on every card.
    const canopy = flowers.image.getContext('2d');
    for (const [style, radius] of [[0, 107], [1, 65], [2, 33]]) {
      const pixels = canopy.getImageData(Math.floor(style * 256 / 3), 128, 85, 128).data;
      const rgb = deriveFlowerbedColour(pixels, tier, style);
      c.fillStyle = '#' + new THREE.Color(...rgb).getHexString();
      c.beginPath(); c.arc(128, 128, radius, 0, TAU); c.fill();
      // Each light/dark pair averages to the cell mean in linear light. Keep
      // leaf/bloom variation when cards minify; verify clipping/quantisation by render.
      c.save(); c.beginPath(); c.arc(128, 128, radius, 0, TAU); c.clip();
      for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 8) {
        const sign = noise(x + y * 32, style + 20) < .5 ? -1 : 1;
        for (let k = 0; k < 2; k++) {
          const gain = 1 + (k ? -sign : sign) * .45;
          c.fillStyle = '#' + new THREE.Color(...rgb.map(v => v * gain)).getHexString();
          c.fillRect(x + 4 * k, y, 4, 4);
        }
      }
      c.restore();
    }
  }, canvasFactory);
  const planterTop = canvasTexture('planter_top', c => {
    c.fillStyle = '#aaa899'; c.beginPath(); c.arc(128, 128, 126, 0, TAU); c.fill();
    c.fillStyle = '#534332'; c.beginPath(); c.arc(128, 128, 116, 0, TAU); c.fill();
    c.fillStyle = '#40592e'; c.beginPath(); c.arc(128, 128, 64, 0, TAU); c.fill();
    for (let i = 0; i < 360; i++) {
      const a = i * 2.39996, r = Math.sqrt((i + .5) / 360) * 62;
      leaf(c, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 6, a, i % 3 === 0);
    }
  }, canvasFactory);
  // Mạch đá chạy quanh bó vỉa; hạt đất/lá giữ chi tiết nhỏ.
  for (const t of [stone, soil, foliage]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { flowers, stone, soil, foliage, top, planterTop };
}

// Tiết diện xoay rỗng: bốn dải bao thành, không đậy nắp lên mặt đất.
function ringGeometry(profile, segments, repeats = 8) {
  const p = [], uv = [], indices = [];
  for (let b = 0; b + 1 < profile.length; b++) {
    const start = p.length / 3;
    for (let i = 0; i <= segments; i++) for (let k = 0; k < 2; k++) {
      const [r, y] = profile[b + k], a = i * TAU / segments;
      p.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(i / segments * repeats, k);
    }
    for (let i = 0; i < segments; i++) { const a = start + i * 2; indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(indices); g.computeVertexNormals(); return g;
}
function flowerGeometry() {
  const p = [], uv = [], n = [], ix = [];
  const quad = (vertices, top) => {
    const j = p.length / 3; p.push(...vertices);
    uv.push(0, top ? 0 : .5, 1, top ? 0 : .5, 1, top ? .5 : 1, 0, top ? .5 : 1);
    for (let i = 0; i < 4; i++) n.push(0, 1, 0); // pháp tuyến tán lá khuếch tán, tránh vệt chữ thập đen
    ix.push(j, j + 1, j + 2, j, j + 2, j + 3);
  };
  quad([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], false);
  quad([0, 0, .5, 0, 0, -.5, 0, 1, -.5, 0, 1, .5], false);
  quad([-.45, .73, .45, .45, .73, .45, .45, .73, -.45, -.45, .73, -.45], true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}

function bedMaterial(map, { far = false, flowers = false, metric = false, emissive = 0, foliage = false, ground = false, nightGain } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, side: flowers ? THREE.DoubleSide : THREE.FrontSide, alphaTest: flowers || far ? .32 : 0,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: emissive });
  m.onBeforeCompile = sh => {
    sh.uniforms.uBedNight = BED_NIGHT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iBedCenter;\nattribute float iPalette;\nvarying float vBedDistance;\nvarying float vBedPalette;');
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBedDistance = distance(cameraPosition.xz, iBedCenter.xz); vBedPalette = iPalette;');
    if (flowers) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = (vMapUv.x + iPalette) / 3.0;\nvEmissiveMapUv.x = (vEmissiveMapUv.x + iPalette) / 3.0;');
    if (metric) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv *= vec2(length(instanceMatrix[0].xyz) * 1.31, .45);\nvEmissiveMapUv = vMapUv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBedDistance;\nvarying float vBedPalette;\nuniform float uBedNight;');
    if (foliage || flowers || ground) {
      // Lift foliage albedo at night; petals receive a neutral lift. Ground palette 1
      // is real soil, and planter proxies/stone receive no lift.
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float bedVegetation = ${flowers || foliage ? '1.0' : '1.0 - step(0.5, vBedPalette)'};
        vec3 bedLift = diffuseColor.g > diffuseColor.r ? vec3(0.0, 0.18, 0.0) : vec3(0.18);
        diffuseColor.rgb = min(vec3(1.0), diffuseColor.rgb + bedLift * uBedNight * bedVegetation);`);
    }
    if (far && nightGain) {
      sh.uniforms.uBedNightGain = { value: nightGain };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBedNightGain[3];');
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 bedUv = vec2(vMapUv.x * 2.0 - vBedPalette, vMapUv.y);
        float bedRadius = length((bedUv - 0.5) * 256.0);
        int bedCell = bedRadius < 33.0 ? 2 : bedRadius < 65.0 ? 1 : 0;
        if (vBedPalette < 0.5 && bedRadius < 107.0) diffuseColor.rgb *= mix(vec3(1.0), uBedNightGain[bedCell], uBedNight);
        else if (vBedPalette < 0.5 && bedRadius < 116.0) diffuseColor.g += 0.18 * uBedNight;`);
    }
    // Every card already stores the canopy's up normal. Keep that normal on
    // both faces; DoubleSide's default flip would turn half the canopy down.
    if (flowers) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;');
    // Hạt cố định trên màn hình, không clock/random mỗi khung: fade bù nhau, kể cả reduced-motion.
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      float bedFade = smoothstep(${FLOWERBED_LOD.start}.0, ${FLOWERBED_LOD.end}.0, vBedDistance);
      vec2 bedPixel = floor(gl_FragCoord.xy);
      float bedDither = fract(52.9829189 * fract(dot(bedPixel, vec2(0.06711056, 0.00583715))));
      if (${far ? 'bedDither >= bedFade' : 'bedDither < bedFade'}) discard;`);
  };
  m.customProgramCacheKey = () => 'flowerbeds-v3-' + Number(far) + '-' + Number(flowers) + '-' + Number(metric) + '-' + Number(foliage) + '-' + Number(ground);
  return m;
}

export function buildFlowerBeds({ beds = [], tier = TIER, canvasFactory, scene } = {}) {
  const hi = tier >= 2, seg = hi ? 48 : 24;
  const textures = flowerbedTextures(canvasFactory, tier);
  // Bồn cây và bồn hoa chia sẻ đá + đất; impostor dùng atlas hai ô riêng.
  const atlas = canvasFactory ? canvasFactory() : document.createElement('canvas'); atlas.width = atlas.height = 256;
  const ac = atlas.getContext('2d'); ac.drawImage(textures.top.image, 0, 0, 128, 256); ac.drawImage(textures.planterTop.image, 128, 0, 128, 256);
  const topAtlas = new THREE.CanvasTexture(atlas); topAtlas.colorSpace = THREE.SRGBColorSpace; topAtlas.name = 'flowerbeds_top_atlas';
  const ground = canvasFactory ? canvasFactory() : document.createElement('canvas'); ground.width = ground.height = 256;
  const gc = ground.getContext('2d'); gc.drawImage(textures.foliage.image, 0, 0, 128, 256); gc.drawImage(textures.soil.image, 128, 0, 128, 256);
  const groundAtlas = new THREE.CanvasTexture(ground); groundAtlas.colorSpace = THREE.SRGBColorSpace; groundAtlas.name = 'flowerbeds_ground_atlas';
  const geometries = {
    kerb: ringGeometry(hi ? [[1, 0], [1, .8], [.98, 1], [.92, 1], [.92, 0]] : [[1, 0], [1, .8], [.92, 1]], seg),
    soil: new THREE.CircleGeometry(.92, seg).rotateX(-Math.PI / 2),
    hedge: ringGeometry(hi ? [[.94, 0], [.94, .7], [.92, 1], [.84, 1], [.84, 0]] : [[.94, 0], [.94, .7], [.84, 1]], seg),
    flowers: flowerGeometry(),
    shrub: new THREE.SphereGeometry(1, hi ? 24 : 16, hi ? 8 : 6),
    impostor: new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
  };
  const nightGain = [0, 1, 2].map(style => new THREE.Vector3(...CANOPY_RESPONSE[hi ? 1 : 0][1][style].map((v, k) => v / CANOPY_RESPONSE[hi ? 1 : 0][0][style][k])));
  const materials = {
    kerb: bedMaterial(textures.stone, { metric: true, emissive: .025 }), soil: bedMaterial(groundAtlas, { emissive: .015, ground: true }), hedge: bedMaterial(textures.foliage, { metric: true, emissive: .015, foliage: true }),
    flowers: bedMaterial(textures.flowers, { flowers: true, emissive: .065 }),
    shrub: bedMaterial(textures.foliage, { emissive: .015 }), impostor: bedMaterial(topAtlas, { far: true, emissive: .065, nightGain }),
  };
  const farCompile = materials.impostor.onBeforeCompile;
  materials.impostor.onBeforeCompile = sh => {
    farCompile(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = (vMapUv.x + iPalette) * .5;\nvEmissiveMapUv.x = (vEmissiveMapUv.x + iPalette) * .5;');
  };
  const groundCompile = materials.soil.onBeforeCompile;
  materials.soil.onBeforeCompile = sh => {
    groundCompile(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = (vMapUv.x + iPalette) * .5;\nvEmissiveMapUv.x = (vEmissiveMapUv.x + iPalette) * .5;');
  };
  materials.soil.customProgramCacheKey = () => 'flowerbeds-ground-atlas-v1';
  const records = Object.fromEntries(FLOWERBED_PARTS.map(p => [p, []]));
  const group = new THREE.Group(); group.name = 'procedural_flowerbeds'; group.userData.dyn = true;
  const matrix = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3(), q = new THREE.Quaternion();
  const stats = { tier, beds: [], triangles: 0, partTypes: FLOWERBED_PARTS.length, meshes: 0, textureSize: 256, kerbHeight: .15 };
  const put = (part, i, x, y, z, sx, sy, sz, yaw = 0, palette = 0) => {
    matrix.compose(pos.set(x, y, z), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw), scale.set(sx, sy, sz));
    records[part].push({ bed: i, matrix: matrix.toArray(), palette });
  };
  beds.forEach((bed, i) => {
    const { x, z, y = 0, diam, yaw = 0, kind = 'flowers' } = bed, r = diam / 2;
    if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) && Number.isFinite(diam) && diam >= 2)) throw new Error('Kích thước/vị trí bồn không hợp lệ (đường kính tối thiểu 2 m)');
    const planter = kind === 'planter', counts = Object.fromEntries(FLOWERBED_PARTS.map(p => [p, records[p].length]));
    put('kerb', i, x, y, z, r, planter ? .38 : .15, r, yaw);
    put('soil', i, x, y + (planter ? .29 : .105), z, r, 1, r, yaw, planter ? 1 : 0);
    if (planter) put('shrub', i, x, y + .65, z, r * .50, .52, r * .50, yaw);
    else {
      put('hedge', i, x, y + .10, z, r, .26, r, yaw);
      const count = Math.min(hi ? 350 : 92, Math.max(8, Math.round(Math.PI * r * r * (hi ? 9 : 2.34))));
      const width = Math.min(hi ? 1.05 : 1.50, r * Math.sqrt(Math.PI / count) * 2.4);
      for (let j = 0; j < count; j++) {
        const rn = Math.sqrt((j + .5) / count), a = j * 2.39996323 + yaw, rr = rn * r * .77;
        put('flowers', i, x + Math.cos(a) * rr, y + .115, z + Math.sin(a) * rr, width, .43 + noise(j, 9) * .13, width,
          a + noise(j, 10) * .5, rn < .33 ? 2 : rn < .66 ? 1 : 0);
      }
    }
    put('impostor', i, x, y + (planter ? .46 : .24), z, r, 1, r, yaw, planter ? 1 : 0);
    let n = 0; const parts = {};
    for (const part of FLOWERBED_PARTS) { parts[part] = (records[part].length - counts[part]) * triangles(geometries[part]); n += parts[part]; }
    stats.beds.push({ x, y, z, diam, kind, triangles: n, area: Math.PI * r * r, trianglesPerM2: n / (Math.PI * r * r), parts }); stats.triangles += n;
  });
  const meshes = [];
  for (const part of FLOWERBED_PARTS) {
    const rows = records[part], g = geometries[part];
    if (!rows.length) { g.dispose(); materials[part].dispose(); continue; }
    g.setAttribute('iBedCenter', new THREE.InstancedBufferAttribute(new Float32Array(rows.length * 3), 3));
    g.setAttribute('iPalette', new THREE.InstancedBufferAttribute(new Float32Array(rows.length), 1));
    const mesh = new THREE.InstancedMesh(g, materials[part], rows.length); mesh.name = 'flowerbeds_' + part;
    mesh.userData.dyn = true; mesh.userData.noCull = true; mesh.userData.part = part;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    mesh.castShadow = hi && part === 'shrub';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); meshes.push(mesh);
  }
  let lastX = Infinity, lastZ = Infinity;
  const mask = new Int8Array(beds.length).fill(-1);
  function update(camera) {
    // onBeforeRender nhận cả camera QA/ảnh; không cần sửa vòng lặp main.js.
    BED_NIGHT.value = bedNightSource?.value || 0;
    const cp = camera.position;
    if (cp.x === lastX && cp.z === lastZ) return;
    lastX = cp.x; lastZ = cp.z; let changed = false;
    beds.forEach((b, i) => { const d = Math.hypot(cp.x - b.x, cp.z - b.z); const m = (d < FLOWERBED_LOD.end ? 1 : 0) | (d > FLOWERBED_LOD.start ? 2 : 0); if (mask[i] !== m) { mask[i] = m; changed = true; } });
    if (!changed) return;
    for (const mesh of meshes) {
      const part = mesh.userData.part, centers = mesh.geometry.attributes.iBedCenter, palettes = mesh.geometry.attributes.iPalette;
      let n = 0;
      for (const row of records[part]) {
        if (!(mask[row.bed] & (part === 'impostor' ? 2 : 1))) continue;
        const b = beds[row.bed]; mesh.instanceMatrix.array.set(row.matrix, n * 16);
        centers.setXYZ(n, b.x, b.y || 0, b.z); palettes.setX(n, row.palette); n++;
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; centers.needsUpdate = palettes.needsUpdate = true;
      mesh.visible = n > 0;
    }
  }
  // Scene callback chạy TRƯỚC khi three.js upload instance buffers, không trễ một khung.
  const beforeRender = scene?.onBeforeRender;
  const renderHook = function (renderer, renderedScene, camera, ...rest) {
    beforeRender?.call(this, renderer, renderedScene, camera, ...rest); update(camera);
  };
  update({ position: { x: beds[0]?.x || 0, z: beds[0]?.z || 0 } });
  stats.meshes = meshes.length; group.userData.flowerbedStats = stats;
  if (scene) { scene.add(group); scene.onBeforeRender = renderHook; }
  return { group, meshes, textures, stats, update, dispose() {
    if (scene?.onBeforeRender === renderHook) scene.onBeforeRender = beforeRender;
    group.removeFromParent(); for (const mesh of meshes) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
    for (const tex of [...Object.values(textures), topAtlas, groundAtlas]) tex.dispose();
  } };
}
