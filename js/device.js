// ============ NHẬN DIỆN THIẾT BỊ & PHÂN TẦNG CHẤT LƯỢNG ============
// Module RIÊNG (không phụ thuộc gì) để world.js / assets.js / main.js cùng dùng mà KHÔNG tạo vòng lặp import.
//
// BÀI HỌC (kiểm toán 2026-09-05): CẢM ỨNG KHÔNG PHẢI DẤU HIỆU MÁY YẾU. Laptop RTX 4060 màn 4K cảm ứng
// từng bị xếp vào LITE chỉ vì maxTouchPoints > 0 → khoá 30 fps, render 1/4 độ phân giải, tắt bóng/AA/bloom,
// nạp model lite texture 512 px. Từ nay: cảm ứng CHỈ quyết định UI (HAS_TOUCH); chất lượng quyết định bằng TIER.
//
// TIER  0 = GPU phần mềm / rất yếu        1 = điện thoại hoặc máy yếu  (LITE)
//       2 = iGPU hiện đại / desktop thường  3 = GPU rời mạnh
// Ép tay: menu đồ hoạ hoặc ?quality=full|lite|auto cũ.
import { loadGraphicsSettings, saveGraphicsSettings } from './graphics_settings.js';
import { installTexCap, iosTexCap } from './tex_cap.js';

export const HAS_TOUCH = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
export const IS_MOBILE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
  || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));   // iPad iOS13+ giả dạng macOS
// iPhone/iPad (mọi trình duyệt trên iOS đều là WebKit). Không phải "máy yếu": WebKit giới hạn cứng bộ nhớ
// WebGL/GPU mỗi tab — vượt là iOS giết tab, Safari tải lại trang về màn chào (29/10 iPhone 15 Pro Max ở TIER 2).
export const IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)
  || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

// Chuỗi GPU đọc từ một canvas TẠM. KHÔNG bao giờ gọi getContext trên canvas game để "kiểm tra":
// canvas chỉ có 1 context, tạo sớm là WebGLRenderer tạo sau nhận lại context cũ và MẤT HẾT attribute
// (đo được: powerPreference 'default', antialias sai). Context tạm giải phóng ngay bằng WEBGL_lose_context.
export const GPU_NAME = (() => {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { powerPreference: 'high-performance' })
      || c.getContext('webgl', { powerPreference: 'high-performance' });
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rs = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return rs;
  } catch (e) { return ''; }
})();

const CORES = navigator.hardwareConcurrency || 8;
const MEM = navigator.deviceMemory || 8;   // Chrome trần 8 — chỉ tin khi báo NHỎ

export const QUALITY_PREF = (() => {
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'full' || q === 'lite' || q === 'auto') return q;
  try {
    const s = localStorage.getItem('hp3d.quality');
    if (s === 'full' || s === 'lite') return s;
  } catch (e) { }
  return 'auto';
})();
export const GRAPHICS = loadGraphicsSettings();
export function setQualityPref(v) {
  try {
    if (v === 'auto') localStorage.removeItem('hp3d.quality');
    else localStorage.setItem('hp3d.quality', v);
  } catch (e) { }
  GRAPHICS.quality = v === 'full' ? 'high' : v === 'lite' ? 'low' : 'auto';
  saveGraphicsSettings(GRAPHICS);
}

// GPU phần mềm (headless/máy ảo/driver hỏng) → TIER 0
const RE_SOFT = /SwiftShader|llvmpipe|Software|Basic Render|Microsoft Basic|Mesa OffScreen/i;
// Trình duyệt đang vẽ WebGL bằng CPU (tăng tốc phần cứng tắt/không dùng được) — màn tiêu đề cảnh báo + hướng dẫn bật lại.
// Đo 21/10/2026: máy i5-12400F + RTX 5060 (quán net), Chrome 155 "WebGL: Software only" (SwANGLE) → fps rất thấp kể cả Nhẹ.
export const SOFTWARE_GL = RE_SOFT.test(GPU_NAME);
// GPU rời mạnh → TIER 3 (Radeon RX/Pro/VII là card rời; "Radeon(TM) 890M Graphics" là iGPU → KHÔNG khớp)
// Safari exposes the generic "Apple GPU" instead of Chrome's "Apple M…"/Metal.
// The iOS safety default below takes priority over this GPU classification.
const RE_DGPU = /NVIDIA|GeForce|\bRTX\b|Radeon (RX|Pro|VII)|Radeon\(TM\) (RX|Pro)|Apple (?:M\d|GPU)|Arc\(TM\) [AB]\d{3}|Intel.*Arc/i;
// GPU di động/iGPU cũ thật sự yếu → TIER 1
const RE_WEAK = /Mali-[T4-7]\d*|Mali-G[1-5]\d\b|Adreno(\(TM\))? [1-5]\d\d\b|PowerVR|Intel\(R\) HD Graphics [2-5]\d{3}|\bGMA\b/i;
const RE_MODERN_MOBILE = /Adreno.*[6-9]\d\d|Mali-G(?:6\d|7\d|8\d)|Immortalis|Apple GPU/i;

