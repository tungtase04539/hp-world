// js/net/telemetry_boot.js — đo thời gian vào game, ẩn danh (DOT2_SPEC §2.8/§D2-12, D2-12).
// Chỉ nạp khi ONLINE (dot2.js import động khi ctxEarly.net khác null). CHỈ gửi sau khi thế giới sẵn sàng (`hpReady` =
// window.__hp xuất hiện), MỘT lần mỗi phiên trang. Thân tin KHÔNG có tài khoản/IP/UA/thời điểm: {tier, gpuClass,
// firstVisit, readyMs, fromLink} — máy chủ chỉ cộng vào bảng gộp ngày (server/src/api/telemetry.js).
// Không bao giờ ném, không thử lại (429 6 lần/10 phút/IP): mất một mẫu đo không đáng làm phiền người chơi.
import { parseInvite } from '../shared/invite.js';
import { gpuClass } from '../ui/firstload.js';

// readyMs = performance.now() lúc hpReady: mốc 0 là lúc bắt đầu điều hướng trang (Opus sửa: không trừ lúc nạp module)
const MIN_MS = 500, MAX_MS = 600000;   // miền máy chủ nhận (§2.8)
let info = null;                        // {http, firstVisit, fromLink} — chụp SỚM (trước khi main xoá hash / ghi bootProfile)
let sent = false, scheduled = false;

function linkKind() {
  try {
    const inv = parseInvite(typeof location !== 'undefined' ? location.hash : '');
    return inv && inv.meet ? 'meet' : inv && inv.khu ? 'khu' : 'none';
  } catch (e) { return 'none'; }
}
function isFirstVisit() {
  try { return !localStorage.getItem('hp3d.bootProfile.v1'); } catch (e) { return true; }
}
// Chụp NGAY lúc nạp module (trước khi boot.finish ghi hồ sơ và trước khi net xoá hash trên URL).
const AT_LOAD = { firstVisit: isFirstVisit(), fromLink: linkKind() };

function capture(ctx) {
  if (info) return info;
  const net = ctx && ctx.net;
  const http = net && net.cfg && net.cfg.http ? String(net.cfg.http) : null;
  if (!http) return null;               // chơi một mình: không có máy chủ — không gửi
  info = { http, firstVisit: AT_LOAD.firstVisit, fromLink: AT_LOAD.fromLink };
  return info;
}

function send() {
  if (sent) return;
  sent = true;                          // đặt TRƯỚC await: không bao giờ gửi hai lần
  try {
    if (!info) return;
    const hp = typeof window !== 'undefined' ? window.__hp : null;
    const tier = hp && Number.isFinite(hp.tier) ? Math.max(0, Math.min(3, hp.tier | 0)) : 0;
    const readyMs = Math.max(MIN_MS, Math.min(MAX_MS, Math.round(performance.now())));
    const body = {
      tier,
      gpuClass: gpuClass(hp && hp.gpu),
      firstVisit: !!info.firstVisit,
      readyMs,
      fromLink: info.fromLink,
    };
    if (typeof fetch !== 'function') return;
    fetch(info.http + '/v1/telemetry/boot', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      cache: 'no-store', credentials: 'omit', keepalive: true,
    }).catch(() => { });
  } catch (e) { /* ẩn danh, trang trí — mọi lỗi bỏ qua */ }
}

// Chờ `hpReady` (window.__hp do js/main.js gán sau khi dựng xong thế giới) rồi gửi. Tối đa 10 phút rồi bỏ.
function schedule() {
  if (!info || scheduled || sent) return;   // chơi một mình / chưa có máy chủ: không đặt hẹn giờ nào
  scheduled = true;
  const t0 = performance.now();
  const tick = () => {
    if (sent) return;
    if (typeof window === 'undefined' || window.__hp) { send(); return; }
    if (performance.now() - t0 > MAX_MS) return;
    setTimeout(tick, 250);
  };
  tick();
}

// Màn tiêu đề: chụp fromLink/firstVisit TRƯỚC khi net xoá hash và bootProfile được ghi.
export function early(ctxEarly) {
  if (capture(ctxEarly)) schedule();
}

// Thế giới đã dựng xong (ctx đầy đủ) — chụp nếu early chưa chạy, rồi chờ hpReady.
export function init(ctx) {
  if (!info && ctx) capture(ctx);
  schedule();
}
