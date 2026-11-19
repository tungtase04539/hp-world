import * as THREE from 'three';
import { gfx2On, applyWater2 } from './gfx/water/water2.js';
import { WATER, WATER_MP, WATER_LAKE_IDX, waterSD, LAKE_POLY, fullLakeSD, groundHeightNoDeck, WLAKE_BANK_WIDTH, WLAKE_OWNER_BAND } from './terrain.js';
import { NIGHT_U } from './daynight.js';
import { TIER } from './device.js';
import { hardBankTextures, hardBankGLSL } from './lakebank.js';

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
  const shoreCompile = (sh) => {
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
  // Keep the legacy producer, literal and program key intact. This local call
  // proves the authored anchor before filling the optional lake bank slot.
  const shoreKey = shoreCompile.toString();
  mat.onBeforeCompile = (sh) => {
    shoreCompile(sh);
    sh.fragmentShader = sh.fragmentShader.replace('float hpLake = hpIn * hpSh.g;',
      'float hpLake = hpIn * hpSh.g;' + (sh.wlakeWater || ''));
  };
  mat.customProgramCacheKey = () => shoreKey;
  if (typeof gfx2On === 'function' && gfx2On('water')) applyWater2(mat, { shore, normal, city });
  return { mat, normal };
}

// ---------- WLAKER lake band ----------
// The mesh follows distance contours rather than cutting a square grid at the
// waterline. The mask is shared by every ground owner, including late HLOD.
export const WLAKE_COVER_N = 2048, WLAKE_COVER_LIMIT = 13;
export function makeLakeCover() {
  const n = WLAKE_COVER_N, data = new Uint8Array(n * n * 4), step = 4096 / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4, x = -2048+(i+.5)*step, z = -2048+(j+.5)*step, d = fullLakeSD(x,z);
    data[k] = Math.round(128 + d * 3);
    data[k+1] = Math.round(128 + (d < 40 ? waterSD(x,z) : 40) * 3);
    data[k + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false; texture.needsUpdate = true;
  // Retain the 2 m raster for diagnostics; fragment ownership uses the exact
  // same Float32 ring segments on every ground, including late HLOD/CITYX.
  const edges = [], lakes = [];
  for (const lake of [...WATER_MP, ...WATER_LAKE_IDX.map(i => WATER[i])]) {
    const start = edges.length / 4;
    for (const ring of [lake.pts, ...(lake.holes || [])]) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) edges.push(...ring[j], ...ring[i]);
    lakes.push({ start, count: edges.length / 4 - start,
      box: [Math.min(...lake.pts.map(p=>p[0]))-40, Math.min(...lake.pts.map(p=>p[1]))-40,
        Math.max(...lake.pts.map(p=>p[0]))+40, Math.max(...lake.pts.map(p=>p[1]))+40] });
  }
  const segments = new THREE.DataTexture(new Float32Array(edges), edges.length / 4, 1, THREE.RGBAFormat, THREE.FloatType);
  segments.magFilter = segments.minFilter = THREE.NearestFilter;
  segments.generateMipmaps = false; segments.needsUpdate = true;
  const placeholder = new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1,THREE.RGBAFormat);
  placeholder.needsUpdate = true;
  texture.userData.lakeBand = { segments, lakes,
    neighbour: { value: placeholder }, neighbourOn: { value: 0 }, neighbourUV: { value: new THREE.Vector4() },
    neighbourTexel: { value: new THREE.Vector2(1,1) } };
  return texture;
}

