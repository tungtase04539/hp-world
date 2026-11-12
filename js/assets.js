import { Box3, Vector3, RGBAFormat, UnsignedByteType, NearestFilter, LinearFilter, REVISION } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { IS_MOBILE, LITE, TIER, GRAPHICS } from './device.js';
import { fetchGlbParts } from './glbparts.js';
import { lmReplaced } from './lm/registry.js';   // LMPROC đợt 2: GLB bị địa danh tự dựng thay — không preload, không đăng ký
import { entryPoint } from './entrypoint.js';    // D2-13: điểm vào (#khu= / vị trí cuối của máy này) biết trước khi dựng thế giới
import { SPAWNS } from './shared/spawns.js';
import { LM } from './mapdata.js';               // tâm địa danh — CHỈ để xếp thứ tự preload, không phải toạ độ đặt model
import { configureN1Assets } from './n1_assets.js';
export { IS_MOBILE };   // re-export: traffic.js/world.js đang import từ đây
// Shared with the asset scanner/build pipeline: both source and lite must exist at ASSETS_SHA.
export const N2_FILES = ['assets/n2/phuong_do_male.glb', 'assets/n2/phuong_do_female.glb', 'assets/n2/hai_dang_male.glb', 'assets/n2/hai_dang_female.glb', 'assets/n2/long_van_male.glb', 'assets/n2/long_van_female.glb', 'assets/n2/anh_trang_bien_male.glb', 'assets/n2/anh_trang_bien_female.glb', 'assets/n2/pho_cang_male.glb', 'assets/n2/pho_cang_female.glb', 'assets/n2/cong_so_male.glb', 'assets/n2/cong_so_female.glb', 'assets/n2/tet_male.glb', 'assets/n2/tet_female.glb', 'assets/n2/trung_thu_male.glb', 'assets/n2/trung_thu_female.glb'];
// Split outfits and shared bodies must be visible to the asset scanner and release packager.
export const N2_SPLIT_FILES = ['assets/n2s/N1_body_male.glb', 'assets/n2s/anh_trang_bien_male.glb', 'assets/n2s/cong_so_male.glb', 'assets/n2s/hai_dang_male.glb', 'assets/n2s/long_van_male.glb', 'assets/n2s/pho_cang_male.glb', 'assets/n2s/phuong_do_male.glb', 'assets/n2s/tet_male.glb', 'assets/n2s/trung_thu_male.glb', 'assets/n2s/N1_body_female.glb', 'assets/n2s/anh_trang_bien_female.glb', 'assets/n2s/cong_so_female.glb', 'assets/n2s/hai_dang_female.glb', 'assets/n2s/long_van_female.glb', 'assets/n2s/pho_cang_female.glb', 'assets/n2s/phuong_do_female.glb', 'assets/n2s/tet_female.glb', 'assets/n2s/trung_thu_female.glb'];
export const N1_FILES = { male: 'assets/N1_Nam.glb', female: 'assets/N1_Nu.glb' };

// ============================================================
// Bộ nạp công trình GLB chất lượng cao — tải thông minh:
//  - TẢI NGẦM TRONG WORKER ngay khi đăng ký (chạy song song với buildWorld ~30 s đồng bộ — trước đây
//    mạng rảnh đúng lúc CPU bận nhất, preload chỉ bắt đầu sau khi dựng xong thế giới)
//  - PRELOAD cụm trung tâm ở màn chờ; STREAMING công trình xa khi lại gần (1 cái/lúc)
//  - HIỆN MODEL KHÔNG KHỰNG: model mới đặt ở layer ẩn → renderer.compileAsync (shader) → initTexture
//    rải 1 texture/khung → mới đưa về layer 0. Trước đây khung đầu tiên nhìn thấy model phải biên dịch
//    shader (~45 ms/chương trình) + upload mọi texture 4096² (35-45 ms/tấm) cùng lúc → khựng 100-330 ms.
//  - CDN jsDelivr ghim SHA (immutable, edge toàn cầu); bản LITE ở assets_lite/ (chỉ tier ≤ 1)
//  - LOD ĐỊA DANH (tier ≥ 2): sau khi bản gốc hiện, tải ngầm bản assets_lite làm "twin" cùng chỗ; ngoài
//    LOD_FAR hiện twin, về dưới LOD_NEAR hiện lại bản gốc (nguyên vẹn). Bóng: chỉ mesh trong CAST_RADIUS đổ bóng.
//  - báo tiến trình % để hiển thị trên màn chờ
// ============================================================

if (MeshoptDecoder.useWorkers) MeshoptDecoder.useWorkers(2);   // decode hình học ở WORKER (đã kiểm chứng r160)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const REGISTRY = [];
let toastFn = null;
let progressFn = null;
let _renderer = null, _camera = null, _scene = null;
let _compileRT = () => null;   // RT của đường vẽ thật (composer: sceneRT, NoToneMapping + linear) — main.js truyền vào

