await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
const THREE = await import('../lib/three.module.js');
const policy = await import('../js/npc4_policy.js');
const { makeHumanoid } = await import('../js/character.js');
const { SK } = await import('../js/models_kit.js');
register('./net/stubs/npc4_assets_loader.mjs', import.meta.url);
const { createNpc4 } = await import('../js/npc4.js');
const street = await import('../js/streetlife.js');

const fixtures = JSON.parse(fs.readFileSync(new URL('./fixtures/npcseat/skeletons.json', import.meta.url)));
const source = fs.readFileSync(new URL('../js/npc4.js', import.meta.url), 'utf8');
function section(from, to) {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `production slice ${from}`);
  return source.slice(start, end);
}
const worldPoint = b => b.getWorldPosition(new THREE.Vector3());

// Recreate the real rest tree and setModel's measured bounding box, without
// copying meshes/textures or consulting Git/network/host paths in the test.
function asset(f, reframe = false) {
  const nodes = f.nodes.map(n => {
    const o = n.bone ? new THREE.Bone() : new THREE.Group(); o.name = n.name;
    o.position.fromArray(n.position); o.quaternion.fromArray(n.quaternion); o.scale.fromArray(n.scale);
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    return o;
  });
  f.nodes.forEach((n, i) => n.children.forEach(k => nodes[i].add(nodes[k])));
  const scene = new THREE.Group(); f.roots.forEach(i => scene.add(nodes[i]));
  if (reframe) for (const bone of nodes.filter(n => /(?:UpLeg|Leg|Arm|ForeArm)$/.test(n.name))) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 2, 3).normalize(), .73);
    bone.quaternion.multiply(q);
    for (const child of bone.children) { child.position.applyQuaternion(q.clone().invert()); child.quaternion.premultiply(q.clone().invert()); }
  }
  const min = new THREE.Vector3().fromArray(f.setModel.box.min), max = new THREE.Vector3().fromArray(f.setModel.box.max);
  const size = max.clone().sub(min), center = min.clone().add(max).multiplyScalar(.5);
  const geometry = new THREE.BoxGeometry(size.x, size.y, size.z).translate(center.x, center.y, center.z);
  const count = geometry.attributes.position.count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  const weights = new Float32Array(count * 4); for (let i = 0; i < count; i++) weights[i * 4] = 1;
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial()); scene.add(mesh);
  scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(f.joints.map(i => nodes[i])));
  return { scene, animations: [] };
}

