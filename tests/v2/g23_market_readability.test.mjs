import test from 'node:test';import assert from 'node:assert/strict';
await import('../net/register.mjs');
const THREE=await import('three');
const {createChosatScene,GOODS_COLOURS}=await import('../../js/interior/special/chosat.js');
const {stallSlots}=await import('../../js/interior/special/layout.js');
const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('../../js/shared/v2/clock.js');
const now=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3,lots=new Map(stallSlots().map(s=>[s.slotId,{holder:'me',open:true,level:3}]));
test('camera obstruction fades columns and trusses to 25% then restores them; unrelated structure stays opaque',()=>{
 const v=createChosatScene({tier:3,now});
 try{
  for(const kind of ['column','truss']){
   const batch=v.current.occluders.find(o=>o.kinds.includes(kind)),i=batch.kinds.indexOf(kind),centre=batch.bounds[i].getCenter(new THREE.Vector3());
   const target=centre.clone().add(new THREE.Vector3(0,0,-12)),camera={position:centre.clone().add(new THREE.Vector3(0,0,8))};
   v.current.occlude(camera,target);assert.equal(batch.opacity.getX(i),.25);
   assert.ok(v.current.occluders.some(o=>[...o.opacity.array].includes(1)));
   camera.position.copy(target).add(new THREE.Vector3(0,0,-40));v.current.occlude(camera,target);assert.equal(batch.opacity.getX(i),1);
  }
  v.resize(390,844);v.update({player:{x:6.8,z:2.85,y:0}});assert.ok(v.stats().occlusion.truss>0);
  v.update({player:{x:13,z:10.65,y:0}});assert.ok(v.stats().occlusion.column>0);
 }finally{v.dispose();}
});
test('each open stall has a warm pool on all tiers; every wing adds 2–3 rendered goods colours',()=>{
 const additions=new Set(Object.values(GOODS_COLOURS).flat().filter(c=>c.startsWith('#')).map(c=>new THREE.Color(c).getHexString()));
 for(const tier of [0,1,2,3])for(const cell of [...new Set(stallSlots().map(s=>s.cell))]){
  const v=createChosatScene({tier,cell,lots,now});
  try{
   const pools=v.scene.getObjectByName('special-stall-pools');assert.equal(pools.count,50);assert.equal(v.stats().poolStalls,25);assert.equal(pools.material.opacity,.5);assert.equal(pools.material.color.getHexString(),'ffd9a0');assert.equal(pools.material.depthWrite,false);
   const actual=new Set(),c=new THREE.Color();v.scene.traverse(o=>{if(o.instanceColor)for(let i=0;i<o.count;i++){o.getColorAt(i,c);if(additions.has(c.getHexString()))actual.add(c.getHexString());}});
   assert.ok(actual.size>=2&&actual.size<=3,`${cell} T${tier}: only ${actual.size} new goods colours`);
   if(cell.endsWith('A')){const stairs=v.scene.getObjectByName('special-stair-stringers');assert.equal(stairs.count,2);assert.ok(stairs.geometry.parameters.options.bevelEnabled);assert.ok(stairs.geometry.parameters.options.bevelSize>0);assert.ok([...stairs.geometry.attributes.normal.array].every(Number.isFinite));}
   v.setLotStates(new Map(stallSlots().map(s=>[s.slotId,{holder:'me',open:false}])));assert.equal(v.scene.getObjectByName('special-stall-pools'),undefined);
  }finally{v.dispose();}
 }
});
