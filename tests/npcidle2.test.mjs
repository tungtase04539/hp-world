await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const THREE = await import('../lib/three.module.js');
const { numericRig, pinnedAsset, hash } = await import('../tools/npc/extract_n1_idle.mjs');
const BASE = '2d971731e5d553a2c8fa40e8f2f037a32c7eae5b';
const baseSource = file => execFileSync('git', ['show', `${BASE}:${file}`], { timeout:30000, encoding:'utf8', maxBuffer:8*1024*1024 });
const currentSource = file => fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const variantSource = process.env.NPCIDLE2_BASE === '1' ? null : await import('../js/npc_idle_variant.js');
const api = variantSource ?? { MALE_IDLE_VARIANT:'C1', MALE_IDLE_VARIANTS:['C1'], maleNpcBase:b=>['P3','P4','P5'].includes(b),
  prepareMaleIdle:async g=>g, createMaleIdlePose:()=>({restore(){},apply(){}}) };
const rad=THREE.MathUtils.degToRad, deg=THREE.MathUtils.radToDeg;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
function rigFromNumeric(rig) {
  const nodes = rig.nodes.map(n => {
    const o = n.bone ? new THREE.Bone() : new THREE.Group(); o.name = n.name;
    o.position.fromArray(n.position); o.quaternion.fromArray(n.quaternion); o.scale.fromArray(n.scale);
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    return o;
  });
  rig.nodes.forEach((n, i) => n.children.forEach(k => nodes[i].add(nodes[k])));
  const scene = new THREE.Group(); rig.roots.forEach(i => scene.add(nodes[i]));
  const animations = rig.clips.map(c => new THREE.AnimationClip(c.name, -1, c.tracks
    .filter(t => ['rotation', 'translation', 'scale'].includes(t.path)).map(t => {
      const property = { rotation: 'quaternion', translation: 'position', scale: 'scale' }[t.path];
      const Track = t.path === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
      return new Track(`${t.bone}.${property}`, t.times, t.values,
        t.interpolation === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
    })));
  scene.updateMatrixWorld(true);
  return { scene, animations };
}
function reversals(values, threshold = 3) {
  let count = 0, direction = 0, extreme = values[0];
  for (const value of values) {
    if (!direction) {
      if (Math.abs(value - extreme) > threshold) { direction = Math.sign(value - extreme); extreme = value; }
    } else if ((value - extreme) * direction >= 0) extreme = value;
    else if (Math.abs(value - extreme) > threshold) { count++; direction *= -1; extreme = value; }
  }
  return count;
}
function statistics(values) {
  const unwrapped = values.map((v, i) => i ? 0 : v);
  for (let i = 1; i < values.length; i++) unwrapped[i] = unwrapped[i - 1] + deg(wrap(rad(values[i] - values[i - 1])));
  return { range: Math.max(...unwrapped) - Math.min(...unwrapped), reversals: reversals(unwrapped),
    speed: Math.max(...unwrapped.slice(1).map((v, i) => Math.abs(v - unwrapped[i]) * 60)) };
}
function facing(scene) {
  const p = n => scene.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const yaw = v => deg(Math.atan2(v.x, v.z));
  return { head: yaw(p('headfront').sub(p('Head'))),
    hips: yaw(p('LeftUpLeg').sub(p('RightUpLeg')).cross(new THREE.Vector3(0, 1, 0))),
    leftFoot: yaw(p('LeftToeBase').sub(p('LeftFoot'))), rightFoot: yaw(p('RightToeBase').sub(p('RightFoot'))) };
}
function measure(gltf) {
  const idle = gltf.animations.find(c => c.name === 'Idle') ?? gltf.animations.find(c => c.name === 'Rest');
  const mixer = new THREE.AnimationMixer(gltf.scene); mixer.clipAction(idle).play();
  const samples = { head: [], hips: [], leftFoot: [], rightFoot: [] };
  // Two full loops include the actual mixer wrap, not just the interior keys.
  for (let f = 0; f <= Math.ceil(idle.duration * 120); f++) {
    mixer.setTime(f / 60); gltf.scene.updateMatrixWorld(true);
    const v = facing(gltf.scene); for (const k of Object.keys(samples)) samples[k].push(v[k]);
  }
  mixer.stopAllAction();
  return Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, statistics(v)]));
}


