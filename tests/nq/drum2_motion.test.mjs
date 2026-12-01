import {gitHas} from '../helpers/env_gate.mjs'; // E10: the optional base-replay mode below reads a pinned Git object (plain node helper, safe before the loader hook).
await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
if(process.env.DRUM2_BASE_REF){
  const {registerHooks}=await import('node:module'),{execFileSync}=await import('node:child_process');
  if(!gitHas(process.env.DRUM2_BASE_REF+'^{commit}'))throw new Error('ENV: thiếu đối tượng Git '+process.env.DRUM2_BASE_REF);
  registerHooks({load(url,context,next){
    const result=next(url,context),file=['js/nq/world/drum_strike.js','js/nq/world/drum.js'].find(p=>url.endsWith('/'+p));
    return file?{...result,source:execFileSync('git',['show',process.env.DRUM2_BASE_REF+':'+file],{encoding:'utf8',timeout:10000})}:result;
  }});
}
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets}=await import('../../js/n1_assets.js');
const {makeN1Player}=await import('../../js/n1_character.js');
const {createNqDrum}=await import('../../js/nq/world/drum.js');
const S=await import('../../js/nq/world/drum_strike.js');
const {photoHost}=await import('./nqfix1f_host.mjs');
const V=a=>new T.Vector3(...a),degrees=180/Math.PI;
function capsuleGap(a,b,c,d,radius){
  const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c),uu=u.dot(u),vv=v.dot(v),uv=u.dot(v),uw=u.dot(w),vw=v.dot(w),den=uu*vv-uv*uv;
  const clamp=x=>Math.max(0,Math.min(1,x)),candidates=[[0,clamp(vw/vv)],[1,clamp((vw+uv)/vv)],[clamp(-uw/uu),0],[clamp((uv-uw)/uu),1]];
  if(den>1e-12){const t=(uv*vw-vv*uw)/den,s=(uu*vw-uv*uw)/den;if(t>=0&&t<=1&&s>=0&&s<=1)candidates.push([t,s]);}
  return Math.min(...candidates.map(([t,s])=>w.clone().addScaledVector(u,t).addScaledVector(v,-s).length()))-radius;
}

function skeleton(lite,units=1){
  const scene=new T.Group(),armature=new T.Group(),hips=new T.Bone();armature.name='Armature';armature.scale.setScalar(1/units);scene.add(armature);
  hips.name='Hips';hips.position.y=.9;armature.add(hips);
  const spine=new T.Bone();spine.name='Spine01';spine.position.y=.15;hips.add(spine);
  const head=new T.Bone();head.name='Head';head.position.y=.53;spine.add(head);
  for(const [side,sign] of [['Left',1],['Right',-1]]){
    const arm=new T.Bone(),fore=new T.Bone(),hand=new T.Bone();arm.name=side+'Arm';fore.name=side+'ForeArm';hand.name=side+'Hand';
    const clavicle=new T.Bone();clavicle.name=side+'Shoulder';clavicle.position.set(sign*.032,.37,-.015);spine.add(clavicle);
    arm.position.set(sign*.150,0,0);fore.position.y=-.29;hand.position.y=-.26;clavicle.add(arm);arm.add(fore);fore.add(hand);
    const thigh=new T.Bone(),shin=new T.Bone(),foot=new T.Bone();thigh.name=side+'UpLeg';shin.name=side+'Leg';foot.name=side+'Foot';
    thigh.position.x=sign*.12;shin.position.y=-.43;foot.position.y=-.43;hips.add(thigh);thigh.add(shin);shin.add(foot);
  }
  const bones=[];scene.traverse(b=>{if(b.isBone){b.position.multiplyScalar(units);bones.push(b);}});scene.updateMatrixWorld(true);
  const hand=scene.getObjectByName('RightHand'),index=bones.indexOf(hand),p=[],si=[],sw=[];
  for(const z of [-.04,.01])for(const y of [.05,.09,.13,.17])for(const x of [-.02,.02]){
    p.push(...hand.localToWorld(new T.Vector3(x,y,z).multiplyScalar(units)).toArray());si.push(index,0,0,0);sw.push(lite?1:255,0,0,0);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('skinIndex',new T.Uint8BufferAttribute(si,4));
  g.setAttribute('skinWeight',lite?new T.Float32BufferAttribute(sw,4):new T.Uint8BufferAttribute(sw,4,true));
  const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial());mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh);mesh.bind(new T.Skeleton(bones));return scene;
}

