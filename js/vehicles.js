import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { WORLD_BOUNDS, waterLevelAt, ROADS_DT, ELEVATED_RI } from './terrain.js';
import { createFeel, stepFeel, gripMul } from './vehfeel.js';
import { createRoadProbe } from './roadprobe.js';

function mat(color) { return new THREE.MeshLambertMaterial({ color }); }

// ---- Xe máy Meshy (ảnh thật Honda Cub) — nạp 1 lần rồi CLONE cho mỗi xe ----
// GLB nén meshopt: KHÔNG đụng geometry (applyMatrix4 làm hỏng). Chỉ transform Object3D/Group.
// assets.js nạp ĐỘNG: nó dựng Worker + fetch ngay lúc nạp nên node test (không DOM) không import được.
const ASSET_BASE = (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'))
  ? 'assets/' : 'https://raw.githubusercontent.com/tungtase04539/hp-world/assets-storage/assets/';
let motoTemplate = null;           // Group đã chuẩn-hoá (tâm XZ, đáy y=0, dài theo +Z, tỉ lệ thật)
const motoPending = [];            // các outer group chờ template tải xong
let assetsP = null;
function loadAssets() {
  if (!assetsP) assetsP = import('./assets.js').catch(() => null);
  return assetsP;
}
function flushMotoPending() {
  for (const outer of motoPending) outer.add(motoTemplate.clone(true));
  motoPending.length = 0;
}
function normalizeMoto(gltf) {
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const lenX = Math.max(1e-3, box.max.x - box.min.x);   // trục dài mô hình (đầu xe ở −X)
  const s = 1.98 / lenX;             // Honda Cub thật ~1.95–2.0 m
  model.position.set(-cx, -box.min.y, -cz);   // tâm XZ, bánh chạm y=0
  const pivot = new THREE.Group();
  pivot.add(model);
  pivot.rotation.y = Math.PI / 2;    // đầu xe (−X) → +Z (hướng tiến trong game)
  pivot.scale.setScalar(s);
  pivot.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return pivot;
}
function attachMoto(outer) {
  outer.add(motoTemplate.clone(true));
}
function makeMotoFallback() {   // dự phòng khi GLB lỗi mạng — khối tối giản, KHÔNG để xe tàng hình
  const p = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.0, 4, 8), mat(0xd8332a));
  body.rotation.x = Math.PI / 2; body.position.set(0, 0.7, 0); p.add(body);
  for (const z of [0.75, -0.75]) { const w = wheel(0.32, 0.14); w.position.set(0, 0.32, z); p.add(w); }
  return p;
}
(function loadMoto() {
  loadAssets().then((A) => {
    // BẢN QUYỀN 21/10/2026: moto.glb dựng từ ảnh sản phẩm có thương hiệu → gỡ; dùng xe tự dựng (chờ bản thủ tục đẹp hơn).
    if (!A || A.IP_REMOVED.has('assets/moto.glb')) { motoTemplate = makeMotoFallback(); flushMotoPending(); return; }
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.load(ASSET_BASE + 'moto.glb', (gltf) => {
      if (A.shrinkTexturesForMobile) A.shrinkTexturesForMobile(gltf.scene);
      motoTemplate = normalizeMoto(gltf);
      flushMotoPending();
    }, undefined, (err) => {
      console.error('moto.glb', err);
      motoTemplate = makeMotoFallback();          // clone-able group
      flushMotoPending();
    });
  });
})();

function wheel(r, w) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.24, 8, 14), mat(0x24262a));
  g.add(tire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w * 0.6, 10), mat(0x8a8f96));
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  return g;
}

function blobShadow(r) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 12),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  return m;
}

function makeMotorbike() {
  // Mô hình Meshy ảnh-thật (Honda Cub đỏ). Xe chạy = di chuyển GROUP ngoài, không đụng geometry.
  const g = new THREE.Group();
  g.add(blobShadow(0.95));
  if (motoTemplate) attachMoto(g);
  else motoPending.push(g);       // template chưa tải xong → gắn sau
  // yên xe thật ~0.72 m; công thức đặt nhân vật (main.js): hip_world = pos.y + seatY + 0.09
  return { mesh: g, seatY: 0.64, seatZ: -0.05 };
}