function clipSeam(g) {
 const clip=g.maleIdleClip??g.animations.find(c=>c.name==='Idle')??g.animations.find(c=>c.name==='Rest'),mixer=new THREE.AnimationMixer(g.scene);
 const action=mixer.clipAction(clip).setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();
 const starts=new Map(),v=new THREE.Vector3();mixer.setTime(0);g.scene.updateMatrixWorld(true);
 g.scene.traverse(b=>{if(b.isBone)starts.set(b.name,[0,1,2].map(axis=>new THREE.Vector3().setFromMatrixColumn(b.matrixWorld,axis).normalize()));});
 mixer.setTime(clip.duration);g.scene.updateMatrixWorld(true);let maximum=0;
 g.scene.traverse(b=>{if(b.isBone)for(let axis=0;axis<3;axis++)maximum=Math.max(maximum,deg(starts.get(b.name)[axis].angleTo(v.setFromMatrixColumn(b.matrixWorld,axis).normalize())));});
 mixer.stopAllAction();return maximum;
}

const metrics=[];
const rigCache=new Map();
async function rig(file) {
 if(!rigCache.has(file))rigCache.set(file,numericRig(pinnedAsset(file)));
 return rigFromNumeric(await rigCache.get(file));
}
async function baselineNpc(g) {
 const src=baseSource('js/npc4.js');
 const begin=src.indexOf('  let idleSource;'),end=src.indexOf('  // Full crowd skins',begin);
 return new Function('THREE',src.slice(begin,end)+';return prepareNpc4Idle;')(THREE)(g);
}
function sample(g,variant,seconds=32,cadence=1) {
 const clip=g.maleIdleClip??g.animations.find(c=>c.name==='Idle')??g.animations.find(c=>c.name==='Rest');
 const mixer=new THREE.AnimationMixer(g.scene),action=mixer.clipAction(clip).play();
 const pose=api.createMaleIdlePose(g.scene,734127,variant),values={head:[],hips:[],leftFoot:[],rightFoot:[]};
 const anchors=[],trajectory=[],posture=[],bones=[];g.scene.traverse(b=>{if(b.isBone)bones.push(b);});
 // Matrix axes remain physical under P3's nonuniform cosmetic scale;
 // decomposing a sheared matrix into a quaternion can jump branches.
 const prior=bones.map(()=>[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]),now=new THREE.Vector3();let poseStep=0;
 let slide=0,maxStep=0,previous=null;
 for(let i=0;i<=seconds*60;i++) {
  pose.restore(); if(i%cadence===0)mixer.setTime(i/60);
  pose.apply(1/60,true);g.scene.updateMatrixWorld(true);
  for(let k=0;k<bones.length;k++)for(let axis=0;axis<3;axis++){now.setFromMatrixColumn(bones[k].matrixWorld,axis).normalize();if(i>60)poseStep=Math.max(poseStep,deg(prior[k][axis].angleTo(now)));prior[k][axis].copy(now);}
  const f=facing(g.scene);for(const k in values)values[k].push(f[k]);
  const feet=['LeftFoot','RightFoot'].map(n=>g.scene.getObjectByName(n).getWorldPosition(new THREE.Vector3()));
  if(i===60)anchors.push(...feet.map(p=>p.clone()));
  if(i>=60&&anchors.length)feet.forEach((p,k)=>{slide=Math.max(slide,p.distanceTo(anchors[k]));});
  const h=g.scene.getObjectByName('Hips').getWorldPosition(new THREE.Vector3());
  if(i>=60)trajectory.push(h.x);
  if(variant==='C3'&&[3,17,31].includes(i/60)) {
   const p=n=>g.scene.getObjectByName(n).getWorldPosition(new THREE.Vector3());
   posture.push(['Left','Right'].map(side=>{
    const thigh=p(side+'UpLeg'),knee=p(side+'Leg'),foot=p(side+'Foot'),arm=p(side+'Arm'),elbow=p(side+'ForeArm'),hand=p(side+'Hand');
    return {knee:180-deg(thigh.sub(knee).angleTo(foot.sub(knee))),arm:deg(elbow.clone().sub(arm).angleTo(new THREE.Vector3(0,-1,0))),elbow:deg(elbow.clone().sub(arm).angleTo(hand.sub(elbow)))};
   }));
  }
  if(previous)maxStep=Math.max(maxStep,...Object.keys(f).map(k=>Math.abs(deg(wrap(rad(f[k]-previous[k]))))));previous=f;
 }
 pose.restore();
 return {clip:clip.name,seconds,poseStep,axes:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,statistics(v)])),slide,maxStep,
  pelvisTravel:Math.max(...trajectory)-Math.min(...trajectory),posture};
}

