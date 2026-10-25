import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out=process.env.HPW_NPC4_OUT;
const game=await openGame({port:Number(process.env.HPW_NPC4_PORT||10560),quality:'lite',extra:'&assetsrc=pages'});
try{
 assert.ok(game.hpReadyMs);
 const result=await game.pg.evaluate(async()=>{
  const {createRoomScene}=await import('./js/interior/scene.js');
  const renderer=__hp.renderer,rows=[];
  for(let visit=0;visit<3;visit++){
   const room=createRoomScene({kind:'mall',label:'Mall'},1);
   for(let cell=0;cell<6;cell++)room.update({cell});
   const deadline=performance.now()+30000;let models=0;
   do{await new Promise(r=>setTimeout(r,100));models=0;room.scene.traverse(o=>{if(o.isSkinnedMesh)models++;});
   }while(models<36&&performance.now()<deadline);
   if(models<36)throw new Error('resident GLBs failed to load: '+models);
   const before=renderer.info.memory.textures;
   for(let cell=0;cell<6;cell++){room.update({cell});room.render(renderer);}
   const skeletons=new Set();room.scene.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});
   const allocated=[...skeletons].filter(s=>s.boneTexture).length;
   room.dispose();room.dispose();await Promise.resolve();
   rows.push({visit,before,after:renderer.info.memory.textures,allocated,remaining:[...skeletons].filter(s=>s.boneTexture).length});
  }
  return {tier:__hp.tier,gpu:__hp.gpu,rows};
 });
 fs.writeFileSync(out+'/skeleton_memory.json',JSON.stringify(result,null,2));
 for(const row of result.rows){assert.ok(row.allocated>=18);assert.equal(row.remaining,0);assert.ok(row.after<=row.before,JSON.stringify(row));}
 assert.deepEqual(game.errors,[]);console.log(JSON.stringify(result));
}finally{await game.close();}