// File GLB nặng nằm ở nhánh assets-storage. Trên web dùng CDN jsDelivr (cache immutable + edge toàn cầu)
// thay cho raw.githubusercontent (không phải CDN, cache ngắn → "tải lại" mỗi lần vào).
const IS_LOCAL = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
// Ghim theo COMMIT SHA (không dùng tên nhánh) → jsDelivr cache IMMUTABLE + đồng nhất trên mọi edge.
// PHẢI cập nhật SHA này mỗi khi đổi asset (= HEAD nhánh assets-storage). Kiểm: tools/check_assets.mjs.
export const ASSETS_SHA = '89b1f8c528c54688f85b9a2a654a0babceec4c51';
export const NPCM_FILES = Object.freeze(['assets/npcm/C_t0.glb',
  'assets/npcm/C_t2.glb',
  'assets/npcm/captain/hero_lite.glb',
  'assets/npcm/captain/hero_t2.glb',
  'assets/npcm/captain/hero_t3.glb',
  'assets/npcm/captain/l0.glb',
  'assets/npcm/captain/l1.glb',
  'assets/npcm/clips/f_me.glb',
  'assets/npcm/clips/f_y.glb',
  'assets/npcm/clips/m_e.glb',
  'assets/npcm/clips/m_y.glb',
  'assets/npcm/coba/hero_lite.glb',
  'assets/npcm/coba/hero_t2.glb',
  'assets/npcm/coba/hero_t3.glb',
  'assets/npcm/coba/l0.glb',
  'assets/npcm/coba/l1.glb',
  'assets/npcm/dieu_bt/hero_lite.glb',
  'assets/npcm/dieu_bt/hero_t2.glb',
  'assets/npcm/dieu_bt/hero_t3.glb',
  'assets/npcm/dieu_bt/l0.glb',
  'assets/npcm/dieu_bt/l1.glb',
  'assets/npcm/guide/hero_lite.glb',
  'assets/npcm/guide/hero_t2.glb',
  'assets/npcm/guide/hero_t3.glb',
  'assets/npcm/guide/l0.glb',
  'assets/npcm/guide/l1.glb',
  'assets/npcm/hue_nhanghi/hero_lite.glb',
  'assets/npcm/hue_nhanghi/hero_t2.glb',
  'assets/npcm/hue_nhanghi/hero_t3.glb',
  'assets/npcm/hue_nhanghi/l0.glb',
  'assets/npcm/hue_nhanghi/l1.glb',
  'assets/npcm/impostor_t0.glb',
  'assets/npcm/impostor_t1.glb',
  'assets/npcm/impostor_t2.glb',
  'assets/npcm/impostor_t3.glb',
  'assets/npcm/loc_ho/hero_lite.glb',
  'assets/npcm/loc_ho/hero_t2.glb',
  'assets/npcm/loc_ho/hero_t3.glb',
  'assets/npcm/loc_ho/l0.glb',
  'assets/npcm/loc_ho/l1.glb',
  'assets/npcm/sau_bien3/hero_lite.glb',
  'assets/npcm/sau_bien3/hero_t2.glb',
  'assets/npcm/sau_bien3/hero_t3.glb',
  'assets/npcm/sau_bien3/l0.glb',
  'assets/npcm/sau_bien3/l1.glb',
  'assets/npcm/thao_hoa/hero_lite.glb',
  'assets/npcm/thao_hoa/hero_t2.glb',
  'assets/npcm/thao_hoa/hero_t3.glb',
  'assets/npcm/thao_hoa/l0.glb',
  'assets/npcm/thao_hoa/l1.glb',
  'assets/npcm/tour_hong/hero_lite.glb',
  'assets/npcm/tour_hong/hero_t2.glb',
  'assets/npcm/tour_hong/hero_t3.glb',
  'assets/npcm/tour_hong/l0.glb',
  'assets/npcm/tour_hong/l1.glb',
  'assets/npcm/tour_lam/hero_lite.glb',
  'assets/npcm/tour_lam/hero_t2.glb',
  'assets/npcm/tour_lam/hero_t3.glb',
  'assets/npcm/tour_lam/l0.glb',
  'assets/npcm/tour_lam/l1.glb',
  'assets/npcm/tour_minh/hero_lite.glb',
  'assets/npcm/tour_minh/hero_t2.glb',
  'assets/npcm/tour_minh/hero_t3.glb',
  'assets/npcm/tour_minh/l0.glb',
  'assets/npcm/tour_minh/l1.glb',
  'assets/npcm/tour_nu/hero_lite.glb',
  'assets/npcm/tour_nu/hero_t2.glb',
  'assets/npcm/tour_nu/hero_t3.glb',
  'assets/npcm/tour_nu/l0.glb',
  'assets/npcm/tour_nu/l1.glb']);
const JSDELIVR = 'https://cdn.jsdelivr.net/gh/tungtase04539/hp-world@' + ASSETS_SHA + '/';
const RAWGH = 'https://raw.githubusercontent.com/tungtase04539/hp-world/assets-storage/';
// jsDelivr GIỚI HẠN 20MB/file → 3 công trình bản gốc >20MB dùng raw.githubusercontent (không giới hạn).
// Cloudflare ('pages') GIỚI HẠN 25 MiB/tệp → tools/build_pages.mjs phát hành mọi bản gốc OVERSIZE dưới dạng
// `<tệp>.part0…partN` (cắt nguyên byte, KHÔNG nén lại — js/glbparts.js) và fetchBuffer nối lại. Bản lite không bao giờ chia.
// Thêm tệp vào đây = nó được chia phần ở bản dựng Cloudflare (tools/asset_urls.mjs parseOversize đọc đúng dòng này).
const OVERSIZE = new Set(['assets/n2/anh_trang_bien_female.glb', 'assets/n2/anh_trang_bien_male.glb', 'assets/n2/cong_so_female.glb', 'assets/n2/cong_so_male.glb', 'assets/n2/hai_dang_female.glb', 'assets/n2/hai_dang_male.glb', 'assets/n2/long_van_female.glb', 'assets/n2/long_van_male.glb', 'assets/n2/pho_cang_female.glb', 'assets/n2/pho_cang_male.glb', 'assets/n2/phuong_do_female.glb', 'assets/n2/phuong_do_male.glb', 'assets/n2/tet_female.glb', 'assets/n2/tet_male.glb', 'assets/n2/trung_thu_female.glb', 'assets/n2/trung_thu_male.glb']);
// BỘ ASSET NHẸ cho máy yếu/điện thoại (assets_lite/, sinh bằng tools/make_lite_assets.sh, ĐÃ ĐẨY lên
// assets-storage 2026-09-05 — trước đó chưa bao giờ được đẩy nên mọi máy LITE gặp 404 rồi tải lại bản gốc).
// LITE giờ = TIER ≤ 1 (device.js) — laptop cảm ứng KHÔNG còn bị đưa vào đây. Lite lỗi → forceFull thử lại NGAY.
// chỉ bản gốc quá khổ (>20MB) mới cần raw.githubusercontent
//
// NGUỒN GLB — MỘT quy tắc theo hostname (21/10/2026: repo chuyển RIÊNG TƯ → jsDelivr/raw.githubusercontent hết đọc được):
//   'cdn'   = CHỈ mirror GitHub Pages *.github.io (trong lúc chuyển; mã nhánh không có GLB): jsDelivr ghim SHA, OVERSIZE qua raw.
//   'local' = localhost/127.0.0.1: tệp local như trước.
//   'pages' = MỌI host khác — Cloudflare <tên>.<subdomain>.workers.dev (bản chính, 21/10/2026), *.pages.dev, tên miền riêng, IP LAN, bản sao
//             dist tự host: GLB CÙNG origin ('assets/…', 'assets_lite/…' do tools/build_pages.mjs đóng vào bản dựng) +
//             '?v=<ASSETS_SHA>' (tên tệp giữ nguyên qua các lần đổi asset; _headers cache bất biến 1 năm → khoá cache đổi theo SHA).
//   Mặc định là 'pages' vì sau khi repo riêng tư jsDelivr/raw không còn phục vụ được — host lạ mà rơi vào 'cdn' sẽ không có GLB
//   nào (phản biện 21/10/2026). Tên miền riêng sau này: không phải sửa gì ở đây.
// Vì sao hostname mà không đọc version.json: PRELOAD_HINT bấm tải NGAY lúc nạp module (trước mọi await) — cần biết nguồn
// đồng bộ. Kiểm thử (CHỈ localhost/127.0.0.1, host khác bỏ qua): ?assetsrc=pages (giả lập Cloudflare Pages) /
// ?assetsrc=cdn (giả lập mirror GitHub) — tools/qa/pages_net.mjs.
const CDN_HOST = /\.github\.io$/i;
export const ASSET_SRC = (() => {
  if (CDN_HOST.test(location.hostname)) return 'cdn';
  if (!IS_LOCAL) return 'pages';
  let f = null;
  try { f = new URLSearchParams(location.search).get('assetsrc'); } catch (e) { }
  return f === 'pages' || f === 'cdn' ? f : 'local';
})();
const cdnURL = (u) => (ASSET_SRC === 'local' ? u
  : ASSET_SRC === 'pages' ? u + '?v=' + ASSETS_SHA
  : (OVERSIZE.has(u) ? RAWGH : JSDELIVR) + u);