test('NPCIDLE2 default M2; one switch shared by male NPC and player, female routing unchanged',()=>{
 assert.equal(api.MALE_IDLE_VARIANT,'M2');
 assert.deepEqual(api.MALE_IDLE_VARIANTS,['C1','C2','C3','M1','M2']);
 assert.deepEqual(['P1','P2','P3','P4','P5','P6','P7','P8'].filter(api.maleNpcBase),['P3','P4','P5']);
 for(const file of ['js/npc4.js','js/n1_character.js'])assert.match(currentSource(file),/MALE_IDLE_VARIANT.*prepareMaleIdle/);
 assert.equal(hash(currentSource('js/n1_assets.js')),hash(baseSource('js/n1_assets.js')),'female loader source byte-identical');
});

// Import the production player with an explicit legacy pick only for the C3
// planted-foot oracle below. The default regression uses the real owner pick.
async function idlePlayerModule(moduleURL, variant) {
 let source=currentSource('js/n1_character.js');
 if(variant)source=source.replace('import { MALE_IDLE_VARIANT, prepareMaleIdle }',
  `const MALE_IDLE_VARIANT = '${variant}';\nimport { prepareMaleIdle }`);
 source=source.replace(/from '(\.\/[^']+)'/g,(_,file)=>
  `from '${file==='./npc_idle_variant.js'?moduleURL:new URL('../js/'+file,import.meta.url).href}'`);
 return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}

