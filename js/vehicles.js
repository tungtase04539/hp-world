import * as THREE from 'three';
import { HP_DRIVE2 } from './drive2/flag.js';
import { createDriveMotion } from './drive2/contact.js';
import { WORLD_BOUNDS, waterLevelAt, ROADS_DT, ELEVATED_RI } from './terrain.js';
import { createFeel, stepFeel, gripMul } from './vehfeel.js';
import { createRoadProbe } from './roadprobe.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carGeometry, motorbikeGeometry, motorbikeHandlebarGeometry, kitMaterial, CAR_PAINT } from './models_kit.js';
import { SEAT_POS } from './vehseats.js';
import { TIER } from './device.js';
import { TIERS } from './shared/economy.js';
const economyByMesh = new WeakMap();

function mat(color) { return new THREE.MeshLambertMaterial({ color }); }

// Xe người chơi dùng hình học xe ga tự dựng chung với giao thông; không phụ thuộc GLB đã gỡ vì bản quyền.
// Kênh PAINT của kit lấy instanceColor; mesh đơn lẻ cần ghi màu sơn thẳng vào vertex color.
let motoGeometry = null, motoBarGeometry = null;
function playerMotoGeometry() {
  if (motoGeometry) return motoGeometry;
  const g = motorbikeGeometry('scooter', { rider: 'none', det: 2, handlebars: false });
  const kit = g.getAttribute('aKit'), color = g.getAttribute('color');
  g.userData.paintSource = Array.from(color.array);
  g.userData.paintVertices = [];
  const paint = new THREE.Color(0x5283a2);
  for (let i = 0; i < kit.count; i++) if (Math.abs(kit.getX(i) - 1) < 0.1) {
    g.userData.paintVertices.push(i);
    kit.setX(i, 0);
    color.setXYZ(i, color.getX(i) * paint.r, color.getY(i) * paint.g, color.getZ(i) * paint.b);
  }
  kit.needsUpdate = color.needsUpdate = true;
  return (motoGeometry = g);
}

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
  const g = new THREE.Group();
  g.add(blobShadow(0.95));
  const body = new THREE.Mesh(playerMotoGeometry(), kitMaterial({ name: 'veh', std: TIER >= 2 }));
  body.name = 'player_motorbike'; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  const steering = new THREE.Group(); steering.position.set(0, 0, .4);
  if (!motoBarGeometry) { motoBarGeometry = motorbikeHandlebarGeometry(); motoBarGeometry.translate(0, 0, -.4); }
  steering.add(new THREE.Mesh(motoBarGeometry, body.material)); g.add(steering);
  return { mesh: g, steering, ...seatOf('motorbike') };
}
// XE V2: chỗ người lái lấy từ bảng ghế dùng chung (js/vehseats.js)
function seatOf(kind) { const d = SEAT_POS[kind].driver; return { seatX: d[0], seatY: d[1], seatZ: d[2] }; }

