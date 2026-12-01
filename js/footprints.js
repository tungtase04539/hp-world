import { enclosedStairCamera } from './cam_stairs.js'; // STAIRCAM1
// footprints.js — CHỈ MỤC FOOTPRINT NHÀ THẬT cho gameplay (Đợt 3 WP8): camera chống xuyên tường, người đi bộ không
// đi xuyên nhà, chỗ xuống xe/gọi xe không nằm trong nhà. Không dựng hình — chỉ tra cứu 2D + chiều cao.
//
// CHỈ dùng dữ liệu của cái ĐANG ĐƯỢC VẼ:
//  - nhà thật RB01: `world.rbData` (decodeRB, cờ D.dead của claims/vùng cấm đã chốt) + `world.rbGrid` (makeFootprintGrid
//    dựng SAU khi chốt D.dead → at()/near() bỏ nhà dead) do bộ dựng fabric WP2 đặt (world.js, sau buildRealFabric).
//    KHÔNG tự giải mã RB_B64: nhánh chưa có WP2 vẽ nhà OSM/thủ tục cũ → footprint RB01 là nhà VÔ HÌNH (camera co lại
//    trước khoảng trống, chỗ xuống xe bị chặn giữa quảng trường); bản giải mã riêng còn bỏ qua D.dead của WP2 và tốn
//    thêm ~35 MB heap. Không có world.rbData → chỉ còn địa danh.
//  - 19 địa danh OSM (js/landmark_polys.js) — GLB địa danh luôn được vẽ.
import { makeFootprintGrid, heightOf, PARAPET_H } from './buildings_data.js';
import { LM_POLY } from './landmark_polys.js';
import { hvtRescue, hvtBoundaryHit } from './hvt_turnaround.js'; // HVT1
import { hvtPushOut, hvtSweep, hvtRemember, hvtGuardDecks, hvtSceneFrame } from './lm/cau_hoang_van_thu_turnaround.js'; // HVTTURN2
import { on } from './gamehooks.js'; // HVTTURN2: register the client-only rescue/lamp hook here.
on('frame', hvtSceneFrame);
import { campusVolumes, targetHeight, headroomStep, cappedSin, CEIL_GAP, pierState, pierStep, headWant, UNDER_MAX, SIDE, nearBoom, lookStep, lookY, createPierFade } from './cam_volumes.js';

const LAND_H = 2;   // nền phố phẳng (world.js LAND_H) — chân nhà thật đặt ở đây
// Chiều cao THÂN chính của địa danh (m, ước theo ảnh/pano; tháp chuông/vòm nhỏ không tính — chỉ dùng cho camera).
const LM_H = {
  opera: 20, quanhoa: 6, cathedral: 22, postoffice: 14, museum: 14, market: 16, ubnd: 16, rap78: 12, dinhhk: 9,
  chuahang: 9, dentamky: 8, nhnn: 14, thptnq: 12, thcsnq: 12, thcstp: 12, station_bldg: 12, trienlam: 12, viettiep: 14,
  bvviettiep: 12,   // BV Hữu nghị Việt Tiệp — chỉ dự phòng: khối thủ tục đẩy lmMasses riêng (sân/bãi xe không là vật cản)
};

function pip(pts, x, z) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

