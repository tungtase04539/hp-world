import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out='phaseD/fpv/review';
const g=await openGame({port:11121,quality:'lite',extra:'&npc4=0',initialStorage:{'hp3d.resident.v1':JSON.stringify({skipped:true})}});
try{
 assert.ok(g.hpReadyMs);
 const evidence=await g.pg.evaluate(async()=>{
  const T=await import('/lib/three.module.js');
  const {createRoomScene}=await import('/js/interior/scene.js');
  const {makeHumanoid}=await import('/js/character.js');
  const {createHeadAdapter}=await import('/js/fpv_mask.js');
  const rig=makeHumanoid(),patched=new Map(),adapt=createHeadAdapter(T,rig,{value:1},patched),outfits=[];
  for(const id of [1,3,5,0,2]){rig.setOutfit(id);rig.group.traverse(adapt);const masks=[];rig.group.traverse(o=>{if(o.isSkinnedMesh)masks.push({count:o.geometry.attributes.position.count,mask:o.geometry.attributes.fpvHead?.count,head:[...o.geometry.attributes.fpvHead.array].some(x=>x>.35),body:[...o.geometry.attributes.fpvHead.array].some(x=>x===0)});});outfits.push({id,masks});}
  __hp.fpv.setFirst(true);
  const rooms=[];
  for(const kind of ['shop','mall'])for(const cell of kind==='mall'?[0,2]:[0]){
   const room=createRoomScene({kind,type:'THỜI TRANG',label:'QA',variant:0},1);
   try{for(const [x,z] of [[22,2],[20.5,2],[19,4],[.25,7]]){
    room.update({cell,people:[{account_id:'qa',cell,x,z}]});room.render(__hp.renderer,{fpv:__hp.fpv,account:'qa'});
    const eye=room.camera.position.clone(),hit=[];const matrix=new T.Matrix4(),box=new T.Box3(),unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));room.scene.updateMatrixWorld(true);
    room.scene.traverseVisible(o=>{if(!o.isInstancedMesh||o.geometry.type!=='BoxGeometry'||o.parent===room.scene.children.find(x=>x.isGroup))return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);box.copy(unit).applyMatrix4(matrix).expandByScalar(.239);if(box.containsPoint(eye))hit.push(i);}});
    rooms.push({kind,cell,x,z,eye:eye.toArray(),hit});
   }}finally{room.dispose();}
  }
  return {outfits,rooms};
 });
 for(const o of evidence.outfits)for(const m of o.masks){assert.equal(m.count,m.mask);assert.ok(m.head&&m.body);}
 for(const r of evidence.rooms)assert.deepEqual(r.hit,[],JSON.stringify(r));
 assert.deepEqual(g.errors,[]);
 fs.writeFileSync(`${out}/fixes-browser.json`,JSON.stringify({...evidence,tier:g.tier,gpu:g.gpu,errors:g.errors},null,2));
 console.log('FPV outfit and actual room collider regression passed');
}finally{await g.close();}
