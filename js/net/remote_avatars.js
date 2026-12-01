import { makeN1Player } from '../n1_character.js';
import {shuttleClip} from '../act3d/shuttle_anim.js';
import { genderOf, n1Phone } from '../shared/n1.js';
import { NQ_ATTENTION, attentionOf } from '../shared/nq_attention.js';
import {nqLookOk, nqCostumeKey, nqLookExtras, nqLookFar} from '../shared/nq_look_wire.js';
// js/net/remote_avatars.js — HÌNH NGƯỜI CHƠI KHÁC trong thành phố (MP-2 C2). main.js (C1) gọi API dưới đây; module này
// KHÔNG mở mạng, KHÔNG đọc main.js, mọi lỗi tự nuốt (không bao giờ làm hỏng vòng frame).
//
//   const ra = createRemoteAvatars({ scene, world, camera, tier })
//   ra.self(myNetId)                                  // WELCOME: bỏ qua chính mình nếu máy chủ có gửi
//   ra.names([{netId, name, badge}])                  // S2C NAMES (tên giữ qua leave/enter — máy chủ chỉ gửi 1 lần/phiên)
//   ra.enter(netId, abs, appearance, serverMs?)       // SNAPSHOT ENTER: abs = {x, z, y, yaw, spd, state}, appearance 8 B
//   ra.update(netId, rec, serverMs)                   // SNAPSHOT UPDATE: rec = {x, z, y, yaw, spd, state}
//   ra.leave(netId)                                   // SNAPSHOT LEAVE (slot → netId do C1 tra)
//   ra.frame(dt, nowServerMs, camPos)                 // MỖI KHUNG, trước traffic.update (codebase_hooks §9 mục 6)
//   drawMinimap(px, pz, yaw, ra.markers())            // minimap (người lạ mặc định ẩn → [] ở GĐ1)
//   ra.stats() → {count, drawn, drawCalls, ...}; ra.dispose()
// serverMs = GIỜ MÁY CHỦ của snapshot (khuyên: createSnapClock() của js/net/interp.js: tick·50 + độ lệch đường bao dưới);
// nowServerMs = đồng hồ thật + offset (js/shared/clock.js) — KHÔNG dùng time/dt đã kẹp của vòng frame (SPEC §1.4).
//
// Vẽ (SPEC §1.1, §2 C2): SỐ DRAW CALL CỐ ĐỊNH, không phụ thuộc N — tối đa 5:
//   1 người (pedestrianGeometry, vật liệu 'traffic_walk' DÙNG CHUNG với traffic.js — cùng chương trình shader, dáng đi
//     trong vertex shader), 2 xe máy+người lái gần (motorbikeGeometry rider 'ride'), 3 xe máy xa (motorbikeFarGeometry),
//   4 bóng tiếp đất (contactShadowGeometry + kitShadowMaterial — chương trình 'hp-kit-shadow' sẵn có),
//   5 vòng sáng + bảng tên + dấu "vắng mặt" (nametags.js: 1 Mesh động, MeshBasic map — biến thể sẵn có).
// Cử chỉ (D1-18 bong bóng + D1-24 dáng): dáng người đi bộ/ngồi đi qua aWalk/aPhase SẴN CÓ của nhóm 1 (aWalk = 2·dáng + trọng số,
//   models_kit kitEmotePose) — 0 thuộc tính, 0 chương trình, 0 draw call mới.
// Hợp đồng instcull/freeze như traffic.js: userData.noCull, raycast = () => {}, matrixAutoUpdate = false, bounding sphere
// đặt tay quanh camera; không đổ bóng vào shadow map; 3 bộ đệm instance xoay vòng (NSET) — không ghi vào bộ đệm GPU đang vẽ.
// Trần hiển thị theo TIER: 1 (và 0) → 40, 2/3 → 96 người gần camera nhất; bảng tên ≤ 24 trong 25 m, KHÔNG CHỒNG trên màn
// hình (nametags.js xếp chỗ theo ưu tiên: gần · đang hiện · bạn · huy hiệu), mờ dần từ 17 m. Vòng sáng xanh mảnh dưới chân = người thật (NPC/người đi đường không có); xám + "vắng mặt" khi họ rớt mạng.
import * as THREE from 'three';
import { TIER as DEVICE_TIER } from '../device.js';
import * as DEVICE from '../device.js';   // không gắn tên: bản giả device.js của test node không có IS_IOS
import { surfaceY as worldSurfaceY, footSurfaceY as worldFootSurfaceY } from '../world.js';
import { pedestrianGeometry, motorbikeGeometry, motorbikeFarGeometry, kitMaterial, kitShadowMaterial, shared,
  contactShadowGeometry, OPT, optWord, BIKE_PAINT, SHIRT, JACKET, KIT_POSE, kitPoseWalk } from '../models_kit.js';
import { MODE, SFLAG, VMODE, vmodeOf, seatOfFlags } from '../shared/constants.js';
import { carGeometry } from '../models_kit.js';
import { bikeGeometry } from '../vehicles.js';
import { seatWorld, kindOfVmode, seatCount, SEAT_POS } from '../vehseats.js';
import { ROAD_TOP, SIDEWALK_TOP } from '../xsection.js';
import { Track } from './interp.js';
import { createNameTags, cleanName } from './nametags.js';
import { roleplayOf, outfitById } from '../shared/roleplay.js';
import { emoteById, EMOTES } from '../shared/emotes.js';
import { REMOTE_FEEL, createRemoteFeel, reset as resetRemoteFeel, step as stepRemoteFeel, feelEvery } from './remote_feel.js';
import { TIERS, vehicleTierOf } from '../shared/economy.js';
import { getV2Enabled, isV2Enabled } from '../v2/registry.js';

// D1-24: cử chỉ → dáng người trong shader kit (KIT_POSE; 0 = chỉ bong bóng D1-18). Trộn vào/ra 150 ms; cử chỉ một lần hết durMs,
// cử chỉ lặp tới EMOTE 0; đi > 0,5 m hoặc lên xe → thôi. Chỉ người đi bộ/ngồi (xe máy: mô hình người lái không có dáng).
const P = KIT_POSE;
const POSE_BY_KEY = { wave: P.WAVE, fan: P.WAVE, clap: P.CLAP, thanks: P.CLAP, bow: P.BOW, doze: P.BOW, point: P.POINT, thumbs: P.POINT,
  invite: P.POINT, tea: P.POINT, cheer: P.UP, surprise: P.UP, stretch: P.UP, exercise: P.UP, think: P.THINK, squat: P.SQUAT,
  dance: P.BOUNCE, shuttle: P.BOUNCE };
const POSE_OF = new Uint8Array(32);
for (const e of EMOTES) POSE_OF[e.id] = POSE_BY_KEY[e.key] || 0;
export const poseOfEmote = (id) => (id >= 0 && id < 32 ? POSE_OF[id | 0] : 0);
const POSE_BLEND = 0.15, POSE_MOVE2 = 0.5 * 0.5;

// ---------------------------------------------------------------------------------------------------------------------
// NGOẠI HÌNH 8 byte (C2S /v1/auth/guest `appearance` 16 hex; máy chủ lưu nguyên, gửi trong ENTER). Byte ngẫu nhiên
// (máy chủ tự sinh khi thiếu) vẫn ra người hợp lý: mọi trường giải mã bằng modulo / ngưỡng.
//   b0 hạt giống bảng màu (da, tóc, quần, mũ bảo hiểm, khẩu trang, giày, túi — băm trong shader như traffic)
//   b1 bit 0-2 mũ: 0-4 không, 5 nón lá, 6-7 mũ lưỡi trai · bit 3 tóc dài · bit 4-5 = 0 → khẩu trang · bit 6 túi
//   b2 áo: chỉ số SHIRT ∪ JACKET   b3 bits 0–5: BIKE_PAINT modulo; bits 6–7: tầng xe do máy chủ ghi (v2)
//   b4 trang phục role-play. Tắt v2 vẫn giải mã toàn bộ b3 cũ (kể cả byte ngẫu nhiên).
//   b5 chiều cao 0,94–1,06          b6 bit 0 quần short · bit 1 áo dài tay   b7 phiên bản (0)
// ---------------------------------------------------------------------------------------------------------------------
const SHIRTS = [...SHIRT, ...JACKET];
// net.attach runs before main's asynchronous registry init; use G0's URL rule at that boundary.
const vehicleTiersEnabled = () => getV2Enabled() || isV2Enabled({ search: globalThis.location?.search ?? '' });
export function decodeAppearance(b) {
  const g = (i) => (b && b.length > i ? b[i] | 0 : 0);
  const h = g(1) & 7, v2 = vehicleTiersEnabled();
  const rp = roleplayOf(b), o = rp.outfit ? outfitById(rp.outfit) : null;   // D1-18: b4/b7 = trang phục / đồ cầm
  return {
    gender: genderOf(b), seed: g(0), nonla: o ? o.hat === 'nonla' : h === 5, cap: o ? o.hat !== 'none' && o.hat !== 'nonla' : h >= 6,
    hairLong: genderOf(b) === 'female' || !!(g(1) & 8), mask: ((g(1) >> 4) & 3) === 0, bag: !!(g(1) & 64),
    shirt: o ? o.shirt : SHIRTS[g(2) % SHIRTS.length], paint: BIKE_PAINT[(v2 ? g(3) & 63 : g(3)) % BIKE_PAINT.length], scale: 0.94 + (g(5) / 255) * 0.12,
    vehicleTier: v2 ? vehicleTierOf(b) : 0,
    shorts: !!(g(6) & 1), sleeve: !!(g(6) & 2), outfit: rp.outfit, prop: rp.prop,
  };
}
// look: {seed, hat: 'none'|'nonla'|'cap', hairLong, mask, bag, shirt (chỉ số), paint (chỉ số), height 0..1, shorts, sleeve}
export function encodeAppearance(look = {}) {
  const b = new Uint8Array(8);
  b[0] = (look.seed ?? 0) & 255;
  const hat = look.hat === 'nonla' ? 5 : look.hat === 'cap' ? 6 : 0;
  b[1] = hat | (look.hairLong ? 8 : 0) | (look.mask ? 0 : 16) | (look.bag ? 64 : 0);
  b[2] = (look.shirt ?? 0) % SHIRTS.length; b[3] = (look.paint ?? 0) % BIKE_PAINT.length;
  b[5] = Math.round(Math.max(0, Math.min(1, look.height ?? 0.5)) * 255);
  b[6] = (look.shorts ? 1 : 0) | (look.sleeve ? 2 : 0);
  return b;
}
export function randomAppearanceHex(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 8; i++) s += Math.floor(rand() * 256).toString(16).padStart(2, '0');
  return s.slice(0, 14) + '00';   // b7 = phiên bản 0
}