export const assetURL = (url, forceFull) => cdnURL((LITE && !forceFull) ? url.replace(/^assets\//, 'assets_lite/') : url);
// Bản lite của CÙNG model (twin LOD xa cho tier ≥ 2): luôn assets_lite/ — OVERSIZE chỉ áp cho tên bản gốc.
export const assetLiteURL = (url) => cdnURL(url.replace(/^assets\//, 'assets_lite/'));
configureN1Assets(N1_FILES, assetURL, assetLiteURL, fetchBuffer);

// Cụm quanh ĐIỂM VÀO (D2-13: #khu= / vị trí cuối của máy này / tâm) tải NGAY ở màn chờ; công trình xa để streaming.
const PRELOAD_RADIUS = GRAPHICS.data ? 220 : 320;
const PRELOAD_PARALLEL = LITE ? 1 : 4;     // chất lượng theo TIER; cảm ứng chỉ quyết định UI
const STREAM_PARALLEL = 1;                      // trong game: 1 cái/lúc để không giật khung hình khi parse
const FETCH_PARALLEL = LITE || GRAPHICS.data ? 1 : 4;
const MOBILE_TEX_MAX = 512;                     // px — trần texture GLB khi tier ≤ 1 (điện thoại/máy yếu)
const TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
const HIDE_LAYER = 31;                          // layer camera không vẽ: giấu model trong lúc biên dịch/upload
// LOD ĐỊA DANH (tier ≥ 2): bản gốc trong LOD_NEAR m, xa hơn LOD_FAR đổi sang twin assets_lite (trễ 30 m chống nhấp
// nháy khi đứng đúng ranh). Bản gốc KHÔNG đụng 1 byte (quy tắc chủ dự án); đối chứng ảnh FULL vs LITE ở KNOWLEDGE
// (dd)/(df): không phân biệt được ngay cả ở cự ly gần → ở >250 m càng không. Tier ≤ 1 đã nạp file lite từ đầu.
const LOD_NEAR = 250, LOD_FAR = 280;
// Ngoài CAST_RADIUS mesh địa danh không đổ bóng: hộp bóng chỉ ±70/±110 m quanh người chơi (daynight.js) — caster xa
// hơn chỉ tốn shadow pass (đo: Quán hoa ×5 = 1,5M tam giác mỗi lần cập nhật bóng). Twin lite không bao giờ đổ bóng.
const CAST_RADIUS = 160;
const LOD_TICK_MS = 500;
// Cỡ map roughness/metalness sau khi thu (tier ≤ 1 và twin LOD) — xem trimDetailMaps.
const DETAIL_MAP_PX = 64;

// ---------- Tải ngầm trong Worker (mạng chạy khi main thread đang bận buildWorld) ----------
const FETCH_TIMEOUT_MS = 60000;               // một request treo không chiếm pool vô hạn
// Shared by the worker and main-thread fallback. Only idle time is bounded;
// large GLBs may take minutes while the response continues making progress.
async function fetchWithIdleTimeout(url, idleMs) {
  const controller = new AbortController();
  let timer;
  const reset = () => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), idleMs);
  };
  reset();
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    reset();
    if (!response.body) return await response.arrayBuffer();
    const reader = response.body.getReader();
    try {
      const chunks = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.byteLength) { reset(); chunks.push(value); size += value.byteLength; }
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      return bytes.buffer;
    } finally { reader.releaseLock(); }
  } finally { clearTimeout(timer); }
}
let fetchWorker = (() => {
  try {
    const src = 'const q=[];let active=0;const MAX=' + FETCH_PARALLEL + ';'
      + fetchWithIdleTimeout.toString()
      + 'function next(){while(active<MAX&&q.length){const j=q.shift();active++;const t0=Date.now();'
      + 'fetchWithIdleTimeout(j.url,' + FETCH_TIMEOUT_MS + ')'
      + '.then(b=>{self.postMessage({id:j.id,buf:b,t0,t1:Date.now()},[b]);})'
      + '.catch(e=>{self.postMessage({id:j.id,error:String(e&&e.message||e),t0,t1:Date.now()});})'
      + '.finally(()=>{active--;next();});}}'
      + 'self.onmessage=e=>{if(e.data.ping){self.postMessage({pong:1});return;}q.push(e.data);next();};';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    try { return new Worker(url); } finally { URL.revokeObjectURL(url); }
  } catch (e) { return null; }
})();
const _pending = new Map();
let _fid = 0;
const _fetchLog = [];   // chẩn đoán: {url, started, done, bytes|error} — mốc Date.now() (worker chạy song song buildWorld)
export function assetFetchLog() { return _fetchLog; }
// Worker chỉ KHỞI ĐỘNG được khi luồng chính nhả nhịp; buildWorld chạy đồng bộ 30-45 s ngay sau các import →
// main.js `await workerReady()` TRƯỚC buildWorld (đo 2026-09-05: không chờ thì mọi fetch bắt đầu SAU khi dựng xong).
let _readyResolve = null;
const _readyP = new Promise((r) => { _readyResolve = r; });
export function workerReady(timeoutMs = 800) {
  if (!fetchWorker) return Promise.resolve(false);
  return Promise.race([_readyP, new Promise((r) => setTimeout(() => r(false), timeoutMs))]);
}
if (fetchWorker) {
  fetchWorker.postMessage({ ping: 1 });
  fetchWorker.onmessage = (e) => {
    if (e.data.pong) { if (_readyResolve) _readyResolve(true); return; }
    const p = _pending.get(e.data.id);
    if (!p) return;
    _pending.delete(e.data.id);
    _fetchLog.push({ url: p.url, started: e.data.t0, done: e.data.t1, bytes: e.data.buf ? e.data.buf.byteLength : 0, error: e.data.error || null });
    if (e.data.error) p.reject(new Error(e.data.error)); else p.resolve(e.data.buf);
  };
  fetchWorker.onerror = (event) => {
    event?.preventDefault?.();     // lỗi đã được chuyển thành retry, không báo thành lỗi dựng world
    if (!fetchWorker) return;
    fetchWorker.terminate(); fetchWorker = null;
    if (_readyResolve) _readyResolve(false);
    for (const p of _pending.values()) p.reject(new Error('Asset worker failed'));
    _pending.clear();           // các lượt retry dùng fetch trên main thread, không gửi vào worker đã chết
  };
}
// Bản gốc OVERSIZE ở chế độ 'pages' (Cloudflare): tải theo phần rồi nối (js/glbparts.js). 'local'/'cdn' tải nguyên tệp.
function fetchBuffer(url) {
  if (ASSET_SRC === 'pages' && OVERSIZE.has(url.split('?')[0])) return fetchGlbParts(url, fetchOne);
  return fetchOne(url);
}
const _inflight = new Map();
function fetchOne(url) {
  const abs = new URL(url, location.href).href;   // worker Blob có base URL blob: → URL tương đối KHÔNG resolve được
  if (_inflight.has(abs)) return _inflight.get(abs);
  const started = Date.now();
  const p = fetchWorker ? new Promise((resolve, reject) => {
    const id = ++_fid;
    _pending.set(id, { resolve, reject, url });
    fetchWorker.postMessage({ id, url: abs });
  }) : (async () => {
    try {
      const buf = await fetchWithIdleTimeout(abs, FETCH_TIMEOUT_MS);
      _fetchLog.push({ url, started, done: Date.now(), bytes: buf.byteLength, error: null });
      return buf;
    } catch (err) {
      _fetchLog.push({ url, started, done: Date.now(), bytes: 0, error: String(err.message || err) });
      throw err;
    }
  })();
  _inflight.set(abs, p);
  const clear = () => _inflight.delete(abs);
  p.then(clear, clear);         // lỗi không được cache: lần thử lại phải thực sự gửi request mới
  return p;
}