export const TIER = (() => {
  // Local QA only: measure every tier on each physical adapter without spoofing
  // the renderer string. Normal quality selection remains the product API.
  const qa = new URLSearchParams(location.search);
  if (qa.get('qa') === '1' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const tier = qa.get('qaTier');
    if (/^[0123]$/.test(tier || '')) return +tier;
  }
  const urlQuality = new URLSearchParams(location.search).get('quality');
  if (urlQuality === 'full') return 3;
  if (urlQuality === 'lite') return 1;
  // iOS (hotfix phone-D 18/11): WebKit kills the tab at T2 memory; a saved Vừa/Cao or "full" preference must not
  // lift the tier above LITE. Only an explicit ?quality=full (above) overrides.
  if (IS_IOS) return GRAPHICS.quality === 'low' || QUALITY_PREF === 'lite' || !RE_SOFT.test(GPU_NAME) ? 1 : 0;
  if (GRAPHICS.quality === 'high') return 3;
  if (GRAPHICS.quality === 'medium') return 2;
  if (GRAPHICS.quality === 'low') return 1;
  if (QUALITY_PREF === 'full') return 3;
  if (QUALITY_PREF === 'lite') return 1;
  if (RE_SOFT.test(GPU_NAME)) return 0;
  if (RE_WEAK.test(GPU_NAME)) return 1;
  // Chủ dự án 04/11: Android Adreno/Mali/Immortalis hoặc GPU chưa rõ mặc định Nhẹ; lựa chọn rõ ràng ở trên vẫn thắng.
  if (/Android/i.test(navigator.userAgent) && (/Adreno|Mali|Immortalis/i.test(GPU_NAME)
    || (!RE_WEAK.test(GPU_NAME) && !RE_DGPU.test(GPU_NAME) && !RE_MODERN_MOBILE.test(GPU_NAME)))) return 1;
  if (RE_DGPU.test(GPU_NAME)) return 3;
  if (RE_MODERN_MOBILE.test(GPU_NAME)) return 2;
  if (CORES <= 4 || MEM <= 4) return 1;
  return 2;                                      // GPU chưa rõ: mức vừa, không suy ra yếu từ cảm ứng/mobile
})();
export const LITE = TIER <= 1;
// iOS TIER 1 only: globalThis.__hpTexCap downscales large procedural atlases/horizon before upload (js/tex_cap.js,
// hotfix phone-D). Android/PC: no global, the call sites keep their old path.
installTexCap(iosTexCap({ ios: IS_IOS, tier: TIER }));

// NÚM CHẤT LƯỢNG ÁNH SÁNG (Đợt 3 WP5) — NGUỒN DUY NHẤT, chỉ theo TIER (không bao giờ theo cảm ứng).
//  post: chuỗi hậu kỳ (scene RT MSAA + AO + bloom + tone/grade) — TIER ≥ 2; TIER ≤ 1 vẽ thẳng ra màn hình nhưng
//        CÙNG tone mapping/grade (CustomToneMapping) nên màu khớp mọi đường vẽ.
//  ao: AO theo độ sâu nửa độ phân giải. Đo trên Radeon 890M (KNOWLEDGE §10 Đợt 3 WP5): 0,25-0,32 ms GPU ở 1280×720 → bật
//      cả TIER 2 (ngưỡng SPEC ≤ 2,5 ms); aoSamples ít hơn ở TIER 2.
//  shadowMap/shadowBox: bản đồ bóng và nửa cạnh hộp bóng (m). envSize: cạnh cubemap bầu trời nướng PMREM.
//  clouds: lớp mây thủ tục trên vòm trời (rất rẻ — chỉ tắt ở TIER 0 phần mềm).
export const GFX = {
  post: TIER >= 2,
  msaa: TIER >= 2 ? 4 : 0,
  ao: TIER >= 2,
  aoSamples: TIER >= 3 ? 12 : 8,
  shadowMap: TIER >= 3 ? 2048 : 1024,
  shadowBox: TIER >= 3 ? 110 : 70,
  envSize: TIER >= 2 ? 128 : 64,
  clouds: TIER >= 1,
};

// Chrome/Edge trên laptop 2 GPU bám adapter mà Windows gán (thường iGPU); WebGL powerPreference KHÔNG đổi
// được card trên Windows (đo 2026-09-05: RTX 4060 nằm không, WebGL chạy Radeon 890M). Khi thấy iGPU trên
// máy nhiều nhân → gợi ý người chơi chỉnh Windows Graphics Settings (main.js hiện toast 1 lần).
export const IGPU_ON_BIG_MACHINE = !IS_MOBILE && CORES >= 8 && !RE_DGPU.test(GPU_NAME)
  && /Radeon\(TM\) \d{3}M|Radeon\(TM\) Graphics|Intel.*(Iris|UHD|Xe|HD Graphics)/i.test(GPU_NAME);

try {
  console.info('[device] GPU:', GPU_NAME || '?', '| TIER', TIER, '| LITE', LITE, '| touch', HAS_TOUCH,
    '| mobile', IS_MOBILE, '| cores', CORES, '| pref', QUALITY_PREF);
} catch (e) { }
