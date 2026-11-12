// js/dot2.js — bộ nạp module client Đợt 2 "1.000 người" (DOT2_SPEC §2.11, D2-2).
// main.js gọi `initDot2Early(ctxEarly)` lúc màn tiêu đề và `initDot2(ctx)` khi thế giới xong — cùng mẫu js/dot1.js.
// Luật solo/online (§0.9): module dùng được khi chơi một mình import TĨNH và KHÔNG import js/net/*; module chỉ có nghĩa
// online import ĐỘNG khi ctxEarly.net khác null. Lỗi một module chỉ bị nuốt + cảnh báo — không chặn module khác.
import * as firstload from './ui/firstload.js';   // D2-12 — báo dung lượng + mẹo lúc tải (solo)
import * as entrypoint from './entrypoint.js';    // D2-13 — điểm vào thuần #khu= / hp3d.lastPos (solo)
import * as kiteInstall from './hobby/kite_install.js';

const MODULES = [
  ['ui/firstload', firstload],
  ['entrypoint', entrypoint],
  ['hobby/kite', kiteInstall],
];

// Chỉ online: [tên, () => import(...)]. Nạp trong initDot2Early khi có net (vẫn ở màn tiêu đề); init gọi khi cả
// thế giới xong VÀ module đã nạp.
const ONLINE = [
  ['ui/account', () => import('./ui/account.js')],                 // D2-4 — bảng tài khoản
  ['ui/channel', () => import('./ui/channel.js')],                 // D2-8 — nhãn kênh, "Theo bạn"
  ['net/telemetry_boot', () => import('./net/telemetry_boot.js')], // D2-12 — đo thời gian vào game
  ['ride', () => import('./ride.js')],                             // XE V2 — chở người (xin/đồng ý/xuống)
  ['ui/platform', () => import('./ui/platform.js')],                // D11 — vận hành, nhóm và tuỳ chỉnh
];
let onlineMods = null;   // Promise<[[tên, module]]> | null (chơi một mình)

function callAll(method, arg, when, list = MODULES) {
  for (const [name, m] of list) {
    const fn = m && m[method];
    if (typeof fn !== 'function') continue;
    try { fn(arg); } catch (err) { console.warn(`[dot2] ${name}.${method} lỗi (${when}) — bỏ qua module này:`, err); }
  }
}

// Lúc màn tiêu đề (trước khi dựng thế giới): ctxEarly = { ui, net, input, isTouch }.
export function initDot2Early(ctxEarly) {
  callAll('early', ctxEarly, 'màn tiêu đề');
  if (onlineMods || !(ctxEarly && ctxEarly.net)) return;
  onlineMods = Promise.all(ONLINE.map(([name, load]) => load().then((m) => [name, m], (err) => {
    console.warn(`[dot2] không nạp được ${name} — bỏ qua module này:`, err);
    return [name, null];
  }))).then((list) => { callAll('early', ctxEarly, 'màn tiêu đề', list); return list; });
}

// Khi thế giới đã dựng xong (trước emit('worldReady')): ctx đầy đủ của §2.9.
export function initDot2(ctx) {
  callAll('init', ctx, 'thế giới xong');
  if (onlineMods) onlineMods.then((list) => callAll('init', ctx, 'thế giới xong', list));
}