export function footprintIndex(world = {}) {
  world.landmarkCollision = playerVolumeIndex(world); // NQCOLLIDE3: live, declarative landmark foot-height solids.
  world.campusEdgeSlide = campusEdgeSlide(world); // NQCOLLIDE8: keep skewed tread-edge travel on its support.
  const t0 = performance.now();
  const D = world.rbData || null;
  const grid = D ? (world.rbGrid || makeFootprintGrid(D)) : null;
  const bAt = grid ? (x, z) => grid.at(x, z) : () => -1;
  const lms = [];
  const addLm = (k, pts, h) => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    lms.push({ k, pts, x0, z0, x1, z1, top: LAND_H + h });
  };
  // Đợt 3 W2-E: khuôn viên (THPT/THCS, chùa Hàng, UBND, Việt Tiệp, ga, chợ Sắt…) dựng thành CÁC KHỐI riêng (world.lmMasses
  // {key, ring, h}) — sân trong/vườn trước KHÔNG còn là vật cản (người đi bộ, xuống xe, cần camera). Địa danh chỉ có GLB vẫn
  // lấy cả đa giác LM_POLY.
  const massKeys = new Set();
  for (const m of (world.lmMasses || [])) { massKeys.add(m.key); addLm(m.key, m.ring, m.h); }
  for (const k in LM_POLY) {
    if (!LM_H[k] || massKeys.has(k)) continue;
    addLm(k, LM_POLY[k], LM_H[k]);
  }
  const lmAt = (x, z) => {
    for (const l of lms) if (x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1 && pip(l.pts, x, z)) return l;
    return null;
  };
  // Cao độ đỉnh vật cản tại (x,z) (m, toạ độ thế giới) hoặc −1. skipB/skipL: bỏ qua nhà/địa danh chứa điểm xuất phát
  // (nhân vật đứng trong footprint — dữ liệu lệch vài m, hiên nhà — không được làm camera co sát đầu).
  function topAt(x, z, skipB = -1, skipL = null) {
    const b = bAt(x, z);
    if (b >= 0 && b !== skipB) return LAND_H + heightOf(D.floors[b] || 1) + PARAPET_H;
    const l = lmAt(x, z);
    if (l && l !== skipL) return l.top;
    if (world.cityx) return world.cityx.topAt(x,z);
    return -1;
  }
  // HFF 18/11: khối camera của địa danh nhiều tầng (sàn mỏng/trần/solid — js/cam_volumes.js). Đọc world.lmMasses và
  // world.decks.terraces SỐNG (kế hoạch LM có thể tới sau chỉ mục này); dựng lại khi số phần tử đổi. Không có sàn mỏng
  // nào → null → đường cũ y nguyên.
  let camVol = null, camVolN = -1, camVolT = -1, camVolArr = null, camOthers = lms;
  const camNear = [];
  const fadePiers = createPierFade(); // NQCAM3: state belongs to this world, never a shared landmark material
  function campus() {
    const ms = world.lmMasses, n = ms ? ms.length : 0, ts = world.decks?.terraces, tn = ts ? ts.length : 0;
    if (n !== camVolN || tn !== camVolT || ms !== camVolArr) { camVolN = n; camVolT = tn; camVolArr = ms; camVol = n ? campusVolumes(ms, LAND_H, ts) : null; camOthers = camVol ? lms.filter(l => !camVol.keys.has(l.k)) : lms; }
    return camVol;
  }
  // Như vòng lấy mẫu cũ nhưng bỏ các mass của địa danh nhiều tầng (chúng được cắt chính xác bằng cv.ray) — trước đây
  // sàn (đứng đầu danh sách) che mất tường/trụ ⇒ camera xuyên tường và vọt lên trên mái khi lên tầng 2.
  function campusBoom(cv, tx, ty, tz, dx, dy, dz, maxD, minD, thin = true, under = false, wide = false) {
    // NQCAM2: chỉ các địa danh KHÁC có hộp bao chạm đoạn tia (trước: mỗi mẫu 0,45 m duyệt lại toàn bộ danh sách).
    const ex = tx + dx * maxD, ez = tz + dz * maxD, rx0 = Math.min(tx, ex), rx1 = Math.max(tx, ex), rz0 = Math.min(tz, ez), rz1 = Math.max(tz, ez);
    camNear.length = 0; for (const l of camOthers) if (l.x1 >= rx0 && l.x0 <= rx1 && l.z1 >= rz0 && l.z0 <= rz1) camNear.push(l);
    const lmCam = (x, z) => {
      for (const l of camNear) if (x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1 && pip(l.pts, x, z)) return l;
      return null;
    };
    const startB = bAt(tx, tz), startL = lmCam(tx, tz), h = wide ? Math.hypot(dx, dz) : 0;
    let limit = cv.ray(tx, ty, tz, dx, dy, dz, maxD, thin, under);
    // NQCAM2 (camera người chơi): thêm hai tia song song lệch ±SIDE — tia giữa lướt dọc tường thì mép mặt phẳng gần cắt tường.
    if (h > 1e-6) { const px = dz / h * SIDE, pz = -dx / h * SIDE; limit = Math.min(limit, cv.ray(tx + px, ty, tz + pz, dx, dy, dz, maxD, thin, under), cv.ray(tx - px, ty, tz - pz, dx, dy, dz, maxD, thin, under)); }
    for (let s = 0.45; s <= maxD && s < limit; s += 0.45) {
      const x = tx + dx * s, z = tz + dz * s, b = bAt(x, z);
      let top = -1;
      if (b >= 0 && b !== startB) top = LAND_H + heightOf(D.floors[b] || 1) + PARAPET_H;
      else { const l = lmCam(x, z); if (l && l !== startL) top = l.top; else if (world.cityx) top = world.cityx.topAt(x, z); }
      if (top >= 0 && ty + dy * s < top + 0.3) return Math.max(minD, s - 0.6);
    }
    // Hành lang hẹp (2,2 m): tường sát sau lưng — cho camera tới 0,8 m thay vì 1,2 m (minD đẩy camera RA SAU tường).
    // NQCAM2 (wide): tường gần hơn nữa thì camera vẫn Ở TRƯỚC tường (nearBoom), không chui vào trong tường.
    return limit < maxD ? (wide ? nearBoom(limit) : Math.max(Math.min(minD, 0.8), limit - 0.6)) : maxD;
  }
  // HFF 18/11 (phản biện): cần boom CÓ TRẠNG THÁI của camera người chơi — trụ mảnh (trụ vòm hiên) lướt qua khi đang đi
  // không cắt cần boom (trước: 12 m → 0,8 m ở MỖI trụ rồi nhả, ~12 lần thụt/hành lang); chính sách ở cam_volumes.js
  // pierStep. Trạng thái nằm trên `cam` (cam.pier). Tia không chạm hộp khuôn viên: trả NGUYÊN idx.boom (bitwise).
  function camBoom(cam, dt, snap, tx, ty, tz, dx, dy, dz, maxD) {
    const cv = campus();
    if (!cv || !cv.touches(tx, tz, dx, dz, maxD)) { if (cam.pier) cam.pier = null; return idx.boom(tx, ty, tz, dx, dy, dz, maxD); }
    let st = cam.pier || (cam.pier = pierState()), moved = Math.hypot(tx - st.x, tz - st.z);
    if (!(moved < 4)) { st = cam.pier = pierState(); moved = 0; }      // khung đầu / dịch chuyển tức thời: làm lại từ đầu
    st.x = tx; st.z = tz;
    const under = maxD <= UNDER_MAX, hard = campusBoom(cv, tx, ty, tz, dx, dy, dz, maxD, 1.2, false, under, true);
    // Trụ mảnh giữ quy tắc cũ (một tia giữa, co tới 0,8 m): chính sách pierStep đo khe giữa hai trụ bằng tia giữa.
    const full = cv.thin ? Math.min(hard, campusBoom(cv, tx, ty, tz, dx, dy, dz, maxD, 1.2, true, under)) : hard;
    return pierStep(st, hard, full, moved, dt, snap, cam.cur);
  }
  // NQCAM2: độ cao camera tối đa trên điểm nhìn (ở cam.dist) — trần trên đầu người chơi như cũ, cộng các khối `under`
  // (vòm/mái cổng) dọc cần boom: camera hạ góc luồn qua bên dưới thay vì bị cắt cần boom. Ngoài khuôn viên: y như cũ.
  function camHead(cam, ceil, tx, ty, tz) {
    const cv = campus(), hx = Math.sin(cam.yaw), hz = Math.cos(cam.yaw);
    if (!cv || !cv.under || cam.dist > UNDER_MAX || !cv.touches(tx, tz, hx, hz, cam.dist)) return headWant(ceil, ty, cam.dist, Infinity);
    return headWant(ceil, ty, cam.dist, cv.underCap(tx, ty, tz, hx, hz, cam.dist, Math.tan(cam.pitch)));
  }
  function slabRay(tx, ty, tz, dx, dy, dz, maxD) {
    const slabs = world.camSlabs;
    if (!slabs?.length) return maxD;
    let first = Infinity;
    const endX = tx + dx * maxD, endZ = tz + dz * maxD;
    for (let n = 0; n < slabs.length; n++) {
      const slab = slabs[n], ring = slab.ring;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, area = 0;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[j], b = ring[i];
        x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[0]);
        z0 = Math.min(z0, b[1]); z1 = Math.max(z1, b[1]);
        area += a[0] * b[1] - b[0] * a[1];
      }
      if (Math.max(tx, endX) < x0 || Math.min(tx, endX) > x1 || Math.max(tz, endZ) < z0 || Math.min(tz, endZ) > z1) continue;
      let lo = 0, hi = maxD;
      if (dy === 0) {
        if (ty < slab.y0 - 0.3 || ty > slab.y1 + 0.3) continue;
      } else {
        const a = (slab.y0 - 0.3 - ty) / dy, b = (slab.y1 + 0.3 - ty) / dy;
        lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      }
      const sign = Math.sign(area);
      for (let i = 0, j = ring.length - 1; i < ring.length && lo <= hi; j = i++) {
        const a = ring[j], b = ring[i], ex = b[0] - a[0], ez = b[1] - a[1];
        const v = sign * (ex * (tz - a[1]) - ez * (tx - a[0])), d = sign * (ex * dz - ez * dx);
        if (d === 0) { if (v < 0) hi = -Infinity; }
        else if (d > 0) lo = Math.max(lo, -v / d);
        else hi = Math.min(hi, -v / d);
      }
      if (lo <= hi) first = Math.min(first, lo);
    }
    return first < Infinity ? Math.max(0.6, first - 0.6) : maxD;
  }

  const idx = {
    D, grid, ms: 0,
    buildingAt: bAt,
    real: !!D,   // false = chỉ địa danh (chưa có fabric RB01 được vẽ)
    landmarkAt: lmAt,
    topAt,
    // Điểm (x,z) có nằm trong nhà thật/địa danh không (cho chỗ xuống xe, người đi bộ).
    blocked(x, z) { return bAt(x, z) >= 0 || !!lmAt(x, z) || !!(world.cityx && world.cityx.topAt(x,z)>=0); },
    // CẦN BOOM CAMERA: tia từ tâm nhìn T theo hướng đơn vị (dx,dy,dz) dài maxD — trả độ dài cho phép (≥ minD).
    // Raymarch 2D bước 0,45 m trên lưới footprint (đo: ~80 mẫu × vài nhà/ô ≈ 20-40 µs/khung).
    boom(tx, ty, tz, dx, dy, dz, maxD, minD = 1.2) {
      const cv = campus();
      if (cv && cv.touches(tx, tz, dx, dz, maxD)) return campusBoom(cv, tx, ty, tz, dx, dy, dz, maxD, minD);
      const startB = bAt(tx, tz), startL = lmAt(tx, tz);
      for (let s = 0.45; s <= maxD; s += 0.45) {
        const x = tx + dx * s, z = tz + dz * s;
        const top = topAt(x, z, startB, startL);
        if (top < 0) continue;
        if (ty + dy * s < top + 0.3) return Math.max(minD, s - 0.6);
      }
      return maxD;
    },
    // HFF: mặt dưới trần/sàn tầng trên thấp nhất phía trên cao độ y tại (x,z) (khuôn viên nhiều tầng); Infinity = ngoài trời.
    ceilingAt(x, z, y, indoor = false) { const cv = campus(); return cv ? cv.ceilingAt(x, z, y, indoor) : Infinity; },
    // Chính sách camera dưới trần dùng chung (main.js updateCamera đọc qua fp — seam test cameraHost giữ nguyên biến tự do).
    indoor: Object.freeze({ stair(cam,dt,snap,feet,target,eye,view) { return enclosedStairCamera(world.decks?.terraces,cam,dt,snap,feet,target,eye,view,(x,z,y)=>world.decks.yAt(x,z,y)); }, // STAIRCAM1
      targetHeight, headroomStep, cappedSin, CEIL_GAP, boom: camBoom, head: camHead, look: lookStep, lookY,
      fade(scene,camera,feet) { const cv=campus(); fadePiers(scene,camera,feet&&cv?.campusRing&&pip(cv.campusRing,feet.x,feet.z)?feet:null); } }), // NQCAM3
    // Convex roof rings are read live: idle landmark plans can arrive after
    // this index. Clip the ray exactly, including its target (no mass skip).
    slabBoom(tx, ty, tz, dx, dy, dz, maxD, near = 0, fov = 60, aspect = 16 / 9) {
      if (!world.camSlabs?.length) return maxD;
      let allow = slabRay(tx, ty, tz, dx, dy, dz, maxD);
      if (!near || !maxD) return allow;
      // Four target-to-near-corner rays, in addition to the centre ray.
      const horizontal = Math.hypot(dx, dz), rx = horizontal ? dz / horizontal : 1, rz = horizontal ? -dx / horizontal : 0;
      const vx = dy * rz, vy = dz * rx - dx * rz, vz = -dy * rx;
      const hh = near * Math.tan(fov * Math.PI / 360), hw = hh * aspect, scale = 1 - near / maxD;
      for (let x = -1; x <= 1; x += 2) for (let y = -1; y <= 1; y += 2) {
        allow = Math.min(allow, slabRay(tx, ty, tz,
          dx * scale + (x * rx * hw + y * vx * hh) / maxD,
          dy * scale + y * vy * hh / maxD,
          dz * scale + (x * rz * hw + y * vz * hh) / maxD, maxD));
      }
      return allow;
    },
    slabCap(x, z, yRef, tx = x, tz = z, desiredY = yRef, near = 0, fov = 60, aspect = 16 / 9) {
      const slabs = world.camSlabs;
      if (!slabs?.length) return Infinity;
      let cap = Infinity;
      const hh = near * Math.tan(fov * Math.PI / 360);
      const radius2 = near * near + hh * hh * (1 + aspect * aspect);
      for (let n = 0; n < slabs.length; n++) {
        const slab = slabs[n], ring = slab.ring;
        // Include lower covered rows; keep street/vehicle targets unchanged.
        if (yRef <= LAND_H + 2.2 || yRef >= slab.y1) continue;
        let covered = pip(ring, x, z);
        for (let i = 0, j = ring.length - 1; !covered && i < ring.length; j = i++) {
          const a = ring[j], b = ring[i], ex = b[0] - a[0], ez = b[1] - a[1];
          const at = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)));
          covered = (x - a[0] - at * ex) ** 2 + (z - a[1] - at * ez) ** 2 <= radius2;
        }
        // A segment can cross the roof even when both endpoints lie outside.
        if (covered || slabRay(tx, yRef, tz, x - tx, desiredY - yRef, z - tz, 1) < 1) cap = Math.min(cap, slab.y0 - .35);
      }
      return cap;
    },
  };
  idx.ms = Math.round(performance.now() - t0);
  console.info('[footprints]', D ? D.nB + ' nhà thật (world.rbData)' : 'không có world.rbData → chỉ', '+', lms.length, 'địa danh —', idx.ms, 'ms');
  return idx;
}