const CAP_BY_TIER = (t) => (t >= 2 ? 96 : 40);
const TAG_MAX = 24, TAG_R = 25, TAG_FADE = 17, RING_R = 90;
// (tích hợp MP-2) không vẽ bảng tên người đứng < 2,5 m từ camera: đám đông sát camera → bảng tên phóng to che nửa màn hình
const TAG_NEAR2 = 2.5 * 2.5;
const STRIDE = 28, SH_STRIDE = 17, NSET = 3;
const DRAW_R = 200;                 // bán kính vẽ quanh camera (AOI máy chủ 160 m + camera lùi)
const BIKE_NEAR = DEVICE_TIER >= 3 ? 50 : DEVICE_TIER === 2 ? 42 : 32, LOD_HYST = 5;   // = traffic.js NEAR_BIKE
const SEAT_HIP = 0.9 - 0.53;        // hông người kit khi NGỒI (SK.hipY 0,9 − hạ 0,53 trong kitPose)
const LOCAL_HIP = 0.86;             // main.js updateMounted: pState.pos.y = hông − 0,86
// surfaceY = NỀN cho xe; footSurfaceY = mặt thật dưới giày cho avatar đi bộ/ngồi ghế.
// vòng sáng người đi bộ trên mặt VỈA HÈ + 2 cm (không bị vỉa hè che — trên lòng đường thì nổi 16 cm, chấp nhận được)
const RING_DY = SIDEWALK_TOP + 0.02;
// D2-11 (VL-H): chế độ → loại cảm giác của vehfeel.js (tên loại như FEEL). '' = người đi bộ/ngồi (không nghiêng).
// XE V2: nhận vmode (ô tô 12 / xe đạp 13 — constants.js vmodeOf); người ngồi ghế khách (PILLION) không tự nghiêng.
const feelTypeOf = (m) => (m === MODE.MOTO ? 'moto' : m === MODE.CYCLO ? 'cyclo' : m === MODE.BOAT ? 'boat'
  : m === VMODE.CAR ? 'car' : m === VMODE.BIKE ? 'bike' : m === MODE.PILLION ? 'moto' : '');
const _sp = { x: 0, y: 0, z: 0 };
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v1 = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);

// One material variant for all tiers; CH.PAINT alone receives the body finish.
function vehicleTierMaterial(base) {
  const material = base.clone();
  material.defines = { ...base.defines }; // Material.clone omits KIT_SHIRTS on Lambert/Standard.
  material.onBeforeCompile = shader => {
    base.onBeforeCompile(shader);
    shader.vertexShader = 'attribute vec4 aVehicleStyle;\nvarying vec4 vVehicleStyle;\nvarying float vVehiclePaint;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVehicleStyle = aVehicleStyle;\nvVehiclePaint = step(0.5, aKit.x) * (1.0 - step(1.5, aKit.x)) * step(0.0, aVehicleStyle.x);');
    shader.fragmentShader = 'varying vec4 vVehicleStyle;\nvarying float vVehiclePaint;\n' + shader.fragmentShader
      .replace('float roughnessFactor = max(0.04, vKitRM.x);', 'float roughnessFactor = mix(max(0.04, vKitRM.x), 0.3, vVehiclePaint);')
      .replace('float metalnessFactor = vKitRM.y;', 'float metalnessFactor = mix(vKitRM.y, vVehicleStyle.x, vVehiclePaint);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vVehicleStyle.yzw * vVehiclePaint;');
  };
  material.customProgramCacheKey = () => base.customProgramCacheKey() + '|v2_vehicle_tier';
  return material;
}

