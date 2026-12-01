// cam_volumes.js — KHỐI CAMERA cho địa danh nhiều tầng đi lên được (khuôn viên THPT Ngô Quyền). Thuần dữ liệu, không Three.
//
// Vì sao (HFF 18/11/2026): footprints.js tra "địa danh ĐẦU TIÊN chứa điểm". Ở khuôn viên NQ, sàn đi được (terrace —
// sân, hiên, sàn tầng 2) cũng là lmMasses và nằm TRƯỚC tường/trụ trong danh sách ⇒ cần boom luôn đọc cao độ sàn 2,08 m,
// không bao giờ thấy tường/trụ cao 9,55 m; mái/trần không có trong dữ liệu ⇒ lên tầng 2 camera vọt lên trên mái
// (người chơi bị mái che hoàn toàn). Ở đây mỗi mass của địa danh có sàn "solidBelow:false" thành khối thật:
//  - sàn (từng bậc thang riêng): tấm mỏng [y − PLATE, y] — vừa là sàn của tầng trên vừa là trần của tầng dưới;
//  - trần/mái do builder khai báo (`ceiling` của terrace, toạ độ tuyệt đối): tấm [ceil, ceil + CEIL];
//  - mọi solid khác của địa danh: lăng trụ đặc tới đỉnh (như cũ), xét TẤT CẢ mass chứa điểm, không chỉ mass đầu.
// Tia camera được cắt CHÍNH XÁC theo đa giác 2D + dải cao độ (không lấy mẫu 0,45 m — tường 0,3 m không lọt).
export const PLATE = 0.3;     // bề dày tấm sàn dưới mặt đi
export const CEIL = 0.3;      // bề dày tấm trần trên mặt dưới
export const MARGIN = 0.3;    // khoảng hở cao độ (mặt phẳng gần camera 0,3 m)
export const GRID = 8;        // ô lưới tra khối (m)

// Terrace (kế hoạch LM, cao độ tuyệt đối) → {plates:[{ring,y}], ceil?, walls?}; null nếu không phải sàn mỏng.
// walls: tường bao chỉ cho camera {ring, y0, y1} (vỏ cầu thang không có va chạm người chơi).
export function terraceCam(t) {
  if (!t || t.solidBelow !== false || t.kind !== 'straight' || !t.rows?.length) return null;
  const plates = [];
  if (t.rows.length === 1) plates.push({ ring: t.ring, y: t.rows[0].y });
  else {
    const f = t.frame, c = Math.cos(f.th), s = Math.sin(f.th), at = (u, v) => [f.ox + u * c + v * s, f.oz - u * s + v * c];
    for (const r of t.rows) plates.push({ ring: [at(t.u0, r.d0), at(t.u1, r.d0), at(t.u1, r.d1), at(t.u0, r.d1)], y: r.y });
  }
  const cam = { plates };
  if (Number.isFinite(t.ceiling)) cam.ceil = t.ceiling;
  if (t.walls?.length) cam.walls = t.walls.map(w => ({ ring: w.ring, y0: w.y0, y1: w.y1, ...(w.under ? { under: true } : {}) }));
  // NQCAM2: mái/tán chỉ cho camera {ring, y0 (mặt dưới), y1 (đỉnh), cover, under}. Mái nào cũng chắn tia (camera không
  // chui qua ngói); cover = có người đi bên dưới ngoài trời (cổng, nhà xe, mái che) ⇒ còn là TRẦN (ceilingAt);
  // under (cả ở walls: mảng tường trên vòm cổng) = camera HẠ GÓC để luồn qua bên dưới thay vì cắt cần boom.
  if (t.roofs?.length) cam.roofs = t.roofs.map(r => ({ ring: r.ring, y0: r.y0, y1: r.y1, ...(r.cover ? { cover: true } : {}), ...(r.under ? { under: true } : {}) }));
  if (t.id === 'ground_yard') cam.campusRing = t.ring; // NQCAM3: pier fading stays inside this campus
  return cam;
}