function harness(f, { reframe = false, mixer = true, scale = 1 } = {}) {
  const tier = f.tier === 'full' ? 3 : 1;
  const run = new Function('THREE', 'tier', 'policy', 'makeAsset', `
    ${section('// Shared NPC4 geometry ownership.', '// Public crowd controller;').replaceAll('export function ', 'function ')}
    const actors=[],riderActors=new Map(),riderPassengers=new Map(),trafficWalkers=new Map();
    const templates=new Map(),failures=new Set(),memoryDeferred=new Set(),root=new THREE.Group();
    const stats={near:0,modelLoads:0,modelFailures:0},catalog={assets:{}};
    const decoder={async loadAsync(){return makeAsset();}};
    const document={createElement:()=>({})};
    ${section('  const atlasScale=', '  const cx=')}
    const riderCanvas={width:1024*atlasScale,height:1024*atlasScale};
    const assetURL=url=>url,SHIRTS=[0x647f86,0xba8470,0x8b778a,0x9b9d74];
    let fetching=false,dead=false,enabled=true,firstAssetAttempted=false,sessionFallback=false;
    const controller={setEnabled(value){enabled=value;}};
    const actorMaterial=m=>m,makeWorkProp=()=>null,alignSoles=()=>{},attachHelmet=()=>null;
    function ensureRig(){throw new Error('unexpected fallback');}
    ${section('  const memoryLimits', '  let lastGlobalGreet')}
    ${section('function releaseActor(', 'function makeWorkProp(')}
    ${section('  let lastGlobalGreet', '  const bikeNear=')}
    let nextFarCrowdAt=0;
    const {chooseLOD,shiftOpen,npc4Phase,authoredShift,safeNpcPoint,activityPoint}=policy;
    const world={groundHeight:()=>0,footSurfaceY:()=>0},features={},budget=policy.npc4Budget(tier,0),walkerReserve=0,routeCount=0;
    const safety={ground:()=>0},reservations=[];
    const localActors=()=>actors,bounds=new THREE.Sphere(new THREE.Vector3(),1.2);
    let previousActive=new Set();
    const far=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial(),budget.total);
    const atlasCells=new THREE.InstancedBufferAttribute(new Float32Array(budget.total*2),2),atlasAlpha=new THREE.InstancedBufferAttribute(new Float32Array(budget.total),1);
    const v=new THREE.Object3D();
    const everydayTalk=()=>null,features2={},greet=()=>{},emit=()=>{},lang='vi';
    ${section('  function update(dt,', '  const controller =')}
    return {actors,templates,stats,root,templateKey,setModel,renderMeshyActor,update};
  `);
  const h = run(THREE, tier, policy, () => asset(f, reframe));
  const a = { id:'seat-test',role:{id:'01',base:f.asset,loop:'serve',schedule:[[0,24]]},preset:{outfit:0},scale,
    x:0,y:0,z:0,yaw:0,home:{x:0,z:0},seatAt:{x:0,z:0},seatTop:.28,sit:true,lod:'near',state:'WORK',tick:0,aiAt:0,greetAt:-Infinity,useLite:tier<=1 };
  const value = asset(f, reframe); value.npcMemory = {texture:0,geometry:0};
  h.actors.push(a); h.templates.set(h.templateKey(a), value); h.setModel(a, 'near');
  assert.ok(a.model);
  assert.ok(Math.abs(a.model.children[0].scale.y / (f.setModel.scale[1]*scale) - 1) < 1e-6, 'fixture uses frozen setModel scale');
  const restFeet=['LeftFoot','RightFoot'].map(n=>a.model.getObjectByName(n).getWorldQuaternion(new THREE.Quaternion()));
  const byName = () => Object.fromEntries(f.nodes.map(n => [n.name, a.model.children[0].getObjectByName(n.name)]));
  const applySample = sample => {const by=byName();for(const c of sample.channels){const b=by[f.nodes[c.node].name];b[c.path==='translation'?'position':c.path==='rotation'?'quaternion':'scale'].fromArray(c.value);}};
  let sample = null;
  if (mixer) {
    a.clips = f.clips;
    const action = { setEffectiveTimeScale(){ return this; }, play(){ return this; } };
    a.mixer = { stopAllAction(){},clipAction(){return action;},update(){
      if (!sample) return;
      applySample(sample);
    }};
  }
  return { ...h, a, byName,restFeet,prime(clip,index=0){applySample(f.clips.find(c=>c.name===clip).samples[index]);},render(clip = 'Serve', index = 0, lod = 'near') {
    sample = f.clips.find(c => c.name === clip)?.samples[index] ?? null;
    h.renderMeshyActor(a, lod, .1, 10);
    a.model.updateMatrixWorld(true);
  }};
}

