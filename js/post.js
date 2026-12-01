import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// ============ HẬU KỲ ĐỢT 3 (WP5): tone mapping + grade DÙNG CHUNG mọi đường vẽ, cảnh MSAA + AO theo độ sâu ============
//
// 1) TONE MAPPING + GRADE = 1 hàm GLSL `CustomToneMapping` (ACES của three r160 + grade nhẹ) ghi đè vào
//    ShaderChunk.tonemapping_pars_fragment TRƯỚC khi bất kỳ shader nào biên dịch. Mọi đường vẽ dùng CÙNG hàm:
//    - composer (TIER ≥ 2, kể cả ảnh vệ tinh __hp.aerial): FinalPass gọi CustomToneMapping;
//    - vẽ thẳng ra màn hình (TIER ≤ 1): renderer.toneMapping = CustomToneMapping →
//      mọi material/vòm trời qua <tonemapping_fragment>.
//    Bỏ Grade pass cũ (sat 0,88 + ám vàng sau ACES = "be bạc màu") — kiểm toán §3 #21.
//    (Tên vẫn là CustomToneMapping vì r160 chỉ có stub này để ghi đè; nền là ACES của chính three — xem GRADE.)
// 2) ScenePass: vẽ cảnh vào RT RIÊNG có MSAA + DepthTexture (MSAA CHỈ ở đây; RT composer không MSAA, canvas
//    antialias:false khi có hậu kỳ — trước đây MSAA ×3 chỗ, kiểm toán §3 #39). AO (nếu bật) đọc depth này rồi ghép
//    vào writeBuffer; tắt AO thì chép thẳng (1 quad).
// 3) AO: SAO (McGuire 2012) nửa độ phân giải, pháp tuyến dựng lại từ depth (KHÔNG vẽ lại cảnh — SSAOPass cũ bị loại
//    vì +3000 draw call), xoay mẫu theo ma trận Bayer 4×4 + làm mờ hộp 4×4 ×2 lần có trọng số độ sâu theo mặt phẳng
//    cục bộ (khử nhiễu đúng chu kỳ, không bậc thang), ghép full-res có upsample theo độ sâu (không quầng sáng quanh
//    cột/mép nhà). Chạy được cả camera trực giao (vệ tinh).

// ---------- 1) Tone mapping + grade ----------
// ĐƯỜNG CONG: đã thử AgX r160 (+look CDL) và ACES (fit RRT+ODT của three) bằng phép tính số trên màu pano thật
// (scratchpad WP5/agx.mjs, tm2.mjs): AgX ép bầu trời xanh sRGB(90,140,210) thành xám-xanh (99,139,182), chân trời
// thành xám chì — đúng cái "bạc màu" chủ dự án chê; ACES giữ được (104,155,208) / (206,212,218) và tường kem nắng
// gắt (219,213,199) với cùng dữ liệu. → nền ACES, rồi GRADE NHẸ trong không gian hiển thị tuyến tính:
//   sat: bão hoà quanh luma (ACES vốn đã đậm, chỉ +3%); toe: nâng nhẹ vùng tối (bóng râm nhiệt đới không đen kịt);
//   tint: cân trắng rất nhẹ (tránh ám vàng của grade cũ). curve 'agx' vẫn giữ để A/B (GRADE.curve).
// GFX-N1 (18/11/2026, kiểm toán mỹ thuật GFXAUDIT_1811): sat 1,03 → 1,10 và toe 0,012 → 0,004 — ảnh ngày "phẳng, sữa":
// vùng tối bị toe nâng thành xám, màu nhạt. Đo trước/sau ở jobs-out/GFXN1 (09:00/12:00/17:30/19:30/22:00, TIER 3 + TIER 1).
export const GRADE = { curve: 'aces', sat: 1.10, toe: 0.004, tint: [1.0, 1.0, 1.0] };

function gradeGLSL(G) {
  const v3 = (a) => `vec3(${a.map((x) => (+x).toFixed(4)).join(',')})`;
  const base = G.curve === 'agx' ? 'AgXToneMapping( color )' : 'ACESFilmicToneMapping( color )';
  return /* glsl */`vec3 CustomToneMapping( vec3 color ) {
	color = ${base};
	float gl = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	color = max( vec3( 0.0 ), vec3( gl ) + ${(+G.sat).toFixed(4)} * ( color - vec3( gl ) ) );
	color = color * ${v3(G.tint)};
	color = color + ${(+G.toe).toFixed(4)} * ( 1.0 - color ) * exp( - color * 24.0 );
	return clamp( color, 0.0, 1.0 );
}`;
}