function makeCyclo() {
  const g = new THREE.Group();
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.7), mat(0x2e7fc1));
  bench.position.set(0, 0.85, 0.55); g.add(bench);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.14), mat(0x2e7fc1));
  back.position.set(0, 1.35, 0.25); g.add(back);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1), mat(0xe8b020));
  canopy.position.set(0, 1.95, 0.5); g.add(canopy);
  for (const sx of [-0.55, 0.55]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 5), mat(0x8a8a90));
    post.position.set(sx, 1.5, 0.85); g.add(post);
    const wF = wheel(0.38, 0.1); wF.rotation.x = Math.PI / 2;
    wF.position.set(sx, 0.38, 0.75); g.add(wF);
  }
  const wB = wheel(0.38, 0.1); wB.rotation.x = Math.PI / 2;
  wB.position.set(0, 0.38, -0.75); g.add(wB);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.36), mat(0x2a2a2e));
  saddle.position.set(0, 1.05, -0.65); g.add(saddle);
  g.add(blobShadow(1.1));
  return { mesh: g, seatY: 1.15, seatZ: -0.6 };
}

function makeBoat() {
  const g = new THREE.Group();
  // vỏ thuyền cong dạng elipxoit + mũi vát
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat(0x2e6fa1));
  hull.scale.set(1.25, 0.62, 3.4);
  hull.position.y = 0.42;
  g.add(hull);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 20), mat(0xc9a86a));
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.22, 3.32, 1);
  rim.position.y = 0.88;
  g.add(rim);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1, 16), mat(0xc9a86a));
  deck.scale.set(1.12, 1, 3.1);
  deck.position.y = 0.86;
  g.add(deck);
  const cabin = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 0.7, 4, 10), mat(0xf0ead8));
  cabin.rotation.x = Math.PI / 2;
  cabin.scale.set(1.1, 1, 1.35);
  cabin.position.set(0, 1.55, -1.2);
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.1, 14), mat(0xd8332a));
  roof.scale.set(1, 1, 1.1);
  roof.position.set(0, 2.28, -1.2);
  g.add(roof);
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5), mat(0x8a8a90));
  flagPole.position.set(0, 3, -1.2); g.add(flagPole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshLambertMaterial({ color: 0xd8332a, side: THREE.DoubleSide }));
  flag.position.set(0.46, 3.4, -1.2);
  g.add(flag);
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.14, 5), new THREE.MeshBasicMaterial({ color: 0xffe14d, side: THREE.DoubleSide }));
  star.position.set(0.46, 3.4, -1.19);
  g.add(star);
  return { mesh: g, seatY: 1.05, seatZ: 0.4, flag };
}

// type: 'motorbike' | 'cyclo' | 'boat'
// groundHeight: có mặt cầu (xe chạy qua cầu được); waterHeight: KHÔNG có mặt cầu (thuyền chui qua gầm cầu)
// spawns: [{type, x, z, heading}] — do world.js tính từ dữ liệu bản đồ thật (bến, bờ sông...)
//
// VẬT LÝ "THẬT MÀ CHƠI ĐƯỢC" (Đợt 3 WP8; trước: xe máy 23 m/s = 83 km/h nội đô, lái kiểu xe tăng — đứng yên vẫn
// xoay tại chỗ với tốc độ góc cố định):
//  - tốc độ tối đa: xe máy 16 m/s (~58 km/h — đường lớn HP), xích lô 4,2 m/s (~15 km/h người đạp), thuyền 10 m/s
//    (~19 hải lý — ca nô nhỏ trên sông Cấm);
//  - tăng tốc / phanh / trôi tách riêng: ga 3,6 m/s² (xe số 110 cc: 0→50 km/h ~4 s), phanh 8 m/s², nhả ga trôi
//    chậm dần theo ma sát lăn + gió;
//  - lái kiểu XE ĐẠP (bicycle model): tốc độ góc = v/L·tan(δ), góc lái δ giảm khi chạy nhanh → không xoay tại chỗ,
//    vào cua tự nhiên, lùi thì đánh lái ngược; trần tốc độ góc chống "lật" ở tốc độ thấp.
// ---- VL-A (D1-22): môi trường + hướng hình ----
// D1-23 gọi setVehicleEnv({ wet, probe }) mỗi khung. wet 0..1 (0 = khô); probe tự dựng từ ROADS_DT lần đầu dùng.
let _envWet = 0;
let _probe = null, _probeTried = false;
export function setVehicleEnv(env) {
  const e = env || {};
  const w = +e.wet;
  if (Number.isFinite(w)) _envWet = w < 0 ? 0 : w > 1 ? 1 : w;
  if (Object.prototype.hasOwnProperty.call(e, 'probe')) { _probe = e.probe || null; _probeTried = false; }
}
function probeOf() {
  if (_probe) return _probe;
  if (_probeTried) return null;
  _probeTried = true;
  try { _probe = createRoadProbe(ROADS_DT, { skip: ELEVATED_RI }); } catch (err) { _probe = null; }
  return _probe;
}
// FEEL: pitch dương = NGÓC đầu; Euler X của three (mũi +Z) dương = CHÚI → đảo dấu.
export function vehicleEuler(pitch, heading, lean) {
  return {
    order: 'YXZ',
    x: Number.isFinite(pitch) && pitch !== 0 ? -pitch : 0,
    y: Number.isFinite(heading) ? heading : 0,
    z: Number.isFinite(lean) ? lean : 0,
  };
}
const feelTypeOf = (type) => (type === 'cyclo' || type === 'boat' ? type : 'moto');
// 0 = sông nội đô (sóng nhỏ) → 1 = gần cửa sông/biển (bán kính thành phố 1,2–1,8 km).
function openFactor(x, z) {
  const r = Math.hypot(x, z);
  return r <= 1200 ? 0 : r >= 1800 ? 1 : (r - 1200) / 600;
}