// NQCOLLIDE8: project a refused drop onto the supporting terrace's axes.
// Candidates must pass the same wall, water, drop and parapet guards as a normal step.
export function campusEdgeSlide(world = {}) {
  return (p,nx,nz,canMove,surfaceY) => {
    const ts=world.decks?.terraces,scope=ts?.find(t=>t.playerCollisionRing)?.playerCollisionRing;
    if(!scope||!pip(scope,p.x,p.z)||!pip(scope,nx,nz))return false;
    const sy=surfaceY(p.x,p.z,p.y);
    if(surfaceY(nx,nz,p.y)>=sy-1.2||world.landmarkCollision?.hits({x:nx,z:nz,y:p.y},.45).length)return false;
    const dx=nx-p.x,dz=nz-p.z,candidates=[];
    for(const t of ts){
      if(!/^S[89]_(?:lower|upper|landing)$/.test(t.id))continue; // NQCOLLIDE8: keep S2 at its pinned-base behavior.
      if(!t.frame||!t.rows?.length||!pip(t.ring,p.x,p.z))continue;
      const c=Math.cos(t.frame.th),s=Math.sin(t.frame.th),d=(p.x-t.frame.ox)*s+(p.z-t.frame.oz)*c;
      if(!t.rows.some(r=>d>=r.d0-1e-7&&d<=r.d1+1e-7&&Math.abs(r.y-sy)<.01))continue;
      for(const [x,z] of [[s,c],[c,-s]]){const dot=dx*x+dz*z;if(Math.abs(dot)>1e-7)candidates.push({x:p.x+x*dot,z:p.z+z*dot,length:Math.abs(dot)});}
    }
    candidates.sort((a,b)=>b.length-a.length);
    for(const q of candidates){
      // A running substep can be wider than a stair slot. Check its interior too.
      const n=Math.max(1,Math.ceil(q.length/.04));let safe=true;
      for(let i=1;i<=n;i++){const x=p.x+(q.x-p.x)*i/n,z=p.z+(q.z-p.z)*i/n;if(!pip(scope,x,z)||!canMove(x,z)){safe=false;break;}}
      if(safe){p.x=q.x;p.z=q.z;return true;}
    }
    return false;
  };
}