function measure(h) {
  const { a } = h, model = a.model.children[0], get = name => worldPoint(model.getObjectByName(name));
  const hips = get('Hips'), head = get('Head');
  const local = p => { const dx=p.x-a.seatAt.x,dz=p.z-a.seatAt.z;return new THREE.Vector3(dx*Math.cos(a.yaw)-dz*Math.sin(a.yaw),p.y-a.y,dx*Math.sin(a.yaw)+dz*Math.cos(a.yaw)); };
  const feet = ['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].map(get);
  const bones = []; model.traverse(o => { if(o.isBone) bones.push(worldPoint(o)); });
  return { hips,head,feet,bones,knees:['LeftLeg','RightLeg'].map(get),hands:['LeftHand','RightHand'].map(get),local,lowest:Math.min(...feet.map(p=>p.y)) };
}
function poseOK(h, label = '') {
  const { a } = h, p = measure(h), top = a.seatTop ?? .28;
  assert.ok(Math.abs(p.hips.y - a.y - top - .08) < .05, `${label} hips ${p.hips.y}`);
  assert.ok(Math.abs(p.lowest - a.y) < .05, `${label} lowest foot ${p.lowest}`);
  assert.ok(p.bones.every(v => v.y >= a.y - .02), `${label} underground bone`);
  assert.ok(Math.hypot(p.hips.x-a.seatAt.x,p.hips.z-a.seatAt.z) <= .10, `${label} stool offset`);
  for (const knee of p.knees) {
    assert.ok(p.local(knee).z > .15, `${label} backward knee`);
    assert.ok(knee.y >= (top <= .30 ? p.hips.y - .02 : a.y + top - .05), `${label} low knee ${knee.y}`);
    if (a.kneeMax != null) assert.ok(knee.y <= a.y + a.kneeMax + 1e-6, `${label} kneeMax ${knee.y}`);
  }
  assert.ok(p.head.y >= p.hips.y + .35, `${label} head height`);
  assert.ok(Math.hypot(p.head.x-p.hips.x,p.head.z-p.hips.z) <= .25, `${label} head lean`);
  for(let i=0;i<2;i++)assert.ok(p.hands[i].distanceTo(p.knees[i])<.20,`${label} wrist near knee`);
  for(let i=0;i<2;i++){
    const actual=a.model.getObjectByName(i?'RightFoot':'LeftFoot').getWorldQuaternion(new THREE.Quaternion());
    const expected=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),a.yaw).multiply(h.restFeet[i]);
    assert.ok(actual.angleTo(expected)<.06,`${label} sole keeps its rest world rotation`);
  }
  if (a.mixer) assert.match(a.clip?.name ?? '', /^(sit|idle|rest)$/i, `${label} seated clip`);
  return p;
}

test('NPCSEATFIX P1 Serve seated hips on stool', () => {
  const h = harness(fixtures.models.find(f => f.asset==='P1' && f.tier==='full'));
  h.render('Serve');
  const hipsY = measure(h).hips.y;
  assert.ok(Math.abs(hipsY - .36) < .05, 'NPCSEATFIX hipsY=' + hipsY.toFixed(3));
  poseOK(h, 'P1 Serve');
});

for(const f of fixtures.models) test(`${f.asset} ${f.tier}: first seen after a mixer seek, with live actor scales`,()=>{
  for(const scale of [.92,1,1.04]){
    const h=harness(f,{scale}),clip=f.clips.find(c=>/^(sit|serve|carry|idle|rest)$/i.test(c.name));
    h.prime(clip.name,1);h.render(clip.name,1);poseOK(h,'mixer seek before first pose');
  }
});

for (const f of fixtures.models) for (const clip of f.clips.filter(c=>/^(idle|rest|sit|serve|carry)$/i.test(c.name))) {
  test(`${f.asset} ${f.tier} ${clip.name}: both real clip samples, near/mid and stable cache`, () => {
    const h = harness(f);
    for (const index of [0,1]) for (const lod of ['near','mid','near']) { h.render(clip.name,index,lod); poseOK(h, `${f.asset}/${f.tier}/${clip.name}/${index}/${lod}`); }
    const before = measure(h).hips.clone(); for(let i=0;i<20;i++)h.render(clip.name,1);
    assert.ok(before.distanceTo(measure(h).hips)<1e-6, 'pose never accumulates offsets');
  });
}
for (const f of fixtures.models) test(`${f.asset} ${f.tier}: arbitrary rest axes, no mixer and seat cache changes`, () => {
  const h=harness(f,{reframe:true,mixer:false}); h.render();poseOK(h);
  h.a.seatAt={x:3,z:-2};h.a.x=3;h.a.z=-2;h.a.y=.44;h.a.yaw=1.2;
  for(const top of [.25,.30,.42]) { h.a.seatTop=top;h.render();poseOK(h,`top ${top}`); }
  const old=h.a.model;h.a.model=null;h.a.mixer=null;h.setModel(h.a,'near');
  assert.notEqual(h.a.model,old);h.render();poseOK(h,'new model must not reuse old bone references');
  h.a.seatAt={x:3.5,z:-2.3};h.render();poseOK(h,'seat frame is independent of actor pivot');
});

