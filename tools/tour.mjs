// tools/tour.mjs — CHỤP TOUR ĐỊA DANH để XEM BẰNG MẮT trước khi push (Windows, xem tools/qa/launch.mjs).
// Mỗi địa danh trong VÙNG CHƠI (đúng danh sách nhiệm vụ "Nhà thám hiểm" — js/landmarks.js lọc theo PLAY_RADIUS):
// đứng ở một ĐIỂM PANO THẬT (js/panoclear.js — chỗ xe Street View đã đi qua, luôn là mặt phố) cách địa danh 20-150 m,
// ưu tiên phía mặt tiền (LM_FACE) và cự ly ~60 m, nhìn về tâm địa danh (LM_CENTROID / LM). Điểm đứng được chọn
// TRONG TRANG bằng tia THREE.Raycaster từ mắt tới địa danh: tia chạm vật khác trước khi tới địa danh = bị che → bỏ.
// (Bản trước suy điểm đứng từ LM + LM_FACE·khoảng lùi → 6/22 ảnh là bức tường nhà sát camera.)
// Thêm: 1 cảnh giao thông nút Quán hoa, 1 cảnh đêm Nhà hát, 1 vệ tinh trung tâm. In bảng điểm đứng đã chọn.
//   node tools/tour.mjs [--port 8177] [--out <thư mục>] [--quality full] [--wait 1800]
import fs from 'fs';
import path from 'path';
import { openGame, args, defaultOut } from './qa/launch.mjs';
import { dismissTourCoach } from './qa/tour_cleanup.mjs';
const A = args();
const OUT = A.get('out', defaultOut('tour'));
fs.mkdirSync(OUT, { recursive: true });
const g = await openGame({ port: A.get('port', '8177'), quality: A.get('quality', 'full') });
const cleanupRows = [];
async function captureTourShot(shot) {
  const row = { shot, file: `tour-${shot}.png`, observed: 'unknown', attemptedClick: false, success: false, captured: false };
  cleanupRows.push(row);
  try {
    Object.assign(row, await dismissTourCoach(g.pg));
    row.weather = await g.pg.evaluate(() => window.__hp?.weather?.current ?? null);
    await g.pg.screenshot({ path: path.join(OUT, row.file) });
    row.captured = true;
  } catch (error) {
    Object.assign(row, error.cleanup || {});
    row.success = false;
    row.diagnostic = error.message;
    throw new Error(`Tour screenshot ${row.file} failed: ${error.message}`, { cause: error });
  } finally {
    fs.writeFileSync(path.join(OUT, 'tour-ui-cleanup.json'), JSON.stringify(cleanupRows, null, 2) + '\n');
  }
}
async function captureAerialShot() {
  const weatherBefore = await g.pg.evaluate(() => window.__hp?.weather?.current?.state ?? null);
  try {
    // Compare the street layout in repeatable daylight, including on lower tiers.
    await g.pg.evaluate(() => {
      const hp = window.__hp; hp.weather?.force('clear', true);
      hp.setTime(0.4); hp.teleport(-71, 13, 0, 0.3, 12); hp.aerial(-71, 13, 340);
    });
    await g.pg.waitForTimeout(2500);
    await captureTourShot('aerial_center');
  } finally {
    await g.pg.evaluate(state => window.__hp?.weather?.force(state, true), weatherBefore);
  }
}
try {
let stops = [];
if (g.hpReadyMs) {
  await g.pg.waitForTimeout(3000);
  await g.cleanUI();
  // Fresh v2 sessions mount this panel asynchronously, outside the title/HUD.
  // Extend screenshot-only cleanup to late mounts without choosing an origin.
  await g.pg.addStyleTag({ content: '.v2-origin-layer { display: none !important; }' });
  // --- chọn điểm đứng (trong trang: cần scene thật để bắn tia) ---
  stops = await g.pg.evaluate(async (maxCandidates) => {
    const hp = window.__hp, THREE = hp.THREE;
    const { LANDMARKS } = await import('./js/landmarks.js');
    const { PANO_CAM } = await import('./js/panoclear.js');
    const { LM, LM_FACE } = await import('./js/mapdata.js');
    const { LM_POLY, LM_CENTROID } = await import('./js/landmark_polys.js');
    const R = hp.PLAY_RADIUS - 2;
    const POLY_KEY = { station: 'station_bldg' };
    const rc = new THREE.Raycaster(); rc.camera = hp.camera;
    const targets = hp.scene.children.filter((o) => o.visible && !/^(ground|water|sky|traffic_|npc4_|props_people)/.test(o.name) && !o.isLight && !o.isSprite);
    const out = [];
    for (const lm of LANDMARKS) {
      if (Math.hypot(lm.x, lm.z) > R) continue;
      const pk = POLY_KEY[lm.id] || lm.id;
      const C = LM_CENTROID[pk] || LM[lm.id] || [lm.x, lm.z];
      const poly = LM_POLY[pk];
      const rad = poly ? Math.max(...poly.map(([x, z]) => Math.hypot(x - C[0], z - C[1]))) : 30;   // bán kính địa danh
      const F = LM_FACE[lm.id] || LM_FACE[pk] || null;
      const cands = [];
      const add = (x, z, penalty) => {
        if (Math.hypot(x, z) > R) return;
        const d = Math.hypot(x - C[0], z - C[1]);
        if (d < rad + 8 || d > rad + 150) return;
        const facing = F ? ((x - C[0]) * F[0] + (z - C[1]) * F[1]) / d : 0;
        cands.push({ x, z, d, score: facing * 0.8 - Math.abs(d - rad - 45) / 60 - penalty });
      };
      for (const [x, z] of PANO_CAM) add(x, z, 0);
      // dự phòng (địa danh xa vùng có pano — đình Hàng Kênh, chùa Hàng, đền Tam Kỳ…): vòng 24 hướng × 3 cự ly,
      // chỉ điểm trên cạn, ngoài nhà thật/địa danh — xếp sau điểm pano
      for (let k = 0; k < 24; k++) for (const dd of [22, 40, 65]) {
        const a = (k / 24) * Math.PI * 2, x = C[0] + Math.sin(a) * (rad + dd), z = C[1] + Math.cos(a) * (rad + dd);
        const h = hp.gh(x, z);
        if (h < 1.2 || h > 12 || (hp.footprints && hp.footprints.blocked(x, z))) continue;
        add(x, z, 0.35);
      }
      cands.sort((a, b) => b.score - a.score);
      // Chấm điểm tầm nhìn bằng QUẠT 5 TIA (1 tia giữa tới tâm địa danh + 4 tia ngang ±8°/±16°): tia giữa phải tới
      // được địa danh (chạm vật nằm trong/sát địa danh = chính nó), tia bên không được chạm tường trong nửa cự ly đầu
      // (1 tia giữa thoáng nhưng 2 bên là 2 bức tường sát camera = ảnh vẫn hỏng — lượt tour3 2026-10-04).
      // BẪY (22/10/2026, góc nhnn (−293,−589) nhìn tường hông cách 5 m mà tia báo "thoáng"): nhà fabric RB01 (fab_main_*/fab_det_*)
      // dựng đỉnh trong shader ⇒ THREE.Raycaster KHÔNG BAO GIỜ chạm; tia chỉ thấy GLB/cây/đạo cụ (trước gộp cây, một tán cây tình
      // cờ chặn điểm này). Nên mọi tia còn đi bộ 2D trên chỉ mục footprint (window.__hp.footprints — nhà SỐNG + khối địa danh, có
      // chiều cao): chạm khi tia còn thấp hơn đỉnh nhà tại đó.
      const fp = hp.footprints;
      const fpHit = (o, dir, far) => {
        if (!fp || !fp.topAt) return null;
        for (let s = 0.5; s <= far; s += 0.5) {
          const x = o.x + dir.x * s, z = o.z + dir.z * s, top = fp.topAt(x, z);
          if (top >= 0 && o.y + dir.y * s < top) {
            const b = fp.buildingAt(x, z), l = b < 0 ? fp.landmarkAt(x, z) : null;
            return { distance: s, point: new THREE.Vector3(x, o.y + dir.y * s, z), object: { name: b >= 0 ? 'nhà#' + b : 'lm:' + (l ? l.k : '?') } };
          }
        }
        return null;
      };
      const firstHit = (o, dir, far) => {
        rc.set(o, dir); rc.far = far;
        let h3 = null; try { h3 = rc.intersectObjects(targets, true)[0] || null; } catch (e) { h3 = null; }
        const h2 = fpHit(o, dir, h3 ? Math.min(far, h3.distance) : far);
        return h2 && (!h3 || h2.distance < h3.distance) ? h2 : h3;
      };
      // CÂY (23/10/2026, tour museum/dennghe/dinhhk/thptnq/dentamky: thân cây sát ống kính, tán che công trình mà 5 tia vẫn
      // "thoáng"): cây instanced uốn trong shader + impostor ⇒ Raycaster không tin được ⇒ chấm theo VỊ TRÍ cây (hook QA
      // window.__hpTreeRecs của trees.js, gồm cây LMPROC k.plant) trong khung hình ngang (hfov từ camera):
      //  lens = phần khung bị THÂN cây chiếm: trong 6 m ở mọi góc khung, trong 12 m ở nửa giữa khung (thân coi bán kính 0,4 m);
      //  occ  = phần CỬA SỔ GÓC của địa danh (±atan(rad/len)) bị thân (mọi cự ly) hoặc TÁN (r 2,5 m) che — tán chỉ tính khi đủ xa
      //         để chân tán (≈ 3 m) rơi xuống dưới đỉnh địa danh trong ảnh (s > 0,8·len/(H − 2,2)); tán gần nằm trên mép ảnh.
      const trees = (() => { try { return window.__hpTreeRecs ? window.__hpTreeRecs() : []; } catch (e) { return []; } })();
      const TG = new Map(), tgk = (i, j) => i * 100003 + j;
      for (const r of trees) { const k = tgk(Math.floor(r[0] / 20), Math.floor(r[1] / 20)); let l = TG.get(k); if (!l) TG.set(k, l = []); l.push(r); }
      const cam = hp.camera, hfov = 2 * Math.atan(Math.tan((cam.fov * Math.PI / 180) / 2) * (cam.aspect || 16 / 9));
      const union = (iv, lo, hi) => {   // độ dài phần [lo,hi] bị hợp các đoạn iv phủ
        const s = iv.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
        let tot = 0, cur = -Infinity;
        for (const [a, b] of s) { if (b <= cur) continue; tot += b - Math.max(a, cur); cur = b; }
        return tot;
      };
      const treeView = (o, dir, len, H) => {
        const fx = dir.x, fz = dir.z, n = Math.hypot(fx, fz), ux = fx / n, uz = fz / n;
        const al = Math.atan(rad / len), sCrown = 0.8 * len / Math.max(1, H - 2.2), lensIv = [], occIv = [];
        const R = Math.min(len, 160);
        for (let i = Math.floor((o.x - R) / 20); i <= Math.floor((o.x + R) / 20); i++) for (let j = Math.floor((o.z - R) / 20); j <= Math.floor((o.z + R) / 20); j++) {
          for (const [x, z] of TG.get(tgk(i, j)) || []) {
            const dx = x - o.x, dz = z - o.z, s = dx * ux + dz * uz, l = dx * uz - dz * ux;   // dọc / ngang tia
            if (s < 0.3 || s > len - rad * 0.5) continue;
            const th = Math.atan2(l, s), d = Math.hypot(dx, dz), wT = Math.atan(0.4 / d);
            if ((d < 6 && Math.abs(th) < hfov / 2 + wT) || (d < 12 && Math.abs(th) < hfov / 4)) lensIv.push([th - wT, th + wT]);
            occIv.push([th - wT, th + wT]);
            if (s > sCrown) { const wC = Math.atan(2.5 / d); occIv.push([th - wC, th + wC]); }
          }
        }
        return { lens: union(lensIv, -hfov / 2, hfov / 2) / hfov, occ: union(occIv, -al, al) / (2 * al) };
      };
      let best = null, tested = 0, first = null;
      for (const c of cands.slice(0, maxCandidates)) {
        const ey = hp.gh(c.x, c.z) + 2.2;
        const ty = hp.gh(C[0], C[1]) + Math.min(8, 2 + rad * 0.15);
        const o = new THREE.Vector3(c.x, ey, c.z), t = new THREE.Vector3(C[0], ty, C[1]);
        const dir = t.clone().sub(o); const len = dir.length(); dir.normalize();
        const hit = firstHit(o, dir, len);
        const clearC = !hit || Math.hypot(hit.point.x - C[0], hit.point.z - C[1]) < rad + 4;
        let side = 0;
        for (const a of [-0.28, -0.14, 0.14, 0.28]) {
          const ca = Math.cos(a), sa = Math.sin(a);
          const sd = new THREE.Vector3(dir.x * ca - dir.z * sa, 0, dir.x * sa + dir.z * ca).normalize();
          const h2 = firstHit(o, sd, Math.min(40, len * 0.5));
          if (!h2) side++;
        }
        tested++;
        const tv = treeView(o, dir, len, Math.min(16, 4 + rad * 0.3));
        // mái che trên đầu (góc museum bản đầu đứng dưới mái hiên/ô văng: nửa trên ảnh là mặt dưới mái) hoặc đứng trong nhà
        // (chỉ MẶT trong 8 m — dây điện là THREE.Line, Raycaster bắt với ngưỡng 1 m ⇒ bỏ Line/Points, nếu không góc nào dưới dây
        // cũng bị coi là "có mái")
        rc.set(o, new THREE.Vector3(0, 1, 0)); rc.far = 8;
        let upHit = null; try { upHit = rc.intersectObjects(targets, true).find((h) => h.object.isMesh) || null; } catch (e) { upHit = null; }
        const up = (fp && fp.blocked && fp.blocked(c.x, c.z)) || !!upHit;
        if (!first) first = { x: Math.round(c.x), z: Math.round(c.z), clear: clearC, side, lens: +tv.lens.toFixed(3), occ: +tv.occ.toFixed(2), up: up ? (upHit ? upHit.object.name || upHit.object.type : 'fp') : 0 };
        // thân cây sát ống kính: 1 thân cách 4 m (~11 % khung) ≈ mất 3 tia bên; cây che địa danh tối đa ngang 2 tia bên
        const q = (clearC ? 4 : 0) + side + c.score * 0.1 - (up ? 6 : 0) - Math.min(4, 30 * tv.lens) - 2 * tv.occ;
        if (!best || q > best.q) best = { ...c, q, clear: clearC, side, lens: tv.lens, occ: tv.occ, up, hit: hit ? (hit.object.name || hit.object.type) : '' };
        if (clearC && side === 4 && !up && tv.lens < 0.01 && tv.occ < 0.15) break;
      }
      if (!best) continue;
      const yaw = Math.atan2(best.x - C[0], best.z - C[1]);   // camera ở phía (sin,cos)·dist so với mục tiêu → nhìn về C
      out.push({ name: lm.id, x: best.x, z: best.z, yaw, pitch: -0.04, dist: 0.1, tod: 0.38, d: Math.round(best.d), clear: best.clear, side: best.side, lens: best.lens, occ: best.occ, up: best.up, nTrees: trees.length, first, hit: best.hit || '', tested });
    }
    return out;
  }, Math.max(1,Math.min(60,+A.get('candidates','60'))));
  const sq = await g.pg.evaluate(async () => (await import('./js/mapdata.js')).EXTRAS.square);
  const opera = await g.pg.evaluate(async () => (await import('./js/mapdata.js')).LM.opera);
  stops.push({ name: 'traffic_junction', x: -20, z: 162, yaw: 1.2, pitch: 0.09, dist: 9, tod: 0.38 });
  stops.push({ name: 'traffic_square', x: sq[0], z: sq[1] + 30, yaw: 0.6, pitch: 0.32, dist: 34, tod: 0.38 });
  stops.push({ name: 'night_opera', x: opera[0], z: opera[1] + 42, yaw: 0, pitch: 0.22, dist: 26, tod: 0.88 });
  for (const s of stops) {
    await g.pg.evaluate((s) => {
      const hp = window.__hp; hp.aerialOff(); hp.setTime(s.tod); hp.camOcclusion(s.dist > 1);   // góc 3rd-person: cần boom như lúc chơi
      hp.teleport(s.x, s.z, s.yaw, s.pitch, s.dist); hp.player.group.visible = false;
    }, s);
    await g.pg.waitForTimeout(+A.get('wait', '1800'));
    await captureTourShot(s.name);
  }
  await captureAerialShot();
}
for (const s of stops) if (s.d !== undefined) console.log(`${s.name.padEnd(11)} đứng (${Math.round(s.x)},${Math.round(s.z)}) cách ${s.d} m — tia giữa ${s.clear ? 'thoáng' : 'BỊ CHE bởi ' + s.hit}, tia bên thoáng ${s.side}/4, thân cây ống kính ${(s.lens * 100).toFixed(0)} %, cây che địa danh ${(s.occ * 100).toFixed(0)} %${s.up ? ', CÓ MÁI TRÊN ĐẦU' : ''} (thử ${s.tested} điểm, ${s.nTrees} cây) [điểm đầu ${JSON.stringify(s.first)}]`);
console.log(`${stops.length + 1} ảnh → ${OUT}  (XEM BẰNG MẮT từng ảnh)`);
console.log(g.errors.length ? 'ERRORS:\n' + g.errors.join('\n') : 'NO JS ERRORS');
} finally {
  await g.close();
}
process.exit(g.errors.length || !g.hpReadyMs ? 1 : 0);
