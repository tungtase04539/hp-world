// js/dot1.js — bộ nạp module UI Đợt 1 "Thấy nhau" (DOT1_SPEC §2.9, D1-2).
// main.js CHỈ gọi `initDot1Early(ctxEarly)` (lúc màn tiêu đề) và `initDot1(ctx)` (khi thế giới xong, trước
// emit('worldReady')). Danh sách module là HẰNG CỐ ĐỊNH, import TĨNH: WP sau ĐIỀN tệp của mình (export `early`
// và/hoặc `init`), KHÔNG sửa tệp này.
//
// Lỗi của một module chỉ bị nuốt + cảnh báo — không chặn module khác, không làm hỏng game.
import * as touch from './ui/touch.js';        // D1-14 — điều khiển chạm thế hệ 2
import * as wheel from './ui/wheel.js';        // D1-16 — bánh xe câu + bảng cử chỉ
import * as wardrobe from './ui/wardrobe.js';  // D1-17a/17b — cử chỉ + tủ đồ nhập vai
import * as friends from './ui/friends.js';    // D1-19 — bạn bè, tin riêng, mức tin cậy
import * as share from './ui/share.js';        // D1-20 — link "gặp tôi ở đây"
import * as install from './ui/install.js';    // D1-20 — cài như app
import * as bench from './ui/bench.js';        // D1-21 — ghế đá phía client
import * as benches from './benches.js';       // D1-5 — hình ghế đá
import * as vehfx from './vehfx.js';           // D1-23 — phản hồi xe
import * as potholes from './potholes.js';     // D1-23 — vệt ổ gà

const MODULES = [
  ['ui/touch', touch],
  ['ui/wheel', wheel],
  ['ui/wardrobe', wardrobe],
  ['ui/friends', friends],
  ['ui/share', share],
  ['ui/install', install],
  ['ui/bench', bench],
  ['benches', benches],
  ['vehfx', vehfx],
  ['potholes', potholes],
];

function callAll(method, arg, when) {
  for (const [name, m] of MODULES) {
    const fn = m && m[method];
    if (typeof fn !== 'function') continue;
    try { fn(arg); } catch (err) { console.warn(`[dot1] ${name}.${method} lỗi (${when}) — bỏ qua module này:`, err); }
  }
}

// Lúc màn tiêu đề (trước khi dựng thế giới): ctxEarly = { ui, net, input, isTouch }.
export function initDot1Early(ctxEarly) {
  callAll('early', ctxEarly, 'màn tiêu đề');
}

// Khi thế giới đã dựng xong (trước emit('worldReady')): ctx đầy đủ của §2.9.
export function initDot1(ctx) {
  callAll('init', ctx, 'thế giới xong');
}
