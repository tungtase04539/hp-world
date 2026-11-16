import * as THREE from 'three';
import { createPlayerHold } from './player_hold.js';
import { humanoidGeometry, SK, tube, box, ell, riderJoints, riderContacts, ik2 } from './models_kit.js';
import { TIER } from './device.js';
import { EMOTE_ANIM } from './emote_anim.js';   // D1-17a: dữ liệu 24 cử chỉ (thuần) — xem playEmote/tickEmote
import { outfitById, propById } from './shared/roleplay.js';
import { makePropMesh, PROP_BONE, PROP_ANCHOR } from './rp_props.js';
import { attachHelmet } from './helmet.js';
import { wearsHelmet } from './shared/helmets.js';

// NHÂN VẬT CHƠI / NPC (Đợt 3 wave 2, W2-C): người kit (js/models_kit.js — tỉ lệ 7,5 đầu, cao 1,70 m, chi là ống elip
// bo tròn, mặt/tóc/nón lá thật) dựng thành MỘT SkinnedMesh 11 xương (hông, thân, đầu, vai/khuỷu, hông/gối) → 1 draw
// call + 1 bóng tròn mỗi nhân vật (trước: ~25 mesh capsule + ~25 Lambert riêng/người, dáng chibi).
// API giữ nguyên: { group, legL, legR, armL, armR, head, torso, blob, walkT, animate(dt, speedRatio, time, speedMs), sit(on) }
// — legL/armL/... là Bone (Object3D) nên mã cũ gán .rotation vẫn chạy. Quy ước: nhìn +Z; xoay X DƯƠNG đưa chi về SAU.
// WebGL2 dùng chunk skinning chuẩn với texelFetch từ boneTexture.
let _mat = null, _depth = null;
// LITE (TIER ≤ 1): Lambert như kit người/xe (rẻ hơn, cùng kiểu ánh sáng); TIER ≥ 2: Standard (IBL trời daynight)
const mat = () => (_mat || (_mat = TIER >= 2
  ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.7, name: 'hp_humanoid' })
  : new THREE.MeshLambertMaterial({ vertexColors: true, name: 'hp_humanoid' })));
const depthMat = () => (_depth || (_depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })));
const v = (a, b) => new THREE.Vector3(a[0] - (b ? b[0] : 0), a[1] - (b ? b[1] : 0), a[2] - (b ? b[2] : 0));

