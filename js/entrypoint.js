// js/entrypoint.js — D2-13 (DOT2_SPEC §D2-13): điểm vào biết được TRƯỚC khi dựng thế giới.
// Hàm THUẦN, ĐỒNG BỘ: không DOM, không mạng, không đọc biến toàn cục (assets.js truyền location.hash +
// hp3d.lastPos vào ngay lúc nạp module — PRELOAD_HINT chạy trước mọi await nên không được await gì ở đây).
// Thứ tự: '#khu=<id>' hợp lệ → toạ độ SPAWNS; KHÔNG có link + hp3d.lastPos hợp lệ → 'last'; còn lại
// ('#meet=', hash lạ, #khu sai, dữ liệu cũ/hỏng) → tâm (0, 0) — vị trí thật khi đó do máy chủ quyết.
import { PLAY_RADIUS } from './shared/constants.js';
import { SPAWNS } from './shared/spawns.js';

export const LAST_POS_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;   // '< 30 ngày' (main.js ghi t = Date.now())
const KHU_RE = /^#khu=([A-Za-z0-9_]+)$/;                       // cùng dạng id với js/shared/invite.js parseInvite

// hp3d.lastPos = {x, z, t} do main.js ghi (làm tròn 1 m). Chỉ nhận khi đủ 3 số hữu hạn, trong vùng chơi và
// chưa quá 30 ngày; mọi thứ khác (JSON hỏng, toạ độ lạ, đồng hồ chạy ngược) = coi như chưa có vị trí cũ.
function readLastPos(lastPosJson, playRadius) {
  let v = lastPosJson;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return null; } }
  if (!v || typeof v !== 'object') return null;
  const x = v.x, z = v.z, t = v.t;
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(t)) return null;
  if (x * x + z * z > playRadius * playRadius) return null;   // ngoài vùng chơi = dữ liệu cũ/hỏng (iOS: vùng nhỏ hơn)
  const age = Date.now() - t;
  if (!(age >= 0 && age < LAST_POS_MAX_AGE_MS)) return null;   // tương lai hoặc ≥ 30 ngày
  return { x, z };
}

// playRadius: vùng chơi của MÁY NÀY (mặc định đĩa chung 1588 m; iOS truyền đĩa nhỏ hơn — js/build_radius.js): điểm
// #khu / vị trí cuối nằm ngoài vùng đã dựng → tâm, không thả người chơi xuống chỗ chưa có thế giới.
export function entryPoint(hash, lastPosJson, spawns, playRadius = PLAY_RADIUS) {
  const h = typeof hash === 'string' ? hash : '';
  if (h) {
    // Có hash: chỉ link khu hợp lệ mới rời tâm. '#meet=' (vị trí do máy chủ + người tạo quyết) và hash lạ → tâm.
    const m = KHU_RE.exec(h);
    const list = Array.isArray(spawns) ? spawns : SPAWNS;
    const s = m ? list.find((sp) => sp && sp.id === m[1].toLowerCase()) : null;
    if (s && Number.isFinite(s.x) && Number.isFinite(s.z) && s.x * s.x + s.z * s.z <= playRadius * playRadius) return { x: s.x, z: s.z, src: 'khu' };
    return { x: 0, z: 0, src: 'center' };
  }
  const p = readLastPos(lastPosJson, playRadius);
  return p ? { x: p.x, z: p.z, src: 'last' } : { x: 0, z: 0, src: 'center' };
}

// Khung D2-2 (js/dot2.js gọi init khi thế giới xong) — D2-13 không cần làm gì thêm ở đó.
export function init() {}
