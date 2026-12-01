import * as THREE from 'three';
import {TIER} from '../../device.js';
import {setNqExtrasFactory} from '../../shared/nq_looks.js';

const NAVY = 0x1f2a55, BURGUNDY = 0x7a1e2a, SIDE = .245, FEMALE_SIDE = .215;
const FEMALE_FORWARD = .015, FEMALE_RAISE = .012;
const shared = new Map();
let placements = new WeakMap();
let placementAliases = new WeakMap();
function cachedPlacement(geometry, female) {
  return (placements.get(geometry) || placementAliases.get(geometry?.attributes.skinIndex))?.get(female);
}

// All surfaces are opaque and vertex coloured: one material/program per tier.
function geometry(parts) {
  const positions = [], colours = [];
  for (const [source, hex] of parts) {
    const g = source.index ? source.toNonIndexed() : source;
    const p = g.attributes.position, c = new THREE.Color().setHex(hex);
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i)); colours.push(c.r, c.g, c.b);
    }
    if (g !== source) g.dispose(); source.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
function faces(points, indices) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.setIndex(indices); return g;
}
function quad(a, b, c, d) { return faces([a,b,c,d], [0,1,2,0,2,3]); }
function loop(side) {
  const points = [[side*.006,0,0],[side*.052,.019,0],[side*.049,-.016,0],[side*.008,-.005,0]];
  const front = side > 0 ? [0,2,1,0,3,2] : [0,1,2,0,2,3];
  return faces([...points.map(p => [p[0],p[1],.001]), ...points.map(p => [p[0],p[1],-.001])],
    [...front,...front.map((i,j) => front[j-j%3+2-j%3]+4),0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]);
}
export function nqExtrasGeometry(tier = TIER, female = false) {
  const key = `${tier}/${female}`, side = female ? FEMALE_SIDE : SIDE, edge = side/2+.0035;
  if (shared.has(key)) return shared.get(key);
  const low = tier <= 1, parts = [
    // Keep a visible square overhang around the full-size crown.
    [new THREE.BoxGeometry(side,.012,side).translate(0,.006,0),NAVY],
    [new THREE.CylinderGeometry(.085,.083,.028,low?3:7,1,true).rotateY(low?Math.PI/3:0).translate(0,-.014,0),NAVY],
    [low ? faces([[-.007,.014,-.005],[.007,.014,-.005],[0,.014,.007]],[0,1,2])
      : new THREE.TetrahedronGeometry(.009).translate(0,.018,0),NAVY],
  ];
  parts.push([low ? faces([[0,.015,0],[edge+.001,.015,edge-.001],[edge-.001,.015,edge+.001]],[0,1,2])
    : quad([0,.015,-.001],[.001,.015,0],[edge+.001,.015,edge-.001],[edge-.001,.015,edge+.001]),BURGUNDY]);
  const cap = geometry(parts);
  if (female) {
    const entry = {...nqExtrasGeometry(tier),cap}; shared.set(key,entry); return entry;
  }
  // Cord and triangular plume share a small moving mesh. Its pivot is the
  // front-right board edge, so its long axis can always follow world down.
  const tasselParts = [[quad([-.001,0,0],[.001,0,0],[.001,-.055,0],[-.001,-.055,0]),BURGUNDY],
    [faces([[0,-.049,.004],[-.007,-.11,-.004],[.007,-.11,-.004],[0,-.11,.007]],
      [0,1,2,0,2,3,0,3,1,1,3,2]),BURGUNDY]];
  if (!low) tasselParts.push([quad([-.004,-.10,.004],[.004,-.10,.004],[.003,-.119,.003],[-.003,-.119,.003]),BURGUNDY]);
  const tassel = geometry(tasselParts), bowParts = [[low ? new THREE.BoxGeometry(.014,.014,.008)
    : new THREE.OctahedronGeometry(.010).scale(.8,.8,.5),NAVY]];
  for (const s of [-1,1]) {
    bowParts.push([low ? quad([s*.006,0,0],[s*.052,.019,0],[s*.049,-.016,0],[s*.008,-.005,0]) : loop(s),NAVY]);
    const tail = [[s*.003,-.003,.001],[s*.019,-.006,.001],[s*.028,-.037,.001],[s*.009,-.031,.001]];
    bowParts.push([low ? quad(...tail) : faces([...tail,[s*.013,-.018,.003]], [0,1,4,1,2,4,2,3,4,3,0,4]),NAVY]);
  }
  const bow = geometry(bowParts); bow.scale(.52,.60,1);
  const material = new (low ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial)({vertexColors:true,side:THREE.DoubleSide});
  material.name = 'nq-regalia'; if (!low) material.roughness = .85;
  const entry = {cap,tassel,bow,material}; shared.set(key,entry); return entry;
}