test('NPCDEF1 M2 default is lazy once per page, reaches male NPCs/player, and preserves female paths',async()=>{
 const {registerHooks}=await import('node:module');
 let resolves=0,loads=0;
 const motionURL=new URL('../content/npc4/idle_male_m2.json',import.meta.url).href;
 const hooks=registerHooks({
  resolve(specifier,context,next){if(specifier===motionURL||specifier.endsWith('/idle_male_m2.json'))resolves++;return next(specifier,context);},
  load(url,context,next){if(url===motionURL)loads++;return next(url,context);},
 });
 const moduleURL=process.env.NPCDEF1_BASE==='1'
  ? 'data:text/javascript;base64,'+Buffer.from(execFileSync('git',
    ['show','0b0038829a4d3794c2e6d14f2d4c50a030637143:js/npc_idle_variant.js'],
    {encoding:'utf8',timeout:30000,maxBuffer:1024*1024})
    .replace(/'(\.\.\/[^']+)'/g,(_,file)=>JSON.stringify(new URL('../js/'+file,import.meta.url).href))).toString('base64')
  : new URL('../js/npc_idle_variant.js?npcdef1',import.meta.url).href;
 const clipData=clip=>{const {uuid,...data}=clip.toJSON();return data;};
 let restoreLoader;
 const actors=[];
 try{
  const pick=await import(moduleURL);
  assert.equal(pick.MALE_IDLE_VARIANT,'M2');
  assert.deepEqual([resolves,loads],[0,0],'importing the switch must not load M2');
  await pick.prepareMaleIdle(await rig('assets/N1_Nam.glb'),'C3');
  assert.deepEqual([resolves,loads],[0,0],'explicit C3 must not load captured motion');
  const npc=currentSource('js/npc4.js');
  const legacy=npc.slice(npc.indexOf('  let idleSource;'),npc.indexOf('  const wrapYaw'))
   .replace("'../content/npc4/idle_n1.json'",JSON.stringify(new URL('../content/npc4/idle_n1.json',import.meta.url).href));
  const begin=npc.indexOf('        if (gltf.animations.some(c => /^idle$/i.test(c.name))) await prepareNpc4Idle(gltf);');
  const end=npc.indexOf('      }\n      catch (error)',begin);
  assert.ok(begin>=0&&end>begin,'production NPC template preparation');
  const prepareNpc=new Function('THREE','api',`const {MALE_IDLE_VARIANT,maleNpcBase,prepareMaleIdle}=api;
   ${legacy}\nreturn async(gltf,base)=>{const a={role:{base}};${npc.slice(begin,end)}return gltf;};`)(THREE,pick);
  for(const folder of ['assets','assets_lite'])for(const base of ['P1','P2','P6','P7','P8']){
   const file=`${folder}/npc4_${base}_l0_f0.glb`,g=await rig(file),expected=await rig(file);
   await baselineNpc(expected);await prepareNpc(g,base);
   assert.deepEqual(g.animations.map(clipData),expected.animations.map(clipData),file);
   assert.equal(g.maleIdleClip,undefined,file);
  }
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {configureN1Assets}=await import('../js/n1_assets.js');
  const {makeN1Player}=await idlePlayerModule(moduleURL);
  const originalLoad=GLTFLoader.prototype.loadAsync,delivered=[];
  GLTFLoader.prototype.loadAsync=async url=>{
   const g=await rig(url);if(url.includes('N1_body'))g.scene.userData.n2SharedBody={version:1,gender:url.includes('female')?'female':'male'};
   delivered.push(g);return g;
  };
  restoreLoader=()=>{GLTFLoader.prototype.loadAsync=originalLoad;};
  configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>s,s=>s.replace(/^assets\//,'assets_lite/'));
  const female=makeN1Player({gender:'female'});actors.push(female);await female.ready;
  assert.equal(female.n1Status().error,null);assert.equal(female.n1Ready,true);
  assert.equal(delivered.at(-1).maleIdleClip,undefined);
  assert.deepEqual([resolves,loads],[0,0],'female NPC/player paths must not request M2');
  const data=JSON.parse(currentSource('content/npc4/idle_male_m2.json'));
  const males=await Promise.all(['assets','assets_lite'].flatMap(folder=>
   ['P3_l0_f0','P3_l0_f1','P4_l0_f0','P5_l0_f0'].map(async body=>{
    const g=await rig(`${folder}/npc4_${body}.glb`),expected=pick.retargetMaleIdleClip(g,data);
    await prepareNpc(g,body.slice(0,2));
    assert.deepEqual(clipData(g.maleIdleClip),clipData(expected),`${folder}/${body}: default M2`);
    assert.notEqual(g.animations.find(c=>c.name==='Idle'),g.maleIdleClip,'authored sitting/riding clip retained');
    return g;
   })));
  assert.deepEqual([resolves,loads],[1,1],'parallel templates share one lazy M2 import');
  for(const g of males){const clips=g.animations;await pick.prepareMaleIdle(g);assert.equal(g.animations,clips);}
  for(const costumeOverride of [undefined,'nq_hs']){
   const male=makeN1Player({gender:'male',costumeOverride});actors.push(male);await male.ready;
   assert.equal(male.n1Status().error,null);assert.equal(male.n1Ready,true);
   const g=delivered.at(-1),expected=pick.retargetMaleIdleClip(g,data);
   assert.deepEqual(clipData(g.maleIdleClip),clipData(expected),'male player receives M2');
   const reference=g.scene.clone(true),mixer=new THREE.AnimationMixer(reference);
   mixer.clipAction(expected).play();mixer.setTime(1);
   for(let i=0;i<60;i++)male.tickN1(1/60);
   const root=male.group.getObjectByName('N1_male');
   for(const track of expected.tracks.filter(t=>t.name.endsWith('.quaternion'))){
    const name=track.name.split('.')[0];
    assert.ok(root.getObjectByName(name).quaternion.clone().normalize().angleTo(reference.getObjectByName(name).quaternion.clone().normalize())<.00001,`${name}: M2 reaches standing player bones`);
   }
   mixer.stopAllAction();
  }
  assert.deepEqual([resolves,loads],[1,1],'repeated NPC/player templates reuse M2 for this page');
 }finally{for(const actor of actors)actor.disposeN1();restoreLoader?.();hooks.deregister();}
});

for(const folder of ['assets','assets_lite']) for(const body of ['npc4_P3_l0_f0.glb','npc4_P4_l0_f0.glb','npc4_P5_l0_f0.glb',
 'N1_Nam.glb','n2s/N1_body_male.glb','n2/nq_hs_male.glb','n2/nq_hsw_male.glb','n2/nq_cn_male.glb','n2/nq_le_male.glb']) {
 for(const variant of ['C1','C2','C3'])test(`NPCIDLE2 ${variant} ${folder}/${body}: real FK, anchors and loop wraps`,async()=>{
  const g=await rig(`${folder}/${body}`);if(body.startsWith('npc4'))await baselineNpc(g);
  if(body.startsWith('npc4_P3'))g.scene.scale.x=.93;
  const original=g.animations,bytes=original.map(c=>c.toJSON());
  await api.prepareMaleIdle(g,variant);
  if(variant==='C1') {assert.equal(g.animations,original);assert.deepEqual(g.animations.map(c=>c.toJSON()),bytes);}
  const once=g.animations;await api.prepareMaleIdle(g,variant);assert.equal(g.animations,once);
  for(const c of original.filter(c=>c.name!=='Idle'))assert.ok(g.animations.includes(c),`${c.name} preserved`);
  const seam=clipSeam(g);
  if(variant!=='C1')assert.ok(seam<=1,`loop seam ${seam}°`);
  const result={...sample(g,variant),seam};metrics.push({variant,file:`${folder}/${body}`,...result});
  if(variant==='C1')return;
  assert.ok(result.axes.head.range<=(variant==='C3'?12:10),`head range ${result.axes.head.range}°`);
  assert.ok(result.axes.hips.range<=4,`hips range ${result.axes.hips.range}°`);
  for(const k of ['leftFoot','rightFoot'])assert.ok(result.axes[k].range<=2,`${k} ${result.axes[k].range}°`);
  assert.ok(result.slide<.0001,`feet slide ${result.slide} m`);
  assert.ok(result.maxStep<1,`snap ${result.maxStep}°/60Hz`);
  assert.ok(result.poseStep<=1,`bone snap at loop/weight swap ${result.poseStep}°/60Hz`);
  assert.ok(result.axes.head.speed<=20,`head speed ${result.axes.head.speed}°/s`);
  if(variant==='C3') {
   assert.ok(result.pelvisTravel>.06,`pelvis must shift, got ${result.pelvisTravel} m`);
   for(const sides of result.posture) {
    const knees=sides.map(s=>s.knee).sort((a,b)=>a-b);
    assert.ok(knees[0]>=2.5&&knees[0]<=4,`support knee ${knees[0]}°`);
    assert.ok(knees[1]>=6&&knees[1]<=10,`free knee ${knees[1]}°`);
    for(const side of sides) {
     assert.ok(side.arm>=6-.001&&side.arm<=8+.001,`upper-arm abduction ${side.arm}°`);
     assert.ok(side.elbow>=10&&side.elbow<=15,`elbow flex ${side.elbow}°`);
    }
   }
  }
 });
}


// Independent CPU skinning + outward ray parity against torso/leg triangles.
// Checking the real hand vertices catches fingertips hidden by a bulky robe;
// bone distances alone cannot detect this. Shoulder/arm triangles are excluded
// from the body shell so contact with the hand's own sleeve is not a finding.
const {readGlb}=await import('../tools/lib/glb_io.mjs');
const {accessorData}=await import('../tools/npc4_lite_geom.mjs');
const skinCache=new Map();
async function handBodyProbe(file,variant) {
 if(!skinCache.has(file))skinCache.set(file,(async()=>{
  const bytes=pinnedAsset(file),glb=readGlb(bytes),j=glb.json,p=j.meshes[0].primitives[0],skin=j.skins[0];
  const [positions,indices,joints,weights,ibm]=await Promise.all([p.attributes.POSITION,p.indices,p.attributes.JOINTS_0,p.attributes.WEIGHTS_0,skin.inverseBindMatrices].map(k=>accessorData(glb,k)));
  const names=skin.joints.map(k=>j.nodes[k].name),body=new Float64Array(positions.length/3),hands=[[],[]],tri=[];
  for(let i=0;i<body.length;i++){
   let bw=0,l=0,r=0,sum=0;
   for(let k=0;k<4;k++){const w=weights[i*4+k],name=names[joints[i*4+k]];sum+=w;if(!/Arm|Hand|Shoulder|Head|neck|head/.test(name))bw+=w;if(name==='LeftHand')l+=w;if(name==='RightHand')r+=w;}
   body[i]=bw/sum;if(l/sum>.8)hands[0].push(i);if(r/sum>.8)hands[1].push(i);
  }
  for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];if(body[a]>.7&&body[b]>.7&&body[c]>.7)tri.push(a,b,c);}
  // The pinned lite P3 has 69/63 hand vertices; require real geometry in
  // both tiers without assuming the full mesh's ~600 vertices per hand.
  assert.ok(hands.every(h=>h.length>50)&&tri.length>300,'real hand/body geometry required');
  return {positions,joints,weights,ibm,names,body,hands,tri};
 })());
 const {positions,joints,weights,ibm,names,body,hands,tri}=await skinCache.get(file),g=await rig(file);
 if(file.includes('npc4_P3'))g.scene.scale.x=.93;await api.prepareMaleIdle(g,variant);
 const mixer=new THREE.AnimationMixer(g.scene);mixer.clipAction(g.maleIdleClip??g.animations.find(c=>c.name==='Idle')).play();
 const pose=api.createMaleIdlePose(g.scene,734127,variant),mats=names.map(()=>new THREE.Matrix4()),bind=names.map((n,k)=>new THREE.Matrix4().fromArray(ibm,k*16));
 const point=new THREE.Vector3(),transformed=new THREE.Vector3(),world=new Float64Array(positions.length),rows=[];
 for(let frame=0;frame<=31*60;frame++){
  pose.restore();mixer.setTime(frame/60);pose.apply(1/60,true);
  if(![1,3,13,17,27,31].includes(frame/60))continue;g.scene.updateMatrixWorld(true);world.fill(0);
  names.forEach((n,k)=>mats[k].copy(g.scene.getObjectByName(n).matrixWorld).multiply(bind[k]));
  for(let i=0;i<body.length;i++){
   point.fromArray(positions,i*3);let sum=0;for(let k=0;k<4;k++)sum+=weights[i*4+k];
   for(let k=0;k<4;k++){const w=weights[i*4+k]/sum;if(!w)continue;transformed.copy(point).applyMatrix4(mats[joints[i*4+k]]);world[i*3]+=transformed.x*w;world[i*3+1]+=transformed.y*w;world[i*3+2]+=transformed.z*w;}
  }
  const inside=hands.map((vertices,side)=>{
   let count=0;
   for(const index of vertices){
    const x=world[index*3],y=world[index*3+1],z=world[index*3+2],hits=[];
    for(let k=0;k<tri.length;k+=3){
     const ia=tri[k]*3,ib=tri[k+1]*3,ic=tri[k+2]*3,ay=world[ia+1],az=world[ia+2],by=world[ib+1],bz=world[ib+2],cy=world[ic+1],cz=world[ic+2];
     if(y<Math.min(ay,by,cy)||y>Math.max(ay,by,cy)||z<Math.min(az,bz,cz)||z>Math.max(az,bz,cz))continue;
     const dy=by-ay,dz=bz-az,ey=cy-ay,ez=cz-az,det=dy*ez-ey*dz;if(Math.abs(det)<1e-12)continue;
     const u=((y-ay)*ez-ey*(z-az))/det,v=(dy*(z-az)-(y-ay)*dz)/det;if(u<0||v<0||u+v>1)continue;
     const hx=world[ia]+u*(world[ib]-world[ia])+v*(world[ic]-world[ia]);if((hx-x)*(side?-1:1)>.002)hits.push(hx);
    }
    hits.sort((a,b)=>a-b);if(hits.filter((h,i)=>!i||Math.abs(h-hits[i-1])>.00001).length%2)count++;
   }
   return count;
  });
  assert.deepEqual(inside,[0,0],`${file} ${variant} t=${frame/60}: hand penetrates body by >2mm`);
  rows.push({time:frame/60,inside});
 }
 pose.restore();metrics.push({armGeometry:file,variant,vertices:hands.map(v=>v.length),rows});
}
for(const folder of ['assets','assets_lite'])for(const file of ['npc4_P3_l0_f1.glb',...['hs','hsw','cn','le'].map(k=>`n2/nq_${k}_male.glb`)])for(const variant of ['C2','C3'])
 test(`NPCIDLE2 ${variant} ${folder}/${file}: actual hands clear bulky body mesh`,()=>handBodyProbe(`${folder}/${file}`,variant));