// ---- XE V2: xe đạp thủ tục (khung + 2 bánh + yên + ghi-đông GỘP 1 hình màu đỉnh; giò đạp quay riêng) ----
let _bikeGeo = null, _bikeRideGeo = null, _crankGeo = null, _bikeBarGeo = null;
function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  return g;
}
function rod(a, b, r, hex) {   // ống từ a tới b
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r, r, L, 6, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return colored(g, hex);
}
export function bikeGeometry(handlebars = true) {
  if (handlebars ? _bikeGeo : _bikeRideGeo) return handlebars ? _bikeGeo : _bikeRideGeo;
  const R = 0.34, F = 0x2f6f9f, K = 0x1c1d20, S = 0xb8bcc2, parts = [];
  for (const z of [0.52, -0.52]) {
    const t = new THREE.TorusGeometry(R, 0.03, 6, 20); t.rotateY(Math.PI / 2); t.translate(0, R, z); parts.push(colored(t, K));
    const h = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6); h.rotateZ(Math.PI / 2); h.translate(0, R, z); parts.push(colored(h, S));
    for (let k = 0; k < 4; k++) {   // nan hoa (4 nan chéo — đủ đọc là bánh xe đạp ở tầm nhìn chơi)
      const a = (k * Math.PI) / 4;
      parts.push(rod([0, R + Math.sin(a) * R * 0.95, z + Math.cos(a) * R * 0.95], [0, R - Math.sin(a) * R * 0.95, z - Math.cos(a) * R * 0.95], 0.006, S));
    }
  }
  const BB = [0, 0.3, -0.02], ST = [0, 0.82, -0.2], HT = [0, 0.86, 0.38], HB = [0, 0.66, 0.43];
  parts.push(rod(BB, ST, 0.022, F), rod(ST, HT, 0.02, F), rod(BB, HB, 0.024, F), rod(HT, HB, 0.024, F));
  parts.push(rod(BB, [0, R, -0.52], 0.016, F), rod(ST, [0, R, -0.52], 0.014, F));            // tam giác sau
  parts.push(rod(HB, [0, R, 0.52], 0.016, S), rod(HT, [0, 1.0, 0.36], 0.018, S));              // càng trước + cổ lái
  if (handlebars) parts.push(rod([-0.27, 1.02, 0.33], [0.27, 1.02, 0.33], 0.016, S));
  parts.push(rod(ST, [0, 0.9, -0.21], 0.014, S));
  const seat = new THREE.BoxGeometry(0.15, 0.06, 0.26); seat.translate(0, 0.92, -0.2); parts.push(colored(seat, K));
  const geometry = mergeGeometries(parts);
  if (handlebars) _bikeGeo = geometry; else _bikeRideGeo = geometry;
  const cr = [rod([0.09, 0, 0], [0.09, -0.16, 0], 0.014, S), rod([-0.09, 0, 0], [-0.09, 0.16, 0], 0.014, S)];
  for (const [x, y] of [[0.14, -0.16], [-0.14, 0.16]]) { const p = new THREE.BoxGeometry(0.09, 0.02, 0.05); p.translate(x, y, 0); cr.push(colored(p, K)); }
  const ring = new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12); ring.rotateZ(Math.PI / 2); cr.push(colored(ring, S));
  _crankGeo = mergeGeometries(cr);
  return geometry;
}
const _bikeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
function makeBike() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(bikeGeometry(false), _bikeMat); body.castShadow = true; g.add(body);
  const steering = new THREE.Group(); steering.position.z = .36;
  if (!_bikeBarGeo) _bikeBarGeo = rod([-.27, 1.02, -.03], [.27, 1.02, -.03], .016, 0xb8bcc2);
  steering.add(new THREE.Mesh(_bikeBarGeo, _bikeMat)); g.add(steering);
  const crank = new THREE.Mesh(_crankGeo, _bikeMat); crank.position.set(0, 0.3, -0.02); g.add(crank);
  // không bóng tròn (mỗi xe đạp = 2 lượt vẽ: khung + giò đạp); khung đổ bóng thật ở TIER có bóng
  return { mesh: g, crank, steering, ...seatOf('bike') };
}