function weight(a, i, bone) {
  let w = 0;
  for (let j = 0; j < 4; j++) if (a.skinIndex.array[i*4+j] === bone) w += a.skinWeight.array[i*4+j];
  return w;
}
function capFit(group, head, points, female) {
  const side = female ? FEMALE_SIDE : SIDE;
  const bounds = new THREE.Box3(); for (const v of points) bounds.expandByPoint(v);
  if (bounds.isEmpty()) {
    const p = group.worldToLocal(head.getWorldPosition(new THREE.Vector3()));
    bounds.set(p.clone().add(new THREE.Vector3(-.09,0,-.09)),p.clone().add(new THREE.Vector3(.09,.24,.09)));
  }
  const center = bounds.getCenter(new THREE.Vector3()), skull = new THREE.Box3();
  for (const v of points) if (v.z >= center.z-.05 && v.y >= bounds.max.y-.18) skull.expandByPoint(v);
  if (!skull.isEmpty()) skull.getCenter(center);
  center.y = bounds.max.y+.0005+(female ? FEMALE_RAISE : 0); if (female) center.z += FEMALE_FORWARD;
  const pitch = female ? THREE.MathUtils.degToRad(6) : 0, deficits = [];
  for (const v of points) if (Math.abs(v.x-center.x) <= side/2 && Math.abs(v.z-center.z) <= side/2) deficits.push(v.y-center.y+Math.tan(pitch)*(v.z-center.z));
  deficits.sort((a,b) => a-b);
  const raise = Math.min(.02,Math.max(0,deficits[Math.ceil(deficits.length*.99)-1] || 0)); center.y += raise;
  const actorQ = group.getWorldQuaternion(new THREE.Quaternion()), headQ = head.getWorldQuaternion(new THREE.Quaternion());
  return {center,pitch,raise,side,capPosition:head.worldToLocal(group.localToWorld(center.clone())),
    // Turn the female square away from the waving hand instead of shrinking
    // its overhang or lifting the crown off the head. Local yaw preserves tilt.
    capQuaternion:headQ.invert().multiply(actorQ).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),female ? THREE.MathUtils.degToRad(40) : 0)),
    capScale:group.getWorldScale(new THREE.Vector3()).divide(head.getWorldScale(new THREE.Vector3()))};
}
function measure(group, head, neck, meshes, female) {
  const first = meshes[0]?.geometry;
  const cached = first && cachedPlacement(first,female);
  if (cached) return cached;
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(), p = new THREE.Vector3(), bounds = new THREE.Box3(), points = [];
  const neckAt = neck ? group.worldToLocal(neck.getWorldPosition(new THREE.Vector3())) : null;
  const candidates = [], surfaces = [];
  for (const mesh of meshes) {
    const a = mesh.geometry.attributes, bones = mesh.skeleton.bones, hi = bones.indexOf(head);
    if (!a.skinIndex || !a.skinWeight || hi < 0) continue;
    const into = inverse.clone().multiply(head.matrixWorld).multiply(mesh.skeleton.boneInverses[hi]).multiply(mesh.bindMatrix);
    const ni = bones.indexOf(neck), si = bones.findIndex(b => b.name === 'Spine02');
    for (let i = 0; i < a.position.count; i++) {
      if (weight(a,i,hi) >= .5) {
        p.fromBufferAttribute(a.position,i).applyMatrix4(into); bounds.expandByPoint(p); points.push(p.clone());
      }
      if (!neckAt) continue;
      p.fromBufferAttribute(a.position,i); mesh.applyBoneTransform(i,p); mesh.localToWorld(p).applyMatrix4(inverse);
      if (Math.abs(p.x-neckAt.x) <= .09 && p.y >= neckAt.y-.09 && p.y <= neckAt.y+.012 && p.z >= neckAt.z) {
        const row = {geometry:mesh.geometry,index:i,point:p.clone(),neckWeight:weight(a,i,ni)};
        surfaces.push(row);
        if (weight(a,i,ni)+weight(a,i,si) >= .1) candidates.push(row);
      }
    }
  }
  // Neck/Spine02 weights establish the collar region. Take its outer garment
  // surface too: the blouse can cover the weighted skin by several centimetres.
  let bow = null;
  if (neckAt && candidates.length) {
    const near = surfaces.filter(r => Math.abs(r.point.x-neckAt.x)<.016 && Math.abs(r.point.y-(neckAt.y-.042))<.010);
    near.sort((a,b)=>b.point.z-a.point.z); bow = near[0] || candidates.sort((a,b)=>b.point.z-a.point.z)[0];
    const pick = (dx,dy) => {
      let best = bow, score = Infinity;
      for (const row of surfaces) {
        const d = (row.point.x-bow.point.x-dx)**2+(row.point.y-bow.point.y-dy)**2+(row.point.z-bow.point.z)**2*.12;
        if (d < score) { score = d; best = row; }
      }
      return best;
    };
    bow = {...bow,left:pick(-.025,0),right:pick(.025,0),bottom:pick(0,-.025)};
  }
  const fit = {...capFit(group,head,points,female),bow,headVertices:points.length,calibrated:false,version:0,
    restHeadQ:group.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(head.getWorldQuaternion(new THREE.Quaternion())),
    headPoints:points.map(v=>head.worldToLocal(group.localToWorld(v.clone())))};
  // Fixed-size support set for the crown constraint. Remote wearers share it;
  // animation ticks never walk the authored vertex arrays.
  const supports = new Set();
  const direction = new THREE.Vector3(), support = new THREE.Vector3();
  for (const x of [-.65,-.3,0,.3,.65]) for (const z of [-.65,-.3,0,.3,.65]) {
    direction.set(x,1,z).normalize().applyQuaternion(fit.restHeadQ.clone().invert());
    let best = -Infinity, index = -1;
    for (let i=0;i<fit.headPoints.length;i++) { const d = support.copy(fit.headPoints[i]).dot(direction); if (d>best) { best=d;index=i; } }
    if (index>=0) supports.add(fit.headPoints[index]);
  }
  fit.supports = [...supports];
  if (first) {
    let map = placements.get(first); if (!map) placements.set(first,map=new Map()); map.set(female,fit);
    if (first.attributes.skinIndex) placementAliases.set(first.attributes.skinIndex,map);
  }
  return fit;
}

