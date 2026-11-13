import * as THREE from 'three';
import { gfx2On, applyWater2 } from './gfx/water/water2.js';
import { WATER, WATER_MP, WATER_LAKE_IDX, waterSD, LAKE_POLY } from './terrain.js';
import { NIGHT_U } from './daynight.js';
import { TIER } from './device.js';

// ============ MẶT NƯỚC (Đợt 3 WP5) — vật liệu + bản đồ bờ/hồ ============
// Một plane khổng lồ duy nhất (world.js) dùng vật liệu này. MỘT NGUỒN MÀU: chính file này (daynight KHÔNG ghi đè màu
// mỗi khung — trời/IBL tự tối về đêm).
// - MeshStandardMaterial ĐỤC (phù sa): phản chiếu bầu trời bằng IBL PMREM nướng từ vòm trời (daynight.js), Fresnel/GGX
//   vật lý: nhìn thẳng xuống (vệ tinh) chỉ ~2-4% phản xạ → thấy MÀU NƯỚC; nhìn xiên ở tầm mắt → phản chiếu chân trời
//   sáng + vệt nắng lấp lánh qua normal map lăn tăn. Không trong suốt (opacity 0.82 cũ làm lộ lòng sông — kiểm toán §3 #38).
// - BẢN ĐỒ BỜ/HỒ (DataTexture 512², ô 8 m, phủ ±2048 m): R = khoảng cách CÓ DẤU tới bờ polygon nước OSM (128 = mép bờ,
//   +3,175/m vào lòng nước, kẹp ±40 m = tầm chính xác của waterSD); G = 1 trong HỒ (nước tĩnh). Shader trộn:
//     sông (mặc định): xám ô liu phù sa — ảnh vệ tinh thật sông Cấm ≈ sRGB(93,103,92);
//     hồ: sẫm hơn, ít phù sa → phản chiếu trời chiếm phần lớn (ảnh vệ tinh hồ ≈ (29,53,79) xanh sẫm);
//     dải ven bờ 1-16 m: nâu bùn nhạt + nhám hơn; viền rác/bọt rất mảnh sát kè.
//   Ngoài bản đồ / sông vẽ bằng polyline (> 1,95 km, waterSD = "đất" +40) → R = 0 → KHÔNG tô bờ (giữ màu sông).
//   Giá dựng: lọc thô 32 m (16k lần waterSD) rồi chỉ tính mịn các khối 32 m sát bờ — đo trong KNOWLEDGE §10 (WP5).

// W3-F (AUDIT3 FP-6 "per-water tint"): sông Tam Bạc/Cấm ĐỤC NÂU-Ô LIU — ảnh pano tầm mắt (203 h270 (80,76,62), 221 h180
// (122,114,90), 290 h180 (96,100,79)); cũ 0x5c625a xám-xanh + nhẵn 0,12 → nhìn ngang thành mặt gương trời xám-trắng.
// Hồ giữ xanh-xám sẫm. Nhám 0,12 → 0,2 (phản chiếu trời mờ hơn, vẫn có vệt nắng).
export const WATER_COL = { river: 0x5b5a46, lake: 0x34443f, shore: 0x6c6449 };
const SHORE_HALF = 2048, SHORE_N = 512, SHORE_STEP = (2 * SHORE_HALF) / SHORE_N;   // 8 m
const ENC = 127 / 40;          // đơn vị mã / mét