export function pointIn(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// Các đoạn [s0, s1] (khoảng cách dọc tia, hx/hz = thành phần ngang của hướng đơn vị) mà tia nằm TRONG đa giác.
// Đa giác lõm được: đếm giao cạnh theo thứ tự.
export function insideSpans(ring, tx, tz, hx, hz, maxD) {
  if (Math.abs(hx) + Math.abs(hz) < 1e-12) return pointIn(ring, tx, tz) ? [[0, maxD]] : [];
  const cuts = [];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0], az = ring[j][1], ex = ring[i][0] - ax, ez = ring[i][1] - az;
    const den = hx * ez - hz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const s = ((ax - tx) * ez - (az - tz) * ex) / den, w = ((ax - tx) * hz - (az - tz) * hx) / den;
    if (w >= 0 && w < 1 && s > 0 && s < maxD) cuts.push(s);
  }
  cuts.sort((a, b) => a - b);
  const spans = [];
  let inside = pointIn(ring, tx, tz), start = 0;
  for (const s of cuts) { if (inside) spans.push([start, s]); else start = s; inside = !inside; }
  if (inside) spans.push([start, maxD]);
  return spans;
}

function vol(ring, y0, y1, kind) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { ring, y0, y1, kind, x0, z0, x1, z1 };
}

// TRỤ MẢNH (trụ vòm hiên 1,15 × 0,6 m, cột, trụ cổng): solid gọn có mọi cạnh ≤ THIN_MAX — người chơi đi ngang qua
// trong < 0,5 s. Mảnh tường mỏng (0,18 m) KHÔNG tính: diện tích < cạnh dài² / 2,5; trụ DÍNH vào solid khác (trụ góc
// nhà, trụ đôi — cách ≤ THIN_GAP) là một phần của tường, cũng không tính (campusVolumes).
export const THIN_MAX = 1.3, THIN_GAP = 0.05;
export function thinRing(ring) {
  let twice = 0, edge = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    edge = Math.max(edge, Math.hypot(ring[i][0] - ring[j][0], ring[i][1] - ring[j][1]));
    twice += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return edge <= THIN_MAX && Math.abs(twice) / 2 >= edge * edge / 2.5;
}

// Hai vòng chạm nhau: có đỉnh của vòng này nằm trong hoặc cách biên vòng kia ≤ gap.
function ringsTouch(A, B, gap) {
  for (const [P, Q] of [[A, B], [B, A]]) for (const [x, z] of P) {
    if (pointIn(Q, x, z)) return true;
    for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) {
      const ax = Q[j][0], az = Q[j][1], ex = Q[i][0] - ax, ez = Q[i][1] - az, len2 = ex * ex + ez * ez;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / len2)) : 0;
      if (Math.hypot(x - ax - t * ex, z - az - t * ez) <= gap) return true;
    }
  }
  return false;
}

