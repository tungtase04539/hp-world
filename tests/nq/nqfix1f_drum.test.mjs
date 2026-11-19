await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets}=await import('../../js/n1_assets.js');
const {makeN1Player}=await import('../../js/n1_character.js');
const {createNqDrum}=await import('../../js/nq/world/drum.js');
const {photoHost}=await import('./nqfix1f_host.mjs');

function drumHost(h) {
  let at=0,leases=0;
  const drum=createNqDrum({...h.options,THREE,now:()=>at,claim:()=>{leases++;return()=>leases--;}});
  Object.assign(h.game.pState.pos,drum.pose.standPoint,{y:2+drum.pose.floorY});h.game.pState.yaw=drum.pose.yaw;
  drum.tick();
  return {drum,advance(ms){at+=ms;drum.tick();},leases:()=>leases};
}

test('NQFIX1F real N1 keeps the drumstick outside its hidden procedural rig and tracks the palm while swinging',async t=>{
  const load=GLTFLoader.prototype.loadAsync;
  const scene=new THREE.Group(),hips=new THREE.Bone();hips.name='Hips';scene.add(hips);
  for(const side of ['Left','Right']){
    const arm=new THREE.Bone(),fore=new THREE.Bone(),hand=new THREE.Bone();arm.name=side+'Arm';fore.name=side+'ForeArm';hand.name=side+'Hand';
    arm.position.set(side==='Left'?.2:-.2,1.3,0);fore.position.y=-.25;hand.position.y=-.25;hips.add(arm);arm.add(fore);fore.add(hand);
  }
  configureN1Assets({male:'nqfix1f-male',female:'nqfix1f-female'},s=>s,s=>s);
  GLTFLoader.prototype.loadAsync=async()=>({scene,animations:[new THREE.AnimationClip('Idle',1,[])]});
  const h=photoHost();h.cleanup();h.game.player.group.removeFromParent();h.game.player=makeN1Player();h.game.scene.add(h.game.player.group);
  const {drum,advance}=drumHost(h);t.after(()=>{drum.dispose();h.game.player.disposeN1();GLTFLoader.prototype.loadAsync=load;});await h.game.player.ready;
  h.game.player.group.position.copy(new THREE.Vector3(h.game.pState.pos.x,h.game.pState.pos.y,h.game.pState.pos.z));
  h.game.player.group.rotation.y=h.game.pState.yaw;h.game.player.tickN1(.1);assert.equal(h.game.player.mesh.visible,false);
  assert.equal(drum.open(),true);assert.equal(drum.choose('vao_lop'),true);h.game.player.tickN1(.1);advance(3000);
  const palm=new THREE.Vector3();h.game.player.palmWorld('R',palm);
  assert.ok(drum.stick.parent===h.game.scene,'the world owns the stick, not a hidden bone');
  assert.ok(drum.stick.getWorldPosition(new THREE.Vector3()).distanceTo(palm)<1e-8);
  for(let node=drum.stick;node;node=node.parent)assert.equal(node.visible,true,'every ancestor must remain visible');
  // DRUMFIX1: the arm now moves with the strike (hold solver), so the palm is re-read after every step.
  drum.strike('mat');const hit=drum.stick.quaternion.clone();advance(90);assert.ok(hit.angleTo(drum.stick.quaternion)>.1,'the hit swings in world space');
  h.game.player.palmWorld('R',palm);assert.ok(drum.stick.getWorldPosition(new THREE.Vector3()).distanceTo(palm)<1e-8);
  h.game.player.group.position.x+=.2;advance(30);h.game.player.palmWorld('R',palm);assert.ok(drum.stick.getWorldPosition(new THREE.Vector3()).distanceTo(palm)<1e-8);
  h.game.player.group.position.x-=.2;advance(360);assert.ok(drum.snapshot().strike.k>.7,'winds up before the next note');drum.stop();
});

test('NQFIX1F Enter and Space choose the focused drum menu button once; playing Space still hits once',()=>{
  for(const code of ['Enter','Space']){
    const h=photoHost(),{drum,leases,advance}=drumHost(h);assert.equal(drum.open(),true);
    const focused=h.doc.activeElement;assert.equal(focused.tagName,'BUTTON');let prevented=0;
    h.doc.dispatchEvent({type:'keydown',code,target:focused,preventDefault(){prevented++;},stopImmediatePropagation(){}});
    assert.equal(drum.snapshot().state,'countdown',code+' activates the menu');assert.equal(prevented,1);assert.equal(leases(),1);
    advance(3000);h.doc.dispatchEvent({type:'keydown',code:'Space',timeStamp:3000,preventDefault(){},stopImmediatePropagation(){}});
    assert.equal(drum.snapshot().result.judged,1);drum.dispose();assert.equal(leases(),0);h.cleanup();
  }
});