test('NPCIDLE2 original male numeric data stays identical to base while female candidate is added',()=>{
 const {female,...male}=JSON.parse(currentSource('content/npc4/idle_n1.json'));
 assert.deepEqual(male,JSON.parse(baseSource('content/npc4/idle_n1.json')));
 assert.equal(female.source.path,'assets/N1_Nu.glb');assert.equal(female.tracks.length,24);
});

test('NPCIDLE2 pose is reversible without accumulation at 5Hz mixer cadence and fades off for work/sit/walk',async()=>{
 const g=await rig('assets/npc4_P3_l0_f0.glb');await api.prepareMaleIdle(g,'C3');
 const result=sample(g,'C3',32,12);assert.ok(result.slide<.0001);assert.ok(result.axes.leftFoot.range<2);
 const pose=api.createMaleIdlePose(g.scene,8,'C3');
 const snapshot=[];g.scene.traverse(b=>{if(b.isBone)snapshot.push([b,b.position.clone(),b.quaternion.clone()]);});
 for(let f=0;f<500;f++){pose.restore();pose.apply(1/60,true);}pose.restore();
 for(const [b,p,q]of snapshot){assert.ok(p.distanceTo(b.position)<1e-8);assert.ok(q.equals(b.quaternion));}
 for(let f=0;f<30;f++){pose.restore();pose.apply(1/60,false);}pose.restore();
 for(const [b,p,q]of snapshot){assert.ok(p.distanceTo(b.position)<1e-8);assert.ok(q.equals(b.quaternion));}
});