for(const lite of [false,true])for(const units of [1,100])test('DRUM2 '+(lite?'lite':'full')+' units='+units+': bent wind-up, angled contact, rebound, fixed feet and deterministic seek',async t=>{
  const host=photoHost(),old=GLTFLoader.prototype.loadAsync,scene=skeleton(lite,units);
  configureN1Assets({male:'drum2-'+lite+'-'+units,female:'drum2-f-'+lite+'-'+units},s=>s,s=>s);
  GLTFLoader.prototype.loadAsync=async()=>({scene,animations:[new T.AnimationClip('Idle',1,[])]});
  const rig=makeN1Player();await rig.ready;host.game.player.group.removeFromParent();host.game.player=rig;host.game.scene.add(rig.group);
  rig.group.traverse(mesh=>{if(mesh.isSkinnedMesh){mesh.castShadow=true;mesh.receiveShadow=true;}});
  const drum=createNqDrum({...host.options,THREE:T,claim:()=>()=>{}});
  t.after(()=>{drum.dispose();rig.disposeN1();host.cleanup();GLTFLoader.prototype.loadAsync=old;});
  rig.group.position.set(drum.spot.x,drum.y0+drum.pose.floorY,drum.spot.z);rig.group.rotation.y=drum.spot.yaw;
  host.game.pState.pos={x:drum.pose.standPoint.x,y:rig.group.position.y,z:drum.pose.standPoint.z};host.game.pState.yaw=drum.pose.yaw;
  let mesh;rig.group.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});
  const original=mesh.geometry,spineRest=rig.group.getObjectByName('Spine01').quaternion.clone();
  assert.ok(drum.open());drum.choose('vao_lop');
  const bone=n=>rig.group.getObjectByName(n),pos=n=>bone(n).getWorldPosition(new T.Vector3());
  const feet=['LeftFoot','RightFoot'].map(pos),F=S.headFrame(drum.pose,drum.y0),rows=[];
  function at(dt,tau,index=0,surface='mat',next=surface){
    drum.poseStroke({dt,tau,surface,next,index,interval:.5});
    const s=drum.snapshot().strike,sh=pos('RightArm'),el=pos('RightForeArm'),wrist=pos('RightHand');
    const flex=180-sh.sub(el).angleTo(wrist.sub(el))*degrees,dir=V(s.tip).sub(V(s.palm)).normalize();
    const skin=Math.asin(Math.abs(dir.dot(V(F.h))))*degrees;
    // DRUM2GAME: the motion and final GRIP1 fit must hold together throughout the stroke.
    const hand=bone('RightHand'),axis=new T.Vector3(0,0,1).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()));
    assert.ok(axis.dot(dir)>.999,'closed fingers remain aligned with the actual stick');
    assert.ok(drum.stick.getWorldPosition(new T.Vector3()).distanceTo(V(s.palm))<1e-6,'handle stays in the palm');
    let rear=0,butt=0;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      const v=mesh.localToWorld(mesh.getVertexPosition(i,new T.Vector3()));
      assert.ok(v.distanceTo(pos('RightHand'))<=.120,'curled hand remains bounded');
      rear=Math.max(rear,-v.sub(V(s.palm)).dot(dir));
    }
    const shaft=drum.stick.geometry.attributes.position;
    for(let i=0;i<shaft.count;i++)butt=Math.max(butt,shaft.getY(i));
    assert.ok(Math.abs(butt-rear-.07)<.001,'7 cm exposed butt fits the moving hand');
    for(let i=0;i<2;i++)assert.ok(pos(i?'RightFoot':'LeftFoot').distanceTo(feet[i])<1e-6,'feet stay planted');
    assert.ok(s.palm[1]<pos('Head').y+.15,'hand never above head top');
    const knee=pos('LeftLeg'),kneeFlex=180-pos('LeftUpLeg').sub(knee).angleTo(pos('LeftFoot').sub(knee))*degrees;
    const forward=new T.Vector3(0,0,1).applyQuaternion(rig.group.quaternion);
    const local=p=>rig.group.worldToLocal(p.clone()),upper=local(pos('RightForeArm')).sub(local(pos('RightArm'))).normalize();
    const delta=bone('RightArm').quaternion,upperAxis=bone('RightForeArm').position.clone().normalize();
    const axial=2*Math.atan2(new T.Vector3(delta.x,delta.y,delta.z).dot(upperAxis),delta.w)*degrees;
    const elevation=upper.angleTo(new T.Vector3(0,-1,0))*degrees,extension=Math.atan2(-upper.z,Math.abs(upper.x))*degrees;
    const shoulderLocal=local(pos('RightArm')),elbowLocal=local(pos('RightForeArm'));
    const clearance=capsuleGap(shoulderLocal,elbowLocal,new T.Vector3(0,1.03,0),new T.Vector3(0,1.40,0),.11+.045);
    const aim=local(pos('RightHand')).sub(shoulderLocal).normalize(),swivel=elbowLocal.clone().sub(shoulderLocal);swivel.addScaledVector(aim,-swivel.dot(aim)).normalize();
    const lower=local(pos('RightHand')).sub(elbowLocal).normalize();
    return {...s,flex,skin,kneeFlex,elevation,extension,axial,clearance,abduction:Math.atan2(-upper.x,-upper.y)*degrees,forePitch:Math.asin(lower.y)*degrees,upper:upper.toArray(),swivel:swivel.toArray(),clavicle:bone('RightShoulder').quaternion.toArray(),spineTwist:bone('Spine01').rotation.y*degrees,handForward:V(s.palm).sub(pos('RightArm')).dot(forward)};
  }
  const wind=at(.385,.115),hit=at(0,.5),rebound=at(.06,.44),ready=at(.22,NaN);
  const reboundAngle=V(rebound.tip).sub(V(rebound.palm)).angleTo(V(hit.tip).sub(V(hit.palm)))*degrees;
  console.log('DRUM2_METRICS',JSON.stringify({lite,windFlex:wind.flex,hitFlex:hit.flex,skin:hit.skin,tipError:V(hit.tip).distanceTo(V(drum.contacts.mat)),twist:wind.spineTwist,knee:wind.kneeFlex,reboundAngle}));
  assert.ok(wind.flex>=80&&wind.flex<=100,'wind-up flexion '+wind.flex);
  assert.ok(hit.flex>=20&&hit.flex<=35,'contact flexion '+hit.flex);
  assert.ok(hit.skin>=55&&hit.skin<=70,'stick to skin '+hit.skin);
  assert.ok(V(hit.tip).distanceTo(V(drum.contacts.mat))<.015,'tip on centre within 1.5 cm');
  assert.ok(wind.spineTwist>=10&&wind.spineTwist<=15,'torso turns away during wind-up');
  assert.ok(wind.kneeFlex>=5&&wind.kneeFlex<=8,'soft stance knees '+wind.kneeFlex);
  assert.ok(reboundAngle>=15&&reboundAngle<=25,'wrist rebound '+reboundAngle);
  assert.ok(V(rebound.tip).distanceTo(V(hit.tip))>.12,'quick rebound');assert.equal(ready.motion.phase,'ready');
  assert.ok(ready.handForward>.12,'ready hand is in front of the chest '+ready.handForward);
  const root=rig.group.getObjectByName('N1_male'),rootY=root.position.y;
  for(let i=0;i<120;i++){
    // The live N1 sole-alignment layer changes the model root before the drum's frame hook.
    root.position.y=rootY+.02*Math.sin(i*.3);
    rows.push(at((i%30)/60,(30-i%30)/60,Math.floor(i/30)));
  }
  const film=Array.from({length:150},(_,i)=>at((i%30)/60,(30-i%30)/60,Math.floor(i/30),Math.floor(i/30)%2?'tang':'mat',Math.floor(i/30)%2?'mat':'tang'));
  const limits={lite,elevation:Math.max(...film.map(r=>r.elevation)),extension:Math.max(...film.map(r=>r.extension)),twist:Math.max(...film.map(r=>Math.abs(r.axial))),clearance:Math.min(...film.map(r=>r.clearance)),swivelStep:Math.max(...film.slice(1).map((r,i)=>V(r.swivel).angleTo(V(film[i].swivel))*degrees))};
  console.log('DRUM3_LIMITS',JSON.stringify(limits));
  console.log('DRUM3_READY',ready.abduction,ready.forePitch);
  assert.ok(ready.abduction>=20&&ready.abduction<=28,'ready elbow abducted '+ready.abduction);
  assert.ok(ready.forePitch>=35&&ready.forePitch<=55,'ready forearm raised about 45 degrees '+ready.forePitch);
  assert.ok(limits.elevation<=100,'humerus elevation '+limits.elevation);
  assert.ok(limits.extension<=10,'humerus extension '+limits.extension);
  assert.ok(limits.twist<=45,'humerus twist '+limits.twist);
  assert.ok(limits.clearance>=.02,'arm/torso capsules clear by 2 cm '+limits.clearance);
  assert.ok(limits.swivelStep<90,'no elbow swivel flip '+limits.swivelStep);
  const clavicleAngle=new T.Quaternion().fromArray(wind.clavicle).angleTo(new T.Quaternion().fromArray(ready.clavicle))*degrees;
  assert.ok(clavicleAngle>=8&&clavicleAngle<=24,'clavicle participates '+clavicleAngle);
  assert.ok(new T.Quaternion().fromArray(wind.clavicle).angleTo(new T.Quaternion())*degrees<=24,'clavicle lift bounded');
  assert.ok(Math.abs(hit.flex-28.0005)<.05&&Math.abs(hit.skin-59)<=1.05,'DRUM2 contact geometry retained within 1 degree');
  const joints=t=>{const dt=(t+.5)% .5;return at(dt,.5-dt);};
  for(const t of [0,.075,.11,.17,.18,.20,.385,.385+.115*.72]){
    const e=1e-5,a=joints(t-e),b=joints(t),c=joints(t+e);
    const jump=V(c.upper).add(V(a.upper)).addScaledVector(V(b.upper),-2).length()/e;
    assert.ok(jump<.2,'upper-arm C1 at '+t+': '+jump);
  }
  const revisit=at(.385,.115);assert.ok(V(revisit.tip).distanceTo(V(wind.tip))<1e-9,'random access has no accumulated body offsets');
  assert.ok(rows.every(s=>Number.isFinite(s.tip[0])));
  rig.group.traverse(mesh=>{if(mesh.isSkinnedMesh&&mesh.skeleton.bones.includes(bone('RightArm'))){assert.equal(mesh.receiveShadow,false,'no shirt self-shadow');assert.equal(mesh.castShadow,true,'ground shadow retained');}});
  const restored=rig.setHold;drum.stop();assert.notEqual(rig.setHold,restored,'scoped hold solver is removed on stop');
  assert.ok(bone('RightShoulder').quaternion.angleTo(new T.Quaternion())<1e-6,'clavicle restored');
  rig.group.traverse(mesh=>{if(mesh.isSkinnedMesh)assert.equal(mesh.receiveShadow,true,'shadow receiving restored');});
  assert.equal(mesh.geometry,original,'release restores shared geometry');
  assert.ok(bone('Spine01').quaternion.angleTo(spineRest)<1e-7,'release restores the body pose');
});