const ringKey = ring => ring.map(p => p[0] + ',' + p[1]).join(';');
// masses: world.lmMasses; terraces: world.decks.terraces (bản JSON của kế hoạch LM — cùng vòng với mass của terrace,
// lm/index.js installPlan đẩy cả hai). Terrace sàn mỏng (solidBelow:false) gắn `cam` vào mass cùng vòng; chỉ các key
// có ít nhất một sàn mỏng được dựng khối. Mass cũng có thể mang sẵn `cam` (test/công cụ).
export function campusVolumes(masses, landH = 2, terraces = []) {
  const byRing = new Map();
  for (const t of terraces || []) { const cam = terraceCam(t); if (cam) byRing.set(ringKey(t.ring), cam); }
  const keys = new Set(), camOf = new Map();
  for (const m of masses || []) {
    const cam = m.cam ?? (byRing.size && m.ring?.length ? byRing.get(ringKey(m.ring)) : undefined);
    if (cam) { camOf.set(m, cam); keys.add(m.key); }
  }
  if (!keys.size) return null;
  const vols = [];
  let thin = 0, under = 0;
  for (const m of masses) {
    if (!keys.has(m.key)) continue;
    const cam = camOf.get(m);
    if (cam) {
      // sàn sát mặt đất (sân, nền tầng 1, bậc đầu) không chắn gì: camera đã kẹp ≥ mặt đất + 1,2 m
      for (const p of cam.plates) if (p.y > landH + 0.5) vols.push(vol(p.ring, p.y - PLATE, p.y, 'floor'));
      if (Number.isFinite(cam.ceil)) vols.push(vol(m.ring, cam.ceil, cam.ceil + CEIL, 'ceil'));
      for (const w of cam.walls || []) { const v = vol(w.ring, w.y0, w.y1, 'solid'); if (w.under) { v.under = true; under++; } vols.push(v); }   // tường chỉ cho camera (lanh tô, vỏ cầu thang)
      for (const r of cam.roofs || []) { const v = vol(r.ring, r.y0, r.y1, r.cover ? 'ceil' : 'roof'); if (r.cover) v.open = true; if (r.under) { v.under = true; under++; } vols.push(v); }
    } else { const v = vol(m.ring, -Infinity, landH + m.h, 'solid'); if (thinRing(m.ring)) { v.thin = true; thin++; } vols.push(v); }
  }
  // Trụ mảnh phải ĐỨNG RIÊNG: chạm bất kỳ solid nào khác của địa danh (tường, trụ đôi ở góc nhà) thì là một phần của tường.
  const joined = thin ? vols.filter(v => v.thin && vols.some(w => w !== v && w.kind === 'solid' && w.y0 === -Infinity && w.x1 >= v.x0 - THIN_GAP
    && w.x0 <= v.x1 + THIN_GAP && w.z1 >= v.z0 - THIN_GAP && w.z0 <= v.z1 + THIN_GAP && ringsTouch(v.ring, w.ring, THIN_GAP))) : [];
  for (const v of joined) { v.thin = false; thin--; }
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const v of vols) { x0 = Math.min(x0, v.x0); x1 = Math.max(x1, v.x1); z0 = Math.min(z0, v.z0); z1 = Math.max(z1, v.z1); }
  // NQCAM2: lưới ô GRID m — camera người chơi bắn 4–5 tia mỗi khung qua ~640 khối; chỉ xét khối ở các ô tia đi qua
  // (kết quả y hệt quét hết: `brute` trong test).
  const cells = new Map(), seen = new Uint32Array(vols.length), unders = vols.filter(v => v.under), picked = [];
  let tick = 0;
  vols.forEach((v, n) => { v.n = n; for (let i = Math.floor(v.x0 / GRID); i <= Math.floor(v.x1 / GRID); i++) for (let j = Math.floor(v.z0 / GRID); j <= Math.floor(v.z1 / GRID); j++) { const k = i * 65536 + j; let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(v); } });
  function pick(bx0, bz0, bx1, bz1) {
    picked.length = 0; if (++tick > 4e9) { seen.fill(0); tick = 1; }
    // cắt theo hộp khuôn viên: zoom 640 m dưới mái không duyệt hàng nghìn ô trống
    for (let i = Math.floor(Math.max(bx0, x0) / GRID); i <= Math.floor(Math.min(bx1, x1) / GRID); i++) for (let j = Math.floor(Math.max(bz0, z0) / GRID); j <= Math.floor(Math.min(bz1, z1) / GRID); j++) {
      const l = cells.get(i * 65536 + j); if (l) for (const v of l) if (seen[v.n] !== tick) { seen[v.n] = tick; picked.push(v); }
    }
    return picked;
  }
  return {
    keys, vols, thin, under, campusRing: [...camOf.values()].find(c=>c.campusRing)?.campusRing, box: { x0, z0, x1, z1 }, // NQCAM3
    // Đoạn tia [T, T + maxD·d] có chạm hộp bao khuôn viên không (ngoài hộp: footprints chạy NGUYÊN đường cũ).
    touches(tx, tz, dx, dz, maxD) {
      const ex = tx + dx * maxD, ez = tz + dz * maxD;
      return !(Math.max(tx, ex) < x0 || Math.min(tx, ex) > x1 || Math.max(tz, ez) < z0 || Math.min(tz, ez) > z1);
    },
    // Khoảng cách đầu tiên dọc tia (hướng đơn vị) mà camera chạm khối; Infinity nếu thoáng. Solid chứa chính điểm
    // nhìn được bỏ qua (như footprints: dữ liệu lệch vài cm không được làm camera co sát đầu). thin=false: bỏ trụ mảnh.
    // under=true (camera người chơi, zoom ≤ UNDER_MAX): khối `under` mà tia đi vào TỪ DƯỚI đỉnh và luồn qua được
    // (underCap ≥ UNDER_MIN) không chắn — underCap hạ góc camera cho tia chui qua bên dưới.
    ray(tx, ty, tz, dx, dy, dz, maxD, thin = true, under = false, brute = false) {
      const ex = tx + dx * maxD, ez = tz + dz * maxD;
      const bx0 = Math.min(tx, ex), bx1 = Math.max(tx, ex), bz0 = Math.min(tz, ez), bz1 = Math.max(tz, ez);
      let first = Infinity;
      for (const v of brute ? vols : pick(bx0, bz0, bx1, bz1)) {
        if (bx1 < v.x0 || bx0 > v.x1 || bz1 < v.z0 || bz0 > v.z1 || (v.thin && !thin)) continue;
        const lo = v.y0 - MARGIN, hi = v.y1 + MARGIN;
        let a = 0, b = maxD;
        if (Math.abs(dy) < 1e-12) { if (ty < lo || ty > hi) continue; }
        else { const p = (lo - ty) / dy, q = (hi - ty) / dy; a = Math.max(0, Math.min(p, q)); b = Math.min(maxD, Math.max(p, q)); }
        if (a > b || a >= first) continue;
        const spans = insideSpans(v.ring, tx, tz, dx, dz, maxD);
        if (v.kind === 'solid' && spans.length && spans[0][0] === 0) spans.shift();
        if (under && v.under && spans.length && ty + dy * spans[0][0] < v.y1
          && (v.y0 - CEIL_GAP - ty) / (Math.min(spans[spans.length - 1][1], maxD) * Math.hypot(dx, dz)) >= UNDER_MIN) continue;
        for (const [s0, s1] of spans) {
          const s = Math.max(s0, a);
          if (s <= Math.min(s1, b)) { first = Math.min(first, s); break; }
        }
      }
      return first;
    },
    // tan(góc ngẩng) lớn nhất để tia ngang hướng (hx, hz) (đơn vị) dài dist luồn DƯỚI mọi khối `under` nó đi qua;
    // Infinity = không vướng. tanWant: góc người chơi muốn — tia vốn đi hẳn PHÍA TRÊN khối thì không ép.
    underCap(tx, ty, tz, hx, hz, dist, tanWant) {
      if (!under) return Infinity;
      const ex = tx + hx * dist, ez = tz + hz * dist, bx0 = Math.min(tx, ex), bx1 = Math.max(tx, ex), bz0 = Math.min(tz, ez), bz1 = Math.max(tz, ez);
      let cap = Infinity, want = tanWant;
      for (let pass = 0; pass < 3; pass++) {
        let next = cap;
        for (const v of unders) {
          if (bx1 < v.x0 || bx0 > v.x1 || bz1 < v.z0 || bz0 > v.z1) continue;
          const spans = insideSpans(v.ring, tx, tz, hx, hz, dist);
          if (v.kind === 'solid' && spans.length && spans[0][0] === 0) spans.shift();
          if (!spans.length || ty + want * spans[0][0] >= v.y1 + MARGIN) continue;
          const t = (v.y0 - CEIL_GAP - ty) / spans[spans.length - 1][1];
          if (t >= UNDER_MIN && t < next) next = t;
        }
        if (next >= cap) break;
        cap = next; want = Math.min(want, cap);
      }
      return cap;
    },
    // Mặt dưới trần/sàn thấp nhất phía trên cao độ y tại (x, z); Infinity = ngoài trời. indoor=true: bỏ mái che ngoài
    // trời (cổng, nhà xe, mái che — `open`), chỉ tính trần/sàn của nhà: main.js dùng để giữ chống che khi zoom xa.
    ceilingAt(x, z, y, indoor = false) {
      let best = Infinity;
      const l = cells.get(Math.floor(x / GRID) * 65536 + Math.floor(z / GRID));
      if (l) for (const v of l) {
        if (v.kind === 'solid' || v.kind === 'roof' || (indoor && v.open) || v.y0 <= y || v.y0 >= best || x < v.x0 || x > v.x1 || z < v.z0 || z > v.z1) continue;
        if (pointIn(v.ring, x, z)) best = v.y0;
      }
      return best;
    },
  };
}