// ---- XE V2: ô tô lái được = MÔ HÌNH Ô TÔ GIAO THÔNG (models_kit carGeometry 'sedan', vật liệu kit chung với traffic.js →
// 0 chương trình shader mới). MỘT InstancedMesh cho mọi ô tô lái được (1 lượt vẽ); xe là Group rỗng, ma trận thế giới của
// nó chép vào ô instance của xe mỗi lần xe đổi chỗ (syncCar). Hình RIÊNG (không dùng shared('car_sedan') của traffic:
// traffic gắn thuộc tính instance của nó lên chính đối tượng hình đó).
const CAR_CAP = 24;
let _carIM = null, _carN = 0;
const freeCarSlots = [];
function carIM(scene) {
  if (_carIM) return _carIM;
  const geo = carGeometry('sedan');
  geo.setAttribute('aShirt', new THREE.InstancedBufferAttribute(new Float32Array(CAR_CAP * 3), 3));
  geo.setAttribute('aShirt2', new THREE.InstancedBufferAttribute(new Float32Array(CAR_CAP * 3), 3));
  geo.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array(CAR_CAP), 1));
  const im = new THREE.InstancedMesh(geo, kitMaterial({ name: 'veh', shirts: true, std: TIER >= 2 }), CAR_CAP);
  im.name = 'ride_cars'; im.count = 0; im.castShadow = true; im.receiveShadow = true;
  im.userData.noCull = true; im.frustumCulled = false; im.raycast = () => {};
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(im);
  return (_carIM = im);
}
function makeCar(scene) {
  const im = carIM(scene);
  const g = new THREE.Group();
  g.add(blobShadow(1.6));
  const slot = freeCarSlots.length ? freeCarSlots.pop() : _carN < CAR_CAP ? _carN++ : -1;
  if (slot >= 0) {
    im.count = _carN;
    im.setColorAt(slot, new THREE.Color(CAR_PAINT[(slot * 7 + 3) % CAR_PAINT.length]));
    im.instanceColor.needsUpdate = true;
  }
  return { mesh: g, carSlot: slot, ...seatOf('car') };
}
function syncCar(v) {
  if (!_carIM || !(v.carSlot >= 0)) return;
  v.mesh.updateMatrixWorld(true);
  _carIM.setMatrixAt(v.carSlot, v.mesh.matrixWorld);
  _carIM.instanceMatrix.needsUpdate = true;
}

// E concepts: teal / navy / ivory / navy-gold. Material changes never touch physics.
function cosmetic(v, tier) {
  const style=TIERS[tier];if(!style || !v?.mesh)return false;
  economyByMesh.set(v.mesh,v);
  if(v.economyTrim){v.economyTrim.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});v.economyTrim.removeFromParent();}
  const group=new THREE.Group();v.economyTrim=group;v.mesh.add(group);
  if(v.type==='car' && v.carSlot>=0 && _carIM){_carIM.setColorAt(v.carSlot,new THREE.Color(style.color));_carIM.instanceColor.needsUpdate=true;}
  const body=new THREE.MeshStandardMaterial({color:style.color,metalness:style.metalness,roughness:.3,emissive:style.emissive});
  v.mesh.traverse(o=>{
    if(o.isMesh && o.name === 'player_motorbike'){
      if(!o.userData.economyGeometryOwned){o.geometry=o.geometry.clone();o.userData.economyGeometryOwned=true;}
      const colors=o.geometry.getAttribute('color'), source=o.geometry.userData.paintSource, paint=new THREE.Color(style.color);
      for(const i of o.geometry.userData.paintVertices)colors.setXYZ(i,source[i*3]*paint.r,source[i*3+1]*paint.g,source[i*3+2]*paint.b);
      colors.needsUpdate=true;
    }
    if(o.isMesh && o.userData.economyPaint){if(o.userData.economyPaintOwned)o.material.dispose();o.material=body.clone();o.userData.economyPaintOwned=true;}});
  // Thin flank paint strips and trim, deliberately generic; no additional light sources.
  const car=v.type==='car', width=car?.82:.22;
  for(const side of [-1,1]){
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(.025,car?.08:.07,car?2.6:.8),body.clone());
    stripe.position.set(side*width,car?.72:.65,0);group.add(stripe);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(car?.18:.05,.035,.025),new THREE.MeshStandardMaterial({color:tier===3?0xffd178:0xfff3db,emissive:tier>0?0x9a7436:0x171710,emissiveIntensity:tier>1?1:.3,metalness:.4,roughness:.2}));
    lamp.position.set(side*width,car?.7:.75,car?1.8:.7);group.add(lamp);
  }
  body.dispose();v.economyTier=tier;return true;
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
  return { mesh: g, ...seatOf('cyclo') };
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
  return { mesh: g, ...seatOf('boat'), flag };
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
export function vehicleEuler(pitch, heading, lean, out = {}) {
  out.order = 'YXZ';
  out.x = Number.isFinite(pitch) && pitch !== 0 ? -pitch : 0;
  out.y = Number.isFinite(heading) ? heading : 0;
  out.z = Number.isFinite(lean) ? lean : 0;
  return out;
}
const feelTypeOf = (type) => (type === 'cyclo' || type === 'boat' || type === 'car' || type === 'bike' ? type : 'moto');
// 0 = sông nội đô (sóng nhỏ) → 1 = gần cửa sông/biển (bán kính thành phố 1,2–1,8 km).
function openFactor(x, z) {
  const r = Math.hypot(x, z);
  return r <= 1200 ? 0 : r >= 1800 ? 1 : (r - 1200) / 600;
}