test('DRUM2 fast and shell strokes shrink; wrist follows the shoulder; no random-state dependence',()=>{
  assert.equal(typeof S.strikeMotion,'function');
  const heavy=S.strikeMotion(.385,.115,{interval:.5}),fast=S.strikeMotion(.185,.065,{interval:.25}),shell=S.strikeMotion(.385,.115,{surface:'tang'});
  assert.ok(fast.power<heavy.power&&shell.power<heavy.power);
  const whip=S.strikeMotion(.45,.05);assert.ok(whip.wrist>whip.arm,'wrist snaps last');
  assert.deepEqual(S.strikeMotion(.45,.05,{index:3}),S.strikeMotion(.45,.05,{index:3}));
  assert.notDeepEqual(S.strikeMotion(.385,.115,{index:1}),heavy,'small per-hit variation');
});

test('DRUM2 contact follows an angled arc instead of the old axial thrust',()=>{
  const contact=[0,1.45,0],shoulder=[.75,1.4,.75],options={normal:[1,0,0],upper:.29,fore:.26};
  const hit=S.strikePose(contact,shoulder,0,options),wind=S.strikePose(contact,shoulder,1,options);
  const angle=Math.asin(Math.abs(hit.dir[0]))*degrees;
  assert.ok(angle>=55&&angle<=70,'stick to skin '+angle);
  assert.ok(wind.dir[1]>.6&&wind.dir[0]>0,'wind-up points up and back over shoulder');
  assert.ok(wind.palm[1]<shoulder[1]+.30,'hand below head top');
});