const TEMPLATES = {
  motorbike: { maker: makeMotorbike, speed: 16, accel: 3.6, brake: 8, rev: 2.5, wb: 1.25, steer: 0.62, yawCap: 2.4, nameKey: 'vMotorbike', land: true },
  cyclo: { maker: makeCyclo, speed: 4.2, accel: 1.1, brake: 3, rev: 1.2, wb: 1.5, steer: 0.55, yawCap: 1.3, nameKey: 'vCyclo', land: true },
  boat: { maker: makeBoat, speed: 10, accel: 1.5, brake: 2.2, rev: 2.5, wb: 4.5, steer: 0.55, yawCap: 0.7, nameKey: 'vBoat', land: false },
};
export function createVehicles(scene, groundHeight, waterHeight, spawns, resolveCollisions, opts = {}) {
  const R = opts.playRadius || Infinity;
  // phương tiện ngoài vùng chơi (thuyền Bến Nghiêng Đồ Sơn cách 20 km) không dựng — không tới được
  const defs = spawns.filter((s) => Math.hypot(s.x, s.z) <= R - 4)
    .map((s) => ({ ...TEMPLATES[s.type], type: s.type, x: s.x, z: s.z, heading: s.heading || 0 }));
  const vehicles = defs.map((d) => {
    const built = d.maker();
    built.mesh.position.set(d.x, d.land ? groundHeight(d.x, d.z) : waterLevelAt(d.x, d.z) + 0.1, d.z);
    built.mesh.rotation.order = 'YXZ';   // VL-A: yaw → pitch → lean/roll
    built.mesh.rotation.y = d.heading;
    scene.add(built.mesh);
    return {
      ...d, ...built,
      pos: new THREE.Vector3(d.x, built.mesh.position.y, d.z),
      vel: 0, mounted: false,
      feel: createFeel(feelTypeOf(d.type)), pitch: 0, lean: 0, heave: 0,
    };
  });

  function blockedAt(v, nx, nz) {
    if (v.land) {
      const h = groundHeight(nx, nz);
      if (h < 0.3) return true;                                      // xe không xuống nước
      // W3-F r4: không lao khỏi mép mặt cầu nâng/dốc xoắn trên đất (bề mặt mới thấp hơn chỗ đang đứng > 1,2 m = mép cầu;
      // groundHeight ở đây = world.surfaceY có tham chiếu cao độ xe đang lái — main.js _vehRefY)
      if (v.mounted && h < v.pos.y - 1.2) return true;
      if (v.mounted && opts.moveBlock && opts.moveBlock(v.pos.x, v.pos.z, nx, nz, v.pos.y)) return true;   // W3-F r5: gờ giữa 2 nhịp cầu
    }
    else if (waterHeight(nx, nz) > -0.6) return true;              // thuyền cần nước đủ sâu (bỏ qua mặt cầu)
    return nx < WORLD_BOUNDS.minX + 40 || nx > WORLD_BOUNDS.maxX - 40
      || nz < WORLD_BOUNDS.minZ + 40 || nz > WORLD_BOUNDS.maxZ - 40;
  }

  // Lái xe đạp cũ (xích lô/thuyền): giữ nguyên cảm giác Đợt 3.
  function legacyYaw(v, turnInput) {
    const steer = turnInput * v.steer / (1 + Math.abs(v.vel) / 9);
    let yaw = (v.vel / v.wb) * Math.tan(steer);
    const cap = Math.min(v.yawCap, 14 / Math.max(1, Math.abs(v.vel)));
    return Math.max(-cap, Math.min(cap, yaw));
  }

  function update(v, dt, fwdInput, turnInput, time) {
    const st = v.feel || (v.feel = createFeel(feelTypeOf(v.type)));
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    // --- dọc: ga / phanh / lùi / trôi (tốc độ tối đa + tăng tốc giữ nguyên; ướt kẹp phanh còn brakeMax) ---
    const brakeCap = v.brake * gripMul(_envWet, st.type);
    const vel0 = v.vel;
    if (fwdInput > 0.05) {
      if (v.vel < -0.05) v.vel = Math.min(0, v.vel + brakeCap * step);
      else {
        const vmax = v.speed * fwdInput;
        if (v.vel < vmax) v.vel = Math.min(vmax, v.vel + v.accel * step * (1 - 0.55 * v.vel / v.speed));
        else v.vel = Math.max(vmax, v.vel - (0.8 + 0.02 * v.vel * v.vel) * step);
      }
    } else if (fwdInput < -0.05) {
      if (v.vel > 0.3) v.vel = Math.max(0, v.vel - brakeCap * step);          // S khi đang tiến = PHANH
      else v.vel = Math.max(-v.rev * -fwdInput, v.vel - v.accel * 0.6 * step);   // dừng rồi mới lùi (chậm)
    } else {
      const drag = (v.land ? 0.7 : 0.35) + 0.02 * v.vel * v.vel;           // ma sát lăn + gió (nước: trôi xa hơn)
      v.vel = Math.sign(v.vel) * Math.max(0, Math.abs(v.vel) - drag * step);
    }
    const accel = step > 0 ? (v.vel - vel0) / step : 0;

    // --- VL-A (D1-22): cảm giác trước khi đổi hướng ---
    let yaw;
    if (v.land) {
      let hF = 0, hR = 0;
      const probe = probeOf();
      if (probe && typeof probe.at === 'function') {
        // Mặt đường dưới bánh trước/sau so với nền dưới thân: + mặt nhựa/vỉa, − ổ gà.
        const sh = Math.sin(v.heading), ch = Math.cos(v.heading), half = (v.wb || 1.25) * 0.5;
        const fx = v.pos.x + sh * half, fz = v.pos.z + ch * half;
        const rx = v.pos.x - sh * half, rz = v.pos.z - ch * half;
        // nền = mặt dưới thân KỂ CẢ lớp nhựa/vỉa (Opus sửa: thiếu `top` ở đây ⇒ cả xe nổi +0,11 m trên mọi mặt đường)
        const ac = probe.at(v.pos.x, v.pos.z);
        const base = groundHeight(v.pos.x, v.pos.z) + (ac && Number.isFinite(ac.top) ? ac.top : 0);
        const af = probe.at(fx, fz), ar = probe.at(rx, rz);
        const pot = typeof probe.pothole === 'function' ? probe.pothole : null;
        hF = groundHeight(fx, fz) + (af && Number.isFinite(af.top) ? af.top : 0) - (pot ? pot(fx, fz) : 0) - base;
        hR = groundHeight(rx, rz) + (ar && Number.isFinite(ar.top) ? ar.top : 0) - (pot ? pot(rx, rz) : 0) - base;
      }
      stepFeel(st, { vel: v.vel, accel, steer: turnInput, wet: _envWet, hF, hR }, step);
      // Xe máy: mô hình nghiêng dẫn lái (đánh lái nghịch + trần gia tốc ngang). Xích lô: lái xe đạp cũ.
      yaw = v.type === 'motorbike' ? st.yawRate : legacyYaw(v, turnInput);
    } else {
      stepFeel(st, {
        vel: v.vel, accel, steer: turnInput, wet: _envWet,
        x: v.pos.x, z: v.pos.z, heading: v.heading, t: time, open: openFactor(v.pos.x, v.pos.z),
      }, step);
      yaw = legacyYaw(v, turnInput);
    }
    if (!Number.isFinite(yaw)) yaw = 0;
    v.heading -= yaw * step;
    // --- tiến theo bước con ≤ 0,4 m (16 m/s × 50 ms = 0,8 m: không xuyên cột/tường mỏng) ---
    const dist = v.vel * step, n = Math.max(1, Math.ceil(Math.abs(dist) / 0.4));
    const sx = Math.sin(v.heading) * dist / n, sz = Math.cos(v.heading) * dist / n;
    for (let k = 0; k < n; k++) {
      const ox = v.pos.x, oz = v.pos.z;
      const nx = ox + sx, nz = oz + sz;
      if (blockedAt(v, nx, nz)) { v.vel = 0; break; }
      v.pos.x = nx; v.pos.z = nz;
      // không xuyên nhà cửa / cột / NPC / đảo đá
      if (resolveCollisions) {
        const bx = v.pos.x, bz = v.pos.z;
        resolveCollisions(v.pos, v.land ? 0.8 : 1.6);
        if (Math.hypot(v.pos.x - bx, v.pos.z - bz) > 0.01) {
          // cú ĐẨY ra khỏi vật cản không được đưa xe qua mép mặt cầu (riders fixer 15/10/2026: xe kẹt sát lan can nhịp cầu
          // HVT chỗ dốc xoắn gặp nhịp chính (−48, −905), lùi–tiến nhiều lần → bị đẩy ra ngoài mép, rơi 14,5 m xuống đất dưới
          // vòng xoắn và kẹt luôn): đẩy mà rơi xuống tầng thấp hơn → về chỗ cũ, dừng xe
          if (v.mounted && blockedAt(v, v.pos.x, v.pos.z)) { v.pos.x = ox; v.pos.z = oz; v.vel = 0; break; }
          v.vel *= 0.4; break;
        }
      }
    }
    // --- hình (VL-A): heave cộng vào v.pos.y (người lái theo v.pos), Euler YXZ, KHÔNG rotateZ thêm ---
    const roll = v.land ? st.lean : st.roll;
    const e = vehicleEuler(st.pitch, v.heading, roll);
    v.pitch = e.x;          // góc Euler X cho main.js (dương = chúi); v.feel.pitch dương = ngóc
    v.lean = roll;          // z của Euler (lean xe máy / roll thuyền)
    v.heave = st.heave;
    if (v.land) {
      v.pos.y = groundHeight(v.pos.x, v.pos.z) + st.heave;
    } else {
      v.pos.y = waterLevelAt(v.pos.x, v.pos.z) + st.heave;   // Tam Bạc nâng (terrain.js TB_LEVEL)
      if (v.flag) v.flag.rotation.y = Math.sin(time * 5) * 0.3;
    }
    v.mesh.rotation.set(e.x, e.y, e.z);
    v.mesh.position.copy(v.pos);
  }

  // Gọi/sinh thêm một phương tiện tại chỗ (nút "gọi xe máy")
  function spawn(type, x, z, heading = 0) {
    const t = TEMPLATES[type];
    if (!t) return null;
    const built = t.maker();
    const y = t.land ? groundHeight(x, z) : waterLevelAt(x, z) + 0.1;
    built.mesh.position.set(x, y, z);
    built.mesh.rotation.order = 'YXZ';   // VL-A: yaw → pitch → lean/roll
    built.mesh.rotation.y = heading;
    scene.add(built.mesh);
    const v = {
      ...t, type, x, z, heading, ...built,
      pos: new THREE.Vector3(x, y, z), vel: 0, mounted: false,
      feel: createFeel(feelTypeOf(type)), pitch: 0, lean: 0, heave: 0,
    };
    vehicles.push(v);
    return v;
  }

  return { vehicles, update, spawn };
}