// Hạ cỡ texture cho máy yếu NGAY sau khi load (canvas downscale) + giải phóng ảnh gốc khỏi RAM.
// TIER ≥ 2 (desktop/iGPU hiện đại): GIỮ NGUYÊN 100% texture gốc theo yêu cầu chủ dự án — chân dung
// ở Nhà hát lớn (emissive 4096²) từng bị thu về 512² trên chính máy chủ dự án vì tier sai.
export function shrinkTexturesForMobile(root) {
  if (TIER >= 2) return;
  const seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      trimDetailMaps(m);
      for (const slot of TEX_SLOTS) {
        const t = m[slot];
        if (!t || !t.image || seen.has(t)) continue;
        seen.add(t);
        downscaleTexture(t, MOBILE_TEX_MAX);
      }
    }
  });
}
// Map chi tiết bề mặt (vô hình ở cự ly chơi trên máy yếu và ở >250 m với twin LOD): normal → bỏ hẳn; roughness +
// metalness → THU VỀ 64² thay vì bỏ. Bỏ hẳn là SAI: glTF Meshy không ghi metallicFactor ⇒ GLTFLoader mặc định
// metalness 1.0, mất map là cả công trình thành KIM LOẠI (đo 2026-09-06: banner đỏ Nhà hát lớn ở LITE xỉn/mất).
// 64² giữ đúng giá trị trung bình, RAM không đáng kể; 2 slot thường dùng chung 1 texture → lần 2 tự no-op.
function trimDetailMaps(m) {
  if (m.normalMap) { m.normalMap = null; m.needsUpdate = true; }
  for (const k of ['roughnessMap', 'metalnessMap']) if (m[k] && m[k].image) downscaleTexture(m[k], DETAIL_MAP_PX);
}
// Thu nhỏ 1 texture bằng canvas (bố cục UV giữ nguyên) rồi giải phóng ảnh gốc khỏi RAM.
function downscaleTexture(t, maxPx) {
  const img = t.image, w = img.width || 0, h = img.height || 0;
  if (w <= maxPx && h <= maxPx) return;
  const s = maxPx / Math.max(w, h);
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * s)); cv.height = Math.max(1, Math.round(h * s));
  try {
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    t.image = cv;
    if (img.close) img.close();           // ImageBitmap: giải phóng RAM ngay
    t.needsUpdate = true;
  } catch (e) { /* texture lạ → giữ nguyên */ }
}

// GỢI Ý TẢI SỚM: registerModel chỉ chạy ở CUỐI buildWorld (đo: giây ~40 của 53 s dựng) — cụm trung tâm biết
// trước thì bấm tải ngay lúc nạp module, worker bắt đầu từ giây ~1 (sau `await workerReady()` của main.js).
// Đổi danh sách công trình preload → cập nhật ở đây (tools/check_assets.mjs kiểm URL tồn tại trên CDN).
// BẢN QUYỀN (chủ dự án 21/10/2026, "tuyệt đối không sao chép"): các GLB dựng từ ảnh báo chí / web / không rõ nguồn bị GỠ
// (danh sách + bằng chứng: KNOWLEDGE §1 + ip_glb_audit.json trong thư mục làm việc ngoài repo). Chờ bản TỰ DỰNG thay thế.
// Tệp vẫn giữ trên máy chủ dự án (ngoài repo phát hành) — chỉ không nạp, không phát hành.
// lechan: chủ dự án 22/10/2026 cho DÙNG LẠI (chấp nhận rủi ro nguồn ảnh không rõ) — tượng GLB trên bệ tự dựng js/lm/lechan.js.
export const IP_REMOVED = new Set(['baotang', 'dennghe', 'dentamky', 'dinhhk', 'moto', 'phuong_a', 'phuong_c', 'phuong_d',
  'quanhoa', 'thptnq', 'trienlam', 'viettiep', 'viettiep_raw'].map((n) => 'assets/' + n + '.glb'));
const PRELOAD_HINT = ['assets/nhahat.glb', 'assets/quanhoa.glb', 'assets/lechan.glb', 'assets/nhatho.glb', 'assets/buudien.glb',
  'assets/baotang.glb', 'assets/ga.glb', 'assets/thptnq.glb', 'assets/dennghe.glb', 'assets/nhnn.glb'];