test('DRUM3 phase joins have matching angular control velocities',()=>{
  const epsilon=1e-6,keys=['arm','wrist','coil','dip','recoil','lean','twist'];
  const sample=t=>S.strikeMotion((t+.5)% .5,.5-(t+.5)% .5,{index:0,interval:.5});
  for(const t of [0,.075,.11,.17,.18,.20,.385,.385+.115*.72]){
    const a=sample(t-epsilon),b=sample(t),c=sample(t+epsilon);
    for(const key of keys){
      assert.ok(Math.abs(c[key]-a[key])<.001,key+' continuous at '+t);
      const left=(b[key]-a[key])/epsilon,right=(c[key]-b[key])/epsilon;
      assert.ok(Math.abs(right-left)<.05,key+' C1 at '+t+': '+left+' / '+right);
    }
  }
});

for(const lite of [false,true])test('DRUM3GAME short '+(lite?'lite':'full')+' shoulder stays bounded on slow/fast skin/shell strokes',async t=>{
  const host=photoHost(),old=GLTFLoader.prototype.loadAsync,scene=skeleton(lite,100);
  configureN1Assets({male:'drum3-short-'+lite,female:'drum3-short-f-'+lite},s=>s,s=>s);
  GLTFLoader.prototype.loadAsync=async()=>({scene,animations:[new T.AnimationClip('Idle',1,[])]});
  const rig=makeN1Player();await rig.ready;rig.group.scale.setScalar(.86);
  host.game.player.group.removeFromParent();host.game.player=rig;host.game.scene.add(rig.group);
  const drum=createNqDrum({...host.options,THREE:T,claim:()=>()=>{}});
  t.after(()=>{drum.dispose();rig.disposeN1();host.cleanup();GLTFLoader.prototype.loadAsync=old;});
  rig.group.position.set(drum.pose.standPoint.x,drum.y0+drum.pose.floorY,drum.pose.standPoint.z);
  host.game.pState.pos={x:rig.group.position.x,y:rig.group.position.y,z:rig.group.position.z};host.game.pState.yaw=drum.pose.yaw;
  assert.ok(drum.open());drum.choose('vao_lop');
  const pos=n=>rig.group.worldToLocal(rig.group.getObjectByName(n).getWorldPosition(new T.Vector3()));
  let maxElevation=0,maxExtension=-Infinity;const readyAbductions=[];
  for(const interval of [.6,.3,.18])for(const surface of ['mat','tang'])for(let i=0;i<=120;i++){
    const dt=i===120?Infinity:i/120*interval,tau=i===120?NaN:interval-dt;
    drum.poseStroke({dt,tau,surface,next:surface,index:8,interval});
    const upper=pos('RightForeArm').sub(pos('RightArm')).normalize(),elevation=upper.angleTo(new T.Vector3(0,-1,0))*degrees;
    const extension=Math.atan2(-upper.z,Math.abs(upper.x))*degrees;
    maxElevation=Math.max(maxElevation,elevation);maxExtension=Math.max(maxExtension,extension);
    if(i===0){const s=drum.snapshot().strike;assert.ok(V(s.tip).distanceTo(V(s.contact))<.04,'bounded shoulder retains shell/skin contact');}
    if(i===120)readyAbductions.push(Math.atan2(-upper.x,-upper.y)*degrees);
  }
  console.log('DRUM3GAME_SHORT',JSON.stringify({lite,maxElevation,maxExtension,readyAbductions}));
  assert.ok(maxElevation<=100,'short rig humerus elevation '+maxElevation);
  assert.ok(maxExtension<=10,'short rig humerus extension '+maxExtension);
  assert.ok(readyAbductions.every(a=>a>=20&&a<=28),'short ready elbows stay abducted: '+readyAbductions);
});

