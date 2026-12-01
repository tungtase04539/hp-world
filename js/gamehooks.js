// js/gamehooks.js — móc trò chơi dùng chung cho MỌI gói việc client của Đợt 1 (DOT1_SPEC §2.9, D1-2).
// Module THUẦN: không DOM, không three, không mạng → `node --test` nạp được.
//
// Vì sao có tệp này: từ Đợt 1, `js/main.js` CHỈ được sửa ở D1-2. Mọi WP sau (bánh xe câu, tủ đồ, ghế đá,
// bạn bè, hiệu ứng xe…) gắn vào đây thay vì sửa vòng lặp chính. Không provider nào đăng ký = game y hệt trước.
//
// Tên móc hợp lệ: 'frame' | 'prompt' | 'camera' | 'worldReady' | 'mount' | 'emote' | 'chatMode'.
// `emit` không bao giờ ném: lỗi của một listener chỉ làm listener đó hỏng (console.warn MỘT lần cho mỗi hàm).

const hooks = new Map();          // name → Set<fn> (giữ thứ tự đăng ký)
const providers = [];             // hàm cung cấp tương tác, gọi theo thứ tự đăng ký
let poseProvider = null;          // CHỈ một provider tư thế; gọi setPose lần nữa = thay
const warned = new WeakSet();     // mỗi fn chỉ cảnh báo một lần, không spam console mỗi khung

// Lỗi của listener/provider: nuốt + cảnh báo một lần. Không bao giờ để lỗi của module phụ làm hỏng game.
function warnOnce(fn, err) {
  if (warned.has(fn)) return;
  warned.add(fn);
  try { console.warn('[hp hooks] một móc Đợt 1 bị lỗi (chỉ báo một lần):', err); } catch (e) { /* console hỏng: bỏ qua */ }
}

// Đăng ký một listener. Trả hàm gỡ (gọi nhiều lần vô hại).
export function on(name, fn) {
  if (typeof fn !== 'function') return () => {};
  const key = String(name);
  let set = hooks.get(key);
  if (!set) { set = new Set(); hooks.set(key, set); }
  set.add(fn);
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    const s = hooks.get(key);
    if (!s) return;
    s.delete(fn);
    if (!s.size) hooks.delete(key);
  };
}

// Gọi mọi listener của một móc. Chụp bản sao danh sách trước khi gọi: listener tự gỡ mình giữa chừng vẫn an toàn.
// Không bao giờ ném ra ngoài (kể cả console.warn hỏng).
export function emit(name, ...args) {
  const set = hooks.get(String(name));
  if (!set || !set.size) return;
  for (const fn of [...set]) {
    try { fn(...args); } catch (err) { warnOnce(fn, err); }
  }
}

// Đăng ký provider tương tác: fn(pos, ctx) → [{ kind, label, d, run(ctx) }, …]. Trả hàm gỡ.
export function addInteraction(fn) {
  if (typeof fn !== 'function') return () => {};
  providers.push(fn);
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    const i = providers.indexOf(fn);
    if (i >= 0) providers.splice(i, 1);
  };
}

// Gộp mục tương tác từ MỌI provider. Bỏ mục thiếu `run` hoặc `d` không hữu hạn; provider ném lỗi thì bỏ qua
// provider đó (các provider còn lại vẫn chạy). Việc chọn mục gần nhất (d nhỏ nhất, hoà thì mục sẵn có của main
// thắng) do main.js làm — hàm này chỉ trả danh sách đã lọc.
export function interactions(pos, ctx) {
  const out = [];
  for (const fn of [...providers]) {
    let list;
    try { list = fn(pos, ctx); } catch (err) { warnOnce(fn, err); continue; }
    if (!Array.isArray(list)) continue;
    for (const it of list) {
      if (!it || typeof it.run !== 'function' || !Number.isFinite(it.d)) continue;
      out.push(it);
    }
  }
  return out;
}

// NQTAIL1: the host enables angle-first arbitration only near an entrance sign.
// Keep mounted actions and explicit provider priorities, and break angle ties
// by the original distance rule (including its stable tie order).
export function preferFacingInteraction(best, candidate, pos, ctx) {
  if (!best) return true;
  if (!Number.isFinite(best.d)) return false;
  if (best.d < 0 || candidate.d < 0) return candidate.d < best.d;
  const point = it => it.point || it.v?.pos || it.npc?.data || it.lm;
  const a = point(best), b = point(candidate);
  if (!a || !b) return candidate.d < best.d;
  const cameraYaw = ctx?.cam?.yaw, yaw = Number.isFinite(cameraYaw) ? cameraYaw + Math.PI : ctx?.pState?.yaw;
  if (!Number.isFinite(yaw)) return candidate.d < best.d;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const alignment = p => {
    const x = p.x - pos.x, z = p.z - pos.z, d = Math.hypot(x, z);
    return d > 1e-8 ? (fx * x + fz * z) / d : 1;
  };
  const delta = alignment(b) - alignment(a);
  return Math.abs(delta) > 1e-9 ? delta > 0 : candidate.d < best.d;
}

// Đặt provider tư thế (ghế đá…): fn(ctx) → null | { x, z, yaw, sit: bool } (y tuỳ chọn).
// Gọi lại = thay provider cũ; truyền null/không phải hàm = bỏ provider.
export function setPose(fn) {
  poseProvider = typeof fn === 'function' ? fn : null;
}

// Kết quả provider tư thế, hoặc null. Provider ném lỗi / trả dữ liệu hỏng → null (game chạy như không có ai
// đăng ký, không bao giờ ném).
// XE V2: provider tư thế THÊM (ghế khách trên xe người khác — js/ride.js) — hỏi TRƯỚC provider chính (ghế đá), trả
// null thì nhường. Trả hàm gỡ.
const posePrio = [];
export function addPose(fn) {
  if (typeof fn !== 'function') return () => {};
  posePrio.push(fn);
  return () => { const i = posePrio.indexOf(fn); if (i >= 0) posePrio.splice(i, 1); };
}
const poseOk = (p) => !!p && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.z);
export function pose(ctx) {
  for (const fn of posePrio) {
    let q;
    try { q = fn(ctx); } catch (err) { warnOnce(fn, err); continue; }
    if (poseOk(q)) return q;
  }
  if (!poseProvider) return null;
  let p;
  try { p = poseProvider(ctx); } catch (err) { warnOnce(poseProvider, err); return null; }
  if (!poseOk(p)) return null;
  return p;
}