test('NPCIDLE2 NPC standing candidate is separate from seated/rider Idle and Rest',()=>{
 const src=currentSource('js/npc4.js'),begin=src.indexOf('function playWorkClip('),end=src.indexOf('function disposeTemplate(',begin);
 const play=new Function(src.slice(begin,end)+';return playWorkClip;')();
 const original=new THREE.AnimationClip('Idle',1,[]),candidate=new THREE.AnimationClip('Idle',1,[]),rest=new THREE.AnimationClip('Rest',1,[]);
 const a={role:{id:'11',base:'P3',loop:'wait'},state:'BREAK',clips:[original,rest],maleIdleClip:candidate,mixer:new THREE.AnimationMixer(new THREE.Group())};
 play(a);assert.equal(a.clip,candidate);
 a.role.loop='ride';play(a);assert.equal(a.clip,original);
 a.role.loop='wait';a.sit=true;play(a);assert.equal(a.clip,original);
 a.clips=[rest];play(a);assert.equal(a.clip,rest);
 a.sit=false;play(a);assert.equal(a.clip,candidate,'P4 standing does not use its authored seated Rest');
});

test('NPCIDLE2 identities have stable different phases; LOD replacement carries clock and blend',async()=>{
 const g=await rig('assets/npc4_P3_l0_f0.glb');await api.prepareMaleIdle(g,'C3');
 const a=api.createMaleIdlePose(g.scene,'npc-a','C3'),b=api.createMaleIdlePose(g.scene,'npc-b','C3');
 assert.notEqual(a.time,b.time);a.apply(1,true);a.restore();
 const replacement=api.createMaleIdlePose(g.scene,'npc-a','C3');replacement.copyFrom(a);
 assert.equal(replacement.time,a.time);assert.equal(replacement.influence,a.influence);
 assert.match(currentSource('js/npc4.js'),/next\.maleIdlePose\?\.copyFrom\(a\.maleIdlePose\)/);
 assert.match(currentSource('js/n1_character.js'),/maleIdlePose\?\.copyFrom\(previousMaleIdlePose\)/);
});