// ---- Camera bám người chơi dưới trần (main.js updateCamera) ----
export const CEIL_GAP = 0.4;          // camera cách mặt dưới trần (mặt phẳng gần 0,3 m)
// Luồn dưới khối `under` (vòm cổng, mái cổng): chỉ khi còn ngẩng được ≥ UNDER_MIN (tan) và zoom ≤ UNDER_MAX m —
// zoom xa hơn thì khối đó chắn tia như mọi mái khác.
export const UNDER_MIN = 0.02, UNDER_MAX = 16;
// Độ cao tối đa của camera trên điểm nhìn ở khoảng dist: trần phía trên người chơi VÀ các khối `under` dọc cần boom.
export function headWant(ceil, ty, dist, capTan) {
  const base = Number.isFinite(ceil) ? Math.max(0.2, ceil - CEIL_GAP - ty) : Infinity;
  return Number.isFinite(capTan) ? Math.min(base, dist * capTan / Math.hypot(1, capTan)) : base;
}
// Chiều cao điểm nhìn trên chân: 2,2 m ngoài trời; dưới trần thấp hạ dần (≥ 1,5 m) để còn khoảng nhìn xuống.
export function targetHeight(clear) {
  return Number.isFinite(clear) ? Math.max(1.5, Math.min(2.2, clear - 1.6)) : 2.2;
}
// Độ cao tối đa của camera trên điểm nhìn (head), làm mượt: hạ nhanh khi vào dưới trần, nâng chậm khi ra,
// trả Infinity khi đã ra hẳn ngoài trời (độ cao tự do theo pitch người chơi không còn bị chặn).
export function headroomStep(prev, want, free, dt, snap = false) {
  if (snap || (!Number.isFinite(want) && !Number.isFinite(prev))) return want;
  const cur = Number.isFinite(prev) ? prev : Math.max(free, 0);
  const goal = Number.isFinite(want) ? want : Math.max(free, 0) + 0.05;
  const next = cur + (goal - cur) * (1 - Math.exp(-(goal < cur ? 10 : 2.5) * Math.max(0, dt)));
  return !Number.isFinite(want) && next >= free ? Infinity : next;
}
// sin(pitch) hiệu dụng: camera ở khoảng dist không cao quá head trên điểm nhìn (pitch người chơi giữ nguyên nếu thấp hơn).
export function cappedSin(sp, head, dist) {
  if (!Number.isFinite(head) || !(dist > 0) || sp * dist <= head) return sp;
  return Math.max(-0.15, Math.min(sp, head / dist));
}