// D2-13: ĐIỂM VÀO đọc ĐỒNG BỘ lúc nạp module (trước mọi await) — chỉ location.hash + localStorage, mọi lỗi/bị chặn → tâm.
const ENTRY = (() => {
  let hash = '', last = null;
  try { hash = location.hash || ''; } catch (e) { }
  try { last = localStorage.getItem('hp3d.lastPos'); } catch (e) { }
  try { return entryPoint(hash, last, SPAWNS); } catch (e) { return { x: 0, z: 0, src: 'center' }; }
})();
// Vị trí model gợi ý = tâm địa danh (js/mapdata.js, một nguồn; mặc định khoá trùng tên tệp GLB) — CHỈ để xếp thứ tự tải.
const HINT_LM = { nhahat: 'opera', nhatho: 'cathedral', buudien: 'postoffice', baotang: 'museum', ga: 'station_bldg' };
const hintDist = (u) => {
  const b = u.replace(/^.*\//, '').replace(/\.glb$/, '');
  const p = LM[HINT_LM[b] || b];
  return p ? (p[0] - ENTRY.x) * (p[0] - ENTRY.x) + (p[1] - ENTRY.z) * (p[1] - ENTRY.z) : Infinity;
};
// Điểm vào = TÂM → giữ NGUYÊN thứ tự gốc (A/B: danh sách request y hệt bản trước D2-13). Khác tâm → model gần
// điểm vào tải trước; sort ổn định nên model không rõ vị trí (Infinity) giữ nguyên thứ tự tương đối và xuống cuối.
const HINTS = ENTRY.src === 'center' ? PRELOAD_HINT : PRELOAD_HINT.slice().sort((a, b) => hintDist(a) - hintDist(b));
const _hinted = new Map();
for (const u of HINTS.filter((x) => !IP_REMOVED.has(x) && !lmReplaced(x)
  && (hintDist(x) < PRELOAD_RADIUS * PRELOAD_RADIUS || x === 'assets/nhahat.glb' || x === 'assets/lechan.glb'))) {
  const p = fetchBuffer(assetURL(u, false));
  p.catch(() => { });
  _hinted.set(u, p);
}

// main.js gọi sau khi tạo renderer/camera/scene (TRƯỚC buildWorld) — cần cho compileAsync/initTexture.
// compileRT(): RT mà cảnh THẬT SỰ vẽ vào (null = màn hình). Biến thể program phụ thuộc RT đang gắn lúc compile
// (tone mapping + output colour space) → compile với target null trong khi composer vẽ vào sceneRT = biên dịch
// biến thể KHÔNG BAO GIỜ dùng rồi khung đầu lại biên dịch biến thể thật (khựng 92-168 ms khi GLB lộ diện).
export function attachRenderer(renderer, camera, scene, compileRT) {
  _renderer = renderer; _camera = camera; _scene = scene;
  if (compileRT) _compileRT = compileRT;
}

// def: { url, name, x, z, radius, preload, place(gltfScene) }
export function registerModel(def) {
  if (IP_REMOVED.has(def.url)) { console.info('[asset] gỡ vì bản quyền, chờ bản tự dựng:', def.url); return; }
  if (lmReplaced(def.url)) { console.info('[asset] địa danh tự dựng thay GLB (js/lm/registry.js; ?lmproc=off = GLB cũ):', def.url); return; }
  const isCentral = (def.x - ENTRY.x) * (def.x - ENTRY.x) + (def.z - ENTRY.z) * (def.z - ENTRY.z) < PRELOAD_RADIUS * PRELOAD_RADIUS;   // D2-13: quanh ĐIỂM VÀO
  const d = { ...def, state: 'idle', preload: def.preload || isCentral, buf: _hinted.get(def.url) || null };
  _hinted.delete(def.url);          // giữ và dùng lại cả hint của model được streaming sau này
  if (d.preload) {                 // bấm nút tải NGAY (worker) — buildWorld đang bận nhưng mạng thì rảnh
    d.buf = d.buf || fetchBuffer(assetURL(d.url, false));
    d.buf.catch(() => { });        // lỗi xử lý ở start() (404 lite → thử bản gốc)
  }
  REGISTRY.push(d);
}

let loadingCount = 0;
const _reveal = [];   // hàng đợi hiện model: { roots, textures, compiled }

function start(d) {
  if (d.state !== 'idle') return;
  d.state = 'loading';
  loadingCount++;
  if (toastFn && d.name && !d.forceFull && !d.fails) toastFn(`⏳ Đang tải ${d.name}…`);
  const p = (d.buf && !d.forceFull) ? d.buf : fetchBuffer(assetURL(d.url, d.forceFull));
  d.buf = null;
  p.then(async (buf) => {
    // Không nối parse GLB nặng vào cùng chuỗi microtask cập nhật màn chờ.
    if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
    else await new Promise((resolve) => setTimeout(resolve, 0));
    return new Promise((res, rej) => loader.parse(buf, '', res, rej));
  })
    .then((gltf) => onLoaded(d, gltf))
    .catch((err) => onFail(d, err));
}

// Tải hỏng: THỬ LẠI CÓ GIỚI HẠN + giãn cách (w22 phản biện A: trước đây state 'idle' + pump() ngay → preload hỏng tải lại
// liên tục ~20 lần/s; với GLB chia phần mỗi lần là nguyên part0 24 MiB — đo 1940 lần/100 s ≈ 46 GB). Thử tối đa
// ASSET_MAX_TRIES lần (bản đang dùng: gốc hoặc lite), cách 2 s rồi 8 s; lỗi dữ liệu vĩnh viễn (err.permanent — js/glbparts.js:
// magic/cỡ phần sai, tải lại cùng URL không thể khác) → bỏ cuộc NGAY. Hết lượt → state 'failed': không ai khởi động lại
// (pump/updateAssets chỉ nhặt 'idle'), pumpLite coi như đã xong, assetsBusy() lặng. Lite → bản gốc vẫn chuyển NGAY, đếm lại từ 0.
const ASSET_MAX_TRIES = 3;
const ASSET_RETRY_MS = [2000, 8000];
let _retrying = 0;               // số model đang chờ thử lại (assetsBusy tính là bận)
function onFail(d, err) {
  loadingCount--;
  d.state = 'idle';
  if (LITE && !d.forceFull) {
    d.forceFull = true;            // bản lite hỏng/thiếu → bản GỐC, thử lại NGAY (không đợi tick 0.4 s)
    d.fails = 0;
    console.warn('[asset] lite lỗi, chuyển bản gốc:', d.url, err && err.message);
    start(d);
    return;
  }
  d.fails = (d.fails || 0) + 1;
  const permanent = !!(err && err.permanent);
  if (permanent || d.fails >= ASSET_MAX_TRIES) {
    d.state = 'failed';
    console.error(`asset load ${d.url}: bỏ cuộc sau ${d.fails} lần${permanent ? ' (lỗi dữ liệu, thử lại vô ích)' : ''}`, err);
  } else {
    d.state = 'retry';
    _retrying++;
    const ms = ASSET_RETRY_MS[Math.min(d.fails - 1, ASSET_RETRY_MS.length - 1)];
    console.warn(`asset load ${d.url}: lỗi lần ${d.fails}/${ASSET_MAX_TRIES}, thử lại sau ${ms / 1000} s`, err && err.message);
    setTimeout(() => { _retrying--; d.state = 'idle'; if (d.preload) pump(); }, ms);
  }
  report();
  pump();
}

// ---------- Vật liệu GLB theo ánh sáng ngày/đêm (Đợt 3 WP5) ----------
// Mọi GLB Meshy có emissiveFactor [1,1,1] (đo bằng đọc JSON GLB, scratchpad WP5/glbmats.cjs):
//  - 6 file emissive map ĐEN THUẦN (~134 MB VRAM vô ích): bỏ map + emissive = 0 TRƯỚC khi biên dịch (key cố định).
//  - 4 file emissive map giống albedo (tự sáng → phẳng bẹt dưới nắng, phát sáng như đèn lồng lúc nửa đêm):
//    emissiveIntensity = 0 ban ngày, tăng dần về đêm (= đèn pha chiếu mặt tiền) — daynight gọi setGlbLighting.
//  - nhahat: chân dung Bác Hồ là emissive CỐ Ý (KNOWLEDGE §5.6) — KHÔNG ĐỤNG MỘT GIÁ TRỊ NÀO.
// IBL: scene.environment nay là PMREM của CHÍNH vòm trời (daynight) — tự tối về đêm; GLB còn nhận cả đèn bán cầu
// (Lambert chỉ có bán cầu) nên envMapIntensity < 1 để ánh sáng nền không bị cộng đôi so với phố xung quanh.
const _base = (url) => url.replace(/^.*\//, '').replace(/\.glb$/, '');
const EMIS_BLACK = new Set(['buudien', 'dennghe', 'dentamky', 'dinhhk', 'nhnn', 'lechan']);
const EMIS_SELFLIT = new Set(['baotang', 'thptnq', 'quanhoa', 'nhatho']);
const EMIS_KEEP = new Set(['nhahat']);
export const GLB_ENV_INTENSITY = 0.5;
const SELF_LIT_NIGHT = 0.42;
const _selfLit = [];          // material tự sáng (đèn pha đêm)
let _lastNight = -1;
function applyGlbMaterialPolicy(root, url) {
  const key = _base(url);
  const seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m || seen.has(m) || !m.isMeshStandardMaterial) continue;
      seen.add(m);
      if (EMIS_KEEP.has(key) || !m.emissiveMap) continue;
      if (EMIS_BLACK.has(key)) {
        m.emissiveMap.dispose(); m.emissiveMap = null; m.emissive.setRGB(0, 0, 0); m.needsUpdate = true;
      } else if (EMIS_SELFLIT.has(key)) {
        m.emissiveIntensity = Math.max(0, _lastNight) * SELF_LIT_NIGHT;
        _selfLit.push(m);
      }
    }
  });
}
// envMapIntensity: ghi SAU d.place() — các hàm place của world.js (nhà hát, nhà thờ, Quán hoa, Lê Chân…) tự đặt
// envMapIntensity 0,85 khi duyệt model; ghi trước place thì bản gốc thành 0,85 còn bản lite 0,5 → sáng/tối nhảy mỗi
// lần đổi LOD (review WP5). Duyệt cả các root mới (bản clone dùng chung material nhưng phòng khi place clone material).
function applyGlbEnv(roots) {
  for (const root of roots) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
        if (m && m.isMeshStandardMaterial) m.envMapIntensity = GLB_ENV_INTENSITY;
      }
    });
  }
}
// daynight.update gọi mỗi khung; chỉ ghi khi đổi > 0,5% (vài chục material). Hiển thị không phụ thuộc phơi sáng thích
// nghi (post.js HP_UNLIT_K bù cho mọi emissive).
export function setGlbLighting(night) {
  if (Math.abs(night - _lastNight) < 0.005) return;
  _lastNight = night;
  for (let i = 0; i < _selfLit.length; i++) _selfLit[i].emissiveIntensity = night * SELF_LIT_NIGHT;
}