export function createRemoteAvatars({ scene, world = null, camera, tier = DEVICE_TIER, surfaceY = null, declutter = true, wet = 0, ios = !!DEVICE.IS_IOS } = {}) {
  const sY = surfaceY || (world && world.surfaceY) || worldSurfaceY;
  const fY = (world && world.footSurfaceY) || worldFootSurfaceY;
  const CAP = CAP_BY_TIER(tier);
  // HOTFIX G (bộ nhớ điện thoại, đo IOSMEM/growth.json): mỗi người chơi khác trong 20 m giữ 1 bộ khung N1 ĐẦY ĐỦ (lưới
  // da + áo + ảnh) tới tận leave() (ngoài AOI 168 m) — 3 người mới mỗi 15 s = +550 MB trên iOS. TIER ≤ 1: tối đa
  // RIG_MAX bộ khung (gần nhất trước, ưu tiên 3 m cho người đang có khung — không đổi qua lại); khung KHÔNG hiện quá
  // RIG_IDLE_MS mà người đó ngoài RIG_DROP (hoặc đang vượt trần) → disposeN1() (đường giải phóng công khai của
  // n1_character.js: trả áo/khung/xương), người đó về dấu tròn dưới chân như người ở xa. iOS chặt hơn (4 người, 18 m;
  // bán kính hiện 14 + trễ 4 m để không tạo/huỷ qua lại ở mép). TIER 2/3 (PC) giữ nguyên hành vi cũ.
  const RIG_LIMIT = tier <= 1, RIG_MAX = ios ? 24 : 32, RIG_DROP = ios ? 24 : 28,   /* chủ dự án 18/11: phải thấy đủ người để kết bạn ⇒ trần rất rộng; vẫn giải phóng khung khi người đó đi xa > 6 s */ RIG_IDLE_MS = 6000, RIG_HARD = RIG_MAX + 2;
  const RIG_SHOW = Math.min(20, RIG_DROP - 4), RIG_DROP2 = RIG_DROP * RIG_DROP, RIG_KEEP_BONUS = 3;
  const rigRank = [];
  let nRigs = 0, rigDrops = 0, nCap = 0;
  const v2 = vehicleTiersEnabled(), STRIDE = v2 ? 32 : 28; // +16 bytes/instance/buffer; three rotating buffers.
  const tierColours = v2 ? TIERS.map(row => new THREE.Color(row.color)) : [];
  const tierEmissions = v2 ? TIERS.map(row => new THREE.Color(row.emissive)) : [];
  function writeVehicleStyle(array, offset, tier) {
    if (!v2) return;
    const emission = tierEmissions[tier];
    array[offset + 28] = emission ? TIERS[tier].metalness : -1;
    array[offset + 29] = emission?.r ?? 0; array[offset + 30] = emission?.g ?? 0; array[offset + 31] = emission?.b ?? 0;
  }
  // cùng tham số vật liệu với traffic.js → CÙNG đối tượng vật liệu (cache kitMaterial) → 0 chương trình shader mới
  const STD = DEVICE_TIER >= 2;
  const walkMat = kitMaterial({ name: 'traffic_walk', shirts: true, walk: 'cpu', std: STD });
  const vehBase = kitMaterial({ name: 'veh', shirts: true, std: STD });
  const vehMat = v2 ? vehicleTierMaterial(vehBase) : vehBase;
  const meshes = [];

  function makeGroup(key, geo, cap, mat, walk) {
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.name = 'mp_' + key;
    const sets = [];
    for (let k = 0; k < NSET; k++) {
      const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * STRIDE), STRIDE, 1); ib.hpUpdateRange = { start: 0, count: 0 };
      ib.setUsage(THREE.DynamicDrawUsage);
      const at = (size, off) => new THREE.InterleavedBufferAttribute(ib, size, off);
      sets.push({ ib, mat: at(16, 0), col: at(3, 16), sh: at(3, 19), sh2: at(3, 22), ph: at(1, 25), wk: at(1, 26), opt: at(1, 27), style: v2 ? at(4, 28) : null });
    }
    mesh.count = 0;
    mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.userData.noCull = true; mesh.raycast = () => {};
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), DRAW_R + 20);
    mesh.matrixAutoUpdate = false;
    const g = { key, mesh, geo, cap, sets, k: 0, walk, n: 0, arr: null, sh: geo.userData.shadow || [0.5, 1, 0.5] };
    bindSet(g, sets[0]);
    if (scene) scene.add(mesh);
    meshes.push(mesh);
    return g;
  }
  function bindSet(g, s) {
    g.mesh.instanceMatrix = s.mat; g.mesh.instanceColor = s.col;
    g.geo.setAttribute('aShirt', s.sh); g.geo.setAttribute('aShirt2', s.sh2); g.geo.setAttribute('aOpt', s.opt);
    if (v2) g.geo.setAttribute('aVehicleStyle', s.style);
    if (g.walk) { g.geo.setAttribute('aPhase', s.ph); g.geo.setAttribute('aWalk', s.wk); }
  }
  const gPed = makeGroup('ped', shared('ped', pedestrianGeometry), CAP, walkMat, true);
  const gBike = makeGroup('bike', shared('ride_scooter', () => motorbikeGeometry('scooter', { rider: 'ride' })), CAP, vehMat, false);
  const gBikeFar = makeGroup('bike_far', shared('ride_far', motorbikeFarGeometry), CAP, vehMat, false);
  const groups = [gPed, gBike, gBikeFar];
  let gHelmetPed = null;
  function helmetPedGroup() {
    if (!gHelmetPed) { gHelmetPed = makeGroup('ped_helmet', shared('ped_helmet', () => pedestrianGeometry({ helmet: true })), CAP, walkMat, true); gHelmetPed.arr = gHelmetPed.sets[0].ib.array; groups.push(gHelmetPed); }
    return gHelmetPed;
  }
  // The legacy cyclo silhouette shares the bike body, but its occupants must
  // not inherit motorcycle helmets. Allocate these batches only when needed.
  let gCyclo = null, gCycloFar = null;
  function cycloGroup(far) {
    if (far) {
      if (!gCycloFar) { gCycloFar = makeGroup('cyclo_far', shared('ride_cyclo_far', () => motorbikeFarGeometry({ helmets: false })), CAP, vehMat, false); gCycloFar.arr = gCycloFar.sets[0].ib.array; groups.push(gCycloFar); }
      return gCycloFar;
    }
    if (!gCyclo) { gCyclo = makeGroup('cyclo', shared('ride_cyclo', () => motorbikeGeometry('scooter', { rider: 'ride', helmets: false })), CAP, vehMat, false); gCyclo.arr = gCyclo.sets[0].ib.array; groups.push(gCyclo); }
    return gCyclo;
  }
  // XE V2: ô tô (mô hình ô tô giao thông, vật liệu kit chung) + xe đạp — dựng LƯỜI khi lần đầu thấy một chiếc (0 lượt vẽ trước đó)
  let gCar = null, bikeIM = null, nBikeIM = 0;
  const CAP_VEH = 16;
  function carGroup() {
    if (!gCar) { gCar = makeGroup('car', carGeometry('sedan'), CAP_VEH, vehMat, false); groups.push(gCar); }
    return gCar;
  }
  function bikeMesh() {
    if (!bikeIM) {
      bikeIM = new THREE.InstancedMesh(bikeGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), CAP_VEH);
      bikeIM.name = 'mp_bicycle'; bikeIM.count = 0; bikeIM.visible = false; bikeIM.frustumCulled = false;
      bikeIM.userData.noCull = true; bikeIM.raycast = () => {};
      bikeIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (scene) scene.add(bikeIM);
      meshes.push(bikeIM);
    }
    return bikeIM;
  }
  // xe CỦA MÌNH đang lái (net.js đặt mỗi khung): {kind, x, y, z, yaw} hoặc null — khách người khác ngồi lên ghế xe mình
  let localCarrier = null;
  // bóng tiếp đất: 1 InstancedMesh trong suốt (cùng chương trình 'hp-kit-shadow' với giao thông)
  const shGeo = contactShadowGeometry(1, 1, 1);
  const shSets = [];
  for (let k = 0; k < NSET; k++) {
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(CAP * SH_STRIDE), SH_STRIDE, 1); ib.hpUpdateRange = { start: 0, count: 0 };
    ib.setUsage(THREE.DynamicDrawUsage);
    shSets.push({ ib, mat: new THREE.InterleavedBufferAttribute(ib, 16, 0), a: new THREE.InterleavedBufferAttribute(ib, 1, 16) });
  }
  const shMesh = new THREE.InstancedMesh(shGeo, kitShadowMaterial(), CAP);
  shMesh.name = 'mp_shadow'; shMesh.count = 0; shMesh.castShadow = false; shMesh.receiveShadow = false;
  shMesh.userData.noCull = true; shMesh.raycast = () => {}; shMesh.matrixAutoUpdate = false;
  shMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), DRAW_R + 20);
  let shK = 0;
  const shBind = (s) => { shMesh.instanceMatrix = s.mat; shGeo.setAttribute('aShA', s.a); };
  shBind(shSets[0]);
  if (scene) scene.add(shMesh);
  meshes.push(shMesh);
  const tags = createNameTags({ scene, maxTags: TAG_MAX, maxRings: CAP, declutter });   // declutter: gỡ chồng bảng tên (false = A/B QA)
  const TA = tags.args;   // khối tham số số thực của tags.ringA/tagA (truyền số thực làm tham số = đóng hộp HeapNumber mỗi lần gọi)
  meshes.push(tags.mesh);

  // ---------- trạng thái ----------
  const avatars = new Map();     // netId → avatar
  let nqLookMap = new Map();
  let nqIdMap = new Map();
  const nqIdEntered = new Set(), nqIdHidden = new Set();
  // FB-NQID 19/11: the NQ identity sync installs a place gate (campus-only names). No gate = open.
  let nqIdGate = null;
  const nqIdShut = new Set();
  const nqEntered = new Set();
  const names = new Map();       // netId → {name, badge}
  const friends = new Set();
  const hidden = new Set();      // netId người chơi đã CHẶN: không vẽ (thân, vòng sáng, bảng tên, chấm minimap) — SAFE-3
  let staging = null, stageAt = 0;
  const stageSaved = new Map();
  const stageFields = ['x','z','yaw','yRec','gy','v','mode','vm','d2'];
  const stagePoseFields = ['pose','poseT','poseW','poseEnd','poseX','poseZ','poseStop','emoteId','emoteUntil','tagOn','sel','n1Near'];
  let selfId = -1, lastSnapMs = NaN, enabled = true, markerAll = false, selFrames = 0;
  // số thực đổi MỖI KHUNG giữ trong Float64Array: gán số thực vào biến closure `let` = 1 HeapNumber mới mỗi lần (rác mỗi khung)
  const TM = new Float64Array(4);   // 0 lastNow (giờ máy chủ khung trước) · 1 selAt · 2 frameMsEma · 3 tagMsEma
  TM[0] = NaN; TM[1] = -1e9;
  const list = [];               // mảng avatar (duyệt nhanh)
  // mảng TÁI DÙNG mỗi khung + đếm riêng (KHÔNG `arr.length = 0` — V8 nhả bộ nhớ đệm rồi push cấp phát lại mỗi khung)
  const drawnList = [], cand = [], selSort = [];
  let nDrawnL = 0;
  const out = {};
  const st = { count: 0, drawn: 0, drawCalls: 0, peds: 0, bikes: 0, bikesFar: 0, tags: 0, rings: 0, cap: CAP, ms: 0, tagMs: 0, snaps: 0, extrap: 0, n1: 0 };
  let frameNo = 0, rankFlip = 0;

  function makeAvatar(netId, appearance) {
    const a = {
      rig: null, n1Near: false, n1Want: false, n1On: false, n1Cap: false, rigOff: NaN, rigKey: 0, emoteId: 0, emoteUntil: 0, att: false, attRig: null, attPhone: false, nqLook:'none', nqKey:null, nqX:null,
      netId, tr: new Track(), app: decodeAppearance(appearance), bytes: appearance, shirt: new THREE.Color(), paint: new THREE.Color(),
      x: 0, y: 0, z: 0, yaw: 0, mode: 0, flags: 0, v: 0, px: NaN, pz: NaN, wph: (netId * 1.618) % 6.283, wamp: 0,
      lean: 0, gy: 0, gx: NaN, gz: NaN, gref: NaN, far: false, d2: 0, sel: false, score: 0, pillion: null, riding: null,
      pitch: 0, heave: 0, feelType: '', rf: null, feelAcc: 0, rank: 0,   // D2-11 VL-H (rf tạo khi lên xe)
      yRec: 0, headY: 0, yDraw: 0, tagOn: false, tagScore: 0,
      pose: 0, poseT: 0, poseW: 0, poseEnd: 0, poseX: 0, poseZ: 0, poseStop: false,   // khai báo sẵn (không thêm trường lúc chạy → không đổi hidden class mỗi khung)
    };
    setLook(a, appearance);
    return a;
  }
  function setLook(a, appearance) {
    a.app = decodeAppearance(a.bytes = appearance);
    if (a.rig) a.rig.setGender(a.app.gender);
    a.shirt.setHex(a.app.shirt); a.paint.setHex(a.app.paint);
    syncNqLook(a);
    const L = a.app;
    const pedBits = [];
    if (L.nonla) pedBits.push(OPT.NONLA); else if (L.cap) pedBits.push(OPT.CAP);
    if (L.mask) pedBits.push(OPT.MASK_A);
    if (L.hairLong) pedBits.push(OPT.HAIR_A);
    if (L.bag) pedBits.push(OPT.BAG);
    if (L.sleeve) pedBits.push(OPT.SLEEVE_A);
    if (L.shorts) pedBits.push(OPT.SHORTS_A);
    a.optPed = optWord(pedBits, L.seed);
    a.optSit = optWord([...pedBits, OPT.SIT], L.seed);
    const rideBits = [];
    if (L.mask) rideBits.push(OPT.MASK_A);
    if (L.hairLong) rideBits.push(OPT.HAIR_A);
    if (L.sleeve) rideBits.push(OPT.SLEEVE_A);
    if (L.shorts) rideBits.push(OPT.SHORTS_A);
    a.optRide = optWord(rideBits, L.seed);
    // bit người ngồi SAU (B) lấy từ ngoại hình của chính người ngồi sau
    const b = [OPT.PILLION];
    if (L.mask) b.push(OPT.MASK_B);
    if (L.hairLong) b.push(OPT.HAIR_B);
    if (L.sleeve) b.push(OPT.SLEEVE_B);
    if (L.shorts) b.push(OPT.SHORTS_B);
    a.pillionMask = optWord(b, 0);   // cộng thẳng vào aOpt xe người lái (bit rời với bit người A, CARGO, BASKET)
  }
  function syncNqLook(a, force = false) {
    a.nqLook = nqLookMap.get(a.netId) ?? 'none';
    a.shirt.setHex(nqLookFar(a.nqLook,a.app.gender) ?? a.app.shirt);
    if (!a.rig) return;
    const key = nqCostumeKey(a.nqLook,a.app.gender), signature = a.nqLook + ':' + a.app.gender;
    if (!force && key === a.nqKey && signature === a.nqX) return;
    const wasWorn = a.nqKey !== null;
    a.nqKey = key; a.nqX = signature;
    if (key || wasWorn) {
      a.rig.setCostumeOverride(key);
      a.rig.setClubUniform?.(key ? null : clubUniforms.get(a.netId)||null);
      a.rig.setNqExtras(nqLookExtras(a.nqLook,a.app.gender));
    } else a.rig.setClubUniform?.(clubUniforms.get(a.netId)||null);
  }
  function nqLooks(rows) {
    const next = new Map();
    if (Array.isArray(rows)) for (const row of rows) {
      if (!Number.isInteger(row?.netId) || row.netId <= 0 || !nqLookOk(row.look)) continue;
      if (next.size >= 128) break;
      next.set(row.netId,row.look);
    }
    nqLookMap = next; nqEntered.clear();
    for (const a of list) syncNqLook(a);
  }
  function nqIds(rows) {
    const next=new Map();
    if(Array.isArray(rows))for(const row of rows) {
      if(!Number.isInteger(row?.netId)||row.netId<=0||!['s','a'].includes(row.kind)||typeof row.khoa!=='string'||!/^\d{4}–\d{4}$/.test(row.khoa)||Object.keys(row).some(k=>!['netId','kind','khoa','name','given'].includes(k)))continue;
      if(row.name!==undefined&&(row.kind!=='a'||typeof row.name!=='string'||row.name.length>80)||row.given!==undefined&&(typeof row.given!=='string'||row.given.length>80)||row.name!==undefined&&row.given!==undefined)continue;
      const hiddenName=nqIdHidden.has(row.netId);
      next.set(row.netId,{kind:row.kind,...(!hiddenName&&row.name!==undefined?{name:row.name}:{}),...(!hiddenName&&row.given!==undefined?{given:row.given}:{}),khoa:row.khoa});
      if(next.size>=128)break;
    }
    for(const id of nqIdMap.keys())if(!next.has(id))tags.setIdLine(id,null);
    nqIdMap=next;nqIdEntered.clear();nqIdShut.clear();
    for(const [id,row]of next){if(!nqIdOpen(id))nqIdShut.add(id);tags.setIdLine(id,hidden.has(id)||nqIdHidden.has(id)||nqIdShut.has(id)?null:row);}
  }
  // Closed for an avatar with no position yet, outside the gate, or when the gate throws.
  function nqIdOpen(netId) {
    if(!nqIdGate)return true;
    const a=avatars.get(netId);
    try{return !!a&&a.x===a.x&&a.z===a.z&&nqIdGate(a.x,a.z)===true;}catch{return false;}
  }
  // Called by the sync about once a second: re-reads every known row against the gate.
  function nqIdRegate(fn) {
    if(fn!==undefined)nqIdGate=typeof fn==='function'?fn:null;
    for(const [id,row]of nqIdMap) {
      const shut=!nqIdOpen(id);
      if(shut===nqIdShut.has(id))continue;
      if(shut)nqIdShut.add(id);else nqIdShut.delete(id);
      tags.setIdLine(id,shut||hidden.has(id)||nqIdHidden.has(id)?null:row);
    }
  }
  function nqIdHide(netId) {
    if(!Number.isInteger(netId)||netId<=0)return;
    if(nqIdHidden.size>=4096)nqIdHidden.delete(nqIdHidden.values().next().value);
    nqIdHidden.add(netId);const row=nqIdMap.get(netId);
    if(row)nqIdMap.set(netId,{kind:row.kind,khoa:row.khoa});
    tags.setIdLine(netId,null);
  }
  function nqIdLines(radius=12,center) {
    const result=[];
    for(const a of list) {
      const d2=Number.isFinite(center?.x)&&Number.isFinite(center?.z)?(a.x-center.x)**2+(a.z-center.z)**2:a.d2;
      if(hidden.has(a.netId)||nqIdHidden.has(a.netId)||!a.tagOn||d2>radius*radius)continue;
      const text=tags.idLineOf(a.netId);if(text)result.push({netId:a.netId,text,distance:Math.sqrt(d2)});
    }
    result.sort((a,b)=>a.distance-b.distance||a.netId-b.netId);return result;
  }
  const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
  function pushRec(a, rec, t) {
    const r = a.tr.push(t, num(rec.x), num(rec.y, 2), num(rec.z), num(rec.yaw), Math.max(0, num(rec.spd)), (rec.state | 0) & 255);
    if (r === 1) st.snaps++;
  }
  function stampOf(serverMs) {
    if (Number.isFinite(serverMs)) { if (!(serverMs <= lastSnapMs)) lastSnapMs = serverMs; return serverMs; }
    const lastNow = TM[0];
    return Number.isFinite(lastSnapMs) ? lastSnapMs : Number.isFinite(lastNow) ? lastNow : 0;
  }

  // ---------- API ----------
  function enter(netId, abs, appearance, serverMs) {
    try {
      netId |= 0;
      if (netId === selfId || !abs) return;
      let a = avatars.get(netId);
      if (!a) { a = makeAvatar(netId, appearance); avatars.set(netId, a); list.push(a); nqEntered.add(netId); if(!nqIdMap.has(netId))nqIdEntered.add(netId); }
      else if (appearance) setLook(a, appearance);   // keyframe / resume: ENTER lại cùng netId → giữ quỹ đạo (không nháy)
      pushRec(a, abs, stampOf(serverMs));
      if(staging&&!stageSaved.has(netId))stageSaved.set(netId,saveStage(a));
    } catch (e) { /* không bao giờ ném ra vòng mạng */ }
  }
  function update(netId, rec, serverMs) {
    try {
      const a = avatars.get(netId | 0);
      if (!a || !rec) return;
      pushRec(a, rec, stampOf(serverMs));
    } catch (e) { }
  }
  function leave(netId) {
    try {
      nqLookMap.delete(netId | 0); nqEntered.delete(netId | 0);
      nqIdMap.delete(netId | 0);nqIdEntered.delete(netId | 0);nqIdHidden.delete(netId | 0);nqIdShut.delete(netId | 0);tags.setIdLine(netId | 0,null);tags.forget(netId | 0);
      const a = avatars.get(netId | 0);
      if (!a) return;
      dropRig(a);
      avatars.delete(netId | 0);
      const i = list.indexOf(a); if (i >= 0) list.splice(i, 1);
      if (a.riding) a.riding.pillion = null;
      if (a.pillion) a.pillion.riding = null;
      tags.emote(netId | 0, '', 0);
    } catch (e) { }
  }
  // D1-18: EMOTE (bong bóng cử chỉ) / LOOK (ngoại hình mới) / bộ lọc cử chỉ
  let emoteFilter = null;
  function emote(netId, id) {
    try {
      const a = avatars.get(netId | 0), e = id ? emoteById(id | 0) : null;
      if (!a || (id && (!e || (hidden.size && hidden.has(a.netId)) || (emoteFilter && !emoteFilter(a.netId))))) return;
      a.emoteId = id | 0;
      a.emoteUntil = e ? (e.loop ? Infinity : (Number.isFinite(TM[0]) ? TM[0] : lastSnapMs || 0) + e.durMs) : 0;
      if (a.rig) { if (id) a.rig.playEmote(id | 0); else a.rig.stopEmote(); }
      tags.emote(a.netId, e ? e.icon : '', e ? e.durMs : 0);   // id 0 → xoá
      const pz = e ? POSE_OF[e.id] : 0;
      if (pz && a.mode !== MODE.MOTO && a.mode !== MODE.CYCLO) {   // D1-24: dáng mới (đổi dáng giữa chừng: trộn tiếp từ trọng số đang có)
        if (a.pose !== pz) a.poseW = 0;
        a.pose = pz; a.poseT = 0; a.poseEnd = e.loop ? Infinity : e.durMs / 1000; a.poseX = a.x; a.poseZ = a.z; a.poseStop = false;
      } else if (a.pose) a.poseStop = true;   // EMOTE 0 / cử chỉ không có dáng → trộn ra
    } catch (err) { }
  }
  function look(netId, bytes) {
    try { const a = avatars.get(netId | 0); if (a && bytes) setLook(a, bytes); } catch (err) { }
  }
  function namesFn(arr) {
    try {
      for (const e of arr || []) {
        if (!e) continue;
        const id = e.netId | 0, nm = cleanName(e.name), badge = e.badge | 0;
        const old = names.get(id);
        if (old && (old.name !== nm || old.badge !== badge)) tags.forget(id);
        names.set(id, { name: nm, badge });
      }
      if (names.size > 4096) {   // giới hạn bộ nhớ: bỏ tên của netId không còn trong AOI
        for (const id of names.keys()) { if (names.size <= 2048) break; if (!avatars.has(id)) names.delete(id); }
      }
    } catch (e) { }
  }
  function self(netId) { selfId = netId | 0; if (avatars.has(selfId)) leave(selfId); }
  // KEYFRAME (tuỳ chọn cho C1): giữ đúng tập netId có trong keyframe, bỏ phần còn lại
  function keep(netIds) {
    const s = new Set(); for (const id of netIds || []) s.add(id | 0);
    for (const a of list.slice()) if (!s.has(a.netId)) leave(a.netId);
  }

  // ---------- mỗi khung ----------
  function makeNearRig(a, now) {
    a.rig = makeN1Player({ gender: a.app.gender, costumeOverride: nqCostumeKey(a.nqLook, a.app.gender), remoteSoles: true, helmetSeed: a.netId }); // HELMET1: stable across rig retirement/re-entry, existing identity only.
    nRigs++; a.rigOff = NaN;
    a.rig.group.visible = false;
    // Select N2 before the base template can become the first visible body.
    a.rig.setOutfit(a.app.outfit);
    syncNqLook(a,true);
    scene.add(a.rig.group);
    if (a.emoteId && now < a.emoteUntil) a.rig.playEmote(a.emoteId);
  }
  // giải phóng bộ khung N1 của một người (leave · dispose · HOTFIX G hết hạn/vượt trần)
  function dropRig(a) {
    if (!a.rig) return;
    const rig = a.rig; a.rig = null; a.attRig = null; a.n1Near = false; a.n1On = false; a.rigOff = NaN; nRigs--;
    try { rig.disposeN1(); } catch (e) { }
    scene.remove(rig.group);
  }
  // HOTFIX G: hết chỗ (RIG_HARD) → bỏ ngay khung đang ẩn lâu nhất; không có thì thôi tạo khung mới
  function evictIdleRig(now, keep) {
    let best = null, bestT = -1;
    for (const b of list) {
      if (!b.rig || b === keep || b.n1On || !(b.rigOff === b.rigOff && now - b.rigOff >= RIG_IDLE_MS)) continue;   // soát G: chỉ loại khung đã ẩn đủ lâu (hết dựng/huỷ ~1 lần/giây)
      const t = b.rigOff === b.rigOff ? now - b.rigOff : 0;
      if (t > bestT) { bestT = t; best = b; }
    }
    if (!best) return false;
    dropRig(best); rigDrops++;
    return true;
  }
  // FBSALUTE: đặt/nhả tư thế nghiêm trên khung N1 (lớp nghi lễ NQSYNC1 của n1_character — playClip/stopEmote, không IK
  // mỗi khung). Cử chỉ thật (a.emoteId) và dàn cảnh chụp ảnh được ưu tiên; hết cử chỉ thì tư thế nghiêm tự trở lại.
  // Khung tạo lại (HOTFIX G) → a.attRig khác rig → đặt lại. Người không có khung N1: đứng yên thẳng như cũ.
  function syncAttention(a, rig) {
    if (a.att && !a.emoteId && !staging) {
      if (a.attRig !== rig || rig.emoteId() !== -1) { rig.playClip(NQ_ATTENTION); a.attRig = rig; }
    } else if (a.attRig) {
      if (a.attRig === rig && rig.emoteId() === -1) rig.stopEmote();
      a.attRig = null;
    }
  }
  function drawNearRig(a, dt, now, py, sx, mode, ax = a.x, az = a.z, ayaw = a.yaw, seatRoot = NaN) {
    const rig = a.rig;
    rig.group.visible = enabled;
    rig.blob.visible = false;
    const cycling = a.vm === VMODE.BIKE;
    const pillion = mode === MODE.PILLION && a.seatTo?.kind === 'motorbike';
    // Both N1 and oldRide place the hip at .86 above the ride root. The
    // procedural seated batch uses .37 and must keep its own py offset.
    const rideY = Number.isFinite(seatRoot) ? seatRoot : a.yRec;
    rig.group.position.set(ax, cycling || pillion ? rideY : py, az);
    rig.group.rotation.set(cycling ? -(a.pitch || 0) : 0, ayaw, cycling ? a.lean || 0 : 0, 'YXZ');
    rig.group.scale.setScalar(cycling ? 1 : sx);
    if (cycling) {
      rig.group.position.set(a.x, a.gy + ROAD_TOP + (a.heave || 0), a.z)
        .add(_v1.fromArray(SEAT_POS.bike.driver).applyQuaternion(rig.group.quaternion));
      rig.group.position.sub(_v1.set(0, .86, 0).applyQuaternion(rig.group.quaternion));
    }
    rig.sit(mode === MODE.SIT || mode === MODE.BOAT || mode === MODE.PILLION);
    rig.ride(cycling || pillion, { type: cycling ? 'bike' : 'scooter', passenger: pillion }); // Existing state byte; no helmet field in the 8-byte appearance protocol.
    const phone = n1Phone(mode, a.flags);
    if (a.attPhone && !phone) a.attRig = null; // FBSALUTE: the phone pose dissolved the ceremony layer; replay attention if the state still says so
    a.attPhone = phone;
    rig.setPhone(phone);
    rig.setOutfit(a.app.outfit);
    if (a.att || a.attRig) syncAttention(a, rig);
    rig.animate(dt, Math.min(1.4, a.v / 3), now * 0.001, a.v);
    if(staging)rig.tickEmote?.(dt);
    rig.tickN1(dt, Math.sqrt(a.d2));
  }

  // HOTFIX G (TIER ≤ 1): xếp hạng người MUỐN có khung theo khoảng cách (người đang có khung được ưu tiên RIG_KEEP_BONUS m)
  // → RIG_MAX người đầu được khung ở khung hình sau; khung ẩn quá RIG_IDLE_MS mà ở xa/vượt trần → giải phóng.
  function rigBudget(now) {
    let nw = 0;
    for (const a of list) {
      if (!a.n1Want) { a.n1Cap = false; continue; }
      a.rigKey = Math.sqrt(a.d2) * (a.n1Cap || a.rig ? 0.6 : 1) - (a.n1Cap || a.rig ? RIG_KEEP_BONUS : 0);   // soát G: trễ theo tỉ lệ cho người đang giữ chỗ
      let j = nw++;
      while (j > 0 && rigRank[j - 1].rigKey > a.rigKey) { rigRank[j] = rigRank[j - 1]; j--; }
      rigRank[j] = a;
    }
    for (let i = 0; i < nw; i++) { rigRank[i].n1Cap = i < RIG_MAX; rigRank[i] = null; }
    nCap = Math.min(nw, RIG_MAX);
    for (const a of list) {
      if (!a.rig) continue;
      if (a.n1On) { a.rigOff = NaN; continue; }
      if (!(a.rigOff === a.rigOff)) a.rigOff = now;
      if (now - a.rigOff >= RIG_IDLE_MS && (a.d2 > RIG_DROP2 || nRigs > RIG_MAX)) { dropRig(a); rigDrops++; }
    }
  }
  const _cam = new THREE.Vector3();
  function frame(dt, nowServerMs, camPos) {
    const t0 = performance.now();
    frameNo++;
    try {
      if (!enabled) return st;
      dt = Math.min(Math.max(num(dt, 0.016), 0), 0.1);
      const lastNow = TM[0];
      const now = Number.isFinite(nowServerMs) ? nowServerMs : (Number.isFinite(lastNow) ? lastNow + dt * 1000 : (Number.isFinite(lastSnapMs) ? lastSnapMs : 0));
      // dt THẬT (giờ máy chủ) cho đạo hàm tốc độ/nghiêng — dt khung bị kẹp 0,05 s dưới 20 fps làm tốc độ/nghiêng phóng đại
      const rdt = Number.isFinite(lastNow) && now > lastNow ? Math.min(0.25, (now - lastNow) / 1000) : dt;
      TM[0] = now;
      // D2-11: độ ướt đường như VL-A (opt.wet: số hoặc hàm; net.js chưa truyền → khô)
      let wetNow = 0;
      try {
        const wv = typeof wet === 'function' ? wet(now / 1000) : wet;
        const wn = +wv;
        if (Number.isFinite(wn)) wetNow = wn < 0 ? 0 : wn > 1 ? 1 : wn;
      } catch (e) { wetNow = 0; }
      if (camPos) _cam.copy(camPos); else if (camera) _cam.copy(camera.position);
      const cx = _cam.x, cz = _cam.z;
      // 1) nội suy + dẫn xuất (tốc độ hiển thị, nghiêng xe, cao độ mặt đất/mặt cầu)
      let nEx = 0;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.emoteId && now >= a.emoteUntil) { a.emoteId = 0; if (a.rig) a.rig.stopEmote(); }
        a.tr.sample(now, out);
        const snapped = out.snapped;
        a.mode = out.state & 7; a.flags = (out.state >> 3) & 31; a.vm = vmodeOf(out.state);
        // FBSALUTE: WALK + CARGO = đứng nghiêm chào cờ (byte trạng thái sẵn có); thôi → nhả ngay cả khi khung đang ẩn.
        a.att = attentionOf(a.mode, a.flags);
        if (!a.att && a.attRig) syncAttention(a, a.attRig);
        if (out.extrap > 0) nEx++;
        if (snapped || !(a.px === a.px)) { a.v = out.spd; a.lean = 0; }
        else {
          const ddx = out.x - a.px, ddz = out.z - a.pz;   // (Math.hypot = builtin cấp phát mảng tham số mỗi lần gọi)
          const dv = Math.sqrt(ddx * ddx + ddz * ddz) / Math.max(rdt, 1e-3);
          a.v += (Math.min(dv, 40) - a.v) * Math.min(1, dt * 10);
        }
        a.px = out.x; a.pz = out.z;
        a.x = out.x; a.z = out.z; a.yaw = out.yaw; a.yRec = out.y;
        // cao độ: mặt nền dưới chân theo tầng (mặt cầu ≤ yRef + 1,2 m — world.surfaceY), tra lại khi đi > 0,25 m
        const yRef = a.mode === MODE.MOTO || a.mode === MODE.PILLION ? out.y + 0.3 : out.y;
        if (!(Math.abs(a.x - a.gx) + Math.abs(a.z - a.gz) < 0.25) || Math.abs(yRef - a.gref) > 0.5) {
          a.gx = a.x; a.gz = a.z; a.gref = yRef;
          let gy = NaN;
          try { gy = sY(a.x, a.z, yRef); } catch (e) { }
          a.gy = Number.isFinite(gy) ? gy : out.y;
        }
        // D2-11 (VL-H): cảm giác XE NGƯỜI KHÁC bằng đúng mô hình vehfeel.js của xe mình (VL-A): ω từ yaw nội suy,
        // gia tốc dọc từ spd → nghiêng dẫn lái + đánh lái nghịch, chúi/ngóc; thuyền dùng waveHeight 4 phao.
        // Xe hạng ≥ farRank tính cách 1 khung (vẫn nội suy vị trí mỗi khung).
        const ft = feelTypeOf(a.vm);
        if (ft !== a.feelType) {   // đổi chế độ đi bộ ↔ xe (hoặc loại xe): đặt lại cảm giác, không văng nghiêng
          a.feelType = ft; a.feelAcc = 0;
          if (!ft) { a.lean = 0; a.pitch = 0; a.heave = 0; }
          else if (!a.rf || a.rf.type !== ft) a.rf = createRemoteFeel(ft);
          else resetRemoteFeel(a.rf);
        }
        if (ft) {
          const rf = a.rf;
          if (snapped) resetRemoteFeel(rf);   // snapshot NHẢY / hồi sinh: bỏ quán tính cũ
          a.feelAcc += rdt;
          if (feelEvery(a.rank, tier) === 1 || (frameNo & 1) === 0) {
            stepRemoteFeel(rf, a.yaw, a.v, a.feelAcc, wetNow, now * 0.001, a.x, a.z);
            a.feelAcc = 0;
          }
          a.lean = rf.lean; a.pitch = rf.pitch; a.heave = rf.heave;
        }
        const dx = a.x - cx, dz = a.z - cz;
        a.d2 = dx * dx + dz * dz;
        a.pillion = null; a.riding = null; a.seatTo = null;
        if (a.pose && !staging) tickPose(a, dt);
        const staged = staging?.place.get(a.netId), saved = stageSaved.get(a.netId);
        if (staging && saved) for (let k=0;k<stageFields.length;k++) saved.live[k]=a[stageFields[k]];
        if (staged && saved && staging.keep.has(a.netId) && !hidden.has(a.netId)) {
          a.x=staged.x;a.z=staged.z;a.yaw=staged.yaw;a.yRec=a.gy=staged.y;
          a.v=0;a.mode=a.vm=MODE.WALK;
          const dx=a.x-cx,dz=a.z-cz;a.d2=dx*dx+dz*dz;
          a.pose=POSE_OF[staging.emote.get(a.netId)]||0;
          a.poseT=Math.max(0,(now-stageAt)/1000);a.poseW=1;a.poseStop=false;
        }
      }
      st.extrap = nEx;
      // 2) chọn ai được vẽ: trần theo TIER, gần camera nhất (đang vẽ được ưu tiên 0,8 — không đổi qua lại), 10 Hz
      if (t0 - TM[1] > 100 || ++selFrames >= 6 || list.length <= CAP) {   // ~10 Hz (thời gian thật HOẶC 6 khung)
        TM[1] = t0; selFrames = 0;
        const R2 = DRAW_R * DRAW_R;
        if (list.length <= CAP) for (const a of list) a.sel = a.d2 <= R2 && !(hidden.size && hidden.has(a.netId));
        else {
          const n = list.length;
          for (let i = 0; i < n; i++) {
            const a = list[i];
            a.score = a.d2 > R2 || (hidden.size && hidden.has(a.netId)) ? Infinity : a.sel ? a.d2 * 0.64 : a.d2;
            selSort[i] = a;
          }
          sortScore(selSort, n);
          for (let i = 0; i < n; i++) { selSort[i].sel = i < CAP && selSort[i].score < Infinity; selSort[i] = null; }
        }
        // D2-11: HẠNG theo KHOẢNG CÁCH trong tập đang vẽ (nhịp tính cảm giác xe xa: feelEvery), không cấp phát. Đông
        // hơn CAP thì cổng trên đã ~10 Hz → tính mỗi lần mở; ít hơn thì cổng mở mỗi khung → cách một lần (sửa sau phản
        // biện F4: xét chẵn lẻ frameNo có thể không bao giờ trúng khi cổng mở đều mỗi 6 khung).
        const nr = list.length;
        if (nr > REMOTE_FEEL.farRank) {
          if (nr > CAP || (rankFlip ^= 1) === 1) {
            for (let i = 0; i < nr; i++) { const a = list[i]; a.score = a.d2; selSort[i] = a; }
            sortScore(selSort, nr);
            let rk = 0;
            for (let i = 0; i < nr; i++) { const a = selSort[i]; a.rank = a.sel ? rk++ : nr; selSort[i] = null; }
          }
        } else for (let i = 0; i < nr; i++) list[i].rank = i;
      }
      // 3) người ngồi ghế khách: máy chủ ghi SỐ GHẾ vào cờ (seatOfFlags) → gắn vào tài xế gần nhất có ghế đó (xe máy: thân
      //    người ngồi sau nằm trong mô hình xe — bit PILLION; xe khác: vẽ người NGỒI đúng chỗ ghế theo xe tài xế, kể cả xe
      //    CỦA MÌNH). Bán kính 3 m + 0,35 s đường đi (vị trí khách tới chậm hơn một nhịp nội suy).
      for (const p of list) {
        if (!p.sel || p.mode !== MODE.PILLION) continue;
        const k = seatOfFlags(p.flags);
        let best = null, bd = 9 + (p.v * 0.35) ** 2, bkind = '';
        for (const d of list) {
          if (d === p || !d.sel || d.mode === MODE.PILLION || d.pillion) continue;
          const kind = kindOfVmode(d.vm);
          if (seatCount(kind) <= k) continue;
          const q = (d.x - p.x) ** 2 + (d.z - p.z) ** 2;
          if (q < bd) { bd = q; best = d; bkind = kind; }
        }
        const lc = localCarrier;
        if (lc && seatCount(lc.kind) > k && (lc.x - p.x) ** 2 + (lc.z - p.z) ** 2 < bd) {
          p.seatTo = { kind: lc.kind, k, x: lc.x, y: lc.y, z: lc.z, yaw: lc.yaw }; continue;
        }
        if (!best) continue;
        if (bkind === 'motorbike') { best.pillion = p; p.riding = best; continue; }
        const by = best.vm === MODE.BOAT ? best.yRec - 0.19 : best.gy + ROAD_TOP + (best.heave || 0);
        p.seatTo = { kind: bkind, k, x: best.x, y: by, z: best.z, yaw: best.yaw };
      }
      nBikeIM = 0;
      // 4) ghi instance + bóng + vòng sáng + bảng tên
      for (const g of groups) { g.k = (g.k + 1) % NSET; g.n = 0; g.arr = g.sets[g.k].ib.array; }
      shK = (shK + 1) % NSET;
      const sa = shSets[shK].ib.array;
      let ns = 0;
      TA[6] = dt; tags.begin(camera, TA);
      nDrawnL = 0;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.rig) a.rig.group.visible = false;
        a.n1Want = false; a.n1On = false;
        if (!a.sel || staging && (!staging.keep.has(a.netId) || hidden.has(a.netId))) continue;
        drawnList[nDrawnL++] = a;
        if (a.riding) {   // thân người ngồi sau nằm trong mô hình xe của người lái
          a.yDraw = a.riding.yDraw ?? a.gy; a.headY = a.gy + 1.75;
          continue;
        }
        let g, opt, sx = 1, py = a.gy + ROAD_TOP, sh2 = a.shirt, walk = false;
        let m = a.mode, ax = a.x, az = a.z, ayaw = a.yaw, seatRoot = NaN;
        // XE V2: ô tô / xe đạp của người khác = hình xe + người NGỒI ở ghế lái; khách = người ngồi đúng ghế
        if (a.vm === VMODE.CAR || a.vm === VMODE.BIKE) {
          const kind = kindOfVmode(a.vm), base = a.gy + ROAD_TOP + (a.heave || 0);
          _e.set(-(a.pitch || 0), a.yaw, a.vm === VMODE.BIKE ? a.lean || 0 : 0);
          _m4.compose(_v1.set(a.x, base, a.z), _q.setFromEuler(_e), _one);
          if (a.vm === VMODE.CAR) {
            const gc = carGroup();
            if (gc.n < gc.cap) {
              const o = gc.n * STRIDE, ar = gc.arr || (gc.arr = gc.sets[gc.k].ib.array);
              for (let j = 0; j < 16; j++) ar[o + j] = _m4.elements[j];
              const paint = v2 && a.app.vehicleTier > 0 ? tierColours[a.app.vehicleTier] : a.paint;
              ar[o + 16] = paint.r; ar[o + 17] = paint.g; ar[o + 18] = paint.b;
              for (let j = 19; j < 28; j++) ar[o + j] = 0;
              writeVehicleStyle(ar, o, a.app.vehicleTier > 0 ? a.app.vehicleTier : -1);
              gc.n++;
            }
          } else {
            const bm = bikeMesh();
            if (nBikeIM < CAP_VEH) bm.setMatrixAt(nBikeIM++, _m4);
          }
          seatWorld(kind, -1, a.x, base, a.z, a.yaw, _sp);
          ax = _sp.x; az = _sp.z; seatRoot = _sp.y - LOCAL_HIP; m = MODE.PILLION;
        } else if (m === MODE.PILLION && a.seatTo) {
          const c = a.seatTo;
          if (seatWorld(c.kind, c.k, c.x, c.y, c.z, c.yaw, _sp)) { ax = _sp.x; az = _sp.z; ayaw = c.yaw; seatRoot = _sp.y - LOCAL_HIP; }
        }
        if (m === MODE.MOTO || m === MODE.CYCLO) {
          const lim = BIKE_NEAR - (a.far ? LOD_HYST : 0);
          a.far = a.d2 > lim * lim;
          g = m === MODE.CYCLO ? cycloGroup(a.far) : a.far ? gBikeFar : gBike;
          opt = a.optRide + (a.flags & SFLAG.CARGO ? 1 << OPT.CARGO : 0)
            + (m === MODE.CYCLO ? 1 << OPT.BASKET : 0);   // GĐ1: xích lô vẽ tạm bằng xe máy (+giỏ) — KNOWLEDGE §8c
          if (a.pillion) { opt += a.pillion.pillionMask; sh2 = a.pillion.shirt; }
          a.headY = py + 1.75;
        } else {
          g = a.vm === VMODE.BIKE || (m === MODE.PILLION && a.seatTo?.kind === 'motorbike') ? helmetPedGroup() : gPed; sx = a.app.scale;
          const sit = m === MODE.SIT || m === MODE.BOAT || m === MODE.PILLION;
          opt = sit ? a.optSit : a.optPed;
          if (m === MODE.AIR) py = Math.max(a.gy + ROAD_TOP, a.yRec);
          else if (seatRoot === seatRoot) py = seatRoot + LOCAL_HIP - SEAT_HIP;   // XE V2: đúng ghế xe
          else if (m === MODE.BOAT || m === MODE.PILLION) py = a.yRec + LOCAL_HIP - SEAT_HIP;   // hông lên ghế (thuyền: mặt nước + ghế)
          else if (m === MODE.SIT) py = fY(a.x, a.z, a.gref);
          else py = fY(a.x, a.z, a.gref);
          walk = !sit;
          a.headY = py + (sit ? 1.25 : 1.72) * sx;
        }
        if (staging) { py=a.yRec;a.headY=py+1.72*sx; }
        a.yDraw = py;
        // Keep the existing rig radius/crowd cap. Distant Meshy candidates use
        // only the neutral ground marker until a near template is available;
        // distance alone must never opt them into the old procedural body.
        const nearLimit = tier >= 3 ? 45 : tier >= 2 ? 32 : RIG_SHOW;
        const savedStage=stageSaved.get(a.netId);
        const meshyAppearance = staging ? savedStage?.meshy : g.walk && (a.nqLook !== 'none' || !a.app.outfit || a.app.outfit >= 32) && !a.app.prop && !(a.pose && a.emoteId !== 1 && !(a.emoteId === 3 || (!a.emoteId && a.pose === POSE_OF[3] && a.poseEnd === 2.4))); // NQSYNC1: retain N1 through the clap and its fade.
        let useN1 = staging ? savedStage?.near : meshyAppearance && a.d2 < (nearLimit + (a.n1Near ? 4 : 0)) ** 2;
        if (RIG_LIMIT && !staging) {   // HOTFIX G: trần theo hạng của khung hình trước; còn chỗ thì cấp ngay (không trễ 1 khung)
          a.n1Want = !!useN1;
          if (useN1 && !a.n1Cap) { if (nCap < RIG_MAX) { a.n1Cap = true; nCap++; } else useN1 = false; }
        }
        a.n1Near = useN1; a.n1On = !!useN1;
        if (useN1) {
          if (!a.rig && !staging && (!RIG_LIMIT || nRigs < RIG_HARD || evictIdleRig(now, a))) makeNearRig(a, now);
          if (a.rig?.n1Ready) drawNearRig(a, dt, now, py, sx, m, ax, az, ayaw, seatRoot);
        }
        if (g.n >= g.cap) continue;
        // pha bước: chu kỳ 2 bước dài 1,4 m khi đi, tới ~2,8 m khi chạy 7 m/s; biên độ êm theo tốc độ
        if (walk) {
          const L = 1.4 + 0.25 * Math.max(0, a.v - 1.5);
          a.wph = (a.wph + dt * (a.v > 0.05 ? (6.2832 * a.v) / (L * sx) : 0)) % 6.2832;
          const wt = Math.min(1, Math.max(0, (a.v - 0.05) / 0.55));
          a.wamp += (wt - a.wamp) * Math.min(1, dt * 6);
        } else a.wamp = 0;
        const arr = g.arr, o = g.n * STRIDE;
        // D2-11: xe máy/xích lô/thuyền nhận lean + pitch + heave của remote_feel (Euler YXZ như xe mình, three x = −pitch);
        // người đi bộ/ngồi giữ nguyên ma trận yaw×lean cũ (lean = 0).
        const att = m === MODE.MOTO || m === MODE.CYCLO || m === MODE.BOAT;
        const lp = att ? a.pitch : 0, lh = att ? a.heave : 0;
        const ch = Math.cos(ayaw), shh = Math.sin(ayaw), cl = att ? Math.cos(a.lean) : 1, sl = att ? Math.sin(a.lean) : 0;
        const cp = att && lp !== 0 ? Math.cos(lp) : 1, sp = att ? Math.sin(lp) : 0;
        arr[o] = (ch * cl - shh * sp * sl) * sx; arr[o + 1] = cp * sl * sx; arr[o + 2] = (-shh * cl - ch * sp * sl) * sx; arr[o + 3] = 0;
        arr[o + 4] = (-ch * sl - shh * sp * cl) * sx; arr[o + 5] = cp * cl * sx; arr[o + 6] = (shh * sl - ch * sp * cl) * sx; arr[o + 7] = 0;
        arr[o + 8] = shh * cp * sx; arr[o + 9] = sp * sx; arr[o + 10] = ch * cp * sx; arr[o + 11] = 0;
        arr[o + 12] = ax; arr[o + 13] = py + lh; arr[o + 14] = az; arr[o + 15] = 1;
        const pc = a.nqLook !== 'none' || g.walk ? a.shirt : v2 && m === MODE.MOTO && a.app.vehicleTier > 0 ? tierColours[a.app.vehicleTier] : a.paint;
        arr[o + 16] = pc.r; arr[o + 17] = pc.g; arr[o + 18] = pc.b;
        arr[o + 19] = a.shirt.r; arr[o + 20] = a.shirt.g; arr[o + 21] = a.shirt.b;
        arr[o + 22] = sh2.r; arr[o + 23] = sh2.g; arr[o + 24] = sh2.b;
        if (a.pose) { arr[o + 25] = a.poseT % 600; arr[o + 26] = kitPoseWalk(a.pose, a.poseW); }   // D1-24 (models_kit kitEmotePose)
        else { arr[o + 25] = walk ? a.wph : 0; arr[o + 26] = walk ? a.wamp : 0; }
        arr[o + 27] = opt;
        writeVehicleStyle(arr, o, m === MODE.MOTO && a.app.vehicleTier > 0 ? a.app.vehicleTier : -1);
        // A Meshy avatar is absent until its template is ready.  Drawing
        // the old instanced body here caused the visible "old model -> Meshy"
        // swap on slow connections.  A failed first load explicitly opts into
        // the procedural fallback for the rest of the session.
        if (!meshyAppearance || a.rig?.n1Fallback) g.n++;
        // bóng tiếp đất (mặt nền, không theo độ cao nhảy/ghế thuyền)
        if (m !== MODE.BOAT && seatRoot !== seatRoot && ns < CAP) {
          const shp = g.walk ? gPed.sh : gBike.sh, ks = g.walk ? sx : 1, rx = shp[0] * ks, rz = shp[1] * ks, q = ns * SH_STRIDE;
          sa[q] = ch * rx; sa[q + 1] = 0; sa[q + 2] = -shh * rx; sa[q + 3] = 0;
          sa[q + 4] = 0; sa[q + 5] = 1; sa[q + 6] = 0; sa[q + 7] = 0;
          sa[q + 8] = shh * rz; sa[q + 9] = 0; sa[q + 10] = ch * rz; sa[q + 11] = 0;
          sa[q + 12] = a.x; sa[q + 13] = a.gy + (g.walk ? RING_DY - 0.02 : ROAD_TOP); sa[q + 14] = a.z; sa[q + 15] = 1;
          sa[q + 16] = shp[2] * (m === MODE.AIR ? 0.6 : 1);
          ns++;
        }
      }
      // vòng sáng (≤ 90 m) + bảng tên: MỌI người có tên trong 25 m là ứng viên, gọi tags.tag() theo THỨ TỰ ƯU TIÊN —
      // nametags.js xếp chỗ trên màn hình (bảng chồng lên bảng ưu tiên cao hơn → nâng 1 nấc hoặc ẩn, có trễ + mờ dần), ≤ 24 bảng.
      // Ưu tiên = khoảng cách × 0,7 nếu bảng ĐANG HIỆN (không đổi chỗ qua lại khi 2 người ngang nhau) × 0,25 nếu là BẠN
      // (× 0,5 nếu huy hiệu 1 = chủ dự án / điều hành — người mới cần thấy ai đang hướng dẫn).
      const timeTags = (frameNo & 7) === 0, tT0 = timeTags ? performance.now() : 0;   // đo 1/8 khung (performance.now() = 1 HeapNumber)
      let nCand = 0;
      const nFr = friends.size;
      for (let i = 0; i < nDrawnL; i++) {
        const a = drawnList[i];
        if (staging) { a.tagOn=false;continue; }
        if (a.d2 <= RING_R * RING_R && !a.riding) {
          const away = !!(a.flags & SFLAG.AWAY), bike = a.mode === MODE.MOTO || a.mode === MODE.CYCLO;
          TA[0] = a.x; TA[1] = a.gy + (bike ? ROAD_TOP + 0.03 : RING_DY); TA[2] = a.z; TA[3] = a.yaw;
          TA[4] = bike ? 1.25 : 0.95 * a.app.scale; TA[5] = bike ? 2.35 : 0.95 * a.app.scale;
          tags.ringA(away);
        }
        const nm = a.d2 <= TAG_R * TAG_R && a.d2 >= TAG_NEAR2 ? names.get(a.netId) : undefined;
        if (nm !== undefined) {
          a.tagScore = a.d2 * (a.tagOn ? 0.49 : 1) * (nFr && friends.has(a.netId) ? 0.0625 : nm.badge === 1 ? 0.25 : 1);
          cand[nCand++] = a;
        } else a.tagOn = false;
      }
      st.tags = 0;
      if (nCand) {
        sortTagScore(cand, nCand);
        const cy = camera ? camera.position.y : 0;
        for (let i = 0; i < nCand; i++) {
          const a = cand[i], nm = names.get(a.netId), dy = a.headY - cy;
          cand[i] = null;
          const d = Math.sqrt(a.d2 + dy * dy);
          // đáy Ô (gồm lề trong suốt 0,227·h dưới viên thuốc, h = 0,26 + 0,011·d): viên thuốc cách đỉnh đầu 0,12 m ở 5 m → 0,2 m ở
          // 25 m. Bản cũ +0,22 m cố định + lề → người gần (5 m) có bảng lơ lửng ~0,3 m trên đầu, trông như của người phía sau
          TA[0] = a.x; TA[1] = a.headY + 0.041 + 0.0015 * d; TA[2] = a.z; TA[3] = d; TA[4] = TAG_FADE; TA[5] = TAG_R;
          a.tagOn = tags.tagA(a.netId, nm.name, nm.badge, !!(a.flags & SFLAG.AWAY), a.app.outfit);
        }
      }
      tags.end();
      st.tags = tags.tagCount();
      if (timeTags) { TM[3] += (performance.now() - tT0 - TM[3]) * 0.2; st.tagMs = Math.round(TM[3] * 1000) / 1000; }
      // 5) tải dữ liệu instance (1 lần/nhóm/khung, chỉ phần đã ghi)
      let calls = 0, nDrawn = 0;
      if (bikeIM) { bikeIM.count = nBikeIM; bikeIM.visible = nBikeIM > 0; if (nBikeIM) { bikeIM.instanceMatrix.needsUpdate = true; calls++; } }
      for (const g of groups) {
        const s = g.sets[g.k];
        g.mesh.count = g.n;
        g.mesh.visible = g.n > 0;
        g.mesh.boundingSphere.center.set(cx, 2, cz);
        if (!g.n) continue;
        bindSet(g, s);
        markRange(s.ib, g.n * STRIDE);
        calls++; nDrawn += g.n;
      }
      shMesh.count = ns; shMesh.visible = ns > 0;
      shMesh.boundingSphere.center.set(cx, 2, cz);
      if (ns) {
        const ss = shSets[shK];
        shBind(ss);
        markRange(ss.ib, ns * SH_STRIDE);
        calls++;
      }
      if (tags.mesh.visible) calls++;
      for (let i = 0; i < nDrawnL; i++) drawnList[i] = null;   // không giữ tham chiếu người đã rời
      if (RIG_LIMIT && !staging) rigBudget(now);
      st.count = list.length; st.drawn = nDrawnL;
      st.n1 = 0; st.rigs = nRigs; st.rigDrops = rigDrops;
      for (const a of list) if (a.n1Near && a.rig?.n1Ready && a.rig.group.visible) { st.n1++; calls += visibleMeshes(a.rig.group); }
      st.drawCalls = calls;
      st.peds = gPed.n + (gHelmetPed?.n || 0); st.bikes = gBike.n + (gCyclo?.n || 0); st.bikesFar = gBikeFar.n + (gCycloFar?.n || 0); st.rings = tags.ringCount();
    } catch (e) {
      st.errors = (st.errors || 0) + 1; st.lastError = String(e && e.message || e).slice(0, 200);
      if (!frame._warned) { frame._warned = true; console.warn('[remote_avatars] frame lỗi (bỏ qua):', e); }
    } finally {
      if (staging) for (const a of list) {
        const saved=stageSaved.get(a.netId);
        if (saved) for (let k=0;k<stageFields.length;k++) a[stageFields[k]]=saved.live[k];
      }
      TM[2] += (performance.now() - t0 - TM[2]) * 0.05;
      st.ms = Math.round(TM[2] * 1000) / 1000;   // (toFixed = 1 chuỗi mới mỗi khung)
    }
    return st;
  }

  function markers(opts) {
    const all = (opts && opts.all) || markerAll, res = [];
    for (const a of list) {
      if (hidden.has(a.netId)) continue;
      const f = friends.has(a.netId);
      if (f || all) res.push({ x: a.x, z: a.z, kind: f ? 'friend' : 'player', away: !!(a.flags & SFLAG.AWAY) });
    }
    return res;
  }
  // chặn/bỏ chặn: ẩn hẳn người đó ở máy này (lần chọn kế tiếp, ≤ 100 ms)
  function hide(netId, on) {
    tags.setIdLine(netId,on||nqIdHidden.has(netId)||nqIdShut.has(netId)?null:nqIdMap.get(netId)??null);
    if (on) { hidden.add(netId | 0); tags.emote(netId | 0, '', 0); const a = avatars.get(netId | 0); if (a) a.pose = 0; } else hidden.delete(netId | 0);
    TM[1] = -1e9;
  }
  function saveStage(a) {
    return {live:stageFields.map(k=>a[k]),pose:stagePoseFields.map(k=>a[k]),near:a.n1Near,
      meshy:(a.nqLook!=='none'||!a.app.outfit||a.app.outfit>=32)&&!a.app.prop&&!(a.pose&&a.emoteId!==1&&!(a.emoteId===3||(!a.emoteId&&a.pose===POSE_OF[3]&&a.poseEnd===2.4))), // NQSYNC1
      position:a.rig?.group.position.clone(),quaternion:a.rig?.group.quaternion.clone(),scale:a.rig?.group.scale.clone(),visible:a.rig?.group.visible};
  }
  function stage(spec) {
    if (spec !== null && (!(spec?.keep instanceof Set) || !(spec.place instanceof Map) || !(spec.emote instanceof Map))) return false;
    if (spec) for (const id of spec.keep) {
      const p=spec.place.get(id);
      if (!p || !['x','y','z','yaw'].every(k=>Number.isFinite(p[k])) || ![1,3].includes(spec.emote.get(id))) return false;
    }
    if (spec === staging) {
      if(spec){for(const id of spec.keep)if(hidden.has(id)||!avatars.has(id))spec.keep.delete(id);TM[1]=-1e9;frame(0,TM[0],_cam);}
      return true;
    }
    if (staging) {
      staging=null;
      for (const [id,saved] of stageSaved) {
        const a=avatars.get(id);if(!a)continue;
        for(let k=0;k<stagePoseFields.length;k++)a[stagePoseFields[k]]=saved.pose[k];
        if(a.rig){a.rig.stopEmote();if(a.emoteId)a.rig.playEmote(a.emoteId);a.rig.group.position.copy(saved.position);a.rig.group.quaternion.copy(saved.quaternion);a.rig.group.scale.copy(saved.scale);a.rig.group.visible=saved.visible&&!hidden.has(id);}
      }
      stageSaved.clear();
    }
    if (spec) {
      // The effective consent set also honors blocks made after the panel opened.
      for (const id of spec.keep) if(hidden.has(id)||!avatars.has(id))spec.keep.delete(id);
      for (const a of list) stageSaved.set(a.netId,saveStage(a));
      staging=spec;stageAt=Number.isFinite(TM[0])?TM[0]:lastSnapMs||0;
      for(const id of spec.keep){const a=avatars.get(id);a.emoteId=spec.emote.get(id);a.emoteUntil=stageAt+3000;a.rig?.playEmote(a.emoteId);}
    }
    TM[1]=-1e9;
    // A frame hook can stage after net.frame; update existing buffers immediately.
    frame(0,TM[0],_cam);
    return true;
  }
  function setEnabled(on) {
    enabled = !!on;
    if (!enabled) { for (const a of list) if (a.rig) a.rig.group.visible = false; }
    if (!enabled) for (const m of meshes) m.visible = false;   // bật lại: frame() tự đặt visible theo số instance
  }
  function dispose() {
    staging=null;stageSaved.clear();
    try {
      for (const m of meshes) if (m.parent) m.parent.remove(m);
      // KHÔNG geometry.dispose() hình kit: bản NÔNG dùng chung index/position với traffic.js (models_kit shared()) —
      // dispose sẽ xoá bộ đệm GPU của giao thông. Chỉ trả bộ đệm instance (InstancedMesh.dispose) + đồ của riêng mình.
      for (const g of groups) g.mesh.dispose();
      if (v2) vehMat.dispose();
      shMesh.dispose(); shGeo.dispose();
      tags.dispose();
      for (const a of list) dropRig(a);
      avatars.clear(); list.length = 0; drawnList.length = 0; cand.length = 0; names.clear(); hidden.clear();
      nqLookMap.clear(); nqEntered.clear();nqIdMap.clear();nqIdEntered.clear();nqIdHidden.clear();nqIdShut.clear();
    } catch (e) { }
  }

  const clubUniforms=new Map();
  return {
    shuttleFlight(netId,kind=0) {if(tier<1)return;const a=avatars.get(netId|0);if(!a||hidden.has(a.netId))return;const name=['inside','outside','thigh','heel','high','smash'][kind]||'inside';a.rig?.playClip?.(shuttleClip(name,tier));},
    clubLooks(looks=[]) {clubUniforms.clear();for(const l of looks)clubUniforms.set(l.netId,l.badge);for(const a of list)if(a.nqLook==='none')a.rig?.setClubUniform?.(clubUniforms.get(a.netId)||null);},
    nqLooks, nqIds, nqIdHide, nqIdLines, nqIdGate: nqIdRegate,
    nqIdUnknown: () => nqIdEntered.size,
    nqIdOf(netId) {const row=hidden.has(netId)||nqIdShut.has(netId)?null:nqIdMap.get(netId);return row?{kind:row.kind,hasName:!!row.name,hasGiven:!!row.given,khoa:row.khoa}:null;},
    nqUnknown: () => nqEntered.size,
    nqOf(netId) {
      const a = avatars.get(netId), status = a?.rig?.n1Status?.();
      if (!a) return null;
      let sole = Infinity;
      const root = a.rig?.group.getObjectByName('N1_' + a.app.gender);
      if (root && status?.loaded && !a.rig.n1Fallback) {
        root.updateMatrixWorld(true);
        root.traverseVisible(mesh => {
          if (!mesh.isSkinnedMesh || mesh.userData.n2OriginalGeometry) return;
          const p = mesh.geometry.attributes.position;
          for (let i=0;i<p.count;i++) if (p.getY(i) < .35) {
            _v1.fromBufferAttribute(p,i); mesh.applyBoneTransform(i,_v1); mesh.localToWorld(_v1);
            sole = Math.min(sole,_v1.y);
          }
        });
      }
      return {look:a.nqLook,costume:a.rig?.costumeOverride?.() ?? null,
        dressed:!!(a.rig?.group.visible && status?.override?.active && status?.loaded && !a.rig.n1Fallback && !status.loading && !status.compatibility),
        clip:status?.clip ?? null,footDy:Number.isFinite(sole) ? sole-a.yDraw : null};
    },
    enter, update, leave, names: namesFn, self, frame, markers, dispose, keep, hide, stage, emote, look,
    setEmoteFilter(fn) { emoteFilter = typeof fn === 'function' ? fn : null; },
    isHidden: (netId) => hidden.has(netId | 0),
    stats: () => ({ ...st, tagAtlas: tags.stats(), nq:list.filter(a=>a.nqLook!=='none').length,
      nqNear:list.filter(a=>a.nqLook!=='none'&&a.n1Near).length }),
    setFriends(ids) { friends.clear(); for (const id of ids || []) friends.add(id | 0); },
    setMarkerAll(on) { markerAll = !!on; },
    setEnabled,
    setLocalCarrier(c) { localCarrier = c || null; },
    // XE V2 (js/ride.js): tư thế đang VẼ của một người (tài xế mình xin đi nhờ / mình đang ngồi xe họ) — null nếu không vẽ
    poseOf(netId) {
      const a = avatars.get(netId | 0);
      if (!a || !(a.x === a.x)) return null;
      const base = a.vm === MODE.BOAT ? a.yRec - 0.19 : a.gy + ROAD_TOP + (a.heave || 0);
      return { x: a.x, z: a.z, y: base, yaw: a.yaw, vm: a.vm, mode: a.mode, kind: kindOfVmode(a.vm), v: a.v };
    },
    // người lái gần (x, z) trong r m có ghế khách (cho nút "Xin đi nhờ")
    driversNear(x, z, r) {
      const outL = [];
      for (const a of list) {
        if (!(a.x === a.x) || a.mode === MODE.PILLION) continue;
        const kind = kindOfVmode(a.vm);
        if (!seatCount(kind)) continue;
        const d = Math.hypot(a.x - x, a.z - z);
        if (d <= r) outL.push({ netId: a.netId, d, kind });
      }
      return outL;
    },
    // QA (window.__hp.net.players() — tools/qa/mp2_*): vị trí đang VẼ (sau nội suy) + tên
    positions() {
      const r = [];
      for (const a of list) {
        const nm = names.get(a.netId);
        r.push({ netId: a.netId, name: nm ? nm.name : '', x: +a.x.toFixed(2), z: +a.z.toFixed(2), state: a.mode | (a.flags << 3), gender: a.app.gender, n1: !!(a.rig && a.n1Near), drawn: !!a.sel,
          hidden: hidden.has(a.netId) });
      }
      return r;
    },
    // chẩn đoán / QA (tools/qa/mp_c2_avatars.mjs)
    debug(netId) {
      const a = avatars.get(netId | 0);
      return a ? { x: a.x, y: a.yDraw, z: a.z, gy: a.gy, yaw: a.yaw, mode: a.mode, flags: a.flags, v: a.v, lean: a.lean, sel: a.sel,
        far: a.far, delay: a.tr.delay, n: a.tr.size, snaps: a.tr.nSnap, holds: a.tr.nHold, pose: a.pose, poseW: a.poseW,
        pitch: a.pitch, heave: a.heave, rank: a.rank, feelType: a.feelType, steer: a.rf ? a.rf.steer : 0 } : null;
    },
    meshes, tags,
  };
}