// ---- NQCAM2: camera sát tường ----
// SIDE: nửa bề rộng quét của cần boom (mặt phẳng gần 0,3 m, FOV 60°, khung ngang điện thoại: nửa rộng ≈ 0,37 m).
export const SIDE = 0.3, NEAR_MIN = 0.25, PLAYER_HIDE = 0.6, PLAYER_SHOW = 0.72;
// Độ dài cần boom khi tia chạm khối ở khoảng limit: lùi 0,6 m như cũ khi còn chỗ (≥ 0,8 m); tường sát hơn thì camera
// đứng TRƯỚC mặt tường 0,35 m (tới NEAR_MIN) thay vì bị đẩy 0,8 m ra SAU tường. Dưới PLAYER_HIDE main.js ẩn nhân vật
// (camera gần như ở vị trí đầu — góc nhìn thứ nhất), hiện lại khi cần boom > PLAYER_SHOW.
export function nearBoom(limit) {
  const far = limit - 0.6;
  return far >= 0.8 ? far : Math.max(NEAR_MIN, Math.min(0.8, limit - 0.35));
}
// Chiều cao điểm nhìn làm mượt (≤ LOOK_RATE m/s): đi vào dưới bản thang/trần thấp không còn giật điểm nhìn 0,7 m.
export const LOOK_RATE = 3;
export function lookStep(cam, clear, dt) {
  const want = targetHeight(clear);
  if (cam.snap || !Number.isFinite(cam.look)) return cam.look = want;
  const d = want - cam.look, m = LOOK_RATE * Math.max(0, dt);
  return cam.look = Math.abs(d) <= m ? want : cam.look + Math.sign(d) * m;
}
// Điểm nhìn (đã bám trễ) không đổi cao độ nhanh hơn LOOK_VY m/s: bước lên bậc/bục 0,2–1,2 m tức thời, bước hụt khỏi mép
// không còn giật khung hình; đi thang bình thường (≤ 4 m/s) không bị chạm trần này.
export const LOOK_VY = 5;
export function lookY(prev, next, dt) { const m = LOOK_VY * Math.max(0, dt), d = next - prev; return d > m ? prev + m : d < -m ? prev - m : next; }