export function makeHumanoid(scheme = {}) {
  const s = {
    shirt: 0xff7a4d, shorts: 0x2e5a8f, skin: 0xf0c090,
    hair: 0x3a2a1a, cap: 0xe8402a, backpack: 0xf2c230,
    hat: null, // 'nonla' | 'cap' | null
    ...scheme,
  };
  if (s.skin === 0xf0c090) s.skin = 0xe2b48c;   // da người Việt (bảng cũ hồng-cam kiểu hoạt hình)
  const geo = humanoidGeometry(s);
  // ---- xương (vị trí nghỉ = khớp SK; con đặt tương đối với cha) ----
  const W = {
    hips: [0, 0.93, 0], torso: [0, SK.waistY, 0], head: [0, SK.neckY, -0.005],
    armL: [SK.shX, SK.shY, SK.shZ], armR: [-SK.shX, SK.shY, SK.shZ], foreL: [SK.elX, SK.elY, SK.elZ], foreR: [-SK.elX, SK.elY, SK.elZ],
    legL: [SK.hipX, SK.hipY, 0], legR: [-SK.hipX, SK.hipY, 0], shinL: [SK.knX, SK.knY, SK.knZ], shinR: [-SK.knX, SK.knY, SK.knZ],
  };
  const parent = { torso: 'hips', head: 'torso', armL: 'torso', armR: 'torso', foreL: 'armL', foreR: 'armR', legL: 'hips', legR: 'hips', shinL: 'legL', shinR: 'legR' };
  const order = ['hips', 'torso', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR'];   // = chỉ số 11 xương trong models_kit
  const B = {};
  for (const k of order) {
    const b = new THREE.Bone(); b.name = k;
    b.position.copy(v(W[k], parent[k] ? W[parent[k]] : null));
    if (parent[k]) B[parent[k]].add(b);
    B[k] = b;
  }
  const mesh = new THREE.SkinnedMesh(geo, mat());
  mesh.name = 'humanoid';
  mesh.customDepthMaterial = depthMat();
  mesh.add(B.hips);
  mesh.bind(new THREE.Skeleton(order.map((k) => B[k])));
  // cầu bao rộng (chi xoay vẫn nằm trong) — frustum cull đúng, không tính lại từ xương
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.25);
  const g = new THREE.Group();
  g.add(mesh);

  // ---- Bóng đổ giả ----
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 14),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  g.add(blob);

  // ---- D1-17b: trang phục nhập vai — mũ + lớp ngoài GỘP vào CHÍNH hình SkinnedMesh (0 draw call thêm) ----
  const BONE = {
    torso: order.indexOf('torso'), head: order.indexOf('head'),
    armL: order.indexOf('armL'), armR: order.indexOf('armR'),
  };
  const baseScheme = { ...s };
  let curOutfit = 0, curProp = 0, propMesh = null, trafficHelmet = null, helmetOn = false, helmetProfile = scheme.profile;
  const helmetState = { mounted: false, type: 'scooter', role: 'driver', indoors: false };
  const HY = SK.headY, HZ = 0.012;
  const HAT_COLOR = { helmet: 0xb9bec2, hardhat: 0xf2c94c, chef: 0xf2efe6, bucket: 0x8d7c5a };
  const EXTRA_COLOR = { vest: 0x5b6470, raincoat: 0xc9b437, apron: 0xe6e0d0, lifevest: 0xb04a18 };
  // Mũ dựng thủ tục (nón lá/lưỡi trai có sẵn trong models_kit nên KHÔNG dựng ở đây).
  function hatParts(kind) {
    if (kind === 'helmet') return [
      { g: ell([0, HY + 0.025, HZ - 0.006], 0.108, 0.115, 0.126, 8, 3, 0, Math.PI * 0.55), c: HAT_COLOR.helmet },
      { g: box(0.15, 0.012, 0.05, 0, HY + 0.04, HZ + 0.118, 0.32), c: HAT_COLOR.helmet },
    ];
    if (kind === 'hardhat') return [
      { g: ell([0, HY + 0.02, HZ - 0.004], 0.115, 0.105, 0.132, 8, 3, 0, Math.PI * 0.5), c: HAT_COLOR.hardhat },
      { g: ell([0, HY + 0.005, HZ - 0.004], 0.19, 0.012, 0.19, 8, 2), c: HAT_COLOR.hardhat },
    ];
    if (kind === 'chef') return [
      { g: tube([{ p: [0, HY + 0.03, HZ], rx: 0.105, rz: 0.11 }, { p: [0, HY + 0.13, HZ], rx: 0.15, rz: 0.15 },
        { p: [0, HY + 0.21, HZ], rx: 0.12, rz: 0.12 }], 8, { capA: false, capB: true }), c: HAT_COLOR.chef },
      { g: tube([{ p: [0, HY + 0.005, HZ], rx: 0.108, rz: 0.112 }, { p: [0, HY + 0.045, HZ], rx: 0.108, rz: 0.112 }], 8, { capA: false, capB: false }), c: 0xe4e0d4 },
    ];
    if (kind === 'bucket') return [
      { g: ell([0, HY + 0.012, HZ - 0.004], 0.21, 0.012, 0.21, 8, 2), c: HAT_COLOR.bucket },
      { g: ell([0, HY + 0.05, HZ - 0.004], 0.12, 0.09, 0.12, 8, 3, 0, Math.PI * 0.6), c: HAT_COLOR.bucket },
    ];
    return [];
  }
  // Lớp ngoài: áo gile / áo mưa / tạp dề / áo phao / áo liền quần (bám xương thân).
  function extraParts(kind, sc) {
    if (kind === 'apron') return [
      { g: box(0.34, 0.52, 0.02, 0, 1.12, 0.125), c: EXTRA_COLOR.apron },
      { g: box(0.3, 0.03, 0.03, 0, 1.4, 0.1, 0, 0, 0.08), c: 0xd8d0c0 },
    ];
    if (!kind) return [];
    const c = kind === 'coverall' ? (sc.shirt ?? 0x2c4a7a) : EXTRA_COLOR[kind];
    const rings = kind === 'raincoat'
      ? [{ p: [0, 0.88, 0], rx: 0.2, rz: 0.14 }, { p: [0, 1.05, 0], rx: 0.185, rz: 0.13 },
        { p: [0, 1.25, 0.005], rx: 0.19, rz: 0.135 }, { p: [0, 1.42, 0], rx: 0.13, rz: 0.08 }]
      : [{ p: [0, 1.04, 0], rx: 0.158, rz: 0.108 }, { p: [0, 1.2, 0.005], rx: 0.168, rz: 0.115 },
        { p: [0, 1.36, 0], rx: 0.186, rz: 0.102 }, { p: [0, 1.43, 0], rx: 0.12, rz: 0.075 }];
    const out = [{ g: tube(rings, 8, { capA: false, capB: false }), c }];
    if (kind === 'lifevest') {
      out.push({ g: box(0.36, 0.035, 0.2, 0, 1.14, 0), c: 0x2a2a2e });
      out.push({ g: box(0.36, 0.035, 0.2, 0, 1.3, 0), c: 0x2a2a2e });
    }
    if (kind === 'raincoat' || kind === 'coverall') {
      // tay áo dài: ống quanh cánh tay, bám xương vai (xoay theo tay khi vẫy/đi)
      for (const [bone, sx] of [['armL', 1], ['armR', -1]]) {
        out.push({
          g: tube([{ p: [sx * 0.196, 1.39, -0.02], rx: 0.056, rz: 0.06 }, { p: [sx * 0.205, 1.2, -0.035], rx: 0.05, rz: 0.05 }],
            6, { capA: false, capB: false }),
          c, bone: BONE[bone],
        });
      }
    }
    return out;
  }
  // Gộp các mảnh (đỉnh gán 100 % một xương) vào bản sao hình cơ thể → vẫn MỘT SkinnedMesh.
  function mergeInto(baseGeo, parts) {
    const bp = baseGeo.attributes.position, bn = baseGeo.attributes.normal, bc = baseGeo.attributes.color;
    const bsi = baseGeo.attributes.skinIndex, bsw = baseGeo.attributes.skinWeight;
    let total = bp.count, tris = (baseGeo.index ? baseGeo.index.count : bp.count) / 3;
    for (const p of parts) {
      const n = p.g.attributes.position.count;
      total += n; tris += (p.g.index ? p.g.index.count : n) / 3;
    }
    const u32 = total > 65535;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    const si = new Uint16Array(total * 4), sw = new Float32Array(total * 4);
    const idx = u32 ? new Uint32Array(tris * 3) : new Uint16Array(tris * 3);
    pos.set(bp.array); nor.set(bn.array); col.set(bc.array); si.set(bsi.array); sw.set(bsw.array);
    let io = 0;
    if (baseGeo.index) { const ia = baseGeo.index.array; for (let i = 0; i < ia.length; i++) idx[io++] = ia[i]; }
    else for (let i = 0; i < bp.count; i++) idx[io++] = i;
    const C = new THREE.Color();
    let vo = bp.count;
    for (const p of parts) {
      const gp = p.g.attributes.position, gn = p.g.attributes.normal, n = gp.count;
      pos.set(gp.array, vo * 3);
      if (gn) nor.set(gn.array, vo * 3);
      C.setHex(p.c);
      for (let i = 0; i < n; i++) {
        const o = (vo + i) * 3;
        col[o] = C.r; col[o + 1] = C.g; col[o + 2] = C.b;
        si[(vo + i) * 4] = p.bone; sw[(vo + i) * 4] = 1;
      }
      if (p.g.index) { const ia = p.g.index.array; for (let i = 0; i < ia.length; i++) idx[io++] = vo + ia[i]; }
      else for (let i = 0; i < n; i++) idx[io++] = vo + i;
      vo += n;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);
    out.userData.hpOwn = true;
    return out;
  }
  // Dựng lại hình khi đổi trang phục. Dispose hình cũ: đệm GPU dùng chung được three tự tải lại ở khung sau.
  function rebuildBody() {
    const o = outfitById(curOutfit) || outfitById(0);
    const sc = { ...baseScheme };
    const parts = [];
    if (o.id) {
      if (o.shirt != null) sc.shirt = o.shirt;
      if (o.pants != null) { sc.shorts = o.pants; sc.shortsLong = true; }
      sc.hat = o.hat === 'nonla' || o.hat === 'cap' ? o.hat : null;
      if (o.hat === 'cap' && o.shirt != null) sc.cap = o.shirt;
      if (!helmetOn) for (const p of hatParts(o.hat)) { p.bone = BONE.head; parts.push(p); }
      for (const p of extraParts(o.extra, sc)) { if (p.bone === undefined) p.bone = BONE.torso; parts.push(p); }
    } else sc.hat = baseScheme.hat;
    if (helmetOn) sc.hat = null;
    const base = humanoidGeometry(sc);
    const geo = parts.length ? mergeInto(base, parts) : base;
    for (const p of parts) p.g.dispose();
    trafficHelmet?.dispose(); trafficHelmet = null;
    const old = mesh.geometry;
    mesh.geometry = geo;
    if (old !== geo) old.dispose();
    rig.tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    if (helmetOn) { trafficHelmet = attachHelmet(g, B.head, { profile: helmetProfile, seed: scheme.helmetSeed }); trafficHelmet?.set(helmetState, helmetProfile); }
  }

  // ---- D1-17a: cử chỉ (khoá trong js/emote_anim.js) chạy trên chính bộ xương này ----
  // `base` = góc lúc bắt đầu cử chỉ (tư thế đi/đứng/ngồi đang hiển thị); trộn 150 ms vào/ra rồi trả đúng về đế.
  let em = null;   // { id, clip, t, dur, base: { xương: [x,y,z] }, bones: Set, fade, stopping }
  const FADE = 0.15, Z3 = [0, 0, 0];
  const restEm = () => { if (em) { for (const n of em.bones) B[n].rotation.set(em.base[n][0], em.base[n][1], em.base[n][2]); if (em.legs) B.hips.position.y = em.hipY; } em = null; };
  // chân gập (ngồi xổm, đá cầu): hạ hông theo chân ÍT gập hơn để bàn chân chạm đất (Opus sửa — chỉ xoay thì chân nhấc khỏi đất)
  const legDrop = (l, s) => 0.41 * (1 - Math.cos(l.rotation.x)) + 0.405 * (1 - Math.cos(l.rotation.x + s.rotation.x));

  // Best-effort hold for the compatibility actor, with the same palm anchor as RP props.
  let holdSpec = null;
  const holdShoulder = new THREE.Vector3(), holdElbow = new THREE.Vector3(), holdTarget = new THREE.Vector3();
  const holdAxis = new THREE.Vector3(), holdBend = new THREE.Vector3(), holdFrom = new THREE.Vector3(), holdTo = new THREE.Vector3();
  const holdQ = new THREE.Quaternion(), holdParent = new THREE.Quaternion(), holdInverse = new THREE.Quaternion();
  const holdAnchorR = new THREE.Vector3().fromArray(PROP_ANCHOR.foreR), holdAnchorL = holdAnchorR.clone(); holdAnchorL.x *= -1;
  const holdWristL = new THREE.Vector3(SK.wrX-SK.elX,SK.wrY-SK.elY,SK.wrZ-SK.elZ), holdWristR = holdWristL.clone(); holdWristR.x *= -1;
  function holdAim(bone, from, to) {
    holdQ.setFromUnitVectors(from.normalize(), to.normalize()); bone.parent.getWorldQuaternion(holdParent);
    holdQ.premultiply(holdInverse.copy(holdParent).invert()).multiply(holdParent); bone.quaternion.premultiply(holdQ); bone.updateMatrixWorld(true);
  }
  function poseHold() {
    if (!holdSpec || helmetState.mounted) return;
    g.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const contact = i ? holdSpec.right : holdSpec.left;
      if (!contact) continue;
      const arm = i ? B.armR : B.armL, fore = i ? B.foreR : B.foreL, anchor = holdSpec.wrist === true ? (i ? holdWristR : holdWristL) : (i ? holdAnchorR : holdAnchorL);
      arm.getWorldPosition(holdShoulder); fore.getWorldPosition(holdElbow); g.localToWorld(holdTarget.fromArray(contact));
      const a = holdShoulder.distanceTo(holdElbow), b = anchor.length();
      holdAxis.copy(holdTarget).sub(holdShoulder); const d = Math.max(.01, Math.min(holdAxis.length(), a + b - .001)); holdAxis.normalize();
      const along = (a*a-b*b+d*d)/(2*d), high = Math.sqrt(Math.max(0,a*a-along*along));
      if (holdSpec.bend) holdBend.fromArray(holdSpec.bend); else holdBend.set(i ? -1 : 1,-.45,0);
      g.getWorldQuaternion(holdParent); holdBend.applyQuaternion(holdParent).addScaledVector(holdAxis,-holdBend.dot(holdAxis)).normalize();
      holdFrom.copy(holdElbow).sub(holdShoulder); holdTo.copy(holdAxis).multiplyScalar(along).addScaledVector(holdBend,high);
      holdAim(arm,holdFrom,holdTo);
      fore.getWorldPosition(holdElbow); fore.localToWorld(holdFrom.copy(anchor)).sub(holdElbow); holdTo.copy(holdTarget).sub(holdElbow);
      holdAim(fore,holdFrom,holdTo);
    }
  }
  const palmL=new THREE.Object3D(),palmR=new THREE.Object3D();
  // The compatibility mesh has no wrist bone: its palm lies 45 mm past SK.wr.
  for(const [p,side,fore] of [[palmL,1,B.foreL],[palmR,-1,B.foreR]]){
    p.position.set(side*(SK.wrX-SK.elX),SK.wrY-SK.elY-.045,SK.wrZ-SK.elZ);fore.add(p);
  }
  const soleL=new THREE.Object3D(),soleR=new THREE.Object3D();
  for(const [p,side,shin] of [[soleL,1,B.shinL],[soleR,-1,B.shinR]]){p.position.set(side*(SK.anX-SK.knX),SK.anY-SK.knY,SK.anZ-SK.knZ);shin.add(p);}
  const holdPose=createPlayerHold(g,[{arm:B.armL,fore:B.foreL,tip:palmL,side:1},{arm:B.armR,fore:B.foreR,tip:palmR,side:-1}],
    {head:B.head,torso:B.torso,legs:[{arm:B.legL,fore:B.shinL,tip:soleL,side:1},{arm:B.legR,fore:B.shinR,tip:soleR,side:-1}]});
  let hold=null,stoolPoseActive=false;
  const kiteHold=k=>!!k&&k.plantFeet!==undefined;
  const rig = {
    group: g, mesh, legL: B.legL, legR: B.legR, shinL: B.shinL, shinR: B.shinR, armL: B.armL, armR: B.armR, head: B.head, torso: B.torso, blob,   // blob: main.js updatePlayerShadow
    shinL: B.shinL, shinR: B.shinR, foreL: B.foreL, foreR: B.foreR, hips: B.hips,
    tris: (geo.index ? geo.index.count : geo.attributes.position.count) / 3,
    walkT: 0,
    setHold(spec){
      if(kiteHold(spec)){holdSpec=null;hold=spec;holdPose.apply(spec);return;}
      if(hold){hold=null;holdPose.apply(null);}
      holdSpec = spec; if (spec) poseHold(); if (!spec && !helmetState.mounted) { B.armL.rotation.set(0,0,.07); B.armR.rotation.set(0,0,-.07); B.foreL.rotation.set(0,0,0); B.foreR.rotation.set(0,0,0); } },
    palmWorld(side, out) { if (hold) return holdPose.palm(side,out); if (!out || side !== 'L' && side !== 'R') return null; g.updateMatrixWorld(true); return (side === 'L' ? B.foreL : B.foreR).localToWorld(out.copy(side === 'L' ? holdAnchorL : holdAnchorR)); },
    setHelmetState(state, profile = helmetProfile) {
      helmetState.mounted = !!state.mounted; helmetState.type = state.type;
      helmetState.role = state.role; helmetState.indoors = !!state.indoors; helmetProfile = profile;
      const next = wearsHelmet(state);
      if (next !== helmetOn) { helmetOn = next; rebuildBody(); }
      else trafficHelmet?.set(state, profile);
    },
    helmetStatus: () => trafficHelmet?.status() ?? { on: false },
    disposeHelmet: () => { trafficHelmet?.dispose(); trafficHelmet = null; },
    ride(on, options = {}) {
      const mounted = !!on, type = options.type || 'scooter', role = options.passenger ? 'passenger' : 'driver', indoors = !!options.indoors;
      if (helmetState.mounted !== mounted || helmetState.type !== type || helmetState.role !== role || helmetState.indoors !== indoors) {
        helmetState.mounted = mounted; helmetState.type = type; helmetState.role = role; helmetState.indoors = indoors;
        this.setHelmetState(helmetState);
      }
      if (!on) {
        for (const k of order) { B[k].position.copy(v(W[k], parent[k] ? W[parent[k]] : null)); B[k].quaternion.identity(); }
        return;
      }
      const c = { ...riderContacts(options.type, options.passenger, options.steer), ...options };
      const J = riderJoints({ seat: [c.seat[1] - .095, c.seat[2]], grip: c.grip,
        foot: [c.foot[0], c.foot[1], c.foot[2]], lean: .22, handsOnLap: c.passenger });
      if (!c.passenger) for (const [sd, sx] of [['L', 1], ['R', -1]]) {
        const contact = new THREE.Vector3(sx*c.grip[0], c.grip[1], c.grip[2]-c.pivot)
          .applyAxisAngle(new THREE.Vector3(0,1,0), c.steer || 0); contact.z += c.pivot;
        const upper = new THREE.Vector3(SK.elX-SK.shX, SK.elY-SK.shY, SK.elZ-SK.shZ).length();
        const fore = new THREE.Vector3(SK.wrX-SK.elX, SK.wrY-SK.elY, SK.wrZ-SK.elZ).length();
        J['el'+sd] = ik2(J['sh'+sd], contact.toArray(), upper, fore+.06, [sx*.8,-.6,-.2]);
        J['wr'+sd] = new THREE.Vector3().fromArray(J['el'+sd]).lerp(contact, fore/(fore+.06)).toArray();
      }
      const shift = new THREE.Vector3(0, .86 - J.pelvis[1], -c.seat[2]);
      const q = new THREE.Quaternion(), start = new THREE.Vector3(), end = new THREE.Vector3();
      const set = (bone, a, b, restA, restB) => {
        start.fromArray(a).add(shift); end.fromArray(b).add(shift);
        q.setFromUnitVectors(new THREE.Vector3().fromArray(restB).sub(new THREE.Vector3().fromArray(restA)).normalize(), end.clone().sub(start).normalize());
        g.localToWorld(start); bone.parent.worldToLocal(start); bone.position.copy(start);
        const world = g.getWorldQuaternion(new THREE.Quaternion()).multiply(q);
        bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
        bone.updateMatrixWorld(true);
      };
      g.updateMatrixWorld(true);
      set(B.hips, J.pelvis, J.waist, W.hips, W.torso);
      set(B.torso, J.waist, J.neck, W.torso, W.head);
      set(B.head, J.neck, J.head, W.head, [0, SK.headY, -.005]);
      for (const [sd, sx] of [['L', 1], ['R', -1]]) {
        set(B['arm'+sd], J['sh'+sd], J['el'+sd], W['arm'+sd], W['fore'+sd]);
        set(B['fore'+sd], J['el'+sd], J['wr'+sd], W['fore'+sd], [sx*SK.wrX, SK.wrY, SK.wrZ]);
        set(B['leg'+sd], J['hip'+sd], J['kn'+sd], W['leg'+sd], W['shin'+sd]);
        set(B['shin'+sd], J['kn'+sd], J['an'+sd], W['shin'+sd], [sx*SK.anX, SK.anY, SK.anZ]);
      }
    },
    // dáng đi (cùng công thức với vertex shader đám đông — models_kit kitPose): hông ±0,42·a, gối gập khi chân
    // đang đưa ra trước, tay đánh ngược chân, khuỷu gập nhẹ; hạ hông theo cos góc đùi để chân trụ không nhấc khỏi đất
    pose(ph, a) {
      const sn = Math.sin(ph), cs = Math.cos(ph);
      B.legL.rotation.set(-0.42 * a * sn, 0, 0); B.legR.rotation.set(0.42 * a * sn, 0, 0);
      B.shinL.rotation.x = a * (0.06 + 0.62 * Math.pow(Math.max(0, cs), 1.5));
      B.shinR.rotation.x = a * (0.06 + 0.62 * Math.pow(Math.max(0, -cs), 1.5));
      B.armL.rotation.set(0.34 * a * sn, 0, 0.06); B.armR.rotation.set(-0.34 * a * sn, 0, -0.06);
      B.foreL.rotation.x = -(0.16 + 0.32 * a * Math.max(0, -sn)); B.foreR.rotation.x = -(0.16 + 0.32 * a * Math.max(0, sn));
      B.torso.rotation.set(0.04 * a, 0.05 * a * sn, 0);
      B.hips.position.y = 0.93 - 0.81 * (1 - Math.cos(0.42 * a * sn));
    },
    // speedMs (tuỳ chọn, m/s): nhịp bước theo tốc độ THẬT — 1 chu kỳ 2π = 2 bước, bước 0,7 m (đi) → 1,3 m (chạy);
    // không có speedMs (NPC) giữ công thức cũ. Biên độ lớn dần khi chạy.
    animate(dt, speedRatio, time, speedMs) {
      holdPose.before();
      if (speedRatio > 0.05) {
        if (speedMs > 0.05) {
          const stepLen = 0.7 + Math.min(1, Math.max(0, (speedMs - 1.5) / 5)) * 0.6;
          this.walkT += dt * (speedMs / stepLen) * Math.PI;
        } else this.walkT += dt * (6 + speedRatio * 7);
        this.pose(this.walkT, Math.min(1.25, 0.55 + speedRatio * 0.6));
        B.head.rotation.x = Math.sin(this.walkT * 2) * 0.02;
      } else {
        // đứng: thở nhẹ + dồn trọng tâm (không cứng đơ)
        const k = 0.12;
        for (const b of [B.legL, B.legR, B.shinL, B.shinR, B.torso]) { b.rotation.x *= 1 - k; b.rotation.y *= 1 - k; }
        B.hips.position.y += (0.93 - B.hips.position.y) * k;
        B.armL.rotation.set(Math.sin(time * 1.6) * 0.04, 0, 0.07); B.armR.rotation.set(-Math.sin(time * 1.6) * 0.04, 0, -0.07);
        B.foreL.rotation.x = -0.14; B.foreR.rotation.x = -0.14;
        B.head.rotation.x = Math.sin(time * 1.1) * 0.01;
        B.head.rotation.y = Math.sin(time * 0.37) * 0.03;
      }
      if(hold)holdPose.apply(hold); else poseHold();
    },
    sit(on, {seatTop=.28,groundY=0} = {}) {
      holdPose.before();
      if (on === 'stool') {
        stoolPoseActive=true;
        for (const k of order) { B[k].position.copy(v(W[k], parent[k] ? W[parent[k]] : null)); B[k].quaternion.identity(); }
        B.hips.position.set(0,groundY+seatTop+.08,-.04);
        B.torso.quaternion.setFromAxisAngle(new THREE.Vector3(1,0,0),.15);
        g.updateMatrixWorld(true);
        const aim = (bone,tip,target) => {
          const start=bone.getWorldPosition(new THREE.Vector3());
          holdAim(bone,tip.getWorldPosition(new THREE.Vector3()).sub(start),target.clone().sub(start));
        };
        const knees=[];
        for(const [i,side,upper,lower,tip] of [[0,1,B.legL,B.shinL,soleL],[1,-1,B.legR,B.shinR,soleR]]){
          const start=g.worldToLocal(upper.getWorldPosition(new THREE.Vector3()));
          const length=Math.hypot(SK.knX-SK.hipX,SK.knY-SK.hipY,SK.knZ);
          const x=side*(.14-SK.anX+SK.knX),y=groundY+SK.knY;
          const z=start.z+Math.sqrt(Math.max(.001,length*length-(x-start.x)**2-(y-start.y)**2));
          const knee=g.localToWorld(new THREE.Vector3(x,y,z));
          aim(upper,lower,knee);
          // The kit has no separate Foot bone: retain the rest shin/sole
          // orientation and solve the thigh from SK lengths and sole tip.
          lower.quaternion.copy(lower.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(g.getWorldQuaternion(new THREE.Quaternion())));
          lower.updateMatrixWorld(true);knees[i]=lower.getWorldPosition(new THREE.Vector3());
        }
        for(const [i,side,upper,lower,tip] of [[0,1,B.armL,B.foreL,palmL],[1,-1,B.armR,B.foreR,palmR]]){
          const start=upper.getWorldPosition(new THREE.Vector3()),elbow=lower.getWorldPosition(new THREE.Vector3()),hand=tip.getWorldPosition(new THREE.Vector3());
          const target=g.worldToLocal(knees[i].clone());target.x-=side*.015;target.y+=.045;target.z-=.055;g.localToWorld(target);
          const bend=new THREE.Vector3(side*.8,-.6,-.2).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
          const joint=new THREE.Vector3().fromArray(ik2(start.toArray(),target.toArray(),start.distanceTo(elbow),elbow.distanceTo(hand),bend.toArray()));
          aim(upper,lower,joint);aim(lower,tip,target);
        }
        return;
      }
      if(stoolPoseActive){for(const k of order){B[k].position.copy(v(W[k],parent[k]?W[parent[k]]:null));B[k].quaternion.identity();}stoolPoseActive=false;}
      // ngồi xe máy: đùi đưa ra TRƯỚC gần ngang (hơi dạng), cẳng chân thả xuống sàn/gác chân, thân chồm nhẹ,
      // 2 tay vươn tới ghi-đông (khuỷu hơi gập). (Bản cũ xoay đùi +1 rad = chân ra SAU.)
      if (on) {
        B.hips.position.y = 0.93;
        B.legL.rotation.set(-1.32, 0, 0.12); B.legR.rotation.set(-1.32, 0, -0.12);
        B.shinL.rotation.x = 1.38; B.shinR.rotation.x = 1.38;
        B.torso.rotation.set(0.16, 0, 0);
        // tay: giải IK số (đo trong game, hệ nhân vật) tới tay nắm xe Cub GLB ≈ (±0,37, 1,27, 0,27) — khuỷu dạng ra
        // ngoài-xuống, cẳng tay hướng lên trước. Bản cũ (−0,95/−0,45) cẳng tay nằm ngang như tấm ván, bàn tay thấp hơn
        // 14 cm và vượt quá tay nắm 26 cm (phản biện W2-C)
        B.armL.rotation.set(-0.2, 0.3, 0.5); B.armR.rotation.set(-0.2, -0.3, -0.5);
        B.foreL.rotation.x = -1.8; B.foreR.rotation.x = -1.8;
        B.head.rotation.set(-0.1, 0, 0);
      } else {
        for (const b of [B.legL, B.legR, B.shinL, B.shinR, B.torso, B.armL, B.armR, B.foreL, B.foreR, B.head]) b.rotation.set(0, 0, 0);
        B.armL.rotation.z = 0.07; B.armR.rotation.z = -0.07;
        B.hips.position.y = 0.93;
      }
    },
    // D1-17a — cử chỉ: nội suy tuyến tính giữa các khoá, trộn 150 ms vào/ra. Chạy ĐỘC LẬP với animate():
    // khi đang ngồi ghế (main.js bỏ animate) tickEmote vẫn chạy, và lúc hết cử chỉ xương trở lại đúng tư thế đế.
    playEmote(id) {
      const clip = typeof id === 'number' && Number.isInteger(id) ? EMOTE_ANIM[id] : null;
      if (!clip || !Array.isArray(clip.keys) || !clip.keys.length) return false;
      restEm();                                     // đổi cử chỉ giữa chừng: trả xương về đế cũ trước khi chụp đế mới
      const bones = new Set();
      for (const k of clip.keys) for (const n in k.bones) if (B[n]) bones.add(n);
      const base = {};
      for (const n of bones) base[n] = [B[n].rotation.x, B[n].rotation.y, B[n].rotation.z];
      em = { id, clip, t: 0, dur: Math.max(0.001, clip.keys[clip.keys.length - 1].t), base, bones, fade: 0, stopping: false,
        legs: bones.has('legL') || bones.has('legR'), hipY: B.hips.position.y };
      return true;
    },
    playClip(clip) {
      if (!clip || !Array.isArray(clip.keys) || !clip.keys.length || clip.keys.some(k => !Number.isFinite(k.t) || !k.bones)) return false;
      restEm();
      const bones = new Set();
      for (const k of clip.keys) for (const n in k.bones) if (B[n]) bones.add(n);
      const base = {};
      for (const n of bones) base[n] = [B[n].rotation.x, B[n].rotation.y, B[n].rotation.z];
      em = { id: -1, clip, t: 0, dur: Math.max(0.001, clip.keys[clip.keys.length - 1].t), base, bones, fade: 0, stopping: false,
        legs: bones.has('legL') || bones.has('legR'), hipY: B.hips.position.y };
      return true;
    },
    stopEmote() {    // nhả dần 150 ms rồi trả tư thế đế (cả cử chỉ một lần đang dở — Opus sửa)
      if (!em || em.stopping) return;
      em.stopping = true;
      if (!em.clip.loop) em.fade = Math.max(0, Math.min(1, em.t / FADE, (em.dur - em.t) / FADE));
    },
    emoteId() { return em && !em.stopping ? em.id : 0; },   // 0 = không có cử chỉ (trùng EMOTE 0)
    tickEmote(dt) {
      if (!em) return;
      dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
      em.t += dt;
      let b;
      if (em.clip.loop || em.stopping) {
        if (em.stopping) { em.fade -= dt / FADE; if (em.fade <= 0) return restEm(); }
        else em.fade = Math.min(1, em.fade + dt / FADE);
        b = em.fade;
      } else {
        if (em.t >= em.dur) return restEm();
        b = Math.min(1, em.t / FADE, (em.dur - em.t) / FADE);
      }
      const keys = em.clip.keys, t = em.clip.loop ? em.t % em.dur : Math.min(em.t, em.dur);
      let i = 0;
      while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
      const k0 = keys[i], k1 = keys[Math.min(i + 1, keys.length - 1)];
      const u = k1.t > k0.t ? Math.min(1, Math.max(0, (t - k0.t) / (k1.t - k0.t))) : 1;
      for (const n of em.bones) {
        const a = k0.bones[n] || Z3, c = k1.bones[n] || Z3, base = em.base[n];
        B[n].rotation.set(
          base[0] + (a[0] + (c[0] - a[0]) * u - base[0]) * b,
          base[1] + (a[1] + (c[1] - a[1]) * u - base[1]) * b,
          base[2] + (a[2] + (c[2] - a[2]) * u - base[2]) * b,
        );
      }
      if (em.legs) B.hips.position.y = em.hipY - Math.min(legDrop(B.legL, B.shinL), legDrop(B.legR, B.shinR));
    },
    // ---- D1-17b: trang phục + đồ cầm tay (trả false khi id không hợp lệ) ----
    setOutfit(id) {
      const o = outfitById(id);
      if (!o) return false;
      if (o.id === curOutfit) return true;
      curOutfit = o.id;
      rebuildBody();
      return true;
    },
    setProp(id) {
      const p = propById(id);
      if (!p) return false;
      if (p.id === curProp) return true;
      const m = p.id ? makePropMesh(p.id) : null;
      if (p.id && !m) return false;
      if (propMesh) {
        const oldGeo = propMesh.geometry;
        if (propMesh.parent) propMesh.parent.remove(propMesh);
        propMesh = null;
        if (oldGeo) oldGeo.dispose();
      }
      curProp = p.id;
      if (!m) return true;
      const boneName = PROP_BONE[p.hand] || 'foreR';
      const bone = B[boneName] || B.foreR;
      const at = PROP_ANCHOR[boneName] || PROP_ANCHOR.foreR;
      m.position.set(at[0], at[1], at[2]);
      bone.add(m);
      propMesh = m;
      return true;
    },
    outfitId() { return curOutfit; },
    propId() { return curProp; },
  };
  rig.sit(false);
  return rig;
}
