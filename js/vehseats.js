// js/vehseats.js — XE V2: chỗ ngồi trên từng loại xe (toạ độ THÂN xe: +Z mũi, +X mạn phải, y từ mặt đất/mặt nước).
// Module THUẦN (không three/DOM): vehicles.js (người lái), js/ride.js (mình là khách) và js/net/remote_avatars.js (người khác)
// cùng đọc. y = độ cao HÔNG như seatY cũ của vehicles.js (main.js: gốc nhân vật = hông − 0,86).
// Số ghế khách = js/shared/constants.js SEATS (máy chủ đếm theo đó) — test tests/net/ride.test.mjs giữ hai bảng khớp nhau.
import { SEATS, VMODE_KIND } from './shared/constants.js';

export const SEAT_POS = Object.freeze({
  bike: Object.freeze({ driver: [0, 1.04, -0.18], seats: [] }),
  motorbike: Object.freeze({ driver: [0, 0.91, -0.05], seats: [[0, 0.94, -0.62]] }),
  // xích lô Việt Nam: khách ngồi ghế PHÍA TRƯỚC, người đạp ngồi yên sau cao hơn
  cyclo: Object.freeze({ driver: [0, 1.15, -0.6], seats: [[0, 1.08, 0.5]] }),
  // ô tô tay lái thuận (Việt Nam đi bên phải): tài xế trái trước; ghế phụ phải trước, 2 ghế sau
  car: Object.freeze({ driver: [-0.37, 0.3, 0.15], seats: [[0.37, 0.3, 0.15], [-0.37, 0.32, -0.8], [0.37, 0.32, -0.8]] }),   // hông thấp: đầu dưới mui sedan (~1,45 m)
  boat: Object.freeze({ driver: [0, 1.05, 0.4], seats: [[-0.55, 1.0, -0.35], [0.55, 1.0, -0.35], [0, 1.0, 1.35]] }),
});

export const kindOfVmode = (vm) => VMODE_KIND[vm & 15] || '';
export const seatCount = (kind) => SEATS[kind] || 0;

// Vị trí thế giới của ghế k (k = −1: tài xế) trên xe ở (x, y, z) hướng heading. Ghi vào out {x, y, z}; trả out
// (null nếu không có ghế đó). Không cấp phát.
export function seatWorld(kind, k, x, y, z, heading, out) {
  const S = SEAT_POS[kind];
  if (!S) return null;
  const p = k < 0 ? S.driver : S.seats[k];
  if (!p) return null;
  const s = Math.sin(heading), c = Math.cos(heading);
  // +X thân = phải = (cos h, −sin h); +Z thân = (sin h, cos h)
  out.x = x + p[0] * c + p[2] * s;
  out.z = z - p[0] * s + p[2] * c;
  out.y = y + p[1];
  return out;
}