// ---- Trụ mảnh không làm camera thụt ra thụt vào (footprints.js camBoom → main.js updateCamera qua fp.indoor.boom) ----
// Lỗi 18/11 (phản biện HFF): camera ở phía sân, người chơi đi dọc hiên ⇒ MỖI trụ vòm cắt cần boom 12 m → 0,8 m tức thì,
// rồi nhả 2,5/s, trụ sau lại cắt: ~12 lần thụt/hành lang. Quy tắc (hard = cần boom bỏ qua trụ mảnh, full = tính cả trụ):
//  - trụ lướt qua khi người chơi ĐANG ĐI: nhìn xuyên (trả hard) — camera đứng yên ngoài sân, trụ trôi ngang khung hình;
//  - bị trụ che mà đứng yên WAIT giây (đi chậm hơn PACE tính một phần), hoặc bị che liên tục suốt SPAN mét đường đi
//    (góc xiên — dãy trụ thành "tường"): VÀO chế độ co — co MƯỢT tới full (camera ngoài trụ ở chỗ thoáng, không cần cắt gấp);
//  - đã co thì GIỮ mức thấp nhất tới khi thoáng trụ HOLD giây đứng yên hoặc CLEAR mét đường đi (khe giữa hai trụ không
//    làm nhả) rồi mới để main.js nhả 2,5/s. Tường/trần/sàn (hard) vẫn cắt NGAY như cũ.
export const PIER = Object.freeze({ WAIT: 0.5, PACE: 1, SPAN: 2, HOLD: 0.8, CLEAR: 2.5, EASE: 8, RATE: 2 });
export const pierState = () => ({ on: false, lim: Infinity, bt: 0, bs: 0, ct: 0, cs: 0, x: NaN, z: NaN });
// st: pierState; moved: quãng ngang điểm nhìn đi từ khung trước (m); cur: độ dài cần boom hiện tại (cam.cur).
export function pierStep(st, hard, full, moved, dt, snap, cur) {
  const blocked = full < hard;
  if (snap) { st.on = blocked; st.lim = full; st.bt = st.bs = st.ct = st.cs = 0; return full; }
  const still = Math.max(0, dt - moved / PIER.PACE);
  if (blocked) {
    st.bt += still; st.bs += moved; st.ct = st.cs = 0;
    if (!st.on && (st.bt >= PIER.WAIT || st.bs >= PIER.SPAN)) { st.on = true; st.lim = full; }
  } else {
    st.ct += still; st.cs += moved; st.bt = st.bs = 0;
    if (st.on && (st.ct >= PIER.HOLD || st.cs >= PIER.CLEAR)) st.on = false;
  }
  if (!st.on) return hard;
  if (blocked) st.lim = Math.min(st.lim, full);
  const lim = st.lim, eased = lim < cur ? Math.max(lim, cur - Math.max((cur - lim) * (1 - Math.exp(-PIER.EASE * dt)), PIER.RATE * dt)) : lim;
  return Math.min(eased, hard);
}

// ---- NQCAM3: campus-only pier visibility (no renderer dependency) ----
// Projected avatar ellipse, clipped between the eye and the avatar. Used by the audit as well as the shader.
// Only an explicitly tagged pier can use this; all other campus surfaces retain full coverage.
export function pierCoverage(eye,feet,p) {
  const ax=feet.x-eye.x,ay=feet.y+.95-eye.y,az=feet.z-eye.z,l2=ax*ax+ay*ay+az*az;
  if (l2<=.25) return 1;
  const px=p.x-eye.x,py=p.y-eye.y,pz=p.z-eye.z,t=(px*ax+py*ay+pz*az)/l2;
  if (t<=0 || t>=1) return 1;
  const h=Math.hypot(ax,az),len=Math.sqrt(l2),right=h>1e-6?(px*az-pz*ax)/h:px;
  const up=h>1e-6?(py*h-(px*ax+pz*az)*ay/h)/len:py;
  const radius=Math.hypot(right/(.7*t),up/(1.3*t)),s=Math.max(0,Math.min(1,(radius-.7)/.3));
  return .06+.94*s*s*(3-2*s);
}