// A15: dải chân trời đèn cảng, cùng sodium của daynight (ffd59a) và trắng dịu
// của night_parks (bddfed). Đây là IBL xấp xỉ, không phải ảnh gương công trình.
// Nướng/blur một lần trên CPU; một lần đọc thêm, dùng lại normal của PBR.
export function makeCityLightTexture() {
  const W = 256, H = 16, raw = new Float32Array(W * 3);
  const warm = new THREE.Color(0xffd59a), cool = new THREE.Color(0xbddfed);
  let seed = 151;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let k = 0; k < 38; k++) {
    const centre = rnd() * W, width = 0.7 + rnd() * 2.0;
    const energy = 0.18 + rnd() * 0.65, col = k % 6 === 0 ? cool : warm;
    for (let x = 0; x < W; x++) {
      const dx = Math.min(Math.abs(x - centre), W - Math.abs(x - centre));
      const a = Math.exp(-dx * dx / (2 * width * width)) * energy;
      raw[x * 3] += col.r * a; raw[x * 3 + 1] += col.g * a; raw[x * 3 + 2] += col.b * a;
    }
  }
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Lọc ngang 1-2-3-2-1, quấn liền azimuth; đuôi phản xạ tắt êm.
    const band = Math.pow(1 - y / (H - 1), 1.7);
    for (let c = 0; c < 3; c++) {
      let v = 0;
      for (let j = -2; j <= 2; j++) v += raw[((x + j + W) % W) * 3 + c] * (3 - Math.abs(j)) / 9;
      data[(y * W + x) * 4 + c] = Math.round(Math.min(1, v) * band * 255);
    }
    data[(y * W + x) * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
  return tex;
}

export const WATER_NIGHT_GLSL = /* glsl */`
  // Uniform branch: exact zero by day, including no extra texture read.
  if (uNight > 0.0) {
    vec3 hpView = normalize(vViewPosition);
    vec3 hpRay = inverseTransformDirection(reflect(-hpView, normal), viewMatrix);
    float hpAzimuth = atan(hpRay.z, hpRay.x) * 0.15915494 + 0.5;
    float hpBand = abs(hpRay.y);
    vec3 hpCity = texture2D(tCityLights, vec2(hpAzimuth, hpBand)).rgb;
    // Normal đã lọc tạo vệt đứt/li ti; không hash theo khung, không clock mới.
    float hpFacing = clamp(dot(normal, hpView), 0.0, 1.0);
    float hpGrazing = 1.0 - hpFacing;
    float hpFresnel = 0.08 + 0.72 * hpGrazing * hpGrazing * hpGrazing;
    float hpRipple = 0.5 + 0.5 * smoothstep(0.90, 1.0, dot(normal, nonPerturbedNormal));
    float hpCityReach = 1.0 - smoothstep(1900.0, 3200.0, max(abs(vHpWXZ.x), abs(vHpWXZ.y)));
    totalEmissiveRadiance += hpCity * (uNight * uCityGain * hpFresnel * hpRipple * hpCityReach);
  }
`;

// Horizon có thể kéo plane lên >200 km. Hai tam giác xuyên near plane làm
// SwiftShader nội suy sai cả world position/fog (mặt nước thành một màu sương).
// Chia đúng mặt phẳng quanh nội đô: 72 tam giác, UV/màu/cao độ không đổi,
// không thêm mesh/draw. Không dùng thời gian khung CPU để chọn mức chia.
export function stabilizeWaterPlane(geometry, cx, cz) {
  if (geometry.userData.a15Stable || !(geometry.parameters?.width > 10000)) return false;
  const p = geometry.attributes.position, uv = geometry.attributes.uv;
  const w = geometry.parameters.width, d = geometry.parameters.height;
  const xs = [...new Set([-w / 2, ...[-2048, -1024, 0, 1024, 2048].map(x => x - cx), w / 2])].filter(x => x >= -w / 2 && x <= w / 2).sort((a, b) => a - b);
  const ys = [...new Set([-d / 2, ...[-2048, -1024, 0, 1024, 2048].map(z => cz - z), d / 2])].filter(y => y >= -d / 2 && y <= d / 2).sort((a, b) => b - a);
  // Affine UV từ CHÍNH plane hiện tại, kể cả bản mở rộng của horizon.
  const uScale = (uv.getX(1) - uv.getX(0)) / (p.getX(1) - p.getX(0));
  const row = (geometry.parameters.widthSegments || 1) + 1;
  const vScale = (uv.getY(row) - uv.getY(0)) / (p.getY(row) - p.getY(0));
  const u0 = uv.getX(0) - p.getX(0) * uScale, v0 = uv.getY(0) - p.getY(0) * vScale;
  const pos = [], normals = [], tex = [], index = [];
  for (const y of ys) for (const x of xs) { pos.push(x, y, 0); normals.push(0, 0, 1); tex.push(u0 + x * uScale, v0 + y * vScale); }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const a = j * xs.length + i, b = a + xs.length;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  geometry.dispose();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  geometry.setIndex(index); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  geometry.userData.a15Stable = true;
  return true;
}