// BẢN CPU của CustomToneMapping (ACES three r186 + GRADE) — CÙNG hằng số với GLSL ở trên/ShaderChunk của three
// (tests/gfx_n1_look.test.mjs đối chiếu từng hệ số với lib/three.module.js). Dùng cho đường vẽ THẲNG ra màn hình (TIER ≤ 1):
// three trộn sương SAU tone mapping (fog_fragment đứng sau tonemapping_fragment + colorspace_fragment) nên màu sương KHÔNG
// qua phơi sáng/ACES/grade, trong khi vòm trời thì có → vạch cứng giữa phố xa chìm sương và chân trời. daynight.js gọi hàm
// này để đặt scene.fog.color = màu chân trời ĐÃ tone map (hiển thị tuyến tính). Chỉ đường cong 'aces' (curve 'agx' là công
// cụ A/B trên composer; đường vẽ thẳng rơi về ACES).
export const ACES_CPU = {
  input: [[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]],     // hàng (GLSL ghi theo cột)
  output: [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]],
  fit: [0.0245786, 0.000090537, 0.983729, 0.4329510, 0.238081], exposureScale: 1 / 0.6,
};
export function toneMapDisplay(rgb, exposure = 1, out = [0, 0, 0], G = GRADE) {
  const A = ACES_CPU, k = exposure * A.exposureScale, r = rgb[0] * k, g = rgb[1] * k, b = rgb[2] * k, v = [0, 0, 0], o = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const x = A.input[i][0] * r + A.input[i][1] * g + A.input[i][2] * b;
    v[i] = (x * (x + A.fit[0]) - A.fit[1]) / (x * (A.fit[2] * x + A.fit[3]) + A.fit[4]);
  }
  for (let i = 0; i < 3; i++) o[i] = Math.min(1, Math.max(0, A.output[i][0] * v[0] + A.output[i][1] * v[1] + A.output[i][2] * v[2]));
  const gl = 0.2126 * o[0] + 0.7152 * o[1] + 0.0722 * o[2];
  for (let i = 0; i < 3; i++) {
    let c = Math.max(0, gl + G.sat * (o[i] - gl)) * G.tint[i];
    c += G.toe * (1 - c) * Math.exp(-c * 24);
    out[i] = Math.min(1, Math.max(0, c));
  }
  return out;
}

const _STUB = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
let _origChunk = null;

// ---------- 1b) Vật TỰ SÁNG / KHÔNG CHIẾU SÁNG hiển thị THEO MÀN HÌNH (không theo phơi sáng thích nghi) ----------
// Phơi sáng nay thích nghi ngày/đêm (daynight: tới ×4 lúc đêm). Nếu nhân cả ánh sáng tự phát thì đèn đường, cửa sổ, biển
// hiệu MeshBasic, nhãn sprite… cháy trắng lúc đêm (đo: chân dung nhà hát loé kín mặt tiền). Pipeline cũ phơi sáng CỐ ĐỊNH
// 1,18 → mọi vật tự sáng hiển thị = giá trị × 1,18. Giữ ĐÚNG hiển thị đó ở mọi giờ: nhân phần tự phát với
// HP_UNLIT_K = 1,18 / toneMappingExposure (FinalPass/tone mapping nhân lại phơi sáng → còn × 1,18 như cũ).
//  - material CÓ chiếu sáng (Lambert/Phong/Standard/Toon): chỉ totalEmissiveRadiance (chunk emissivemap_fragment);
//  - material KHÔNG chiếu sáng (MeshBasic/LineBasic, LineDashed, Points, Sprite): toàn bộ màu ra.
// KHÔNG đổi giá trị material nào (chân dung nhà hát giữ nguyên emissive — chỉ cách HIỂN THỊ không đổi theo giờ).
// Uniform `toneMappingExposure` do renderer tự đặt cho MỌI program có khai báo (WebGLRenderer.setProgram, refreshMaterial)
// kể cả khi vẽ vào RT composer (NoToneMapping) → tự khai báo khi không có TONE_MAPPING.
// ShaderMaterial / onBeforeCompile tự viết ánh sáng tự phát: nhân với HP_UNLIT_K (có sẵn sau <emissivemap_pars_fragment>)
// hoặc tự khai báo như UNLIT_DECL.
export const UNLIT_REF_EXPOSURE = 1.18;
export const UNLIT_DECL = `
#ifndef TONE_MAPPING
uniform float toneMappingExposure;
#endif
#define HP_UNLIT_K ( ${UNLIT_REF_EXPOSURE.toFixed(3)} / max( toneMappingExposure, 1e-3 ) )
`;
function installUnlitDisplayReferred() {
  const C = THREE.ShaderChunk;
  if (C.emissivemap_pars_fragment.indexOf('HP_UNLIT_K') >= 0) return;
  C.emissivemap_pars_fragment = UNLIT_DECL + C.emissivemap_pars_fragment;
  C.emissivemap_fragment = C.emissivemap_fragment + '\ntotalEmissiveRadiance *= HP_UNLIT_K;\n';
  for (const id of ['basic', 'dashed', 'points', 'sprite']) {
    const L = THREE.ShaderLib[id];
    if (!L || L.fragmentShader.indexOf('#include <opaque_fragment>') < 0 || L.fragmentShader.indexOf('#include <common>') < 0) {
      console.warn('[post] ShaderLib.' + id + ' khác r186 — bỏ qua hiển thị-theo-màn-hình'); continue;
    }
    L.fragmentShader = L.fragmentShader.replace('#include <common>', '#include <common>' + UNLIT_DECL)
      .replace('#include <opaque_fragment>', 'outgoingLight *= HP_UNLIT_K;\n\t#include <opaque_fragment>');
  }
}