test('DRUM3GAME packaged uniform shell target has a feasible shoulder-safe elbow circle',()=>{
  // Measured from the real tier-3 uniform GLB at packaged shell contact.
  const shoulder=[-208.1153064915376,3.3202550943870768,306.3964600192136];
  const contact=[-208.22165799666635,3.9192169931460525,307.00720895396915],upper=.24012711113732768,fore=.2386497689777898;
  const offset=dir=>{const z=V(dir),x=new T.Vector3(0,1,0).addScaledVector(z,-z.y).normalize();return new T.Vector3().crossVectors(z,x).multiplyScalar(.065).addScaledVector(z,.025).toArray();};
  const pose=S.strikePose(contact,shoulder,0,{surface:'tang',upper,fore,offset});
  const wrist=V(pose.palm).sub(V(offset(pose.dir))),ray=wrist.sub(V(shoulder)),distance=ray.length();
  const centre=(upper*upper-fore*fore+distance*distance)/(2*distance),radius=Math.sqrt(Math.max(0,upper*upper-centre*centre));
  const lowestY=centre*ray.y/distance-radius*Math.hypot(ray.x,ray.z)/distance;
  assert.ok(distance<upper+fore,'contact wrist remains reachable');
  assert.ok(Math.acos(-lowestY/upper)*degrees<=100,'some contact elbow can stay below the humerus limit');
  assert.ok(V(pose.tip).distanceTo(V(contact))<1e-7,'shell tip remains on the original contact point');
});
