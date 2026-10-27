import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRoomScene} from '../../js/interior/scene.js';
import {interiorPlaces,ROOM_BUDGETS} from '../../js/shared/interior.js';
import {HQ_ITEMS} from '../../js/shared/club_headquarters.js';
// Canvas labels/environment are procedural; test lifecycle independent of a GPU context.
const context={fillRect(){},fillText(){},createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};
test('each mall cell renders alone at both floors and resources are disposed',()=>{
 for(const tier of [0,1,2,3]){
  const view=createRoomScene(interiorPlaces().find(p=>p.kind==='mall'),tier);let disposed=0;const seen=new Set();
  for(let cell=0;cell<6;cell++){
   view.update({cell,people:[{x:2,z:7,cell},{x:3,z:7,cell:(cell+1)%6}]});
   let calls=0,triangles=0;view.scene.traverseVisible(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});
   assert.ok(calls<=ROOM_BUDGETS[tier].calls);assert.ok(triangles<=ROOM_BUDGETS[tier].triangles);
   const cells=view.scene.children.filter(o=>o.isGroup&&o.children.some(c=>c.material?.map));assert.equal(cells.filter(c=>c.visible).length,1);assert.equal(cells.find(c=>c.visible).position.y,[2,3,4].includes(cell)?4.6:0);
  }
  view.scene.traverse(o=>{for(const r of [o.geometry,o.material,o.material?.map])if(r&&!seen.has(r)){seen.add(r);r.addEventListener('dispose',()=>disposed++);}});if(view.scene.environment){seen.add(view.scene.environment);view.scene.environment.addEventListener('dispose',()=>disposed++);}
  view.dispose();assert.equal(view.scene.children.length,0);assert.equal(disposed,seen.size);
 }
});
test('HQ levels 1-10 fit the shared room budgets and show all 60 members/guests without NPC substitutes',()=>{
 for(const tier of [0,1,2,3])for(let level=1;level<=10;level++){
  const view=createRoomScene({id:'club:test',kind:'club',label:'Hội',level,badge:{color:'#168b88'},layout:{theme:'#168b88',items:HQ_ITEMS.filter(i=>i.level<=level).map((i,n)=>({item:i.id,x:5+(n%5)*4,z:n<5?4:11,rotation:n%4}))}},tier);
  view.update({people:Array.from({length:60},(_,i)=>({x:2+i%20,z:3+Math.floor(i/20),cell:0}))});
  let calls=0,triangles=0,actors;
  view.scene.traverseVisible(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);if(o.count===180)actors=o;}});
  assert.ok(actors);assert.ok(calls<=ROOM_BUDGETS[tier].calls);assert.ok(triangles<=ROOM_BUDGETS[tier].triangles);view.dispose();view.dispose();assert.equal(view.scene.children.length,0);
 }
});
