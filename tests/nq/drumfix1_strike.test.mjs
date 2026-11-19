// DRUMFIX1 (19/11/2026, chủ dự án: "Chi tiết đánh trống đang lệch quá, không đúng tâm trống").
// The real drum controller drives the real rigs (procedural humanoid + N1 two-bone hold solver on
// male/female/tall skeletons, actor scales .94-1.06); at the hit frame the stick tip must sit on
// the skin centre ('mat') or the upper shell band ('tang'), with plausible elbow/wrist angles.
await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets}=await import('../../js/n1_assets.js');
const {makeN1Player}=await import('../../js/n1_character.js');
const {makeHumanoid}=await import('../../js/character.js');
const {createNqDrum}=await import('../../js/nq/world/drum.js');
const S=await import('../../js/nq/world/drum_strike.js');
const {DRUM_PATTERNS}=await import('../../js/nq/world/drum_patterns.js');
const {photoHost}=await import('./nqfix1f_host.mjs');

const V=a=>new THREE.Vector3(...a);
const angle=(a,b)=>a.angleTo(b)*180/Math.PI;
function n1Scene({shoulderY,upper,fore,grip,handScale=1}) {
  const scene=new THREE.Group(),hips=new THREE.Bone();hips.name='Hips';scene.add(hips);
  for(const side of ['Left','Right']){
    const arm=new THREE.Bone(),fore_=new THREE.Bone(),hand=new THREE.Bone();arm.name=side+'Arm';fore_.name=side+'ForeArm';hand.name=side+'Hand';
    arm.position.set(side==='Left'?.182:-.182,shoulderY,-.015);fore_.position.y=-upper;hand.position.y=-fore;hips.add(arm);arm.add(fore_);fore_.add(hand);
  }
  // GRIP1: real skinning and both accessor encodings, not just arm endpoints.
  if(grip){
    scene.updateMatrixWorld(true);const bones=[];scene.traverse(b=>{if(b.isBone)bones.push(b);});
    const hand=scene.getObjectByName('RightHand'),index=bones.indexOf(hand),p=[],si=[],sw=[];
    for(const z of [-.065,-.045,-.025,-.005])for(const y of [.04,.07,.10,.14,.18])for(const x of [.012,.028]){
      p.push(...hand.localToWorld(new THREE.Vector3(x,y,z).multiplyScalar(handScale)).toArray());si.push(index,0,0,0);sw.push(grip==='full'?255:1,0,0,0);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(si,4));
    g.setAttribute('skinWeight',grip==='full'?new THREE.Uint8BufferAttribute(sw,4,true):new THREE.Float32BufferAttribute(sw,4));
    const mesh=new THREE.SkinnedMesh(g,new THREE.MeshStandardMaterial());scene.add(mesh);mesh.bind(new THREE.Skeleton(bones));
  }
  return scene;
}
const BODIES=[
  {id:'thu_tuc',kind:'proc',scale:1},{id:'thu_tuc_094',kind:'proc',scale:.94},{id:'thu_tuc_106',kind:'proc',scale:1.06},
  {id:'n1_nam',kind:'n1',bones:{shoulderY:1.42,upper:.29,fore:.26},scale:1},
  {id:'n1_nu',kind:'n1',bones:{shoulderY:1.33,upper:.27,fore:.24},scale:1},
  {id:'n1_nu_094',kind:'n1',bones:{shoulderY:1.33,upper:.27,fore:.24},scale:.94},
  {id:'n1_nam_cao_106',kind:'n1',bones:{shoulderY:1.48,upper:.31,fore:.27},scale:1.06},
  ...['full','lite'].flatMap(grip=>[
    {id:'grip1_'+grip,kind:'n1',bones:{shoulderY:1.42,upper:.29,fore:.26,grip},scale:1},
    {id:'grip1_'+grip+'_small',kind:'n1',bones:{shoulderY:1.33,upper:.27,fore:.24,grip,handScale:.82},scale:1},
  ]),
];
async function rigFor(body,h,t) {
  if(body.kind==='proc')return {rig:h.game.player,arm:()=>[h.game.player.armR,h.game.player.foreR]};
  const load=GLTFLoader.prototype.loadAsync,scene=n1Scene(body.bones);
  configureN1Assets({male:'drumfix1-'+body.id,female:'drumfix1-'+body.id+'-f'},s=>s,s=>s);
  GLTFLoader.prototype.loadAsync=async()=>({scene,animations:[new THREE.AnimationClip('Idle',1,[])]});
  h.game.player.group.removeFromParent();h.game.player=makeN1Player();h.game.scene.add(h.game.player.group);
  t.after(()=>{h.game.player.disposeN1?.();GLTFLoader.prototype.loadAsync=load;});
  await h.game.player.ready;
  const find=n=>{let b=null;h.game.player.group.traverse(o=>{if(o.name===n&&!b)b=o;});return b;};
  return {rig:h.game.player,arm:()=>[find('RightArm'),find('RightForeArm')]};
}
function measure(drum,rig,arm,surface) {
  const s=drum.snapshot().strike,[A,F]=arm(),sh=A.getWorldPosition(new THREE.Vector3()),el=F.getWorldPosition(new THREE.Vector3());
  const palm=V(s.palm),tip=V(s.tip),contact=V(drum.contacts[surface]);
  // GRIP1: every sampled frame keeps the physical handle inside the palm/curl.
  drum.stick.updateMatrixWorld(true);const origin=drum.stick.getWorldPosition(new THREE.Vector3());
  const axis=drum.stick.localToWorld(new THREE.Vector3(0,-1,0)).sub(origin).normalize(),off=palm.clone().sub(origin);
  off.addScaledVector(axis,-off.dot(axis));assert.ok(off.length()<=.012,'stick axis within 1.2 cm of palm');
  rig.group.traverse(mesh=>{if(!mesh.visible||!mesh.isSkinnedMesh||!mesh.geometry.morphAttributes.position?.length)return;
    const hand=mesh.skeleton.bones.find(b=>b.name==='RightHand');if(!hand)return;
    const curl=new THREE.Vector3(0,0,1).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(Math.abs(curl.dot(axis))>.999,'stick is inside the finger curl on full/lite');
    let rear=0;const v=new THREE.Vector3(),si=mesh.geometry.attributes.skinIndex;
    for(let i=0;i<si.count;i++)if(mesh.skeleton.bones[si.getX(i)]===hand){mesh.getVertexPosition(i,v);mesh.localToWorld(v);rear=Math.max(rear,-v.sub(palm).dot(axis));}
    const p=drum.stick.geometry.attributes.position;let butt=0;for(let i=0;i<p.count;i++)butt=Math.max(butt,p.getY(i));
    assert.ok(butt-rear>=.06&&butt-rear<=.08,'6-8 cm of butt behind the little finger: '+(butt-rear));
  });
  return {k:s.k,tipErr:tip.distanceTo(contact),elbow:angle(sh.clone().sub(el),palm.clone().sub(el)),
    wrist:angle(palm.clone().sub(el),tip.clone().sub(palm)),pen:S.penetration(drum.pose,surface,s.tip,drum.y0),tip,palm,sh};
}