// sắp xếp CHÈN tăng dần trên n phần tử đầu (≤ ~100, gần như đã sắp giữa các khung → ~O(n)); không cấp phát như
// Array.prototype.sort (TimSort chép ra mảng tạm) và không cần hàm so sánh mới mỗi khung. Mỗi trường 1 hàm, truy cập TRỰC TIẾP:
// bản chung v[key] (khoá biến) = truy cập khoá tổng quát → mỗi lần đọc trường số thực đóng hộp 1 HeapNumber (đo TIER 1: 280 KB/s)
function sortScore(arr, n) {
  for (let i = 1; i < n; i++) {
    const v = arr[i], s = v.score;
    let j = i - 1;
    while (j >= 0 && arr[j].score > s) { arr[j + 1] = arr[j]; j--; }
    arr[j + 1] = v;
  }
}
function sortTagScore(arr, n) {
  for (let i = 1; i < n; i++) {
    const v = arr[i], s = v.tagScore;
    let j = i - 1;
    while (j >= 0 && arr[j].tagScore > s) { arr[j + 1] = arr[j]; j--; }
    arr[j + 1] = v;
  }
}

// Tải một đoạn instance bằng updateRanges công khai; tái dùng range cấp sẵn sau mỗi upload.
function markRange(ib, n) {
  const u = ib.hpUpdateRange;
  // Keep queued storage between frames; clearing then pushing can allocate a
  // new backing array. Index 0 also restores the range after renderer upload.
  u.count = n; ib.updateRanges[0] = u; ib.updateRanges.length = 1;
  ib.needsUpdate = true;
}

// D1-24: thời gian + trọng số trộn dáng cử chỉ; lên xe → bỏ ngay; đi > 0,5 m / hết durMs / EMOTE 0 → trộn ra 150 ms
function tickPose(a, dt) {
  if (a.mode === MODE.MOTO || a.mode === MODE.CYCLO) { a.pose = 0; a.poseW = 0; return; }
  a.poseT += dt;
  const dx = a.x - a.poseX, dz = a.z - a.poseZ;
  if (dx * dx + dz * dz > POSE_MOVE2 || a.poseT >= a.poseEnd) a.poseStop = true;
  a.poseW += (a.poseStop ? -dt : dt) / POSE_BLEND;
  if (a.poseW >= 1) a.poseW = 1;
  else if (a.poseW <= 0) { a.poseW = 0; if (a.poseStop) a.pose = 0; }
}

function visibleMeshes(root) {
  if (!root.visible) return 0;
  let n = root.isMesh ? 1 : 0;
  for (let i = 0; i < root.children.length; i++) n += visibleMeshes(root.children[i]);
  return n;
}