for(const f of fixtures.models.filter(f=>f.asset==='P2')) for(const clip of ['Sit','Idle']) test(`LINH ${f.tier} ${clip}: high seat, obstacles and knee cap`,()=>{
  const h=harness(f);h.a.seatTop=.42;
  const boxes=[{x0:.08,x1:.16,z0:.32,z1:.40},{x0:-.16,x1:-.08,z0:.32,z1:.40}];
  let ankleForward;
  for(const avoid of [undefined,boxes])for(const kneeMax of [undefined,.43]){
    h.a.feetAvoid=avoid;h.a.kneeMax=kneeMax;h.render(clip);const p=poseOK(h,`LINH ${f.tier}/${clip}`);
    const forward=p.local(p.feet[0]).z;
    if(kneeMax==null)ankleForward=forward;else {assert.ok(forward>=.22-.00001,'ankle stays forward');if(!avoid)assert.ok(forward<ankleForward-.005,'knee cap retracts the ankle');}
    for(const joint of [...p.knees,...p.feet])for(const box of avoid??[]){const v=p.local(joint);
      assert.ok(v.x<box.x0-.04||v.x>box.x1+.04||v.z<box.z0-.04||v.z>box.z1+.04,`joint in feetAvoid ${JSON.stringify(v)}`);
    }
  }
  h.a.seatTop=.50;h.a.feetAvoid=undefined;h.a.kneeMax=undefined;h.render(clip);poseOK(h,'LINH maximum seat height');
});

test('authored seated vendor ignores own collider, keeps exact valid point and never snaps an invalid seat', async()=>{
  const point={x:108.71980363271584,z:18.07023191678817},scene=new THREE.Scene();
  scene.userData.npc4PropsPeople=[{...point,sit:1,vendor:1,npc4Kind:'sit',heading:1.2,seatTop:.28}];
  const role={id:'01',base:'P1',anchors:[],loop:'serve',schedule:[[0,24]]};
  const catalog={roles:[role],presets:[{archetypeId:'01',base:'P1'}],assets:{}};
  const previous=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>structuredClone(catalog)});
  let c;
  try{
    let collisionCalls=0;
    c=await createNpc4({scene,world:{groundHeight:()=>0,footSurfaceY:()=>0,resolveCollisions(p){collisionCalls++;if(Math.hypot(p.x-point.x,p.z-point.z)<.4)p.x+=.8;}},
      footprints:{blocked:(x)=>x>point.x+.55},points:{},named:[],tier:1,radius:1588});
    const a=c.actors.find(a=>a.authored);assert.ok(a,'retain seated vendor');
    assert.deepEqual({x:a.x,z:a.z},point);assert.deepEqual(a.seatAt,point);assert.equal(a.seatTop,.28);
    assert.equal(c.stats().authoredSnapped,0);assert.deepEqual(c.check().invalid,[]);assert.equal(collisionCalls,0,'seated safety must not resolve its own collider');
    const snapshot=JSON.stringify([a.x,a.y,a.z,a.yaw,a.seatAt,a.seatTop]);
    const report=c.seatReport();assert.equal(report.length,1);report[0].seatAt.x+=10;assert.equal(c.check().seatedSnapped,0);
    assert.equal(JSON.stringify([a.x,a.y,a.z,a.yaw,a.seatAt,a.seatTop]),snapshot,'seatReport is read only');
    c.dispose();c=null;
    c=await createNpc4({scene,world:{groundHeight:()=>0,footSurfaceY:()=>0,resolveCollisions(){}},footprints:{blocked:(x,z)=>Math.hypot(x-point.x,z-point.z)<.1},points:{},named:[],tier:1,radius:1588});
    assert.equal(c.actors.filter(a=>a.authored).length,0);assert.equal(c.stats().authoredSkipped,1);assert.equal(c.stats().authoredSnapped,0);
  }finally{globalThis.fetch=previous;c?.dispose();}
});