// Gọi 1 lần ở đầu main.js (TRƯỚC khi tạo bất kỳ material/compile nào). Đổi GRADE sau đó chỉ có tác dụng với FinalPass
// (setGrade) — các shader vẽ thẳng đã biên dịch giữ hằng số cũ (đường vẽ thẳng chỉ là TIER ≤ 1/ảnh chụp vệ tinh).
// r186 also gives Lambert/Phong scene.environment diffuse irradiance. Our
// authored hemisphere already supplies that sky fill (r160 only gave IBL to
// Standard). The extra term is (albedo / PI) * (PI * Lenv * envMapIntensity),
// i.e. albedo * Lenv * envMapIntensity. Restore the r160 material contract;
// do not rescale the lights/exposure or remove Standard's environment lighting.
function installR160DiffuseEnvironment() {
  const C = THREE.ShaderChunk;
  const added = '#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )';
  const original = '#if defined( STANDARD )';
  if (C.lights_fragment_maps.includes(added)) {
    C.lights_fragment_maps = C.lights_fragment_maps.replace(added, original);
  } else if (!C.lights_fragment_maps.includes(original)) {
    throw new Error('[post] unknown diffuse environment shader contract');
  }
}

export function installToneMapping(renderer) {
  if (_origChunk === null) _origChunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  installUnlitDisplayReferred();
  installR160DiffuseEnvironment();
  if (_origChunk.indexOf(_STUB) < 0) { console.warn('[post] không tìm thấy stub CustomToneMapping (đổi bản three?)'); return; }
  THREE.ShaderChunk.tonemapping_pars_fragment = _origChunk.replace(_STUB, gradeGLSL(GRADE));
  renderer.toneMapping = THREE.CustomToneMapping;
}

// ---------- shader dùng chung ----------
const VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// FinalPass: tone map + grade (CustomToneMapping) + sRGB + dither chống dải màu ở gradient trời.
function finalMaterial() {
  return new THREE.RawShaderMaterial({
    name: 'HPFinal',
    uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 } },
    vertexShader: `precision highp float; attribute vec3 position; attribute vec2 uv; ${VS}`,
    fragmentShader: /* glsl */`precision highp float;
      uniform sampler2D tDiffuse;
      #include <tonemapping_pars_fragment>
      #include <colorspace_pars_fragment>
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D( tDiffuse, vUv );
        c.rgb = CustomToneMapping( c.rgb );
        c = sRGBTransferOETF( c );
        float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
        c.rgb += ( n - 0.5 ) / 255.0;
        gl_FragColor = vec4( c.rgb, 1.0 );
      }`,
    depthTest: false, depthWrite: false,
  });
}