test('NPCIDLE2 production player selects explicit C3 only while standing, preserving mounted Idle',async()=>{
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const {configureN1Assets}=await import('../js/n1_assets.js');
 const {makeN1Player}=await idlePlayerModule(new URL('../js/npc_idle_variant.js',import.meta.url).href,'C3');
 const load=GLTFLoader.prototype.loadAsync;
 GLTFLoader.prototype.loadAsync=async url=>{
  const g=await rig(url);if(url.includes('N1_body'))g.scene.userData.n2SharedBody={version:1,gender:'male'};
  // Actual skinning through alignSoles, not a bone-only fixture: flat sole
  // triangles on the real rig expose root-height bob from the unposed clip.
  const bones=[];g.scene.traverse(b=>{if(b.isBone)bones.push(b);});
  const positions=[],joints=[],weights=[];
  for(const side of ['Left','Right']) {
   const foot=g.scene.getObjectByName(side+'Foot'),p=foot.getWorldPosition(new THREE.Vector3()),index=bones.indexOf(foot);
   for(const [x,z] of [[-.03,-.04],[.03,-.04],[0,.08]]) {positions.push(p.x+x,-.01,p.z+z);joints.push(index,0,0,0);weights.push(1,0,0,0);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const mesh=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial());mesh.bind(new THREE.Skeleton(bones));g.scene.add(mesh);
  return g;
 };
 configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>s,s=>s.replace(/^assets\//,'assets_lite/'));
 const actor=makeN1Player({gender:'male',costumeOverride:'nq_hs',identitySeed:734127});
 try{
  await actor.ready;assert.equal(actor.n1Status().error,null);assert.equal(actor.n1Ready,true);
  const root=actor.group.getObjectByName('N1_male'),positions=[],anchors=[];let slide=0;
  for(let i=0;i<32*60;i++){
   actor.tickN1(1/60);actor.group.updateMatrixWorld(true);
   const feet=['LeftFoot','RightFoot'].map(n=>root.getObjectByName(n).getWorldPosition(new THREE.Vector3()));
   if(i===60)anchors.push(...feet.map(p=>p.clone()));
   if(i>60){positions.push(root.getObjectByName('Hips').getWorldPosition(new THREE.Vector3()).x);feet.forEach((p,k)=>slide=Math.max(slide,p.distanceTo(anchors[k])));}
  }
  assert.ok(Math.max(...positions)-Math.min(...positions)>.06,'default reaches actual actor, not only helper');
  assert.ok(slide<.0001,`production standing soles move ${slide} m`);
  actor.ride(true,{type:'scooter',stopped:true});for(let i=0;i<60;i++)actor.tickN1(1/60);
  assert.equal(actor.n1Status().clip,'Idle');assert.equal(actor.n1Status().error,null);
  actor.ride(false);for(let i=0;i<60;i++)actor.tickN1(1/60);assert.equal(actor.n1Status().clip,'Idle');
 }finally{actor.disposeN1();GLTFLoader.prototype.loadAsync=load;}
});

test('NPCIDLE2 female base/shared and all four NQ outfits produce identical clips to pinned base',async()=>{
 const loadFrom=source=>new Function(source.replace(/^import .*;\r?$/gm,'').replace(/export /g,'')+';return loadN1Asset;')();
 const head=loadFrom(currentSource('js/n1_assets.js')),base=loadFrom(baseSource('js/n1_assets.js'));
 for(const folder of ['assets','assets_lite'])for(const file of ['N1_Nu.glb','n2s/N1_body_female.glb',
  'n2/nq_hs_female.glb','n2/nq_hsw_female.glb','n2/nq_cn_female.glb','n2/nq_le_female.glb']) {
  const path=`${folder}/${file}`,a=await rig(path),b=await rig(path);
  await head({loadAsync:async()=>a},path);await base({loadAsync:async()=>b},path);
  const actual=hash(JSON.stringify(a.animations.map(c=>{const {uuid,...data}=c.toJSON();return data;}))),expected=hash(JSON.stringify(b.animations.map(c=>{const {uuid,...data}=c.toJSON();return data;})));
  assert.equal(actual,expected,path);metrics.push({female:path,hash:actual,baseHash:expected});
 }
});

test('NPCIDLE2 every female NPC full/lite clip output is identical to pinned base',async()=>{
 const prepare=src=>{
  const begin=src.indexOf('  let idleSource;'),end=src.indexOf('  // Full crowd skins',begin);
  return new Function('THREE',src.slice(begin,end)+';return prepareNpc4Idle;')(THREE);
 };
 const head=prepare(currentSource('js/npc4.js')),base=prepare(baseSource('js/npc4.js'));
 const clipHash=g=>hash(JSON.stringify(g.animations.map(c=>{const {uuid,...data}=c.toJSON();return data;})));
 for(const folder of ['assets','assets_lite'])for(const body of ['P1','P2','P6','P7','P8']) {
  assert.equal(api.maleNpcBase(body),false);
  const path=`${folder}/npc4_${body}_l0_f0.glb`,a=await rig(path),b=await rig(path);
  await head(a);await base(b);const actual=clipHash(a),expected=clipHash(b);
  assert.equal(actual,expected,path);metrics.push({female:path,hash:actual,baseHash:expected});
 }
});

test('NPCIDLE2 C4 is unavailable: actual Pocket fails planted-foot and seam eligibility',async()=>{
 const g=await rig('assets/N1_Nam.glb'),pocket=g.animations.find(c=>c.name==='Pocket');
 assert.ok(pocket);const original=pocket.name;pocket.name='Idle';g.animations=[pocket];const result=measure(g),seam=clipSeam(g);pocket.name=original;
 assert.ok(result.rightFoot.range>2);assert.ok(seam>1);metrics.push({rejected:'C4',raw:result,seam});
 await assert.rejects(()=>api.prepareMaleIdle(g,'C4'),/male_idle_unavailable:C4/);
 assert.throws(()=>api.createMaleIdlePose(g.scene,0,'C4'),/male_idle_unavailable:C4/);
});

test.after(()=>{if(process.env.NPCIDLE2_METRICS)fs.writeFileSync(process.env.NPCIDLE2_METRICS,JSON.stringify(metrics,null,2)+'\n');});