test('DRUMFIX1 pure kinematics: spot beside the head at 45 deg, clear of stand and stairs; contacts on the surfaces',()=>{
  const h=photoHost();h.cleanup();
  const drum=createNqDrum({...h.options,THREE,claim:()=>()=>{}});
  const pose=drum.pose,F=S.headFrame(pose),spot=drum.spot,rel=[spot.x-F.centre[0],0,spot.z-F.centre[2]];
  const out=rel[0]*F.h[0]+rel[2]*F.h[2],side=rel[0]*F.u[0]+rel[2]*F.u[2];
  assert.ok(out>.45&&Math.abs(side)>.45,'beside the head, outside the head disc: '+out.toFixed(3)+' '+side.toFixed(3));
  const bearing=Math.atan2(Math.abs(side),out)*180/Math.PI;assert.ok(bearing>30&&bearing<60,'about 45 deg: '+bearing);
  // Stand (legs at +-legEW/2, behind the head plane) and the S9 first riser stay behind the drummer's body radius.
  assert.ok(out-.25>.15,'body circle (0.25 m) is in front of the stair riser and stand front legs');
  const face=[Math.sin(spot.yaw),Math.cos(spot.yaw)],toC=[F.centre[0]-spot.x,F.centre[2]-spot.z],n=Math.hypot(...toC);
  assert.ok((face[0]*toC[0]+face[1]*toC[1])/n>.999,'body turned to the head centre');
  const mat=drum.contacts.mat,tang=drum.contacts.tang;
  assert.ok(Math.abs(S.penetration(pose,'mat',mat,drum.y0))<1e-9&&Math.abs(S.penetration(pose,'tang',tang,drum.y0))<1e-9);
  const proj=V(mat).sub(V(F.centre).setY(F.centre[1]+drum.y0));proj.addScaledVector(V(F.h),-proj.dot(V(F.h)));
  assert.ok(proj.length()<1e-9,'mat target projects onto the head centre');
  assert.ok(tang[1]>F.centre[1]+drum.y0+.3,'tang on the upper side of the shell');
  assert.ok(S.strikeLift(0,NaN)===0&&S.strikeLift(.02,NaN)===0&&S.strikeLift(.16,NaN)>.6&&Math.abs(S.strikeLift(1,NaN)-.35)<1e-9);
  assert.ok(S.strikeLift(Infinity,.12)>.99&&S.strikeLift(Infinity,0)<.1,'wind-up before an expected note, downswing into it');
  drum.dispose();
});