export function attachNqExtras(rig, list) {
  const wantsCap = Array.isArray(list) && list.includes('cap'), wantsBow = Array.isArray(list) && list.includes('bow');
  const group = rig?.group;
  let root = null, head = null, neck = null, spine = null, capSocket = null, bowSocket = null, board = null, tassel = null, bow = null;
  let fit = null, bowBody = null, dead = false, gender = rig?.gender, deferred = false, reattachments = 0, maxNeckDriftM = 0, version = -1, crownRaise = 0;
  const p = new THREE.Vector3(), w = new THREE.Vector3(), v = new THREE.Vector3(), last = new THREE.Vector3(), velocity = new THREE.Vector3();
  const scale = new THREE.Vector3(), down = new THREE.Vector3(0,-1,0), direction = new THREE.Vector3(), q = new THREE.Quaternion(), actorQ = new THREE.Quaternion();
  const rigidBow = new THREE.Vector3();
  const left = new THREE.Vector3(), right = new THREE.Vector3(), bottom = new THREE.Vector3(), across = new THREE.Vector3(), up = new THREE.Vector3(), forward = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const capInverse = new THREE.Matrix4(), correction = new THREE.Quaternion(), desired = new THREE.Quaternion(), headQ = new THREE.Quaternion();
  const actorUp = new THREE.Vector3(0,1,0), targetNormal = new THREE.Vector3();
  let probes = -1;
  let swingX = 0, swingZ = 0, speedX = 0, speedZ = 0, sampled = false;
  function clear() {
    capSocket?.removeFromParent(); bowSocket?.removeFromParent();
    root = head = neck = spine = capSocket = bowSocket = board = tassel = bow = bowBody = fit = null;
    sampled = false; swingX = swingZ = speedX = speedZ = 0; version = -1; probes = -1;
  }
  function noShadow(mesh) {
    // tickN1 changes every descendant's castShadow after the extras tick.
    // Keep these two meshes excluded even on that same shadow-transition frame.
    Object.defineProperty(mesh,'castShadow',{configurable:true,get:()=>false,set() {}});
  }
  function mount(helmet = false) {
    if (!group || (!wantsCap && !wantsBow)) return;
    probes = group.children.length;
    head = group.getObjectByName('N1_'+rig.gender)?.getObjectByName('Head') || group.getObjectByName('Head');
    if (!head) group.traverse(o => { if (!head && /^head$/i.test(o.name)) head = o; });
    if (!head) return;
    root = head; while (root.parent && root.parent !== group) root = root.parent;
    gender = rig.gender;
    neck = root.getObjectByName('Neck') || root.getObjectByName('neck'); spine = root.getObjectByName('Spine02');
    const meshes = []; root.traverse(m => { if (m.isSkinnedMesh) meshes.push(m); });
    const cached = meshes[0] && cachedPlacement(meshes[0].geometry,rig.gender==='female');
    if (helmet && !cached) return; // No head measurements from compressed positions.
    fit = cached || measure(group,head,neck,meshes,rig.gender==='female');
    const g = nqExtrasGeometry(TIER,gender==='female');
    if (wantsCap) {
      capSocket = new THREE.Group(); capSocket.name = 'nq-cap-socket';
      capSocket.position.copy(fit.capPosition); capSocket.quaternion.copy(fit.capQuaternion); capSocket.scale.copy(fit.capScale); head.add(capSocket);
      board = new THREE.Mesh(g.cap,g.material); board.name = 'nq-mortarboard';
      board.castShadow = TIER>=2 && (meshes[0]?.castShadow ?? true);
      board.onBeforeRender = constrainCap; board.onBeforeShadow = constrainCap; capSocket.add(board);
      const edge = fit.side/2+.0035; // Keep the hanging cord outside the fitted board.
      tassel = new THREE.Mesh(g.tassel,g.material); tassel.name = 'nq-tassel'; tassel.position.set(edge,.015,edge); noShadow(tassel); capSocket.add(tassel);
      tassel.onBeforeRender = orientTassel;
    }
    if (wantsBow && neck && fit.bow) {
      bowBody = meshes.find(m => m.geometry === fit.bow.geometry || m.geometry.attributes.skinIndex === fit.bow.geometry.attributes.skinIndex);
      bowSocket = new THREE.Group(); bowSocket.name = 'nq-bow-socket'; neck.add(bowSocket);
      bow = new THREE.Mesh(g.bow,g.material); bow.name = 'nq-bow'; noShadow(bow); bowSocket.add(bow);
      bow.onBeforeRender = updateBow;
      // Keep the original rigid neck anchor to detect the specified 6 mm drift.
      rigidBow.copy(fit.bow.point); group.localToWorld(rigidBow); neck.worldToLocal(rigidBow);
    }
    gender = rig.gender; deferred = false; reattachments++;
  }
  function orientTassel() {
    if (!tassel) return;
    capSocket.getWorldQuaternion(q).invert(); direction.set(swingX,-1,swingZ).normalize().applyQuaternion(q);
    tassel.quaternion.setFromUnitVectors(down,direction); tassel.updateWorldMatrix(false,false);
  }
  function constrainCap() {
    if (!capSocket || !fit) return;
    capSocket.position.copy(fit.capPosition);capSocket.quaternion.copy(fit.capQuaternion);
    group.getWorldQuaternion(actorQ);head.getWorldQuaternion(headQ);
    desired.copy(actorQ).invert().multiply(headQ).multiply(fit.capQuaternion);
    direction.copy(actorUp).applyQuaternion(desired);
    const tilt = Math.acos(THREE.MathUtils.clamp(direction.y,-1,1)), limit = THREE.MathUtils.degToRad(11.5);
    if (tilt > limit && rig.n1Status?.().clip === 'Idle') {
      targetNormal.set(direction.x,0,direction.z).normalize().multiplyScalar(Math.sin(limit));targetNormal.y=Math.cos(limit);
      correction.setFromUnitVectors(direction,targetNormal);desired.premultiply(correction);
      capSocket.quaternion.copy(headQ.invert().multiply(actorQ).multiply(desired));
    }
    capSocket.updateMatrix();capInverse.copy(capSocket.matrix).invert();
    let rise = 0;
    for (const point of fit.supports) { p.copy(point).applyMatrix4(capInverse);if (Math.abs(p.x)<=fit.side/2 && Math.abs(p.z)<=fit.side/2) rise=Math.max(rise,p.y); }
    rise = Math.min(.02-fit.raise,Math.max(0,rise+.0002)/Math.cos(Math.min(tilt,limit)));
    crownRaise = Math.max(crownRaise,rise+fit.raise);
    if (rise > 0) {
      head.localToWorld(w.copy(capSocket.position));v.copy(actorUp).applyQuaternion(actorQ).multiplyScalar(rise*group.getWorldScale(scale).y);
      capSocket.position.copy(head.worldToLocal(w.add(v)));
    }
    capSocket.updateWorldMatrix(true,true);
  }
  function anchor(row, target) {
    target.fromBufferAttribute(bowBody.geometry.attributes.position,row.index);
    bowBody.applyBoneTransform(row.index,target); bowBody.localToWorld(target);
  }
  function updateBow() {
    if (!bowSocket || !bowBody) return;
    bow.castShadow = false; bowBody.updateWorldMatrix(true,false);
    anchor(fit.bow,p); anchor(fit.bow.left,left); anchor(fit.bow.right,right); anchor(fit.bow.bottom,bottom);
    neck.localToWorld(w.copy(rigidBow));
    const drift = w.distanceTo(p)/group.getWorldScale(scale).y; maxNeckDriftM = Math.max(maxNeckDriftM,drift);
    if (drift > .006 && spine && bowSocket.parent === neck) spine.add(bowSocket);
    across.copy(right).sub(left).normalize(); up.copy(p).sub(bottom).normalize(); forward.crossVectors(across,up).normalize();
    group.getWorldQuaternion(actorQ); v.set(0,0,1).applyQuaternion(actorQ);
    if (forward.lengthSq()<.5) forward.copy(v); else if (forward.dot(v)<0) forward.negate();
    up.crossVectors(forward,across).normalize();
    p.addScaledVector(forward,.0042*scale.z); bowSocket.position.copy(bowSocket.parent.worldToLocal(p));
    basis.makeBasis(across,up,forward); actorQ.setFromRotationMatrix(basis);
    bowSocket.parent.getWorldQuaternion(q).invert(); bowSocket.quaternion.copy(q.multiply(actorQ));
    bowSocket.scale.copy(scale.divide(bowSocket.parent.getWorldScale(v))); bowSocket.updateWorldMatrix(true,true);
  }
  function update(dt = 0) {
    if (dead || !group) return;
    const helmet = !!rig.helmetStatus?.().on;
    if (root && (root.parent !== group || gender !== rig.gender)) clear();
    if ((!root && probes !== group.children.length) || (root && !fit && !helmet)) mount(helmet);
    deferred = !fit && helmet && (wantsCap || wantsBow);
    if (capSocket) {
      capSocket.visible = !helmet; tassel.castShadow = false;
      if (!helmet) {
        // Raw Meshy bind poses differ from the first authored Idle pose. Fit
        // once when that pose arrives, then share the resulting Head socket.
        // Subsequent wearers/LOD swaps never re-read the vertex attributes.
        if (!fit.calibrated && dt > 0 && (!rig.n1Status || rig.n1Status().clip === 'Idle')) {
          group.getWorldQuaternion(actorQ).invert(); head.getWorldQuaternion(q); actorQ.multiply(q);
          if (actorQ.angleTo(fit.restHeadQ)>.01) {
            group.updateMatrixWorld(true);
            const points = fit.headPoints.map(v=>group.worldToLocal(head.localToWorld(v.clone())));
            Object.assign(fit,capFit(group,head,points,gender==='female')); fit.calibrated = true; fit.version++; fit.headPoints = null;
          }
        }
        if (version !== fit.version) {
          capSocket.position.copy(fit.capPosition);capSocket.quaternion.copy(fit.capQuaternion);capSocket.scale.copy(fit.capScale);version=fit.version;
        }
        constrainCap();
        capSocket.updateWorldMatrix(true,false); capSocket.getWorldPosition(p);
        if (TIER >= 2 && sampled && dt > 0) {
          const h = Math.min(.05,dt), limit = Math.tan(Math.PI/12);
          v.copy(p).sub(last).divideScalar(dt);
          const targetX = THREE.MathUtils.clamp(-(v.x-velocity.x)/dt*.008,-limit,limit);
          const targetZ = THREE.MathUtils.clamp(-(v.z-velocity.z)/dt*.008,-limit,limit);
          const decay = Math.exp(-14*h);
          let d = swingX-targetX, j = speedX+14*d;
          swingX = targetX+(d+j*h)*decay; speedX = (speedX-14*j*h)*decay;
          d = swingZ-targetZ; j = speedZ+14*d;
          swingZ = targetZ+(d+j*h)*decay; speedZ = (speedZ-14*j*h)*decay;
          const length = Math.hypot(swingX,swingZ); if (length > limit) { swingX *= limit/length; swingZ *= limit/length; }
          velocity.copy(v);
        } else velocity.set(0,0,0);
        last.copy(p); sampled = true;
        orientTassel();
      }
    }
    updateBow();
  }
  update();
  return {update, dispose() { if (!dead) { dead = true; clear(); } }, status() {
    if (!head && !deferred) return {attached:false};
    return {attached:!!(capSocket || bowSocket),cap:!!capSocket,bow:!!bowSocket,capVisible:!!capSocket?.visible,
      deferred,reattachments,bowParent:bowSocket?.parent?.name || null,maxNeckDriftM,
      autoRaiseM:Math.max(fit?.raise || 0,crownRaise),femaleForwardM:gender==='female'?FEMALE_FORWARD:0,femaleRaiseM:gender==='female'?FEMALE_RAISE:0,pitchDegrees:fit ? fit.pitch*180/Math.PI : 0,
      headVertices:fit?.headVertices || 0};
  }};
}

// Only QA tears down the module cache; wearer disposal never owns these assets.
export function _disposeShared() {
  const resources = new Set();
  for (const g of shared.values()) for (const item of [g.cap,g.tassel,g.bow,g.material]) resources.add(item);
  for (const item of resources) item.dispose();
  shared.clear(); placements = new WeakMap(); placementAliases = new WeakMap();
}
setNqExtrasFactory(attachNqExtras);