// Normal map nước THỦ TỤC 256² LẶP ĐƯỢC: value-noise 3 tầng (lưới 8/16/32, bọc mép → tile liền) → cao độ →
// pháp tuyến (sai phân trung tâm bọc mép) → mã hoá RGB. Ô 9 m. (Kiểm toán 2026-09: nước phẳng nhìn y hệt mặt đường nhựa.)
function makeWaterNormal(W, D) {
  const N = 256, hgt = new Float32Array(N * N);
  let s = 7;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (const [P, amp] of [[8, 1], [16, 0.5], [32, 0.25]]) {
    const lat = new Float32Array(P * P); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    const sc = P / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x * sc, fy = y * sc, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
      const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const top = lat[y0 * P + x0] + (lat[y0 * P + x1] - lat[y0 * P + x0]) * sx;
      const bot = lat[y1 * P + x0] + (lat[y1 * P + x1] - lat[y1 * P + x0]) * sx;
      hgt[y * N + x] += amp * (top + (bot - top) * sy);
    }
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g2 = cv.getContext('2d'), img = g2.createImageData(N, N), px = img.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = hgt[y * N + (x + 1) % N] - hgt[y * N + (x + N - 1) % N];
    const dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x];
    const nx = -dx * 6, ny = -dy * 6, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    px[i] = (nx / l * 0.5 + 0.5) * 255; px[i + 1] = (ny / l * 0.5 + 0.5) * 255; px[i + 2] = (1 / l * 0.5 + 0.5) * 255; px[i + 3] = 255;
  }
  g2.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);   // KHÔNG qua makeTex: normal map phải ở colorSpace tuyến tính
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(W / 9, D / 9); t.anisotropy = 4;
  return t;
}

function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// polygon "nước tĩnh": tên Hồ…/bể bơi + hồ Tam Bạc (bản 20 đỉnh của terrain.js)
const LAKE_POLYS = [{ pts: LAKE_POLY }].concat(WATER.filter((w) => /^(Hồ|Hô|bể)/i.test(w.n || '') && w.n !== 'Hồ Tam Bạc'))
  // Giữ tương thích bộ đo A15 nạp mã thuần với tập binding WATER cũ.
  .concat(typeof WATER_MP === 'undefined' ? [] : WATER_MP)
  .concat(typeof WATER_LAKE_IDX === 'undefined' ? [] : WATER_LAKE_IDX.map(i => WATER[i]));