// NQCOLLIDE3: optional player volumes belong to a landmark's terrace plan.
// No registered volume means no position changes, including on high bridges.
export function playerVolumeIndex(world = {}) {
  hvtGuardDecks(world.decks); // HVTTURN2: sweep client movement against the rendered parapets.
  let terraces = null, count = -1, volumes = [], grid = new Map();
  const cell = (x,z) => Math.floor(x/4)+','+Math.floor(z/4);
  function refresh() {
    const ts = world.decks?.terraces;
    if (ts === terraces && (ts?.length ?? 0) === count) return;
    terraces = ts; count = ts?.length ?? 0; volumes = []; grid = new Map();
    for (const t of ts ?? []) for (const v of t.playerSolids ?? []) {
      if (!v.ring?.length || !Number.isFinite(v.y0) || !Number.isFinite(v.y1) || v.y1 <= v.y0) continue;
      const xs=v.ring.map(p=>p[0]),zs=v.ring.map(p=>p[1]);
      const q={...v,scope:t.playerCollisionRing,safePoints:t.playerSafePoints??[],x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
      volumes.push(q);
      for(let x=Math.floor((q.x0-1)/4);x<=Math.floor((q.x1+1)/4);x++)for(let z=Math.floor((q.z0-1)/4);z<=Math.floor((q.z1+1)/4);z++){
        const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(q);
      }
    }
  }
  function edge(v,p) {
    let best={d:Infinity};
    for(let i=0,j=v.ring.length-1;i<v.ring.length;j=i++){
      const a=v.ring[j],b=v.ring[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz||1)));
      const x=a[0]+t*dx,z=a[1]+t*dz,d=Math.hypot(p.x-x,p.z-z);if(d<best.d)best={x,z,d,dx,dz};
    }return best;
  }
  function hits(p,r=.44) {
    refresh();if(!Number.isFinite(p.y))return [];
    return (grid.get(cell(p.x,p.z))??[]).filter(v=>{
      let y0=v.y0,y1=v.y1;
      if(v.under){const s=v.under,y=s.y+(p.x-s.x0)*s.dx+(p.z-s.z0)*s.dz;if(!s.closed)y0=Math.max(y0,y-1.9);y1=Math.min(y1,y+.16-.28);}
      return (!v.scope||pip(v.scope,p.x,p.z))&&p.y>=y0-1e-7&&p.y<y1-1e-7&&p.x>=v.x0-r&&p.x<=v.x1+r&&p.z>=v.z0-r&&p.z<=v.z1+r&&(pip(v.ring,p.x,p.z)||edge(v,p).d<r-1e-7);
    });
  }
  function pushOut(p,r=.45) {
    hvtRemember(world.decks?.hvtEnd,p); // HVTTURN2
    let moved=hvtPushOut(world.decks?.hvtEnd,p,r);
    moved=hvtRescue(world.decks?.hvtEnd,p)||moved; // HVT1: loaded/beyond-boundary bridge poses return to the supported inbound lane.
    if(hvtBoundaryHit(world.decks?.hvtEnd,p,r)){p.z=world.decks.hvtEnd.barrier+.302+r;moved=true;}
    for(let pass=0;pass<4;pass++){
      const vs=hits(p,r);if(!vs.length)break;
      for(const v of vs){const e=edge(v,p),inside=pip(v.ring,p.x,p.z);let nx=p.x-e.x,nz=p.z-e.z;
        if(inside){nx=-nx;nz=-nz;}if(e.d<1e-8){nx=e.dz;nz=-e.dx;}
        const d=Math.hypot(nx,nz)||1;nx/=d;nz/=d;if(pip(v.ring,e.x+nx*.001,e.z+nz*.001)){nx=-nx;nz=-nz;}
        p.x=e.x+nx*(r+.002);p.z=e.z+nz*(r+.002);moved=true;
      }
    }return moved;
  }
  function canStep(from,x,z,y,r=.45) { return !hvtSweep(world.decks?.hvtEnd,from.x,from.z,x,z,from.y,r)&&!hvtBoundaryHit(world.decks?.hvtEnd,{x,z,y},r)&&!hits({x,z,y:from.y},r).length&&!hits({x,z,y},r).length; }
  // NQCOLLIDE3: only table points certified on both gate graphs are targets.
  // The same-floor pass wins even if another floor has a closer point. This
  // finite table scan runs before the movement cap; it never searches a lattice.
  function rescue(p,r=.45) {
    if(hvtRescue(world.decks?.hvtEnd,p))return true; // HVT1
    const overlap=hits(p,r);if(!overlap.length)return false;
    const pools=[...new Set(overlap.map(v=>v.safePoints))];
    for(const sameFloor of [true,false]){
      let best=null,bd=Infinity;
      for(const pool of pools)for(const q of pool){
        if(![q.x,q.y,q.z].every(Number.isFinite)||(sameFloor&&Math.abs(q.y-p.y)>.1))continue;
        const d=(q.x-p.x)**2+(q.z-p.z)**2+(q.y-p.y)**2;if(d>=bd)continue;
        if(hits(q,r).length||Math.abs(Math.max(LAND_H,world.decks?.yAt(q.x,q.z,q.y)??LAND_H)-q.y)>.1)continue;
        if(q.y<=LAND_H+2.5){const check={...q};world.resolveCollisions?.(check,r);if(Math.hypot(check.x-q.x,check.z-q.z)>1e-6)continue;}
        best=q;bd=d;
      }
      if(best){Object.assign(p,{x:best.x,y:best.y,z:best.z});return true;}
    }
    return false;
  }
  return {hits,pushOut,canStep,rescue};
}