// CPU evaluation reads the GPU's actual segment bytes, including hole parity.
export function lakeCoverDistance(texture, x, z) {
  const { segments, lakes } = texture.userData.lakeBand, data = segments.image.data;
  let distance = 40;
  for (const {start, count, box} of lakes) {
    if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) continue;
    let inside = false, d2 = 1600;
    for (let k = start * 4; k < (start + count) * 4; k += 4) {
      const ax=data[k], az=data[k+1], bx=data[k+2], bz=data[k+3], dx=bx-ax, dz=bz-az;
      const t=Math.max(0, Math.min(1, ((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
      d2=Math.min(d2, (x-ax-t*dx)**2+(z-az-t*dz)**2);
      if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
    }
    distance=Math.min(distance, (inside?-1:1)*Math.sqrt(d2));
  }
  return distance;
}
function lakeDistanceGLSL(texture) {
  return `uniform sampler2D tWlakeEdges;
float wlakeSD(vec2 p) {
  float sd = 40.0;
  ${texture.userData.lakeBand.lakes.map(({start,count,box})=>`
  if (p.x >= ${box[0].toFixed(6)} && p.y >= ${box[1].toFixed(6)} && p.x <= ${box[2].toFixed(6)} && p.y <= ${box[3].toFixed(6)}) {
    bool inside = false; float d2 = 1600.0;
    for (int k = ${start}; k < ${start+count}; k++) {
      vec4 e = texelFetch(tWlakeEdges, ivec2(k, 0), 0);
      vec2 ab = e.zw-e.xy, ap = p-e.xy;
      float t = clamp(dot(ap,ab)/max(dot(ab,ab),1e-12),0.0,1.0);
      vec2 delta = ap-t*ab; d2 = min(d2,dot(delta,delta));
      if ((e.y > p.y) != (e.w > p.y) && p.x < (e.z-e.x)*(p.y-e.y)/(e.w-e.y)+e.x) inside = !inside;
    }
    sd = min(sd, (inside?-1.0:1.0)*sqrt(d2));
  }`).join('\n')}
  return sd;
}\n`;
}
// Both sides use this colour at the 13 m ownership cut. The original ground
// returns smoothly over 8 m (four diagnostic texels), rather than at a polygon.
const LAKE_GROUND_COLOUR = `
vec3 wlakeNeighbourColour(vec2 uv, vec3 fallback) {
  vec3 sum = vec3(0.0); float weight = 0.0;
  float px=uv.x/uWlakeNeighbourTexel.x-0.5, py=uv.y/uWlakeNeighbourTexel.y-0.5;
  float bx=floor(px), by=floor(py), fx=px-bx, fy=py-by;
  // Alpha-weighted bilinear colour: transparent blue water contributes no
  // ground RGB. This also preserves the BOX-filtered lite texture's dry RGB.
  for (int y=0; y<2; y++) for (int x=0; x<2; x++) {
    vec4 tap = texture2D(tWlakeNeighbour, vec2((bx+float(x)+0.5)*uWlakeNeighbourTexel.x,(by+float(y)+0.5)*uWlakeNeighbourTexel.y));
    float w = (x==0?1.0-fx:fx)*(y==0?1.0-fy:fy)*tap.a;
    sum += tap.rgb*w; weight += w;
  }
  // Normalizing a vanishing bilinear support alone changes colour abruptly
  // when its last dry texel leaves the footprint. Fade to the wider estimate.
  float localWeight=weight;
  vec3 localGround=sum/max(weight,0.0001);
  sum=vec3(0.0); weight=0.0;
  for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
    vec4 tap = texture2D(tWlakeNeighbour, vec2(uv.x+float(x)*2.0*uWlakeNeighbourTexel.x, uv.y+float(y)*2.0*uWlakeNeighbourTexel.y));
    float w = tap.a*tap.a/(1.0+float(x*x+y*y));
    sum += tap.rgb*w; weight += w;
  }
  vec3 ground = sum/max(weight,0.0001);
  // The wider footprint can also lose its last dry texel. Let its colour
  // converge to the fallback before support vanishes, without a texel cut.
  ground = mix(fallback,ground,smoothstep(0.0,0.1,weight));
  return mix(ground,localGround,smoothstep(0.1,0.9,localWeight));
}
vec3 wlakeGroundColour(vec3 original, vec3 neighbour, float d, vec2 p) {
  float handoff = smoothstep(13.0, 21.0, d);
  vec3 col = mix(neighbour, original, handoff);
  // Near the lake the low-res land-use tint can read as a saturated slab;
  // pull it toward a neutral bank colour, fading out by 16 m (no step).
  vec3 bankCol = mix(col, vec3(0.24, 0.23, 0.19), 0.5*(1.0-smoothstep(6.0, 16.0, d)));
  // Analytic sdL, with a 4 m (two 2 m mask texels) inner-water fade.
  float bank = (1.0-smoothstep(0.0, 0.9, d))*smoothstep(-5.32, -1.32, d);
  float grain = 0.5+0.5*sin(p.x*7.1)*sin(p.y*9.3);
  vec3 mud = mix(vec3(0.17, 0.20, 0.12), vec3(0.26, 0.25, 0.19), smoothstep(-0.6, 1.0, d));
  return mix(bankCol, mud*(0.93+grain*0.14), bank*0.85);
}
float wlakeDryRepair(float lakeD, float waterD) {
  return smoothstep(0.0,4.0,waterD)*(1.0-smoothstep(32.0,39.0,lakeD));
}
`;
export function coverLakeGround(mesh, texture, patch = false) {
  const band = texture.userData.lakeBand;
  if (mesh.name === 'horizon_ground' && mesh.material.map) {
    // Borrow the real neighbour texture and infer its world UV transform from
    // the loaded geometry; no second asset request or hard-coded map extent.
    const p=mesh.geometry.attributes.position, uv=mesh.geometry.attributes.uv;
    let sx, sz;
    for (let i=1; i<p.count && (sx===undefined || sz===undefined); i++) {
      if (p.getX(i)!==p.getX(0)) sx=(uv.getX(i)-uv.getX(0))/(p.getX(i)-p.getX(0));
      if (p.getZ(i)!==p.getZ(0)) sz=(uv.getY(i)-uv.getY(0))/(p.getZ(i)-p.getZ(0));
    }
    if (sx!==undefined && sz!==undefined) {
      band.neighbour.value=mesh.material.map; band.neighbourOn.value=1;
      band.neighbourUV.value.set(sx,sz,uv.getX(0)-p.getX(0)*sx,uv.getY(0)-p.getZ(0)*sz);
      band.neighbourTexel.value.set(1/mesh.material.map.image.width,1/mesh.material.map.image.height);
    }
  }
  for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    if (material.userData.wlakeCover === texture) continue;
    const prior = material.onBeforeCompile, priorKey = material.customProgramCacheKey();
    material.userData.wlakeCover = texture;
    material.userData.wlakeRole = patch ? 'patch' : 'other';
    material.onBeforeCompile = (shader, renderer) => {
      prior.call(material, shader, renderer);
      shader.uniforms.tWlakeCover = { value: texture };
      shader.uniforms.tWlakeEdges = { value: band.segments };
      shader.uniforms.tWlakeNeighbour = band.neighbour;
      shader.uniforms.uWlakeNeighbourOn = band.neighbourOn;
      shader.uniforms.uWlakeNeighbourUV = band.neighbourUV;
      shader.uniforms.uWlakeNeighbourTexel = band.neighbourTexel;
      // LAKEBANK1: world y for the hard-bank cut (hardBankCut, below).
      // Bộ đo nạp mã thuần (A15/CIFIX83/WLAKER) bỏ dòng import ⇒ không có luật cắt, giữ shader cũ cộng hàm rỗng.
      const hb = typeof hardBankTextures === 'function' ? hardBankTextures() : null;
      if (hb) shader.uniforms.tHardBank = { value: hb.tex };
      if (hb?.rivers?.fields.length) shader.uniforms.tRiverBank = { value: hb.rivers.tex }; // RIVERBANK1
      shader.vertexShader = 'varying vec2 vWlakeXZ;\nvarying float vHardBankY;\n' + shader.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvWlakeXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\nvHardBankY = (modelMatrix * vec4(transformed, 1.0)).y;');
      // Exact complementary ownership; HLOD's old coarse alpha is repaired
      // only on dry ground, using a bilinear 2 m SDF and a two-texel edge.
      shader.fragmentShader = 'varying vec2 vWlakeXZ;\nvarying float vHardBankY;\nuniform sampler2D tWlakeNeighbour, tWlakeCover;\nuniform float uWlakeNeighbourOn;\nuniform vec4 uWlakeNeighbourUV;\nuniform vec2 uWlakeNeighbourTexel;\n'
        + (hb && typeof hardBankGLSL === 'function' ? hardBankGLSL(hb) : 'void hardBankCut(vec3 w) {}\n') + lakeDistanceGLSL(texture) + LAKE_GROUND_COLOUR + shader.fragmentShader
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        hardBankCut(vec3(vWlakeXZ.x, vHardBankY, vWlakeXZ.y));
        float wlakeD = wlakeSD(vWlakeXZ);
        if (wlakeD ${patch ? '>=' : '<'} ${WLAKE_COVER_LIMIT.toFixed(1)}) discard;`)
          .replace('#include <alphamap_fragment>', `
        if (wlakeD < 39.0) {
          vec3 neighbour = wlakeNeighbourColour(vWlakeXZ*uWlakeNeighbourUV.xy+uWlakeNeighbourUV.zw, diffuseColor.rgb);
          neighbour = mix(diffuseColor.rgb, neighbour, uWlakeNeighbourOn);
          ${mesh.name === 'horizon_ground' ? `float waterD = (texture2D(tWlakeCover,vWlakeXZ/4096.0+0.5).g*255.0-128.0)/3.0;
          diffuseColor.rgb = mix(diffuseColor.rgb,neighbour,wlakeDryRepair(wlakeD,waterD));` : ''}
          diffuseColor.rgb = wlakeGroundColour(${patch ? 'neighbour' : 'diffuseColor.rgb'}, neighbour, wlakeD, vWlakeXZ);
        }
        #include <alphamap_fragment>
        ${mesh.name === 'horizon_ground' ? `if (wlakeD < 39.0) {
          float waterD = (texture2D(tWlakeCover,vWlakeXZ/4096.0+0.5).g*255.0-128.0)/3.0;
          diffuseColor.a = max(diffuseColor.a,wlakeDryRepair(wlakeD,waterD));
        }` : ''}`);
    };
    material.customProgramCacheKey = () => priorKey + '|wlakerf2f-analytic-v5-' + (patch ? 'patch' : 'other') + '|lakebank1-v2|riverbank1-v1'; // RIVERBANK1
    material.needsUpdate = true;
  }
}
export function coverLakeWater(material, texture) {
  // The elevated Tam Bạc material inherits this callback from the main water.
  if (material.onBeforeCompile.lakeCover === texture) return;
  const prior=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    // Pass the analytic bank to the shore producer before it shades the water.
    // Searching its authored output afterwards can silently miss a changed hook.
    const bank = `
        float lakeD = wlakeSD(vHpWXZ);
        if (lakeD < 0.0) { hpDepth = -lakeD; hpLake = 1.0; }
        // The -1.32 m contour is the zero-height crossing of the 3 m bank.
        // Keep neighbouring river/canal water outside L on its original path.
        if (lakeD >= -${(WLAKE_BANK_WIDTH*.44).toFixed(2)} && lakeD < 0.0) discard;`;
    shader.wlakeWater = bank;
    prior.call(material,shader,renderer);
    delete shader.wlakeWater;
    if (!shader.fragmentShader.includes(bank)) throw new Error('WLAKE lake water requires the shore producer');
    shader.uniforms.tWlakeEdges={value:texture.userData.lakeBand.segments};
    shader.fragmentShader=lakeDistanceGLSL(texture)+shader.fragmentShader;
  };
  material.onBeforeCompile.lakeCover=texture;
  material.customProgramCacheKey=()=>key+'|wlakerf-water-distance-v2';
  material.needsUpdate=true;
}

function lakeRingArea(ring) {
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return Math.abs(area) / 2;
}
function lakeRingInside(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function simplifyLakeContour(ring) {
  const distance2 = (p, a, b) => {
    const dx = b[0]-a[0], dz = b[1]-a[1], t = Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));
    return (p[0]-a[0]-t*dx)**2 + (p[1]-a[1]-t*dz)**2;
  };
  const simplify = points => {
    let best = .12 ** 2, at = -1;
    for (let i = 1; i < points.length - 1; i++) { const d = distance2(points[i], points[0], points.at(-1)); if (d > best) { best = d; at = i; } }
    return at < 0 ? [points[0], points.at(-1)] : [...simplify(points.slice(0, at+1)).slice(0,-1), ...simplify(points.slice(at))];
  };
  let opposite = 1;
  for (let i = 2; i < ring.length; i++) if (Math.hypot(ring[i][0]-ring[0][0],ring[i][1]-ring[0][1]) > Math.hypot(ring[opposite][0]-ring[0][0],ring[opposite][1]-ring[0][1])) opposite = i;
  const reduced = [...simplify(ring.slice(0, opposite+1)).slice(0,-1), ...simplify([...ring.slice(opposite),ring[0]]).slice(0,-1)], result = [];
  for (let i = 0; i < reduced.length; i++) {
    const a = reduced[i], b = reduced[(i+1)%reduced.length], n = Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12);
    for (let j = 0; j < n; j++) result.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  return result;
}
// Marching triangles has an unambiguous shared diagonal, including in narrow
// channels and where an inward contour splits. Every endpoint is keyed by its
// source edge; adjoining cells therefore trace exactly the same closed ring.
function lakeContours(field, nx, nz, x0, z0, level) {
  const stride = nx + 1, nodes = new Map(), links = new Map();
  const point = (a, b) => {
    const key = a < b ? a + ':' + b : b + ':' + a;
    if (!nodes.has(key)) {
      const fa = field[a] - level || 1e-9, fb = field[b] - level || 1e-9, t = fa / (fa - fb);
      const ax = a % stride, az = Math.floor(a / stride), bx = b % stride, bz = Math.floor(b / stride);
      nodes.set(key, [x0+ax+(bx-ax)*t,z0+az+(bz-az)*t]);
    }
    return key;
  };
  const triangle = (a, b, c) => {
    const ids = [a,b,c], hit = [];
    for (let i = 0; i < 3; i++) {
      const p = ids[i], q = ids[(i+1)%3];
      if ((field[p] >= level) !== (field[q] >= level)) hit.push(point(p,q));
    }
    if (hit.length !== 2) return;
    for (let i = 0; i < 2; i++) { if (!links.has(hit[i])) links.set(hit[i], []); links.get(hit[i]).push(hit[1-i]); }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j*stride+i, b = a+1, c = a+stride, d = c+1;
    if ([a,b,c,d].every(k=>field[k]>=level) || [a,b,c,d].every(k=>field[k]<level)) continue;
    triangle(a,c,b); triangle(b,c,d);
  }
  const used = new Set(), rings = [];
  for (const start of links.keys()) {
    if (used.has(start)) continue;
    const ring = []; let key = start, previous = null;
    do {
      if (used.has(key)) throw new Error('WLAKER open/self-crossing distance contour');
      used.add(key); ring.push(nodes.get(key));
      const adjacent = links.get(key); if (adjacent.length !== 2) throw new Error('WLAKER contour degree');
      const next = adjacent[0] === previous ? adjacent[1] : adjacent[0]; previous = key; key = next;
    } while (key !== start);
    if (ring.length >= 3 && lakeRingArea(ring) > .02) rings.push(simplifyLakeContour(ring));
  }
  return rings;
}
export function makeLakeBandGeometry(lakes) {
  const lake = { pts:(Array.isArray(lakes) ? lakes : [lakes]).flatMap(w=>w.pts) };
  const pad = 18, x0 = Math.floor(Math.min(...lake.pts.map(p=>p[0]))-pad), z0 = Math.floor(Math.min(...lake.pts.map(p=>p[1]))-pad);
  const nx = Math.ceil(Math.max(...lake.pts.map(p=>p[0]))+pad)-x0, nz = Math.ceil(Math.max(...lake.pts.map(p=>p[1]))+pad)-z0;
  const field = new Float64Array((nx+1)*(nz+1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) field[j*(nx+1)+i] = fullLakeSD(x0+i,z0+j);
  const levels = [-(WLAKE_OWNER_BAND+3), -WLAKE_BANK_WIDTH, -WLAKE_BANK_WIDTH/2, 0, WLAKE_COVER_LIMIT+3];
  // Quantize shared contour vertices before triangulating either side. Doing
  // this only when uploading can collapse tiny marching edges differently in
  // adjoining strips and leave a Float32 crack exactly on the shoreline.
  const contours = levels.map(level=>lakeContours(field,nx,nz,x0,z0,level).map(ring=>{
    const points = ring.map(p=>[Math.fround(p[0]),Math.fround(p[1])]);
    return points.filter((p,i)=>p[0]!==points[(i+points.length-1)%points.length][0] || p[1]!==points[(i+points.length-1)%points.length][1]);
  }).filter(ring=>ring.length>=3));
  const positions = [], distances = [], indices = [], vertices = new Map();
  const vertex = p => {
    const key = p[0].toFixed(6)+','+p[1].toFixed(6);
    if (!vertices.has(key)) {
      const d=fullLakeSD(p[0],p[1]), t=Math.max(0,Math.min(1,(d-5)/6));
      vertices.set(key,positions.length/3); positions.push(p[0],groundHeightNoDeck(p[0],p[1])+.05-.015*t*t*(3-2*t),p[1]); distances.push(d);
    }
    return vertices.get(key);
  };
  for (let band = 1; band < contours.length; band++) {
    const rings = [...contours[band],...contours[band-1]].map(pts=>({pts,area:lakeRingArea(pts),parent:null,depth:0})).sort((a,b)=>b.area-a.area);
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      for (let j = i-1; j >= 0; j--) if (lakeRingInside(rings[j].pts,...r.pts[0])) { r.parent = rings[j]; r.depth = rings[j].depth+1; break; }
    }
    for (const r of rings.filter(r=>r.depth%2===0)) {
      const holes = rings.filter(h=>h.parent===r), all = [r,...holes].flatMap(r=>r.pts);
      const faces = THREE.ShapeUtils.triangulateShape(r.pts.map(p=>new THREE.Vector2(...p)),holes.map(h=>h.pts.map(p=>new THREE.Vector2(...p))));
      for (const face of faces) {
        const ids = face.map(i=>vertex(all[i])), [a,b,c] = ids;
        // Contour bands retain every triangle. Testing only submerged vertices
        // can wrongly remove an inward triangle spanning a concave bank.
        // The absent interior is already strictly beyond the -14 m contour.
        const cross = (positions[b*3]-positions[a*3])*(positions[c*3+2]-positions[a*3+2])-(positions[b*3+2]-positions[a*3+2])*(positions[c*3]-positions[a*3]);
        if (Math.abs(cross)<1e-8) continue;
        indices.push(...(cross<0?[a,b,c]:[a,c,b]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('lakeBank',new THREE.Float32BufferAttribute(distances,1));geometry.computeVertexNormals();
  // The analytic slope is tangent to the flat dry shore. Averaging its bank
  // normals across the wide dry strip brightens the entire outer handoff.
  const normals=geometry.attributes.normal;
  for(let i=0;i<distances.length;i++)if(distances[i]>=-.2)normals.setXYZ(i,0,1,0);
  return geometry;
}
// ---------- End WLAKER lake band ----------