export function makeShoreTexture() {
  const t0 = performance.now();
  const N = SHORE_N, data = new Uint8Array(N * N * 4);
  const enc = (sd) => Math.max(0, Math.min(255, Math.round(128 - sd * ENC)));
  const B = 4, NB = N / B;                       // khối 4×4 ô = 32 m
  let fine = 0;
  for (let bz = 0; bz < NB; bz++) for (let bx = 0; bx < NB; bx++) {
    const cx = -SHORE_HALF + (bx + 0.5) * B * SHORE_STEP, cz = -SHORE_HALF + (bz + 0.5) * B * SHORE_STEP;
    const sd = waterSD(cx, cz);
    // |sd| = 40 là "kẹp": mọi ô trong khối cách bờ ≥ 40 − 22,6 m — đủ xa để coi bão hoà (dải tô bờ chỉ 16 m)
    const far = Math.abs(sd) >= 40;
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const tx = bx * B + i, tz = bz * B + j;
      const v = far ? enc(sd) : (fine++, enc(waterSD(-SHORE_HALF + (tx + 0.5) * SHORE_STEP, -SHORE_HALF + (tz + 0.5) * SHORE_STEP)));
      data[(tz * N + tx) * 4] = v;
    }
  }
  // CẠNH TRONG: waterSD đo tới cạnh GẦN NHẤT của MỌI polygon nước — 2 polygon OSM kề nhau (sông cắt đoạn) có cạnh chung
  // giữa lòng sông → vệt màu bờ chạy giữa sông nhìn từ trên cao (review WP5, game_8). Bờ THẬT thì phải có ô đất gần:
  // khoảng cách tới tâm ô đất gần nhất − nửa đường chéo ô (5,66 m) là CẬN DƯỚI của khoảng cách tới bờ thật → nâng độ
  // sâu lên ít nhất bằng nó (bờ thật: không đổi; cạnh trong không có đất trong 4 ô = 32 m → ≥ 26 m, hết tô bờ).
  // Ô lân cận xếp theo khoảng cách tăng dần → dừng ở ô đất ĐẦU TIÊN (bờ thật: 1-9 phép thử; chỉ cạnh trong duyệt hết 80).
  const LR = 4, HALFDIAG = SHORE_STEP * Math.SQRT1_2, CAP = 26 * ENC;
  const OFF = [];
  for (let j = -LR; j <= LR; j++) for (let i = -LR; i <= LR; i++) if (i || j) OFF.push([i, j, Math.hypot(i, j) * SHORE_STEP]);
  OFF.sort((a, b) => a[2] - b[2]);
  let fixed = 0;
  for (let tz = 0; tz < N; tz++) for (let tx = 0; tx < N; tx++) {
    const v = data[(tz * N + tx) * 4];
    if (v <= 128 || v - 128 >= CAP) continue;     // đất, hoặc đã đủ xa bờ để không tô
    let best = (LR + 1) * SHORE_STEP;
    for (let k = 0; k < OFF.length; k++) {
      const x2 = tx + OFF[k][0], z2 = tz + OFF[k][1];
      if (x2 < 0 || x2 >= N || z2 < 0 || z2 >= N) continue;
      if (data[(z2 * N + x2) * 4] < 128) { best = OFF[k][2]; break; }
    }
    const lo = Math.round(128 + (best - HALFDIAG) * ENC);
    if (lo > v) { data[(tz * N + tx) * 4] = Math.min(255, lo); fixed++; }
  }
  for (const { pts: poly, holes = [] } of LAKE_POLYS) {
    let x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9;
    for (const [x, z] of poly) { x1 = Math.min(x1, x); x2 = Math.max(x2, x); z1 = Math.min(z1, z); z2 = Math.max(z2, z); }
    const i1 = Math.max(0, Math.floor((x1 + SHORE_HALF) / SHORE_STEP) - 1), i2 = Math.min(N - 1, Math.ceil((x2 + SHORE_HALF) / SHORE_STEP) + 1);
    const j1 = Math.max(0, Math.floor((z1 + SHORE_HALF) / SHORE_STEP) - 1), j2 = Math.min(N - 1, Math.ceil((z2 + SHORE_HALF) / SHORE_STEP) + 1);
    for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
      const x = -SHORE_HALF + (i + 0.5) * SHORE_STEP, z = -SHORE_HALF + (j + 0.5) * SHORE_STEP;
      let lake = inPoly(x, z, poly);
      for (const hole of holes) if (inPoly(x, z, hole)) lake = !lake;
      if (lake) data[(j * N + i) * 4 + 1] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  tex.userData.buildMs = +(performance.now() - t0).toFixed(1);
  tex.userData.fineSamples = fine;
  tex.userData.innerEdgeFixed = fixed;
  return tex;
}