test('200 live update frames: seated customer keeps x/z/body yaw, including stale movement targets',()=>{
  const h=harness(fixtures.models.find(f=>f.asset==='P1'&&f.tier==='full'));
  Object.assign(h.a,{yaw:1.2,role:{...h.a.role,loop:'read'},yieldTarget:{x:1,z:0},walking:true,route:policy.activityLoop(h.a.home,0,()=>true)});
  for(let i=0;i<200;i++)h.update(.016,10+i*.016,{x:.8,z:0},10,{x:0,z:2});
  assert.deepEqual([h.a.x,h.a.z,h.a.yaw],[0,0,1.2]);assert.ok(!h.a.walking);assert.equal(h.a.yieldTarget,null);assert.ok(Number.isFinite(h.a.headYaw));
});

test('LINH storySeat wins storyAnchor for 200 frames and clears back to the anchor',()=>{
  const h=harness(fixtures.models.find(f=>f.asset==='P2'&&f.tier==='full'));
  const rig=makeHumanoid(),s={x:3,z:2,yaw:.7,seatTop:.42,feetAvoid:[{x0:.08,x1:.16,z0:.32,z1:.4}],kneeMax:.43};
  h.a.rig=rig;h.a.borrowedRig=true;h.a.namedRef={data:{storyAnchor:{x:1,z:2},storySeat:s},sprite:new THREE.Sprite()};
  for(let i=0;i<200;i++)h.update(.016,10+i*.016,{x:3.8,z:2},10,{x:3,z:4});
  assert.deepEqual([h.a.x,h.a.z,h.a.yaw,h.a.sit],[s.x,s.z,s.yaw,true]);
  assert.deepEqual(h.a.seatAt,{x:s.x,z:s.z});assert.equal(h.a.seatTop,.42);assert.deepEqual(h.a.feetAvoid,s.feetAvoid);assert.equal(h.a.kneeMax,.43);poseOK(h);
  h.a.namedRef.data.storySeat=null;h.update(.016,14,{x:3.8,z:2},10,{x:3,z:4});
  assert.deepEqual([h.a.x,h.a.z,h.a.sit],[1,2,false]);assert.equal(h.a.feetAvoid,undefined);assert.equal(h.a.kneeMax,undefined);
  assert.ok(Math.abs(rig.mesh.skeleton.bones.find(b=>b.name==='hips').position.y-.93)<1e-6,'clear rig stool pose');
});