function onLoaded(d, gltf) {
  d.state = 'done';
  loadingCount--;
  try {
    applyGlbMaterialPolicy(gltf.scene, d.url);   // trước shrink: map đen bỏ luôn, khỏi thu nhỏ vô ích
    shrinkTexturesForMobile(gltf.scene);
    // nhận diện root GLB sau place() (bản clone Quán hoa ×5 cũng có — clone() sao chép userData)
    gltf.scene.userData.lodKey = d.url;
    const before = _scene ? new Set(_scene.children) : null;
    d.place(gltf.scene);
    const roots = before ? _scene.children.filter((o) => !before.has(o)) : [];
    applyGlbEnv([gltf.scene, ...roots]);          // SAU place (xem applyGlbEnv) — bản gốc = bản lite = GLB_ENV_INTENSITY
    // Asset readiness is diagnostic only. Player-facing HUD toasts are reserved
    // for gameplay events, so keep this out of the visible toast pipeline.
    if (d.name) console.info('[assets] ready', d.name);
    if (_renderer && before) {
      // Mọi object mới đặt vào scene (kể cả bản clone — Quán hoa ×5) → giấu ở layer ẩn cho tới khi
      // shader đã biên dịch (compileAsync = KHR_parallel_shader_compile, không chặn) và texture đã upload.
      if (roots.length) {
        queueReveal(roots);
        trackLod(d, roots);
      }
    }
  } catch (e) {
    console.error('place', d.url, e);
  }
  report();
  pump();
}

// Giấu roots ở layer ẩn → compileAsync → pumpAssetUploads upload texture rải khung → layer 0 → onDone().
function queueReveal(roots, onDone) {
  const texs = new Set();
  for (const r of roots) {
    r.traverse((o) => {
      if (!o.isMesh) return;
      o.layers.set(HIDE_LAYER);
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
        if (!m) continue;
        for (const s of TEX_SLOTS) if (m[s] && m[s].image) texs.add(m[s]);
      }
    });
  }
  const item = { roots, textures: [...texs], compiled: false, onDone };
  _reveal.push(item);
  // compile() duyệt traverseVisible → object phải visible; layer ẩn không ảnh hưởng.
  // compile (phần đồng bộ của compileAsync) đọc RT đang gắn để chọn biến thể → gắn RT của đường vẽ thật quanh lời gọi.
  const prevRT = _renderer.getRenderTarget();
  _renderer.setRenderTarget(_compileRT());
  let ps;
  try { ps = roots.map((r) => _renderer.compileAsync(r, _camera, _scene)); } catch (e) { ps = []; }
  _renderer.setRenderTarget(prevRT);
  Promise.all(ps)
    .catch(() => { })
    .then(() => { item.compiled = true; });
}

// Share the existing pre-Start frame budget with late procedural content.
// Already-uploaded textures are cheap no-ops in Three; no second uploader runs.
export function queueWarmTextures(textures, { signal, deadlineAt = Infinity } = {}) {
  if (!_renderer || signal?.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const item = { roots: [], textures: [...new Set(textures)], compiled: true, onDone: finish, deadlineAt };
    function finish() { signal?.removeEventListener('abort', cancel); resolve(); }
    function cancel() {
      const index = _reveal.indexOf(item);
      if (index >= 0) { item.textures.length = 0; item.onDone = null; _reveal.splice(index, 1); }
      if (_strip?.owner === item) {
        // An abandoned partial image must be initialized again by its first
        // real user, never sampled as though every strip had been uploaded.
        _strip.t.needsUpdate = true; _strip = null;
      }
      finish();
    }
    signal?.addEventListener('abort', cancel, { once: true });
    _reveal.push(item);
  });
}