// Vật liệu nước + normal map (world.js giữ mesh/updater gợn trôi).
export function makeWaterMaterial(W, D) {
  const normal = makeWaterNormal(W, D);
  const shore = makeShoreTexture();
  const city = makeCityLightTexture();
  const mat = new THREE.MeshStandardMaterial({
    color: WATER_COL.river, roughness: 0.2, metalness: 0.0,
    normalMap: normal, normalScale: new THREE.Vector2(0.15, 0.15),
  });
  mat.name = 'water';
  const pendingPlanes = new WeakSet();
  mat.onBeforeRender = (_renderer, _scene, _camera, geometry, object) => {
    if (geometry.userData.a15Stable || !(geometry.parameters?.width > 10000) || pendingPlanes.has(geometry)) return;
    pendingPlanes.add(geometry);
    // WebGLObjects đã upload geometry trước onBeforeRender. Thay ở cuối lượt
    // JS để frame hiện tại không đọc VAO/buffer cũ cùng attribute mới.
    queueMicrotask(() => {
      if (object.geometry !== geometry) return;
      const stable = geometry.clone();
      stabilizeWaterPlane(stable, object.position.x, object.position.z);
      object.geometry = stable; geometry.dispose();
    });
  };
  const lin = (hex) => new THREE.Color(hex);   // Color(hex) = sRGB → tuyến tính (ColorManagement r160)
  mat.userData.shore = shore;
  mat.userData.cityLights = city;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = NIGHT_U;
    sh.uniforms.tCityLights = { value: city };
    sh.uniforms.uCityGain = { value: TIER === 0 ? 0.14 : 0.18 };
    sh.uniforms.tShore = { value: shore };
    sh.uniforms.uLakeCol = { value: lin(WATER_COL.lake) };
    sh.uniforms.uShoreCol = { value: lin(WATER_COL.shore) };
    sh.vertexShader = 'varying vec2 vHpWXZ;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n\tvHpWXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = 'varying vec2 vHpWXZ;\nuniform sampler2D tShore, tCityLights;\nuniform float uNight, uCityGain;\nuniform vec3 uLakeCol, uShoreCol;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
	vec2 hpSuv = vHpWXZ / ${(2 * SHORE_HALF).toFixed(1)} + 0.5;
	float hpIn = step( 0.0, hpSuv.x ) * step( hpSuv.x, 1.0 ) * step( 0.0, hpSuv.y ) * step( hpSuv.y, 1.0 );
	vec4 hpSh = texture2D( tShore, clamp( hpSuv, 0.0, 1.0 ) );
	float hpDepth = ( hpSh.r * 255.0 - 128.0 ) / ${ENC.toFixed(4)};          // m tính từ mép bờ, + = vào lòng nước
	float hpLake = hpIn * hpSh.g;
	// hồ (kè đá, nước tĩnh): dải bùn hẹp + nhạt hơn sông — dải 16 m × 0,75 cũ thành quầng sáng quanh hồ nhìn từ trên cao
	float hpShoreW = hpIn * ( 1.0 - smoothstep( 1.0, mix( 16.0, 7.0, hpLake ), hpDepth ) ) * step( -4.0, hpDepth );
	diffuseColor.rgb = mix( diffuseColor.rgb, uLakeCol, hpLake );
	diffuseColor.rgb = mix( diffuseColor.rgb, uShoreCol, hpShoreW * mix( 0.75, 0.3, hpLake ) );
	diffuseColor.rgb += vec3( 0.026, 0.025, 0.022 ) * mix( 1.0, 0.4, hpLake ) * hpIn * ( 1.0 - smoothstep( 0.6, 2.2, hpDepth ) ) * step( -1.0, hpDepth );`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	roughnessFactor = mix( roughnessFactor, 0.32, hpShoreW * 0.8 );`)
      .replace('#include <emissivemap_fragment>', WATER_NIGHT_GLSL + '\n#include <emissivemap_fragment>');
  };
  if (typeof gfx2On === 'function' && gfx2On('water')) applyWater2(mat, { shore, normal, city });
  return { mat, normal };
}
