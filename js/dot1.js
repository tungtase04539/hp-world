// js/dot1.js — bộ nạp module UI Đợt 1 "Thấy nhau" (DOT1_SPEC §2.9, D1-2).
// main.js CHỈ gọi `initDot1Early(ctxEarly)` (lúc màn tiêu đề) và `initDot1(ctx)` (khi thế giới xong, trước
// emit('worldReady')). Danh sách module là HẰNG CỐ ĐỊNH: WP sau ĐIỀN tệp của mình (export `early` và/hoặc `init`).
//
// Luật solo/online (phiên chính 23/10, tools/qa/mp2_nonet.mjs): chơi một mình KHÔNG nạp js/net/* nào. Module import
// TĨNH dưới đây phải dùng được khi solo và KHÔNG import js/net. Module chỉ có nghĩa khi online (ONLINE) import ĐỘNG khi
// ctxEarly.net khác null — như js/main.js nạp js/net khi có ?server=.
//
// Lỗi của một module chỉ bị nuốt + cảnh báo — không chặn module khác, không làm hỏng game.
import * as touch from './ui/touch.js';        // D1-14 — điều khiển chạm thế hệ 2
import * as wheel from './ui/wheel.js';        // D1-16 — bánh xe câu + bảng cử chỉ
import * as wardrobe from './ui/wardrobe.js';  // D1-17a/17b — cử chỉ + tủ đồ nhập vai
import * as share from './ui/share.js';        // D1-20 — link "gặp tôi ở đây" (solo: link #khu= + nút 📍)
import * as install from './ui/install.js';    // D1-20 — cài như app
import * as bench from './ui/bench.js';        // D1-21 — ghế đá phía client (solo: ngồi ghế)
import * as standSeat from './ui/stand_seat.js';
import * as benches from './benches.js';       // D1-5 — hình ghế đá
import * as vehfx from './vehfx.js';           // D1-23 — phản hồi xe
import * as potholes from './potholes.js';     // D1-23 — vệt ổ gà

const MODULES = [
  ['ui/touch', touch],
  ['ui/wheel', wheel],
  ['ui/wardrobe', wardrobe],
  ['ui/share', share],
  ['ui/install', install],
  ['ui/bench', bench],
  ['ui/stand_seat', standSeat],
  ['benches', benches],
  ['vehfx', vehfx],
  ['potholes', potholes],
];

// Chỉ online: [tên, () => import(...)]. Nạp trong initDot1Early khi có net; `early` gọi ngay khi nạp xong (vẫn ở màn
// tiêu đề), `init` gọi khi CẢ thế giới xong VÀ module đã nạp (thường đã nạp từ lâu).
const ONLINE = [
  ['match4v4', () => import('./match4v4/index.js')],
  ['ui/friends', () => import('./ui/friends.js')],   // D1-19 — bạn bè, tin riêng, mức tin cậy
];
let onlineMods = null;   // Promise<[[tên, module]]> | null (chơi một mình)

function callAll(method, arg, when, list = MODULES) {
  for (const [name, m] of list) {
    const fn = m && m[method];
    if (typeof fn !== 'function') continue;
    try { fn(arg); } catch (err) { console.warn(`[dot1] ${name}.${method} lỗi (${when}) — bỏ qua module này:`, err); }
  }
}

// Lúc màn tiêu đề (trước khi dựng thế giới): ctxEarly = { ui, net, input, isTouch }.
export function initDot1Early(ctxEarly) {
  callAll('early', ctxEarly, 'màn tiêu đề');
  if (onlineMods || !(ctxEarly && ctxEarly.net)) return;
  onlineMods = Promise.all(ONLINE.map(([name, load]) => load().then((m) => [name, m], (err) => {
    console.warn(`[dot1] không nạp được ${name} — bỏ qua module này:`, err);
    return [name, null];
  }))).then((list) => { callAll('early', ctxEarly, 'màn tiêu đề', list); return list; });
}

// Khi thế giới đã dựng xong (trước emit('worldReady')): ctx đầy đủ của §2.9.
export function initDot1(ctx) {
  callAll('init', ctx, 'thế giới xong');
  if (onlineMods) onlineMods.then((list) => callAll('init', ctx, 'thế giới xong', list));
}

// Đợt 2 (D2-2/§2.11): nạp khung client Đợt 2 — một dòng import TĨNH ở cuối (ngoại lệ được phép cho D2-2).
// dot2.js tự tách phần solo (import tĩnh) và phần online (import động khi có net); chơi một mình không kéo js/net/*.
import './dot2.js';
