await import('./register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {makeN1Player} = await import('../../js/n1_character.js');
const {createRemoteAvatars} = await import('../../js/net/remote_avatars.js');
const {withN1Gender} = await import('../../js/shared/n1.js');

// A complete upper skeleton with asymmetric arms, real loader/clone/mixer/skin.
// Production GLBs and palm positions are also measured in the GPU evidence.
function fixture() {
  const scene = new THREE.Group(), bones = [];
  const bone = (name, parent, x, y, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x,y,z); parent.add(b); bones.push(b); return b; };
  const hips = bone('Hips',scene,0,.9), spine = bone('Spine',hips,0,.15), spine1 = bone('Spine01',spine,0,.13), spine2 = bone('Spine02',spine1,0,.14);
  const neck = bone('neck',spine2,0,.08); bone('Head',neck,0,.1);
  for (const [side, sign] of [['Left',1],['Right',-1]]) {
    const sh = bone(side+'Shoulder',spine2,sign*.06,.02), arm = bone(side+'Arm',sh,sign*.13,0);
    const fore = bone(side+'ForeArm',arm,0,-.25), hand = bone(side+'Hand',fore,0,sign===1?-.24:-.26);
    hand.rotation.x = Math.PI;
    const leg = bone(side+'UpLeg',hips,sign*.1,0), shin = bone(side+'Leg',leg,0,-.4); bone(side+'Foot',shin,0,-.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([-.1,.1,0,.1,.1,0,0,1.7,0],3));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute([0,0,0,0,0,0,0,0,0,0,0,0],4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));
  const mesh = new THREE.SkinnedMesh(g,new THREE.MeshStandardMaterial()); scene.add(mesh); mesh.bind(new THREE.Skeleton(bones));
  const animations = ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'].map(name => new THREE.AnimationClip(name,1,[new THREE.NumberKeyframeTrack('Hips.rotation[y]',[0,1],[0,0]),new THREE.NumberKeyframeTrack('LeftUpLeg.rotation[z]',[0,1],[.2,.2])]));
  return {scene,animations};
}
const load = GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync = async () => fixture();
configureN1Assets({male:'nqsync1-male',female:'nqsync1-female'},s=>s,s=>s+'-lite');
test.after(()=>{GLTFLoader.prototype.loadAsync=load;});
const attention = {nqAttention:true,loop:true,keys:[{t:0,bones:{armL:[0,0,0],armR:[0,0,0]}},{t:4,bones:{armL:[0,0,0],armR:[0,0,0]}}]};
const frame = (rig,n=1,distance=3) => { for(let i=0;i<n;i++){rig.animate(1/60,0,i/60,0);rig.tickEmote(1/60);rig.tickN1(1/60,distance);} };
const palm = (root,side) => root.getObjectByName(side+'Hand').getWorldPosition(new THREE.Vector3());

for (const gender of ['male','female']) for(const remoteSoles of [false,true]) test(`NQSYNC1 ${gender}/${remoteSoles?'remote':'local'}: attention and clap retain N1, move hands and ease back`,async t=>{
  const rig=makeN1Player({gender,remoteSoles,costumeOverride:'nq_hs'});t.after(()=>rig.disposeN1());await rig.ready;frame(rig,30);
  const root=rig.group.getObjectByName('N1_'+gender);assert.ok(root);assert.equal(rig.n1Status().override.active,true);
  const idle=palm(root,'Left');
  assert.equal(rig.playClip(attention),true);frame(rig,20);
  assert.equal(rig.n1Status().compatibility,false,'attention cannot select the legacy body');
  assert.equal(root.visible,true);assert.equal(rig.mesh.visible,false);
  assert.ok(Math.abs(root.getObjectByName('LeftUpLeg').rotation.z)<1e-6,'attention uncrosses Idle legs');
  assert.ok(palm(root,'Left').y<root.getObjectByName('LeftArm').getWorldPosition(new THREE.Vector3()).y-.4,'attention arms hang at the sides');
  rig.stopEmote();frame(rig,20);assert.ok(palm(root,'Left').distanceTo(idle)<1e-8,'attention fully releases');
  rig.playEmote(1);frame(rig,10);assert.equal(rig.n1Status().clip,'Wave');
  assert.equal(rig.playEmote(3),true);frame(rig,30);
  assert.equal(rig.n1Status().clip,'Idle','clap replaces an earlier wave with the Idle base');
  assert.equal(rig.n1Status().compatibility,false,'clap cannot select the legacy body');
  const closed=palm(root,'Left').distanceTo(palm(root,'Right'));frame(rig,15);
  const open=palm(root,'Left').distanceTo(palm(root,'Right'));
  assert.ok(open>closed+.12,`palms separate between claps: ${closed} -> ${open}`);
  assert.ok(palm(root,'Left').z>idle.z+.2,'hands clap in front of the chest');
  frame(rig,130);assert.equal(root.visible,true);assert.equal(rig.mesh.visible,false);
  assert.ok(palm(root,'Left').distanceTo(idle)<1e-8,'one-shot and fade end without residual bone offsets');
  rig.playEmote(2);frame(rig);assert.equal(rig.n1Status().compatibility,true,'other emotes preserve their old path');
});

test('NQSYNC1 received clap keeps near uniform/plain N1 rigs through expiry; procedural peers still clap',async t=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,100);camera.position.set(0,2,6);camera.lookAt(0,1,0);camera.updateMatrixWorld();
  const ra=createRemoteAvatars({scene,camera,tier:3});t.after(()=>ra.dispose());
  for(let i=1;i<=3;i++) {const bytes=withN1Gender(null,i===2?'female':'male');if(i===3)bytes[4]=1;ra.enter(i,{x:i*.3,z:0,y:2,yaw:0,spd:0,state:0},bytes,1000);}
  ra.nqLooks([{netId:1,look:'hs'}]);ra.frame(1/60,1120,camera.position);
  for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r));
  const roots=scene.children.map(g=>g.getObjectByName('N1_male')||g.getObjectByName('N1_female')).filter(Boolean);
  assert.equal(roots.length,2);
  const before=roots.map(root=>palm(root,'Left'));
  for(let i=1;i<=3;i++)ra.emote(i,3);
  for(let f=1;f<=180;f++){
    ra.frame(1/60,1120+f*1000/60,camera.position);
    assert.equal(ra.stats().n1,2,'no rig demotion at any clap/fade tick');
    assert.ok(roots.every(root=>root.visible),'N1 stays visible');
    if(f===30){assert.ok(roots.every((root,i)=>palm(root,'Left').distanceTo(before[i])>.2));assert.ok(ra.debug(3).pose>0,'procedural body still receives the clap');}
  }
});