export class FinalPass extends Pass {
  constructor() {
    super();
    this.material = finalMaterial();
    this.fsQuad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    this.material.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
  // tinh chỉnh grade lúc chạy (chỉ đường composer) — công cụ QA: __hp.post.finalPass.setGrade({sat:1.05, toe:0.01})
  setGrade(g) {
    Object.assign(GRADE, g);
    THREE.ShaderChunk.tonemapping_pars_fragment = _origChunk.replace(_STUB, gradeGLSL(GRADE));
    const m = finalMaterial();
    this.material.dispose();
    this.material = m; this.fsQuad.material = m;
  }
}

// ---------- 2) + 3) Scene + AO ----------
// Lấy mẫu KHÔNG đạo hàm trong vòng lặp (HLSL/ANGLE cảnh báo X3595 "gradient instruction used in a loop" và có thể
// không unroll) — RT không mipmap nên LOD 0 = giống hệt texture2D.
const TEX0 = /* glsl */`
#if __VERSION__ >= 300
#define HP_TEX0(t, uv) textureLod(t, uv, 0.0)
#else
#define HP_TEX0(t, uv) texture2D(t, uv)
#endif
`;
// AO_FS / AO_DYN_FS — chú thích tiếng Việt để NGOÀI literal GLSL: ratchet i18n (`tools/check_i18n_js.mjs --ci`) khoá
// mỗi literal có chữ Việt theo sha256 CẢ literal ⇒ sửa shader mà literal còn chữ Việt = "finding mới", hỏng CI. Trong
// literal chỉ để chú thích ASCII.
// - uProjScale = (P[0][0], P[1][1]) · 0.5 → đổi bán kính m → uv.
// - bayer2/bayer4: Bayer 4×4 (16 mức) không cần phép bit (GLSL ES 1.0).
// - uv0 (hotfix phát hành 1, 15/11/2026): AO chạy NỬA phân giải ⇒ tâm pixel AO (vUv) nằm đúng GÓC 4 texel depth
//   full-res: đọc NEAREST ở đó là "hoà". GPU Apple (ANGLE Metal) phá hoà theo làm tròn float (đổi theo luỹ thừa 2 của
//   uv) ⇒ P và Pt/Pb có thể đọc CÙNG 1 texel (dz=0), luật "hiệu nhỏ hơn" chọn đúng cặp đó ⇒ pháp tuyến ngả về camera ⇒
//   AO giả: dải tối ngang 32–75 px đáy màn hình + sọc ngang ở tán cây nửa trên (đo trên Mac M5 Ultra; D3D11 phá hoà
//   nhất quán nên không lộ). Neo về TÂM texel (floor(x − 0,5) + 0,5: điểm cắt cách mọi kết quả làm tròn ½ texel) và
//   dùng uv0 cho MỌI lần đọc depth/vị trí trong main() — hợp đồng ở tests/gfx_ao_texel_tie.test.mjs.
// - pháp tuyến từ depth: mỗi trục lấy hiệu NHỎ hơn trong 2 phía (không lấy qua mép vật).
// - uMaxPx: trần bán kính màn hình (cache + dải tiếp xúc tường gần).
// - rot: xoay mẫu theo Bayer 4×4 (theo pixel nửa phân giải) — mờ hộp 4×4 phía sau khử nhiễu ĐÚNG chu kỳ; mẫu xoắn ốc
//   ~2,6 vòng.
const AO_FS = /* glsl */`${TEX0}
  uniform sampler2D tDepth;
  uniform vec2 uFullTexel;
  uniform mat4 uProjInv;
  uniform vec2 uProjScale;      // (P[0][0], P[1][1]) * 0.5: radius m -> uv
  uniform float uIsOrtho;
  uniform float uRadius, uBias, uBiasZ, uIntensity, uMaxPx;
  varying vec2 vUv;
  // Bayer 4x4 (16 levels), no bit ops (GLSL ES 1.0)
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  vec3 viewPos(vec2 uv, float d) {
    vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    return v.xyz / v.w;
  }
  vec3 posAt(vec2 uv) { return viewPos(uv, HP_TEX0(tDepth, uv).x); }
  void main() {
    // half-res centre vUv sits on a corner of 4 full-res depth texels (NEAREST tie, GPU-dependent): snap to a texel
    // centre and use uv0 for EVERY depth/position read below (see the JS comment above AO_FS)
    vec2 uv0 = (floor(vUv / uFullTexel - 0.5) + 0.5) * uFullTexel;
    float d = texture2D(tDepth, uv0).x;
    if (d >= 0.99999) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }
    vec3 P = viewPos(uv0, d);
    // normal from depth: per axis take the smaller one-sided difference (never across an object edge)
    vec3 Pr = posAt(uv0 + vec2(uFullTexel.x, 0.0)), Pl = posAt(uv0 - vec2(uFullTexel.x, 0.0));
    vec3 Pt = posAt(uv0 + vec2(0.0, uFullTexel.y)), Pb = posAt(uv0 - vec2(0.0, uFullTexel.y));
    vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl;
    vec3 dy = abs(Pt.z - P.z) < abs(P.z - Pb.z) ? Pt - P : P - Pb;
    vec3 N = normalize(cross(dx, dy));
    float z = -P.z;
    vec2 rUV = uRadius * uProjScale / (uIsOrtho > 0.5 ? 1.0 : max(z, 0.1));
    float rPx = rUV.y / uFullTexel.y;
    if (rPx < 1.5) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    rUV *= min(1.0, uMaxPx / rPx);                     // screen-radius cap
    // Bayer 4x4 rotation per half-res pixel; the 4x4 box blur after this removes exactly that period
    float rot = bayer4(gl_FragCoord.xy) * 6.2831853;
    float bias = uBias * (1.0 + z * uBiasZ);
    float R2 = uRadius * uRadius;
    float sum = 0.0;
    for (int i = 0; i < AO_SAMPLES; i++) {
      float a = (float(i) + 0.5) / float(AO_SAMPLES);
      float ang = a * 6.2831853 * 2.62 + rot;          // spiral ~2.6 turns
      vec2 o = vec2(cos(ang), sin(ang)) * (a * 0.85 + 0.15) * rUV;
      vec3 Q = posAt(uv0 + o);
      vec3 v = Q - P;
      float vv = dot(v, v), vn = dot(v, N);
      float f = max(R2 - vv, 0.0);
      sum += f * f * f * max((vn - bias) / (0.01 + vv), 0.0);
    }
    float ao = max(0.0, 1.0 - sum * uIntensity / (R2 * R2 * R2) * (5.0 / float(AO_SAMPLES)));
    gl_FragColor = vec4(ao, z, 0.0, 1.0);
  }`;

// Mờ hộp 4×4 = đúng 1 chu kỳ Bayer → khử nhiễu xoay mẫu; chạy 2 LẦN (lần 2 lệch +1 texel: bù nửa texel lệch của lần 1
// và biến bậc thang 4 texel của "mẫu đan xen + hộp cùng cỡ" thành dốc tam giác — mép dải AO hết răng cưa, review WP5).
// Trọng số độ sâu so với MẶT PHẲNG cục bộ nội suy theo 1/z (tuyến tính trên màn hình với mặt phẳng phối cảnh), độ dốc
// lấy phía nhỏ hơn (không lấy qua mép vật): tường gần nhìn xiên đổi độ sâu đáng kể mỗi texel → so với z0 phẳng thì
// trọng số lệch theo pha Bayer → lộ ô nhiễu.
const BLUR_FS = /* glsl */`${TEX0}
  uniform sampler2D tAO;
  uniform vec2 uTexel;
  uniform float uShift;
  varying vec2 vUv;
  void main() {
    vec2 c = texture2D(tAO, vUv).xy;
    float z0 = c.y, s = 0.0, w = 0.0;
    float tol = z0 * 0.035 + 0.15;
    float i0 = 1.0 / z0;
    float ir = 1.0 / HP_TEX0(tAO, vUv + vec2(uTexel.x, 0.0)).y, il = 1.0 / HP_TEX0(tAO, vUv - vec2(uTexel.x, 0.0)).y;
    float it = 1.0 / HP_TEX0(tAO, vUv + vec2(0.0, uTexel.y)).y, ib = 1.0 / HP_TEX0(tAO, vUv - vec2(0.0, uTexel.y)).y;
    float gx = abs(ir - i0) < abs(i0 - il) ? ir - i0 : i0 - il;
    float gy = abs(it - i0) < abs(i0 - ib) ? it - i0 : i0 - ib;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
      vec2 o = vec2(float(x), float(y)) + uShift;
      vec2 t = HP_TEX0(tAO, vUv + o * uTexel).xy;
      float zp = 1.0 / max(i0 + gx * o.x + gy * o.y, 1e-6);
      float k = max(0.0, 1.0 - abs(t.y - zp) / tol);
      s += t.x * k; w += k;
    }
    gl_FragColor = vec4(w > 0.0 ? s / w : c.x, z0, 0.0, 1.0);
  }`;

const COMP_FS = /* glsl */`
  uniform sampler2D tColor, tAO, tDepth;
  uniform vec2 uHalfTexel, uFullTexel;
  uniform mat4 uProjInv;
  uniform float uStrength, uFadeStart, uFadeEnd, uDebug;
  varying vec2 vUv;
  float izAt(vec2 uv) { vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0); return -v.w / v.z; }
  void main() {
    vec4 col = texture2D(tColor, vUv);
    float d = texture2D(tDepth, vUv).x;
    if (d >= 0.99999) { gl_FragColor = col; return; }
    vec4 vp = uProjInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    float z = -vp.z / vp.w;
    // upsample theo độ sâu: 4 texel nửa phân giải gần nhất, trọng số song tuyến × giống độ sâu. Độ sâu kỳ vọng của
    // từng texel = mặt phẳng cục bộ nội suy theo 1/z (độ dốc 1 phía nhỏ hơn, theo pixel full-res) — tường nhìn xiên
    // không thành khối 2×2.
    float iz = 1.0 / z;
    float ir = izAt(vUv + vec2(uFullTexel.x, 0.0)), il = izAt(vUv - vec2(uFullTexel.x, 0.0));
    float it = izAt(vUv + vec2(0.0, uFullTexel.y)), ib = izAt(vUv - vec2(0.0, uFullTexel.y));
    vec2 g = vec2(abs(ir - iz) < abs(iz - il) ? ir - iz : iz - il, abs(it - iz) < abs(iz - ib) ? it - iz : iz - ib);
    vec2 hp = vUv / uHalfTexel - 0.5;
    vec2 f = fract(hp), base = (floor(hp) + 0.5) * uHalfTexel;
    vec2 a00 = texture2D(tAO, base).xy, a10 = texture2D(tAO, base + vec2(uHalfTexel.x, 0.0)).xy;
    vec2 a01 = texture2D(tAO, base + vec2(0.0, uHalfTexel.y)).xy, a11 = texture2D(tAO, base + uHalfTexel).xy;
    vec2 o00 = (base - vUv) / uFullTexel, oH = uHalfTexel / uFullTexel;   // vị trí texel so với pixel (px full-res)
    vec4 ze = 1.0 / max(iz + vec4(dot(g, o00), dot(g, o00 + vec2(oH.x, 0.0)), dot(g, o00 + vec2(0.0, oH.y)), dot(g, o00 + oH)), 1e-6);
    float tol = z * 0.03 + 0.1;
    vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
    w *= vec4(1.0) / (abs(vec4(a00.y, a10.y, a01.y, a11.y) - ze) / tol + 0.05);
    float ao = dot(w, vec4(a00.x, a10.x, a01.x, a11.x)) / max(dot(w, vec4(1.0)), 1e-5);
    float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, z);
    ao = mix(1.0, ao, uStrength * fade);
    gl_FragColor = uDebug > 0.5 ? vec4(vec3(ao), 1.0) : vec4(col.rgb * ao, col.a);
  }`;

const COPY_FS = /* glsl */`uniform sampler2D tColor; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tColor, vUv); }`;

// GFX2 only. Logical UVs/projection remain 0..1; texture reads are remapped
// into the occupied rectangle and clamped a half texel inside that rectangle.
// Keep the four base strings above untouched for the flag-off program contract.
const DYN_UV = /* glsl */`
  uniform vec2 uUvScale, uAoUvScale, uPoolTexel, uAoPoolTexel;
  vec2 hpSceneUV(vec2 uv) { return clamp(uv * uUvScale, uPoolTexel * 0.5, uUvScale - uPoolTexel * 0.5); }
  vec2 hpAoUV(vec2 uv) { return clamp(uv * uAoUvScale, uAoPoolTexel * 0.5, uAoUvScale - uAoPoolTexel * 0.5); }
`;
// AO_DYN_FS = AO_FS trên vùng chiếm của pool gfx2 (hpSceneUV); chú thích (kể cả neo uv0) xem trên AO_FS — giữ literal ASCII.
const AO_DYN_FS = /* glsl */`${DYN_UV}${TEX0}
  uniform sampler2D tDepth;
  uniform vec2 uFullTexel;
  uniform mat4 uProjInv;
  uniform vec2 uProjScale;      // (P[0][0], P[1][1]) * 0.5: radius m -> uv
  uniform float uIsOrtho;
  uniform float uRadius, uBias, uBiasZ, uIntensity, uMaxPx;
  varying vec2 vUv;
  // Bayer 4x4 (16 levels), no bit ops (GLSL ES 1.0)
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  vec3 viewPos(vec2 uv, float d) {
    vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    return v.xyz / v.w;
  }
  vec3 posAt(vec2 uv) { return viewPos(uv, HP_TEX0(tDepth, hpSceneUV(uv)).x); }
  void main() {
    // snap the half-res centre to a full-res depth texel centre (NEAREST tie on texel corners) - see AO_FS
    vec2 uv0 = (floor(vUv / uFullTexel - 0.5) + 0.5) * uFullTexel;
    float d = texture2D(tDepth, hpSceneUV(uv0)).x;
    if (d >= 0.99999) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }
    vec3 P = viewPos(uv0, d);
    // normal from depth: per axis take the smaller one-sided difference (never across an object edge)
    vec3 Pr = posAt(uv0 + vec2(uFullTexel.x, 0.0)), Pl = posAt(uv0 - vec2(uFullTexel.x, 0.0));
    vec3 Pt = posAt(uv0 + vec2(0.0, uFullTexel.y)), Pb = posAt(uv0 - vec2(0.0, uFullTexel.y));
    vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl;
    vec3 dy = abs(Pt.z - P.z) < abs(P.z - Pb.z) ? Pt - P : P - Pb;
    vec3 N = normalize(cross(dx, dy));
    float z = -P.z;
    vec2 rUV = uRadius * uProjScale / (uIsOrtho > 0.5 ? 1.0 : max(z, 0.1));
    float rPx = rUV.y / uFullTexel.y;
    if (rPx < 1.5) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    rUV *= min(1.0, uMaxPx / rPx);                     // screen-radius cap
    // Bayer 4x4 rotation per half-res pixel; the 4x4 box blur after this removes exactly that period
    float rot = bayer4(gl_FragCoord.xy) * 6.2831853;
    float bias = uBias * (1.0 + z * uBiasZ);
    float R2 = uRadius * uRadius;
    float sum = 0.0;
    for (int i = 0; i < AO_SAMPLES; i++) {
      float a = (float(i) + 0.5) / float(AO_SAMPLES);
      float ang = a * 6.2831853 * 2.62 + rot;          // spiral ~2.6 turns
      vec2 o = vec2(cos(ang), sin(ang)) * (a * 0.85 + 0.15) * rUV;
      vec3 Q = posAt(uv0 + o);
      vec3 v = Q - P;
      float vv = dot(v, v), vn = dot(v, N);
      float f = max(R2 - vv, 0.0);
      sum += f * f * f * max((vn - bias) / (0.01 + vv), 0.0);
    }
    float ao = max(0.0, 1.0 - sum * uIntensity / (R2 * R2 * R2) * (5.0 / float(AO_SAMPLES)));
    gl_FragColor = vec4(ao, z, 0.0, 1.0);
  }`;
const BLUR_DYN_FS = /* glsl */`${DYN_UV}${TEX0}
  uniform sampler2D tAO;
  uniform vec2 uTexel;
  uniform float uShift;
  varying vec2 vUv;
  void main() {
    vec2 c = texture2D(tAO, hpAoUV(vUv)).xy;
    float z0 = c.y, s = 0.0, w = 0.0;
    float tol = z0 * 0.035 + 0.15;
    float i0 = 1.0 / z0;
    float ir = 1.0 / HP_TEX0(tAO, hpAoUV(vUv + vec2(uTexel.x, 0.0))).y, il = 1.0 / HP_TEX0(tAO, hpAoUV(vUv - vec2(uTexel.x, 0.0))).y;
    float it = 1.0 / HP_TEX0(tAO, hpAoUV(vUv + vec2(0.0, uTexel.y))).y, ib = 1.0 / HP_TEX0(tAO, hpAoUV(vUv - vec2(0.0, uTexel.y))).y;
    float gx = abs(ir - i0) < abs(i0 - il) ? ir - i0 : i0 - il;
    float gy = abs(it - i0) < abs(i0 - ib) ? it - i0 : i0 - ib;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
      vec2 o = vec2(float(x), float(y)) + uShift;
      vec2 t = HP_TEX0(tAO, hpAoUV(vUv + o * uTexel)).xy;
      float zp = 1.0 / max(i0 + gx * o.x + gy * o.y, 1e-6);
      float k = max(0.0, 1.0 - abs(t.y - zp) / tol);
      s += t.x * k; w += k;
    }
    gl_FragColor = vec4(w > 0.0 ? s / w : c.x, z0, 0.0, 1.0);
  }`;
const COMP_DYN_FS = /* glsl */`${DYN_UV}
  uniform sampler2D tColor, tAO, tDepth;
  uniform vec2 uHalfTexel, uFullTexel;
  uniform mat4 uProjInv;
  uniform float uStrength, uFadeStart, uFadeEnd, uDebug;
  varying vec2 vUv;
  float izAt(vec2 uv) { vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, hpSceneUV(uv)).x * 2.0 - 1.0, 1.0); return -v.w / v.z; }
  void main() {
    vec4 col = texture2D(tColor, hpSceneUV(vUv));
    float d = texture2D(tDepth, hpSceneUV(vUv)).x;
    if (d >= 0.99999) { gl_FragColor = col; return; }
    vec4 vp = uProjInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    float z = -vp.z / vp.w;
    // upsample theo độ sâu: 4 texel nửa phân giải gần nhất, trọng số song tuyến × giống độ sâu. Độ sâu kỳ vọng của
    // từng texel = mặt phẳng cục bộ nội suy theo 1/z (độ dốc 1 phía nhỏ hơn, theo pixel full-res) — tường nhìn xiên
    // không thành khối 2×2.
    float iz = 1.0 / z;
    float ir = izAt(vUv + vec2(uFullTexel.x, 0.0)), il = izAt(vUv - vec2(uFullTexel.x, 0.0));
    float it = izAt(vUv + vec2(0.0, uFullTexel.y)), ib = izAt(vUv - vec2(0.0, uFullTexel.y));
    vec2 g = vec2(abs(ir - iz) < abs(iz - il) ? ir - iz : iz - il, abs(it - iz) < abs(iz - ib) ? it - iz : iz - ib);
    vec2 hp = vUv / uHalfTexel - 0.5;
    vec2 f = fract(hp), base = (floor(hp) + 0.5) * uHalfTexel;
    vec2 a00 = texture2D(tAO, hpAoUV(base)).xy, a10 = texture2D(tAO, hpAoUV(base + vec2(uHalfTexel.x, 0.0))).xy;
    vec2 a01 = texture2D(tAO, hpAoUV(base + vec2(0.0, uHalfTexel.y))).xy, a11 = texture2D(tAO, hpAoUV(base + uHalfTexel)).xy;
    vec2 o00 = (base - vUv) / uFullTexel, oH = uHalfTexel / uFullTexel;   // vị trí texel so với pixel (px full-res)
    vec4 ze = 1.0 / max(iz + vec4(dot(g, o00), dot(g, o00 + vec2(oH.x, 0.0)), dot(g, o00 + vec2(0.0, oH.y)), dot(g, o00 + oH)), 1e-6);
    float tol = z * 0.03 + 0.1;
    vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
    w *= vec4(1.0) / (abs(vec4(a00.y, a10.y, a01.y, a11.y) - ze) / tol + 0.05);
    float ao = dot(w, vec4(a00.x, a10.x, a01.x, a11.x)) / max(dot(w, vec4(1.0)), 1e-5);
    float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, z);
    ao = mix(1.0, ao, uStrength * fade);
    gl_FragColor = uDebug > 0.5 ? vec4(vec3(ao), 1.0) : vec4(col.rgb * ao, col.a);
  }`;
const COPY_DYN_FS = /* glsl */`${DYN_UV}uniform sampler2D tColor; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tColor, hpSceneUV(vUv)); }`;

function sm(fs, uniforms, defines) {
  return new THREE.ShaderMaterial({ uniforms, defines: defines || {}, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
}
function rt(w, h, opts) {
  return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, opts));
}

// Cấu hình AO theo loại camera (đo/chỉnh bằng mắt ở KNOWLEDGE §10 Đợt 3 WP5)
export const AO = {
  // maxPx: trần bán kính trên màn hình (px full-res). 90 cũ: tường sát camera có dải tối tiếp xúc rộng bất thường
  // (review WP5, pano_014_h180) — 56 giữ dải ~0,5 m ở 4-5 m, không đổi gì ở xa (rPx < 56 khi z > ~8 m).
  persp: { radius: 1.8, bias: 0.03, biasZ: 0.02, intensity: 1.0, strength: 0.72, fadeStart: 140, fadeEnd: 320, maxPx: 56 },
  ortho: { radius: 7.0, bias: 0.15, biasZ: 0.0, intensity: 1.0, strength: 0.7, fadeStart: 1e6, fadeEnd: 2e6, maxPx: 90 },
};

export class SceneAOPass extends Pass {
  constructor(scene, camera, { samples = 4, ao = true, aoSamples = 10, dynres } = {}) {
    super();
    this.scene = scene; this.camera = camera;
    this.needsSwap = true;
    this.aoEnabled = ao;
    this.sceneRT = rt(1, 1, { samples, depthBuffer: true });
    this.sceneRT.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.sceneRT.texture.name = 'HP.sceneRT';
    this.aoRT = rt(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat });
    this.blurRT = this.aoRT.clone();
    this._pi = new THREE.Matrix4();
    this.aoMat = sm(AO_FS, {
      tDepth: { value: this.sceneRT.depthTexture }, uFullTexel: { value: new THREE.Vector2() }, uProjInv: { value: this._pi },
      uProjScale: { value: new THREE.Vector2() }, uIsOrtho: { value: 0 }, uRadius: { value: 1 }, uBias: { value: 0 }, uBiasZ: { value: 0 }, uIntensity: { value: 1 }, uMaxPx: { value: 56 },
    }, { AO_SAMPLES: aoSamples });
    this.blurMat = sm(BLUR_FS, { tAO: { value: this.aoRT.texture }, uTexel: { value: new THREE.Vector2() }, uShift: { value: 0 } });
    this.compMat = sm(COMP_FS, {
      tColor: { value: this.sceneRT.texture }, tAO: { value: this.aoRT.texture }, tDepth: { value: this.sceneRT.depthTexture },
      uHalfTexel: { value: new THREE.Vector2() }, uFullTexel: { value: new THREE.Vector2() }, uProjInv: { value: this._pi }, uStrength: { value: 1 }, uFadeStart: { value: 1 }, uFadeEnd: { value: 2 }, uDebug: { value: 0 },
    });
    this.copyMat = sm(COPY_FS, { tColor: { value: this.sceneRT.texture } });
    this.quad = new FullScreenQuad(this.copyMat);
    this._clear = new THREE.Color();
    if (dynres) { this.dynres = dynres; dynres.attach(this, { ao: AO_DYN_FS, blur: BLUR_DYN_FS, comp: COMP_DYN_FS, copy: COPY_DYN_FS }); }
  }
  setSize(w, h) {
    if (this.dynres) return this.dynres.resize(w, h);
    this.sceneRT.setSize(w, h);
    const hw = Math.max(1, Math.ceil(w / 2)), hh = Math.max(1, Math.ceil(h / 2));
    this.aoRT.setSize(hw, hh); this.blurRT.setSize(hw, hh);
    this.aoMat.uniforms.uFullTexel.value.set(1 / w, 1 / h);
    this.blurMat.uniforms.uTexel.value.set(1 / hw, 1 / hh);
    this.compMat.uniforms.uHalfTexel.value.set(1 / hw, 1 / hh);
    this.compMat.uniforms.uFullTexel.value.set(1 / w, 1 / h);
  }
  render(renderer, writeBuffer) {
    if (this.dynres) this.dynres.apply();
    renderer.setRenderTarget(this.sceneRT);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    this.post(renderer, this.renderToScreen ? null : writeBuffer);
  }
  // phần SAU khi đã có ảnh cảnh + depth trong sceneRT: AO (nếu bật) rồi ghép/chép ra `out` — tách riêng để đo GPU
  post(renderer, out) {
    if (!this.aoEnabled) {
      this.quad.material = this.copyMat;
      renderer.setRenderTarget(out); this.quad.render(renderer);
      return;
    }
    const cam = this.camera, ortho = !!cam.isOrthographicCamera, P = ortho ? AO.ortho : AO.persp;
    this._pi.copy(cam.projectionMatrixInverse);
    const u = this.aoMat.uniforms, e = cam.projectionMatrix.elements;
    u.uProjScale.value.set(e[0] * 0.5, e[5] * 0.5);
    u.uIsOrtho.value = ortho ? 1 : 0;
    u.uRadius.value = P.radius; u.uBias.value = P.bias; u.uBiasZ.value = P.biasZ; u.uIntensity.value = P.intensity;
    u.uMaxPx.value = P.maxPx;
    const c = this.compMat.uniforms;
    c.uStrength.value = P.strength; c.uFadeStart.value = P.fadeStart; c.uFadeEnd.value = P.fadeEnd;
    this.quad.material = this.aoMat; renderer.setRenderTarget(this.aoRT); this.quad.render(renderer);
    // mờ 2 lần: aoRT → blurRT (lệch 0) → aoRT (lệch +1); compMat đọc aoRT
    const bu = this.blurMat.uniforms;
    this.quad.material = this.blurMat;
    bu.tAO.value = this.aoRT.texture; bu.uShift.value = 0; renderer.setRenderTarget(this.blurRT); this.quad.render(renderer);
    bu.tAO.value = this.blurRT.texture; bu.uShift.value = 1; renderer.setRenderTarget(this.aoRT); this.quad.render(renderer);
    this.quad.material = this.compMat; renderer.setRenderTarget(out); this.quad.render(renderer);
  }
}

// Đo GPU (ms/lần) của fn() lặp n lần: đồng bộ bằng readPixels 1 px của RT đích (gl.finish của Chrome KHÔNG chờ GPU
// xong — đo bằng finish ra 0,01 ms vô nghĩa). Công cụ QA (__hp.post.timeAO()).
const _px = new Uint16Array(4);
export function timePass(renderer, fn, n = 60, target = null) {
  const sync = () => { if (target) renderer.readRenderTargetPixels(target, 0, 0, 1, 1, _px); else renderer.getContext().finish(); };
  fn(); sync();
  const t0 = performance.now();
  for (let i = 0; i < n; i++) fn();
  sync();
  return (performance.now() - t0) / n;
}
