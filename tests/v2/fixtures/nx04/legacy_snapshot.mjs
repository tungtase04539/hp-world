// Actual G23 geometry/material/state signatures. Run on detached BASE before production edits.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function signature(view){
  view.scene.updateMatrixWorld(true);const meshes=[],lights=[];
  view.current.group.traverse(o=>{
    if(o.isMesh){const g=o.geometry,m=o.material;
      meshes.push({name:o.name,type:o.type,count:o.count??1,matrix:o.matrix.toArray(),instances:o.instanceMatrix?digest(Array.from(o.instanceMatrix.array)):null,
        attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,{type:a.array.constructor.name,size:a.itemSize,normalized:a.normalized,instance:!!a.isInstancedBufferAttribute,hash:digest(Array.from(a.array))}])),index:g.index?digest(Array.from(g.index.array)):null,
        material:{type:m.type,key:m.customProgramCacheKey(),color:m.color?.toArray(),roughness:m.roughness,metalness:m.metalness,opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite,side:m.side,toneMapped:m.toneMapped,vertexColors:m.vertexColors,
          map:m.map?{w:m.map.image.width,h:m.map.image.height,wrapS:m.map.wrapS,wrapT:m.map.wrapT,colorSpace:m.map.colorSpace,repeat:m.map.repeat.toArray()}:null},instanceColor:o.instanceColor?digest(Array.from(o.instanceColor.array)):null});
    }
    if(o.isLight)lights.push({type:o.type,name:o.name,color:o.color.toArray(),intensity:o.intensity,distance:o.distance,decay:o.decay,position:o.position.toArray()});
  });
  return {digest:digest({meshes,lights}),meshes:meshes.length,lights:lights.length,stats:view.stats()};
}
export async function snapshots(root=path.resolve(new URL('../../../../',import.meta.url).pathname)){
  const load=p=>import(pathToFileURL(path.join(root,p)).href);
  const {createChosatScene}=await load('js/interior/special/chosat.js'),{createNhahatScene}=await load('js/interior/special/nhahat.js');
  const {DATA:M}=await load('js/interior/special/data_chosat.js'),{stallSlots}=await load('js/interior/special/layout.js');
  const {V2_CLOCK_EPOCH_MS:E,GAME_DAY_S:D}=await load('js/shared/v2/clock.js');
  const lots=new Map(stallSlots().map(s=>[s.slotId,{holder:'me',open:true,level:3,name:''}])),out={};
  for(const tier of [0,1,2,3]){
    for(const cell of M.market.cells)for(const hour of [8,23]){
      const v=createChosatScene({tier,cell:cell.id,lots,now:E+D*1000*hour/24});
      try{out[`T${tier}:${cell.id}:${hour}`]=signature(v);}finally{v.dispose();}
    }
    for(const cell of ['nhahat_sanh','nhahat_khan_phong'])for(const showState of ['idle','show']){
      const v=createNhahatScene({tier,cell,showState,now:E});
      try{v.update({dt:2.5});out[`T${tier}:${cell}:${showState}`]=signature(v);}finally{v.dispose();}
    }
  }
  return out;
}
if(process.argv[1]===new URL(import.meta.url).pathname){
  await import('../../../net/register.mjs');
  const out=await snapshots(process.argv[2]);fs.writeFileSync(process.argv[3],JSON.stringify(out,null,2)+'\n');console.log('NX04_BASE_SIGNATURES '+Object.keys(out).length);
}