// Gọi MỖI KHUNG từ main.js: upload đúng 1 texture (2048² ≈ 8-13 ms, 4096² ≈ 35-45 ms) rồi hiện model
// ở khung kế tiếp. Không còn khung 100-330 ms khi công trình đầu tiên lọt vào tầm nhìn.
// W2-F (đo lộ trình 60 s xe máy Quang Trung NGAY sau Bắt đầu, 890M): 10-13 khung 34-74 ms trong 2 s đầu đều là upload
// texture GLB (texSubImage2D 4096²). Nay: budgetMs > 0 (main.js truyền khi CHƯA Bắt đầu — màn chờ che cảnh, vệt tiến
// trình chạy bằng CSS compositor) → upload LIÊN TIẾP tới hết ngân sách/khung để hàng đợi cạn trước khi vào game; sau
// Bắt đầu: texture LỚN (≥ 2048²) cách nhau ≥ 2 khung (không 2 khung nặng liền nhau — giật cảm nhận rõ hơn 1 khung lẻ).
// UPLOAD CHIA DẢI (WebGL2): texture lớn (≥ 2048²) không đẩy 1 phát 35-45 ms nữa — initTexture cấp phát texStorage2D +
// tham số (bỏ qua lần đẩy điểm ảnh bằng cách tạm thay state.texSubImage2D), rồi mỗi khung đẩy 1 DẢI ~6 MB hàng ảnh bằng
// texSubImage2D(…, x, y, w, h, …, ImageBitmap) + UNPACK_SKIP_ROWS (WebGL2 cho phép chọn hình chữ nhật con của
// TexImageSource), dải cuối → generateMipmap. Model vẫn ở layer ẩn tới khi đủ dải → không ai thấy texture dở dang.
// Chỉ ảnh flipY=false RGBA8 (mọi texture GLTF); còn lại → initTexture nguyên khối như cũ.
const STRIP_BYTES = 6 * 1024 * 1024;
let _strip = null;
// beginSplit chặn state.texSubImage2D (nội bộ riêng đã kiểm với three r186) trong lúc initTexture — bản three khác: dùng đường
// tải nguyên khối cũ cho chắc (phản biện W2-F), kiểm lại chi tiết initTexture/texSubImage2D trước khi nới REVISION.
const SPLIT_OK_REV = REVISION === '186';
function canSplit(t) {
  const im = t.image;
  return !!(SPLIT_OK_REV && _renderer && im && typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap
    && im.width <= _renderer.capabilities.maxTextureSize && im.height <= _renderer.capabilities.maxTextureSize
    && !t.flipY && t.format === RGBAFormat && t.type === UnsignedByteType && !t.isCompressedTexture && !(t.mipmaps && t.mipmaps.length));
}
function beginSplit(t) {
  const st = _renderer.state, orig = st.texSubImage2D;
  st.texSubImage2D = () => {};
  try { _renderer.initTexture(t); } catch (e) { st.texSubImage2D = orig; return false; }
  st.texSubImage2D = orig;
  const im = t.image;
  _strip = { t, y: 0, W: im.width, H: im.height, rows: Math.max(32, Math.floor(STRIP_BYTES / (im.width * 4))) };
  return true;
}
function stepSplit() {
  const S = _strip, gl = _renderer.getContext(), st = _renderer.state, t = S.t;
  const tex = _renderer.properties.get(t).__webglTexture;
  if (!tex || gl.isContextLost()) { _strip = null; return; }
  const h = Math.min(S.rows, S.H - S.y);
  st.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!t.premultiplyAlpha);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, t.unpackAlignment);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, S.y);
  try { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, S.y, S.W, h, gl.RGBA, gl.UNSIGNED_BYTE, t.image); } catch (e) { console.warn('[asset] upload dải lỗi', e); }
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  S.y += h;
  if (S.y >= S.H) {
    if (t.generateMipmaps && t.minFilter !== NearestFilter && t.minFilter !== LinearFilter) gl.generateMipmap(gl.TEXTURE_2D);
    _strip = null;
  }
  st.unbindTexture();
}
let _bigGap = 0;
export function pumpAssetUploads(budgetMs = 0) {
  const t0 = budgetMs > 0 ? performance.now() : 0;
  if (_bigGap > 0) _bigGap--;
  for (;;) {
    if (_strip) {
      if (performance.now() >= _strip.owner?.deadlineAt) {
        _strip.t.needsUpdate = true; _strip = null; continue;
      }
      stepSplit();
      if (!budgetMs || performance.now() - t0 > budgetMs) return;
      continue;
    }
    // A compiling GLB at the head must not block independent warm textures.
    // Keep ordinary reveal order; only ready warm entries may bypass that head.
    const it = _reveal[0]?.compiled ? _reveal[0] : _reveal.find(item => item.compiled && item.deadlineAt !== undefined);
    if (!it) return;
    if (performance.now() >= it.deadlineAt) {
      _reveal.splice(_reveal.indexOf(it), 1); it.onDone?.(); continue;
    }
    const t = it.textures[0];
    if (t) {
      const im = t.image, big = im && (im.width || 0) * (im.height || 0) >= 2048 * 2048;
      if (big && canSplit(t)) {
        it.textures.shift();
        if (beginSplit(t)) { _strip.owner = it; if (!budgetMs) return; continue; }   // initTexture (không điểm ảnh) chiếm khung này
        try { _renderer.initTexture(t); } catch (e) { }
      } else {
        if (!budgetMs && big && _bigGap > 0) return;
        it.textures.shift();
        try { _renderer.initTexture(t); } catch (e) { }
        if (big) _bigGap = 2;
      }
    } else {
      for (const r of it.roots) r.traverse((o) => { if (o.isMesh) o.layers.set(0); });
      _reveal.splice(_reveal.indexOf(it), 1);
      if (it.onDone) it.onDone();
    }
    if (!budgetMs || performance.now() - t0 > budgetMs) return;
  }
}
// autoQuality bỏ qua các cửa sổ đo trong lúc còn tải/hiện model (khựng streaming từng làm máy mạnh bị hạ cấp).
export function assetsBusy() { return loadingCount > 0 || _reveal.length > 0 || liteLoading || _retrying > 0; }

// ---------- LOD địa danh + cull caster bóng ----------
// d.lod = { state: 'pending' | 'loading' | 'ready' | 'failed' | 'none',
//           roots: [{ full, lite, cx, cz, d, far, cast }] }   — 1 phần tử/root GLB (Quán hoa: 5)
const _box = new Box3(), _vec = new Vector3();
let liteLoading = false;

function trackLod(d, roots) {
  const fulls = [];
  for (const r of roots) r.traverse((o) => { if (o.userData.lodKey === d.url) fulls.push(o); });
  if (!fulls.length) return;
  d.lod = {
    state: TIER >= 2 ? 'pending' : 'none',   // tier ≤ 1 đã là file lite: chỉ cull caster
    roots: fulls.map((full) => {
      const c = _box.setFromObject(full).getCenter(_vec);
      return { full, lite: null, cx: c.x, cz: c.z, d: Infinity, far: false, cast: true };
    }),
  };
}