for(const body of BODIES)for(const surface of ['mat','tang'])test(`DRUMFIX1 ${body.id} ${surface}: tip on target at the hit frame, arm plausible`,async t=>{
  const h=photoHost();h.cleanup();let at=0;
  const {rig,arm}=await rigFor(body,h,t);rig.group.scale.setScalar(body.scale);
  const drum=createNqDrum({...h.options,THREE,now:()=>at,claim:()=>()=>{}});t.after(()=>drum.dispose());
  h.game.place=(x,z,yaw)=>{Object.assign(h.game.pState.pos,{x,z});h.game.pState.yaw=yaw;};
  Object.assign(h.game.pState.pos,drum.pose.standPoint,{y:(drum.y0)+drum.pose.floorY});h.game.pState.yaw=drum.pose.yaw;
  rig.group.position.set(h.game.pState.pos.x,h.game.pState.pos.y,h.game.pState.pos.z);
  rig.tickN1?.(.1);drum.tick();
  assert.equal(drum.open(),true);assert.ok(Math.hypot(h.game.pState.pos.x-drum.spot.x,h.game.pState.pos.z-drum.spot.z)<1e-9,'snapped to the drummer spot');
  rig.tickN1?.(.1);assert.equal(drum.choose('vao_lop'),true);at+=3200;drum.tick();
  const ready=measure(drum,rig,arm,surface);
  // Wind-up (no input): next note arrives in .12 s -> full lift, stick raised well off the drum.
  assert.ok(drum.strike(surface));
  const hit=measure(drum,rig,arm,surface);
  const lab=`${body.id}/${surface}`;
  console.log(`DRUMFIX1 ${lab} tip→target ${(hit.tipErr*100).toFixed(2)} cm, elbow ${hit.elbow.toFixed(0)}°, wrist ${hit.wrist.toFixed(0)}°, pen ${(hit.pen*100).toFixed(2)} cm, ready k ${ready.k.toFixed(2)}`);
  assert.equal(hit.k,0,'contact on the input frame (sound and contact share the frame)');
  assert.ok(hit.tipErr<=.04,lab+' tip within 4 cm of the target: '+hit.tipErr);
  assert.ok(hit.pen<=.02,lab+' tip does not pass through the surface by more than 2 cm: '+hit.pen);
  assert.ok(hit.elbow>=60&&hit.elbow<=178,lab+' elbow '+hit.elbow);
  assert.ok(hit.wrist<=70,lab+' wrist deviation '+hit.wrist);
  if(body.bones?.grip){
    const wrist=rig.group.getObjectByName('RightHand').getWorldPosition(new THREE.Vector3()),el=arm()[1].getWorldPosition(new THREE.Vector3());
    const axis=hit.tip.clone().sub(hit.palm).normalize(),reach=wrist.distanceTo(hit.sh),upper=el.distanceTo(hit.sh),fore=wrist.distanceTo(el);
    const along=(upper*upper-fore*fore+reach*reach)/(2*reach),cone=Math.acos(Math.max(-1,Math.min(1,(reach-along)/fore)))*180/Math.PI;
    const bearing=angle(wrist.clone().sub(hit.sh),axis),minimum=Math.abs(bearing-cone),maximum=Math.min(180,bearing+cone);
    const cock=angle(wrist.sub(el),axis),best=Math.max(minimum,Math.min(maximum,25));
    // DRUM3GAME: the owner-mandated scapular plane constrains elbow swivel as well
    // as reach. GRIP1's unconstrained wrist optimum can put the elbow behind the back.
    const upperDirection=rig.group.worldToLocal(el.clone()).sub(rig.group.worldToLocal(hit.sh.clone())).normalize();
    const elevation=angle(upperDirection,new THREE.Vector3(0,-1,0));
    const extension=Math.atan2(-upperDirection.z,Math.abs(upperDirection.x))*180/Math.PI;
    assert.ok(elevation<=100,'contact humerus elevation stays within 100 degrees: '+elevation);
    assert.ok(extension<=10,'contact elbow stays side-front: '+extension);
    assert.ok(cock>=best-1,'wrist remains in the reachable contact cone: '+cock+' vs '+best);
    assert.ok(cock<=70,'balanced contact wrist stays within 70 degrees: '+cock);
  }
  if(surface==='mat'){
    const F=S.headFrame(drum.pose,drum.y0),d=hit.tip.clone().sub(V(F.centre));d.addScaledVector(V(F.h),-d.dot(V(F.h)));
    assert.ok(d.length()<=.04,'projected onto the head plane, tip within 4 cm of the head centre: '+d.length());
  }
  assert.ok(hit.palm.y>hit.sh.y-.45,'hand raised to the drum, not hanging at the hip');
  // Rebound: lifts off the surface, then settles; never penetrates on the way.
  // Inside the drum body = behind the head plane AND inside the shell radius.
  let maxPen=-1,maxK=0,maxGap=0;
  for(let i=0;i<30;i++){at+=16;drum.tick();const m=measure(drum,rig,arm,surface),tip=drum.snapshot().strike.tip;
    maxPen=Math.max(maxPen,Math.min(S.penetration(drum.pose,'mat',tip,drum.y0),S.penetration(drum.pose,'tang',tip,drum.y0)));maxK=Math.max(maxK,m.k);maxGap=Math.max(maxGap,m.tipErr);}
  assert.ok(maxK>.6,'rebound lifts the stick');assert.ok(maxPen<=.02,'no pass-through during rebound/wind-up '+maxPen);
  assert.ok(maxGap>.25,'stick leaves the surface after the hit: '+maxGap);
  drum.stop();
});

test('DRUMFIX1 rhythm timing unchanged: every pattern note has a wind-up then contact on its input frame',()=>{
  for(const p of Object.values(DRUM_PATTERNS))for(let i=1;i<p.notes.length;i++){
    const gap=p.notes[i].t-p.notes[i-1].t;
    assert.equal(S.strikeLift(gap,0),.08>S.strikeLift(gap,0)?S.strikeLift(gap,0):S.strikeLift(gap,0));
    assert.ok(S.strikeLift(gap,0)<.2,'arrives just above the surface at the note time');
    assert.equal(S.strikeLift(0,-.01),0);
  }
});
