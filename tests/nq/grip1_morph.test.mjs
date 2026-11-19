await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets}=await import('../../js/n1_assets.js');
const {makeN1Player}=await import('../../js/n1_character.js');

function fixture(bytes) {
  const scene=new T.Group(),hips=new T.Bone();hips.name='Hips';scene.add(hips);
  const bones=[hips];
  for(const side of ['Left','Right']) {
    const arm=new T.Bone(),fore=new T.Bone(),hand=new T.Bone();
    arm.name=side+'Arm';fore.name=side+'ForeArm';hand.name=side+'Hand';
    arm.position.set(side==='Left'?.18:-.18,1.4,0);fore.position.y=-.29;hand.position.y=-.26;
    hips.add(arm);arm.add(fore);fore.add(hand);bones.push(arm,fore,hand);
  }
  scene.updateMatrixWorld(true);
  const positions=[],weights=[],indices=[];
  // Sample both sides of actual-sized fingers, plus the thumb in wrist space.
  for(const [hand,index,sign] of [[bones[3],3,-1],[bones[6],6,1]]){
  for(const z of [-.07,-.05,-.03,-.01])for(const y of [.04,.065,.09,.12,.15,.18])for(const x of [.012,.028]) {
    positions.push(...hand.localToWorld(new T.Vector3(x*sign,y,z)).toArray());indices.push(index,0,0,0);weights.push(bytes?255:1,0,0,0);
  }
  for(const p of [[-.04,.06,.025],[-.04,.10,.025],[-.03,.12,.015]]) {positions.push(...hand.localToWorld(new T.Vector3(p[0]*sign,p[1],p[2])).toArray());indices.push(index,0,0,0);weights.push(bytes?255:1,0,0,0);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('skinIndex',new T.Uint8BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',bytes?new T.Uint8BufferAttribute(weights,4,true):new T.Float32BufferAttribute(weights,4));
  const mesh=new T.SkinnedMesh(geometry,new T.MeshStandardMaterial());scene.add(mesh);mesh.bind(new T.Skeleton(bones));
  return scene;
}
async function loadRig(bytes,t) {
  const previous=GLTFLoader.prototype.loadAsync;
  configureN1Assets({male:'grip1-'+bytes,female:'grip1-f-'+bytes},s=>s,s=>s);
  GLTFLoader.prototype.loadAsync=async()=>({scene:fixture(bytes),animations:[new T.AnimationClip('Idle',1,[])]});
  const rig=makeN1Player();await rig.ready;
  t.after(()=>{rig.disposeN1();GLTFLoader.prototype.loadAsync=previous;});
  assert.equal(rig.n1Status().loaded,true);return rig;
}
test('GRIP1 normalized full weights produce the same bounded load-time curl as float lite weights',async t=>{
  const byte=await loadRig(true,t),float=await loadRig(false,t);
  const deltas=rig=>{let found;rig.group.traverse(m=>{if(m.userData.rideGripMorph!==undefined)found=m.geometry.morphAttributes.position[m.userData.rideGripMorph].array;});return found;};
  const a=deltas(byte),b=deltas(float);assert.ok(a&&b);
  assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<1e-6,'normalized byte displacement differs at '+i+': '+a[i]+' vs '+b[i]);
  assert.ok(Math.max(...a.map(Math.abs))<.15,'no metre-sized hand displacement');
});
for(const bytes of [true,false])test('GRIP1 '+(bytes?'full':'lite')+' grip follows the handle through 61 wrist frames and releases geometry',async t=>{
  const {createGripDriver}=await import('../../js/nq/shared/grip.js');
  const rig=await loadRig(bytes,t),driver=createGripDriver(rig),original=new Map();
  rig.group.traverse(m=>{if(m.isSkinnedMesh)original.set(m,m.geometry);});
  const wanted=new T.Vector3(-.28,1.35,.32),direction=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3();
  for(let n=0;n<=60;n++) {
    const a=-.3+n/60*1.2;direction.set(0,Math.sin(a),Math.cos(a));rig.tickN1(.016);assert.equal(driver.apply(wanted,direction),true);
    const palm=rig.palmWorld('R',new T.Vector3()),hand=rig.group.getObjectByName('RightHand');
    const axis=new T.Vector3(0,0,1).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()));
    assert.ok(axis.dot(direction)>.999999,'handle follows curl axis');
    const offset=palm.clone().sub(wanted);offset.addScaledVector(direction,-offset.dot(direction));assert.ok(offset.length()<.012,'stick to palm <= 1.2 cm');
    hand.getWorldPosition(w);rig.group.updateMatrixWorld(true);
    for(const [mesh] of original)if(mesh.visible)for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
      if(mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(i)]!==hand)continue;
      mesh.getVertexPosition(i,v);mesh.localToWorld(v);assert.ok(v.distanceTo(w)<=.120001,'every hand vertex stays within 12 cm: '+v.distanceTo(w));
    }
  }
  driver.release();rig.setHold(null);for(const [mesh,geometry]of original)assert.equal(mesh.geometry,geometry,'original shared geometry restored');
});