// XE V2 (chủ dự án 24/10/2026) — "chậm, an toàn": xe đạp 18 km/h, xích lô 12, xe máy 40, ô tô 50, thuyền 25 (m/s, KHỚP
// js/shared/constants.js SPEED/ACCEL — máy chủ kiểm tốc độ theo LOẠI). r = bán kính va chạm (ô tô cồng kềnh trong ngõ).
const TEMPLATES = {
  motorbike: { maker: makeMotorbike, speed: 11.11, accel: 3.2, brake: 8, rev: 2.2, wb: 1.25, steer: 0.62, yawCap: 2.4, nameKey: 'vMotorbike', land: true, r: 0.8 },
  cyclo: { maker: makeCyclo, speed: 3.33, accel: 0.9, brake: 3, rev: 1.0, wb: 1.5, steer: 0.55, yawCap: 1.3, nameKey: 'vCyclo', land: true, r: 0.8 },
  boat: { maker: makeBoat, speed: 6.94, accel: 1.2, brake: 2, rev: 2, wb: 4.5, steer: 0.55, yawCap: 0.7, nameKey: 'vBoat', land: false, r: 1.6 },
  bike: { maker: makeBike, speed: 5, accel: 1.3, brake: 4, rev: 1.0, wb: 1.05, steer: 0.6, yawCap: 2.5, nameKey: 'vBike', land: true, r: 0.6 },
  car: { maker: makeCar, speed: 13.89, accel: 2.6, brake: 6.5, rev: 3, wb: 2.6, steer: 0.41, yawCap: 1.2, nameKey: 'vCar', land: true, r: 1.25 },
};
if (HP_DRIVE2) {
  // One centre disc and two end discs. halfLen is the occupied distance from the centre to each tip.
  for (const [type, radius, offset] of [['car',.9,1.3],['motorbike',.45,.5],['bike',.4,.4],['boat',1.2,2]]) {
    Object.assign(TEMPLATES[type], { r: radius, contactOffset: offset, halfLen: radius + offset });
  }
}
const V2_TEMPLATES = new Map();
export const VEHICLE_TEMPLATE_LEASE_VERSION = 1;
export function registerVehicleTemplate(type, tpl) {
  return acquireVehicleTemplate(type, tpl) !== null;
}
// A registration owns an entry, not the template's resources. Spawned vehicles
// retain their own state; releasing a template never disposes their meshes.
export function acquireVehicleTemplate(type, tpl) {
  if (typeof type !== 'string' || !type || type in TEMPLATES || V2_TEMPLATES.has(type) || typeof tpl?.maker !== 'function') return null;
  // A maker getter may register this type while validation is running.
  if (V2_TEMPLATES.has(type)) return null;
  const entry = { tpl };
  V2_TEMPLATES.set(type, entry);
  return Object.freeze({ release() {
    if (V2_TEMPLATES.get(type) !== entry) return false;
    return V2_TEMPLATES.delete(type);
  } });
}
export function unregisterVehicleTemplate(type, tpl) {
  const entry = V2_TEMPLATES.get(type);
  return !!entry && entry.tpl === tpl && V2_TEMPLATES.delete(type);
}
export function requestDismount(vehicle, dismount) {
  if (HP_DRIVE2 && vehicle && (vehicle.stopToLeave || Math.abs(vehicle.vel) * 3.6 > 3)) {
    vehicle.stopToLeave = true;
    return false;
  }
  return dismount();
}

