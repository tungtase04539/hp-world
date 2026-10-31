import test from 'node:test';
import assert from 'node:assert/strict';
await import('./net/register.mjs');
const THREE=await import('three');
const {createFishRemote}=await import('../js/hobby/fish_remote.js');
const {createFishMeshes}=await import('../js/hobby/fish_mesh.js');
const {FISHING_SPOTS}=await import('../js/shared/fish_spots.js');
test('own rod, line, float, ripple and catch reuse their buffers within each tier geometry budget',()=>{
 for(const tier of [0,1,2,3]){
  const scene=new THREE.Scene(),group=new THREE.Group();scene.add(group);
  const game={scene,tier,world:{},camera:new THREE.PerspectiveCamera(),surfaceY:()=>2,player:{group,setHold(){},palmWorld(side,out){return out.set(0,3,0);}}};
  const m=createFishMeshes(game);m.start(FISHING_SPOTS[0]);const session={active:true,phase:'floating',elapsed:3,tension:.4,progress:0,caught:false};const rodPos=m.rod.geometry.attributes.position.array,linePos=m.line.geometry.attributes.position.array;
  m.update(session,.016,2,false);if(tier>=1)assert.equal(m.root.getObjectByName('hobby_fish_light').visible,false);
  m.burst();m.update(session,.016,2,true);
  const contact=m.bobber.localToWorld(new THREE.Vector3(0,.16,0));game.camera.position.copy(contact).add(new THREE.Vector3(-4,3,8));game.camera.lookAt(contact);game.camera.updateMatrixWorld(true);m.update(session,0,2,true);scene.updateMatrixWorld(true);m.bobber.localToWorld(contact.set(0,.16,0));const ray=new THREE.Raycaster(game.camera.position,contact.clone().sub(game.camera.position).normalize());assert.equal(ray.intersectObject(m.root,true).find(h=>h.object.visible)?.object.name,'hobby_fish_float','optical glow must not intercept the physical float');
  const count=()=>{let calls=0,triangles=0;for(const root of [m.root,m.rod])root.traverseVisible(o=>{if(o.isMesh||o.isLine||o.isSprite){calls++;if(o.isSprite)triangles+=2;else if(o.isMesh)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});return {calls,triangles};};
  const waiting=count();assert.ok(waiting.calls<=(tier===0?4:6),JSON.stringify({tier,...waiting}));assert.ok(waiting.triangles<=(tier===0?600:2000));
  session.phase='reeling';session.progress=.5;m.update(session,.016,2,true);const held=m.bobber.position.clone();session.phase='unsynced';session.pausedPhase='reeling';m.update(session,.016,2,true);assert.ok(m.bobber.position.distanceTo(held)<.02);
  m.retrieve();const retrieving=m.bobber.position.clone();session.phase='returning';session.elapsed=0;m.update(session,.016,2,true);assert.ok(m.bobber.position.distanceTo(retrieving)<1e-6);
  session.phase='result';session.caught=true;m.update(session,.02,3,true);const caught=count();assert.ok(caught.calls<=(tier===0?4:6));assert.ok(caught.triangles<=(tier===0?600:2000));
  for(let i=0;i<100;i++){session.tension=i%10/10;m.update(session,.016,i/60,false);}
  assert.equal(m.rod.geometry.attributes.position.array,rodPos);assert.equal(m.line.geometry.attributes.position.array,linePos);assert.ok(m.rod.geometry.attributes.position.count<=120);
  const rm=createFishRemote(game);rm.setRemote(FISHING_SPOTS.slice(0,10).map(s=>({spot_id:s.id,bite_at:new Date(1000).toISOString(),expires_at:new Date(100000).toISOString()})));const remote=scene.getObjectByName('hobby_fish_remote');assert.equal(remote.children.length,3);assert.ok(remote.children[0].count<=[2,4,6,8][tier]);rm.update(0,0,true);assert.equal(remote.children[2].material.color.getHex(),0x5a6577);assert.equal(remote.children[2].material.opacity,.22);rm.destroy();
  m.stop();m.update({...session,active:false},.4,1,false);assert.equal(scene.getObjectByName('hobby_fish'),undefined);assert.equal(scene.getObjectByName('hobby_fish_rod'),undefined);m.destroy();
  console.log('J12a structural geometry',JSON.stringify({tier,waiting,caught,remoteCalls:3}));
 }
});

test('stowing detaches the rod while exterior frames are suspended and cannot remove a restarted session',()=>{
 const timeout=globalThis.setTimeout,clear=globalThis.clearTimeout,timers=new Map();let id=0;
 globalThis.setTimeout=(fn,ms)=>{assert.equal(ms,400);timers.set(++id,fn);return id;};globalThis.clearTimeout=key=>timers.delete(key);
 const scene=new THREE.Scene(),group=new THREE.Group();scene.add(group);const m=createFishMeshes({scene,tier:0,world:{},surfaceY:()=>2,player:{group,setHold(){},palmWorld(side,out){return out.set(0,3,0);}}});
 try{m.start(FISHING_SPOTS[0]);m.stop();assert.equal(m.rod.parent,group);assert.equal(timers.size,1);[...timers.values()][0]();assert.equal(m.rod.parent,null);assert.equal(m.root.parent,null);assert.equal(timers.size,0);
  m.start(FISHING_SPOTS[0]);m.stop();m.start(FISHING_SPOTS[1]);assert.equal(timers.size,0);assert.equal(m.rod.parent,group);m.stop();m.destroy();assert.equal(timers.size,0);assert.equal(m.rod.parent,null);
 }finally{m.destroy();globalThis.setTimeout=timeout;globalThis.clearTimeout=clear;}
});