function checkHand(rig,side,axis){
  const bone=rig.group.getObjectByName((side==='L'?'Left':'Right')+'Hand'),w=bone.getWorldPosition(new T.Vector3()),v=new T.Vector3();
  const curl=new T.Vector3(0,0,1).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()));
  assert.ok(curl.dot(axis)>.999,'handle inside finger curl');let count=0;
  rig.group.traverse(mesh=>{if(!mesh.visible||!mesh.isSkinnedMesh)return;const si=mesh.geometry.attributes.skinIndex;
    for(let i=0;i<si.count;i++){if(mesh.skeleton.bones[si.getX(i)]!==bone)continue;mesh.getVertexPosition(i,v);mesh.localToWorld(v);assert.ok(v.distanceTo(w)<.120001,'hand bounded at '+v.distanceTo(w));count++;}});
  assert.ok(count>40);return rig.palmWorld(side,new T.Vector3());
}
for(const bytes of [true,false])for(const item of ['chalk','yard','fishing','kite'])test(`GRIP1 ${bytes?'full':'lite'} ${item}: bounded object-specific grip and release`,async t=>{
  const rig=await loadRig(bytes,t),scene=new T.Scene();scene.add(rig.group);let cleanup;
  if(item==='chalk'||item==='yard'){
    let state,chalk;
    if(item==='chalk'){
      const {createWriteGesture}=await import('../../js/nq/interior/write_gesture.js');
      const g=createWriteGesture({THREE:T,rig,scene,board:{x0:-1,x1:1,y0:.8,y1:2,z:.42,normal:[0,0,-1]},spot:{x:0,z:0},floorY:0});
      g.tick(.65,true);state=g.state();chalk=g.chalk();cleanup=()=>g.dispose();
    }else{
      const {writeOnYardBoard}=await import('../../js/nq/shared/gesture_yard_write.js');
      const g=writeOnYardBoard({THREE:T,rig,scene,origin:[2,0,3],yaw:.7});rig.group.position.set(g.spot.x,g.spot.y,g.spot.z);rig.group.rotation.y=g.spot.yaw;g.update(.65,true);
      state=g.state();chalk=scene.getObjectByName('nq_chalk');cleanup=()=>g.dispose();
    }
    checkHand(rig,'R',new T.Vector3(0,1,0).applyQuaternion(chalk.getWorldQuaternion(new T.Quaternion())));
    assert.ok(Math.hypot(...state.tip.map((v,i)=>v-state.target[i]))<.015,'chalk tip leads on board');
  }else if(item==='fishing'){
    const {createFishMeshes}=await import('../../js/hobby/fish_mesh.js');
    const m=createFishMeshes({player:rig,scene,tier:3,cam:{reduceMotion:true}});m.start({cx:5,cz:5});
    for(const phase of ['ready','casting','floating','reeling'])for(const elapsed of [.1,.4,.55,1]){
      rig.tickN1(.016);m.update({active:true,phase,elapsed,tension:0,progress:0},.016,1,false);
      const axis=new T.Vector3(0,1,0).applyQuaternion(m.rod.getWorldQuaternion(new T.Quaternion())),origin=m.rod.getWorldPosition(new T.Vector3());
      for(const side of ['L','R']){const palm=checkHand(rig,side,axis),off=palm.sub(origin);off.addScaledVector(axis,-off.dot(axis));assert.ok(off.length()<.012,'rod through '+side+' palm '+phase+'/'+elapsed+': '+off.length());}
    }
    cleanup=()=>m.destroy();
  }else{
    const {createGripDriver,fitKiteReelHandle}=await import('../../js/nq/shared/grip.js'),{createKitePose}=await import('../../js/hobby/kite_pose.js');
    const {createKiteSpool}=await import('../../js/hobby/kite_spool.js'),spool=createKiteSpool(bytes?3:1),place=fitKiteReelHandle(spool);
    const driver=createGripDriver(rig,'R',{radius:.023,otherRadius:.003,otherPinch:true});
    const hold=createKitePose();rig.setHold(hold);const before=rig.group.getObjectByName('RightArm').quaternion.clone();
    const r=rig.palmWorld('R',new T.Vector3()),l=rig.palmWorld('L',new T.Vector3()),right=new T.Vector3(1,0,0),left=new T.Vector3(0,.5,1).normalize();
    driver.apply(r,right,{preserveHold:true,other:{palm:l,direction:left}});checkHand(rig,'R',right);checkHand(rig,'L',left);
    place(rig.palmWorld('R',r),rig.group.quaternion,0);spool.mesh.updateMatrixWorld(true);
    const bone=rig.group.getObjectByName('RightHand'),v=new T.Vector3();
    rig.group.traverse(mesh=>{if(!mesh.visible||!mesh.isSkinnedMesh)return;const si=mesh.geometry.attributes.skinIndex;
      for(let i=0;i<si.count;i++){if(mesh.skeleton.bones[si.getX(i)]!==bone)continue;mesh.getVertexPosition(i,v);mesh.localToWorld(v);spool.mesh.worldToLocal(v);assert.ok(v.x>.077&&v.x<.245,'fist fits on axle outside both rims: '+v.x);}});
    spool.dispose();
    assert.ok(before.angleTo(rig.group.getObjectByName('RightArm').quaternion)<1e-6,'kite body/launch pose preserved');cleanup=()=>{driver.release();rig.setHold(null);};
  }
  cleanup();rig.group.traverse(mesh=>{if(mesh.isSkinnedMesh&&mesh.userData.rideGripMorph!==undefined)assert.equal(mesh.geometry.morphAttributes.position.length,1,'temporary grip geometry released');});
});

for(const bytes of [true,false])test(`GRIP1 ${bytes?'full':'lite'} short-arm chalk retains rear contact at the slide limit`,async t=>{
  const rig=await loadRig(bytes,t),scene=new T.Scene();scene.add(rig.group);rig.group.scale.setScalar(.8);
  const {createWriteGesture}=await import('../../js/nq/interior/write_gesture.js');
  const g=createWriteGesture({THREE:T,rig,scene,board:{x0:-1,x1:1,y0:.8,y1:2,z:.7,normal:[0,0,-1]},spot:{x:0,z:0},floorY:0});
  t.after(()=>g.dispose());g.tick(.65,true);
  const chalk=g.chalk();chalk.updateMatrixWorld(true);chalk.geometry.computeBoundingBox();
  const local=chalk.worldToLocal(rig.palmWorld('R',new T.Vector3()));
  const rear=(local.y-chalk.geometry.boundingBox.min.y)*chalk.scale.y;
  assert.ok(rear>=.01999,'at least 2 cm of chalk remains behind the pinch centre: '+rear);
  assert.ok(g.state().reach>.075,'fixture reaches beyond the old chalk length');
});