// 1 bản lite/lúc và KHÔNG tranh với bản gốc: chỉ khi không còn model nào đang tải/hiện và preload đã xong hết.
// Ưu tiên model XA NHẤT: đang vẽ ~300k tam giác chỉ để hiện vài trăm pixel, đổi sang lite lợi ngay.
function pumpLite() {
  if (liteLoading || loadingCount > 0 || _reveal.length || _retrying || REGISTRY.some((d) => d.preload && d.state !== 'done' && d.state !== 'failed')) return;
  let best = null, bd = -1;
  for (const d of REGISTRY) {
    if (!d.lod || d.lod.state !== 'pending') continue;
    const dist = Math.min(...d.lod.roots.map((r) => r.d));
    if (dist > bd) { bd = dist; best = d; }
  }
  if (best) startLite(best);
}

function startLite(d) {
  const L = d.lod;
  L.state = 'loading';
  liteLoading = true;
  fetchBuffer(assetLiteURL(d.url))
    .then((buf) => new Promise((res, rej) => loader.parse(buf, '', res, rej)))
    .then((gltf) => onLiteLoaded(d, gltf))
    .catch((err) => { L.state = 'failed'; console.warn('[lod] lite lỗi, giữ bản gốc:', d.url, err && err.message); })
    .finally(() => { liteLoading = false; });
}

function onLiteLoaded(d, gltf) {
  const L = d.lod;
  gltf.scene.userData.lodLite = d.url;
  applyGlbMaterialPolicy(gltf.scene, d.url);   // cùng chính sách emissive với bản gốc (clone dùng chung material)
  applyGlbEnv([gltf.scene]);                   // cùng envMapIntensity với bản gốc (bản lite không qua place())
  const lites = L.roots.map((r, i) => {
    // cùng parent + cùng transform local = cùng hệ toạ độ với bản gốc (lite sinh từ chính file gốc, chỉ giảm lưới)
    const lite = i === 0 ? gltf.scene : gltf.scene.clone(true);
    lite.position.copy(r.full.position);
    lite.quaternion.copy(r.full.quaternion);
    lite.scale.copy(r.full.scale);
    let src = null;
    r.full.traverse((o) => { if (o.isMesh && !src) src = o; });
    lite.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = src ? src.receiveShadow : true;
      const mt = o.material;
      if (mt) {
        // map + emissive giữ 1024² của file lite (màn 4K PR 2: mặt tiền 50 m ở 250 m ≈ 500 px, 512² sẽ nhoè thấy
        // được); normal/roughness/metalness 1024² là chi tiết dưới 1 px ở cự ly đó (đo: 13 file = 50 texture 1024²
        // = +266 MB ước tính, một nửa là các map này) → trimDetailMaps.
        trimDetailMaps(mt);
        for (const k of ['map', 'roughnessMap', 'metalnessMap']) if (mt[k]) mt[k].anisotropy = 8;
      }
    });
    (r.full.parent || _scene).add(lite);
    return lite;
  });
  // compileAsync duyệt traverseVisible → twin phải visible trong lúc biên dịch/upload (giấu bằng layer);
  // ẩn ngay khi lộ diện, tick LOD kế tiếp quyết định hiện bản nào.
  queueReveal(lites, () => {
    lites.forEach((lite, i) => { lite.visible = false; L.roots[i].lite = lite; });
    L.state = 'ready';
  });
}

function lodTick(p) {
  for (const d of REGISTRY) {
    const L = d.lod;
    if (!L) continue;
    let near = null;
    for (const r of L.roots) {
      r.d = Math.hypot(p.x - r.cx, p.z - r.cz);
      if (r.lite) {
        if (r.far ? r.d < LOD_NEAR : r.d > LOD_FAR) r.far = !r.far;
        r.full.visible = !r.far;
        r.lite.visible = r.far;
      }
      if (r.d < CAST_RADIUS && (!near || r.d < near.d)) near = r;
    }
    // chỉ root GẦN NHẤT trong CAST_RADIUS của mỗi model đổ bóng (Quán hoa ×5 → 1 caster thay vì 5)
    for (const r of L.roots) {
      const cast = r === near;
      if (r.cast === cast) continue;
      r.cast = cast;
      r.full.traverse((o) => { if (o.isMesh) o.castShadow = cast; });
    }
  }
  if (!GRAPHICS.data) pumpLite();
}

// Chẩn đoán (console: `(await import('./js/assets.js')).assetLodStats()`): trạng thái twin + cự ly + caster từng root.
export function assetLodStats() {
  const pairs = [];
  for (const d of REGISTRY) {
    if (!d.lod) continue;
    for (const r of d.lod.roots) pairs.push({ name: d.name, d: Math.round(r.d), far: r.far, cast: r.cast, lite: d.lod.state });
  }
  return { pairs, liteLoading };
}

function report() {
  const pre = REGISTRY.filter((d) => d.preload);
  const done = pre.filter((d) => d.state === 'done').length;
  if (progressFn) progressFn(done, pre.length);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('hp3d:asset-progress', { detail: {
      done, total: pre.length, failed: pre.filter((d) => d.state === 'failed').length,
      retrying: pre.filter((d) => d.state === 'retry').length,
      // Body bytes đã nhận đủ, không phải transfer hay tổng dung lượng tải cả thành phố.
      bodyBytes: _fetchLog.reduce((s, r) => s + r.bytes, 0),
    } }));
  }
}

export function assetLoadStats() {
  return REGISTRY.map(({ url, x, z, preload, state, fails, forceFull }) => ({ url, x, z, preload, state, fails: fails || 0, forceFull: !!forceFull }));
}

// Lấp đầy pool preload song song
function pump() {
  if (loadingCount >= PRELOAD_PARALLEL) return;
  const next = REGISTRY.find((d) => d.preload && d.state === 'idle');
  if (next) { start(next); pump(); }
}

// initAssets(toast, onProgress?) → khởi động preload cụm trung tâm song song.
// onProgress(done, total) để cập nhật thanh tiến trình màn chờ.
export function initAssets(toast, onProgress) {
  toastFn = toast;
  progressFn = onProgress || null;
  report();
  pump();
}

let acc = 0, _lodAt = 0;
export function updateAssets(dt, playerPos) {
  // LOD + caster theo ĐỒNG HỒ THẬT (bẫy KNOWLEDGE dc: dt game bị clamp 0.05 → máy yếu tick càng chậm)
  const now = performance.now();
  if (now - _lodAt >= LOD_TICK_MS) { _lodAt = now; lodTick(playerPos); }
  acc += dt;
  if (acc < 0.4) return;
  acc = 0;
  // trong game: giới hạn số cái tải song song để parse không làm giật khung
  if (loadingCount >= STREAM_PARALLEL) return;
  // ưu tiên model GẦN người chơi nhất trong bán kính
  let best = null, bd = Infinity;
  for (const d of REGISTRY) {
    if (d.state !== 'idle') continue;
    const r = d.radius || 1500;
    const dist2 = (playerPos.x - d.x) ** 2 + (playerPos.z - d.z) ** 2;
    if (dist2 < r * r && dist2 < bd) { bd = dist2; best = d; }
  }
  if (best) start(best);
}