test('vendorSeatSpot sidewalk sweep, facade margin, stall distance, heading and obstacle retry',()=>{
  assert.equal(typeof street.vendorSeatSpot,'function','pure vendor placement helper');
  for(let sw=1.4;sw<=6;sw+=.05)for(const H of [-2,0,1.7])for(const level of [1,3])for(const variation of [0,.5,1]){
    const fac=4+sw,latG=sw>=2.6?fac-.65-variation*.35:sw>=2.4&&level<3?fac-.7:4+Math.max(.45,sw*.42);
    const spot=street.vendorSeatSpot({fac,latG,stallAlong:.13,H,clear:()=>true});
    assert.ok(spot);assert.ok(fac-spot.lat>=.5);assert.ok(spot.lat>=latG);assert.ok(Math.hypot(spot.lat-latG,spot.along-.13)<=1.1);assert.ok(Math.abs(spot.heading-H)<=.4);
  }
  const options={fac:6,latG:5.2,stallAlong:0,H:0,clear:()=>true,blocked:(lat,along)=>along>0};
  assert.equal(street.vendorSeatSpot(options).along,-.75);
  assert.equal(street.vendorSeatSpot({...options,blocked:()=>true}),null);
  assert.equal(street.vendorSeatSpot({...options,clear:()=>false}),null);
  assert.equal(street.vendorSeatSpot({...options,latG:5.8}),null);
  const probes=[];const spot=street.vendorSeatSpot({...options,blocked:()=>false,clear(x,z){probes.push([x,z]);return true;}});assert.ok(spot);
  for(let k=-1;k<12;k++){const x=spot.lat+(k<0?0:Math.cos(k*Math.PI/6)*.5),z=spot.along+(k<0?0:Math.sin(k*Math.PI/6)*.5);assert.ok(probes.some(p=>Math.hypot(p[0]-x,p[1]-z)<1e-8),'centre and every required footprint probe');}
  const vertex={x:spot.lat+Math.cos(Math.PI/12)*.49,z:spot.along+Math.sin(Math.PI/12)*.49};
  assert.equal(street.vendorSeatSpot({...options,blocked:()=>false,clear:(x,z)=>x<vertex.x||z<vertex.z}).along,-.75,'corner between the original twelve rays retries the other side');
});

test('fallback stool has grounded soles at both seat heights and raised ground; sit(true/false) stays exact',()=>{
  const rig=makeHumanoid(),bones=rig.mesh.skeleton.bones,by=Object.fromEntries(bones.map(b=>[b.name,b]));
  for(const [seatTop,groundY] of [[.28,0],[.42,0],[.42,.44]]){
    rig.sit('stool',{seatTop,groundY});rig.group.updateMatrixWorld(true);
    assert.ok(Math.abs(worldPoint(by.hips).y-groundY-seatTop-.08)<.05);
    for(const side of ['L','R']){
      const sign=side==='L'?1:-1,ankle=new THREE.Vector3(sign*(SK.anX-SK.knX),SK.anY-SK.knY,SK.anZ-SK.knZ);
      const sole=new THREE.Vector3(sign*(SK.anX-SK.knX),-SK.knY,SK.anZ-SK.knZ+.19);
      by['shin'+side].localToWorld(ankle);by['shin'+side].localToWorld(sole);
      assert.ok(Math.abs(sole.y-groundY)<.05,`fallback sole ${sole.y}`);
      const knee=worldPoint(by['shin'+side]);assert.ok(knee.z>.15);assert.ok(knee.y>=worldPoint(by.hips).y-.02);
      const hand=new THREE.Vector3(sign*(SK.wrX-SK.elX),SK.wrY-SK.elY,SK.wrZ-SK.elZ);by['fore'+side].localToWorld(hand);
      assert.ok(hand.distanceTo(knee)<.20,'hands on knees');
    }
  }
  rig.sit(true);assert.equal(by.hips.position.y,.93);assert.deepEqual(by.legL.rotation.toArray().slice(0,3),[-1.32,0,.12]);assert.equal(by.shinR.rotation.x,1.38);
  rig.sit(false);assert.equal(by.hips.position.y,.93);assert.equal(by.legL.rotation.x,0);assert.equal(by.foreR.rotation.x,0);
});

test('captured live T3 vendor positions share stool centres and footprint clearance',()=>{
  const url=new URL('./fixtures/npcseat/live_vendors_t3.json',import.meta.url);
  // Base-red is collected before browser evidence exists; the assertion is
  // deliberately red until the required final capture is committed.
  assert.ok(fs.existsSync(url),'final live vendor capture required');
  const capture=JSON.parse(fs.readFileSync(url));assert.ok(capture.vendors.length>0);
  for(const p of capture.vendors){assert.ok(p.stoolDist<=.01);assert.ok(p.wallDist>=.5-1e-6);assert.ok(Math.abs(p.headingDelta)<=.4);}
});