export function createVehicles(scene, groundHeight, waterHeight, spawns, resolveCollisions, opts = {}) {
  const feelInput = {}, euler = {};
  const R = opts.playRadius || Infinity;
  // phương tiện ngoài vùng chơi (thuyền Bến Nghiêng Đồ Sơn cách 20 km) không dựng — không tới được
  const defs = spawns.filter((s) => Math.hypot(s.x, s.z) <= R - 4)
    .map((s) => ({ ...TEMPLATES[s.type], type: s.type, x: s.x, z: s.z, heading: s.heading || 0, ref: s.ref || 0 }));
  const vehicles = defs.map((d) => {
    const built = d.maker(scene);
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
  for (const v of vehicles) if (v.type === 'car') syncCar(v);

  const move = HP_DRIVE2 && createDriveMotion(groundHeight, waterHeight, resolveCollisions, opts, WORLD_BOUNDS);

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

  function update(v, dt, fwdInput, turnInput, time, touchBrake = false) {
    if (v.steering) {
      v.steerAngle = turnInput * .62 / (1 + Math.abs(v.vel) / 9);
      v.steering.rotation.y = v.steerAngle;
    }
    const st = v.feel || (v.feel = createFeel(feelTypeOf(v.type)));
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    // --- dọc: ga / phanh / lùi / trôi (tốc độ tối đa + tăng tốc giữ nguyên; ướt kẹp phanh còn brakeMax) ---
    const brakeCap = v.brake * gripMul(_envWet, st.type);
    const vel0 = v.vel;
    const holdBrake = HP_DRIVE2 && touchBrake && fwdInput < -.05;
    if (v.brakeHold && !holdBrake) v.brakeHold = 0;
    if (HP_DRIVE2 && v.stopToLeave) {
      v.vel = Math.sign(v.vel) * Math.max(0, Math.abs(v.vel) - brakeCap * step);
    } else if (fwdInput > 0.05) {
      if (v.vel < -0.05) v.vel = Math.min(0, v.vel + brakeCap * step);
      else {
        const vmax = v.speed * fwdInput;
        if (v.vel < vmax) v.vel = Math.min(vmax, v.vel + v.accel * step * (1 - 0.55 * v.vel / v.speed));
        else v.vel = Math.max(vmax, v.vel - (0.8 + 0.02 * v.vel * v.vel) * step);
      }
    } else if (fwdInput < -0.05) {
      if (holdBrake && v.vel >= 0 && !(v.brakeHold >= .4 - 1e-9)) {
        v.brakeHold = v.vel === 0 ? Math.min(.4, (v.brakeHold || 0) + step) : 0;
        v.vel = Math.max(0, v.vel - brakeCap * step);
      } else if (v.vel > 0.3) v.vel = Math.max(0, v.vel - brakeCap * step);          // S khi đang tiến = PHANH
      else v.vel = Math.max(-v.rev * -fwdInput, v.vel - v.accel * 0.6 * step);   // dừng rồi mới lùi (chậm)
    } else {
      const drag = (v.land ? 0.7 : 0.35) + 0.02 * v.vel * v.vel;           // ma sát lăn + gió (nước: trôi xa hơn)
      v.vel = Math.sign(v.vel) * Math.max(0, Math.abs(v.vel) - drag * step);
    }
    const accel = step > 0 ? (v.vel - vel0) / step : 0;

    // --- VL-A (D1-22): cảm giác trước khi đổi hướng ---
    let yaw;
    feelInput.vel = v.vel; feelInput.accel = accel; feelInput.steer = turnInput; feelInput.wet = _envWet;
    feelInput.transport = !!v.v2kind;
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
      feelInput.hF = hF; feelInput.hR = hR;
      stepFeel(st, feelInput, step);
      // Xe máy: mô hình nghiêng dẫn lái (đánh lái nghịch + trần gia tốc ngang). Xích lô: lái xe đạp cũ.
      // XE V2: xe đạp cũng nghiêng dẫn lái; ô tô = Ackermann đơn giản trong vehfeel (FEEL.car, không nghiêng)
      yaw = v.type === 'motorbike' || v.type === 'bike' || v.type === 'car' || v.v2kind ? st.yawRate : legacyYaw(v, turnInput);
    } else {
      feelInput.x = v.pos.x; feelInput.z = v.pos.z; feelInput.heading = v.heading;
      feelInput.t = time; feelInput.open = openFactor(v.pos.x, v.pos.z);
      stepFeel(st, feelInput, step);
      yaw = legacyYaw(v, turnInput);
    }
    if (!Number.isFinite(yaw)) yaw = 0;
    if (move && (v.type === 'boat' || v.type === 'motorbike') && v.vel === 0) yaw = .25 * turnInput;
    // --- tiến theo bước con ≤ 0,4 m (16 m/s × 50 ms = 0,8 m: không xuyên cột/tường mỏng) ---
    if (move) {
      if (v.mounted || v.vel || turnInput) move(v, step, yaw);
    } else {
      v.heading -= yaw * step;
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
          resolveCollisions(v.pos, v.r || (v.land ? 0.8 : 1.6));
          if (Math.hypot(v.pos.x - bx, v.pos.z - bz) > 0.01) {
            // cú ĐẨY ra khỏi vật cản không được đưa xe qua mép mặt cầu (riders fixer 15/10/2026: xe kẹt sát lan can nhịp cầu
            // HVT chỗ dốc xoắn gặp nhịp chính (−48, −905), lùi–tiến nhiều lần → bị đẩy ra ngoài mép, rơi 14,5 m xuống đất dưới
            // vòng xoắn và kẹt luôn): đẩy mà rơi xuống tầng thấp hơn → về chỗ cũ, dừng xe
            if (v.mounted && blockedAt(v, v.pos.x, v.pos.z)) { v.pos.x = ox; v.pos.z = oz; v.vel = 0; break; }
            v.v2onBump?.(Math.abs(v.vel)); v.vel *= 0.4; break;
          }
        }
      }
    }
    // --- hình (VL-A): heave cộng vào v.pos.y (người lái theo v.pos), Euler YXZ, KHÔNG rotateZ thêm ---
    const roll = v.land ? st.lean : st.roll;
    const e = vehicleEuler(st.pitch, v.heading, roll, euler);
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
    if (v.crank) v.crank.rotation.x = (v.crankA = ((v.crankA || 0) + v.vel * step / 0.34 * 0.5) % (Math.PI * 2));   // giò đạp (líp ~2:1)
    if (v.type === 'car') syncCar(v);
    v.v2after?.(v, step);
  }

  // Gọi/sinh thêm một phương tiện tại chỗ (nút "gọi xe máy")
  function spawn(type, x, z, heading = 0) {
    const t = TEMPLATES[type] || V2_TEMPLATES.get(type)?.tpl;
    if (!t) return null;
    const built = t.maker(scene);
    const y = t.land ? groundHeight(x, z) : waterLevelAt(x, z) + 0.1;
    built.mesh.position.set(x, y, z);
    built.mesh.rotation.order = 'YXZ';   // VL-A: yaw → pitch → lean/roll
    built.mesh.rotation.y = heading;
    scene.add(built.mesh);
    const v = {
      ...t, type, x, z, heading, ...built,
      pos: new THREE.Vector3(x, y, z), vel: 0, mounted: false,
      feel: createFeel(t.feel || feelTypeOf(type), t.v2kind ? {transport:true} : undefined), pitch: 0, lean: 0, heave: 0,
    };
    vehicles.push(v);
    if (type === 'car') syncCar(v);
    return v;
  }

  // đặt lại xe (gọi xe máy riêng / dời xe): ô tô chép lại ma trận instance
  function remove(v){
    const i=vehicles.indexOf(v);if(i<0||v.mounted)return false;
    vehicles.splice(i,1);v.mesh.removeFromParent();
    if(v.carSlot>=0 && _carIM){_carIM.setMatrixAt(v.carSlot,new THREE.Matrix4().makeScale(0,0,0));_carIM.instanceMatrix.needsUpdate=true;freeCarSlots.push(v.carSlot);}
    if(v.economyTrim)v.economyTrim.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    v.mesh.traverse(o=>{if(o.userData.economyPaintOwned)o.material.dispose();if(o.userData.economyGeometryOwned)o.geometry.dispose();});
    economyByMesh.delete(v.mesh);
    return true;
  }
  return { vehicles, update, spawn, cosmetic, remove, sync: (v) => { if (v && v.type === 'car') syncCar(v); } };
}