// Install lazily after landmark publication (worker, cache or local builder). The material was already cloned
// by buildCampus, so freezeStatic never merges it with another landmark. No texture copy, pass or draw added.
export function createPierFade() {
  let root=null,children=-1; const bound=new Set(),uniforms=new Set(),changed=()=>{children=-1;};
  return (scene,camera,feet) => {
    if (!feet) { for(const u of uniforms){u.enabled=0;u.on.value=0;} return; }
    if (scene!==root) {
      root?.removeEventListener('childadded',changed);root?.removeEventListener('childremoved',changed);
      root=scene;root.addEventListener('childadded',changed);root.addEventListener('childremoved',changed);children=-1;
    }
    if (scene.children.length!==children) {
      children=scene.children.length;
      scene.traverse(mesh=>{
        const source=mesh.userData?.lmOriginalMaterial||mesh.material,ranges=source?.userData?.nqCam3Piers,g=mesh.geometry;
        if (!mesh.isMesh || !ranges?.length || !g?.index || bound.has(mesh)) return;
        bound.add(mesh);
        const data=new Float32Array(g.attributes.position.count);
        for (const [start,count] of ranges) for (let i=start;i<start+count;i++) data[g.index.array[i]]=1;
        g.setAttribute('nqPier',new g.attributes.position.constructor(data,1));
        const m=source.clone(),prior=source.onBeforeCompile,key=source.customProgramCacheKey.bind(source);
        const eye={value:camera.position.clone()},right={value:camera.position.clone()},up={value:camera.position.clone()},axis={value:camera.position.clone()},on={value:0},state={eye,right,up,axis,on,camera,enabled:0};uniforms.add(state);
        // Photo/cinematic/secondary cameras must never inherit the walking camera's projected hole.
        const priorDraw=source.onBeforeRender;
        m.onBeforeRender=function(renderer,scene,view,...args){priorDraw?.call(this,renderer,scene,view,...args);on.value=state.enabled&&view===state.camera&&view.position.distanceToSquared(eye.value)<1e-10?1:0;};
        m.onBeforeCompile=(shader,renderer)=>{
          prior.call(source,shader,renderer);
          Object.assign(shader.uniforms,{nqCamEye:eye,nqCamRight:right,nqCamUp:up,nqCamAxis:axis,nqCamOn:on});
          shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute float nqPier;
uniform vec3 nqCamEye;
uniform vec3 nqCamRight;
uniform vec3 nqCamUp;
uniform vec3 nqCamAxis;
varying float vNqPier;
varying vec3 vNqProjection;`).replace('#include <begin_vertex>',`#include <begin_vertex>
vNqPier=nqPier;
vec3 nqDelta=(modelMatrix*vec4(position,1.0)).xyz-nqCamEye;
vNqProjection=vec3(dot(nqDelta,nqCamRight),dot(nqDelta,nqCamUp),dot(nqDelta,nqCamAxis));`);
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform float nqCamOn;
varying float vNqPier;
varying vec3 vNqProjection;`).replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
if(nqCamOn>0.5 && vNqPier>0.5){
 float t=vNqProjection.z;
 if(t>0.0 && t<1.0){
  float radius=length(vNqProjection.xy/t);
  float coverage=mix(0.06,1.0,smoothstep(0.7,1.0,radius));
  if(fract(dot(floor(gl_FragCoord.xy),vec2(0.754877666,0.569840296)))>coverage)discard;
 }
}`);
        };
        m.customProgramCacheKey=()=>key()+'|nqcam3-pier-v1';
        // Keep the owner's temporary fade copy untouched; publish our opaque/night-patched source when it finishes.
        if(mesh.userData.lmOriginalMaterial)mesh.userData.lmOriginalMaterial=m;else mesh.material=m;
        const removed=()=>{changed();bound.delete(mesh);uniforms.delete(state);if(mesh.material===m)mesh.material=source;if(mesh.userData.lmOriginalMaterial===m)mesh.userData.lmOriginalMaterial=source;mesh.removeEventListener('removed',removed);m.dispose();};
        mesh.addEventListener('removed',removed);
      });
    }
    // Project once per camera update, then interpolate the same affine coordinates. No per-fragment basis/square roots.
    const e=camera.position,ax=feet?feet.x-e.x:0,ay=feet?feet.y+.95-e.y:0,az=feet?feet.z-e.z:0,l2=ax*ax+ay*ay+az*az,h=Math.hypot(ax,az),len=Math.sqrt(l2);
    for(const u of uniforms){
      u.camera=camera;u.eye.value.copy(e);u.enabled=feet&&l2>.25?1:0;u.on.value=u.enabled;if(!u.enabled)continue;
      u.right.value.set(h>1e-6?az/h/.7:1/.7,0,h>1e-6?-ax/h/.7:0);
      u.up.value.set(h>1e-6?-ax*ay/h/len/1.3:0,h>1e-6?h/len/1.3:1/1.3,h>1e-6?-az*ay/h/len/1.3:0);
      u.axis.value.set(ax/l2,ay/l2,az/l2);
    }
  };
}
