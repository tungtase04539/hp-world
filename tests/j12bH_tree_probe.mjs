// Snapshot actual runtime tree records once; the deterministic wind survey runs in Node.
import fs from 'node:fs';import {browserFixture,bootGame} from './helpers/j12bH_browser.mjs';
const dest='/work/evidence/j12bH';const f=await browserFixture();
try{
 await bootGame(f);
 const data=await f.page.evaluate(async()=>{
  const {treeSystem}=await import('/js/trees.js'),{KITE_SPOTS}=await import('/js/shared/kite_spots.js');
  const system=treeSystem();const trees=system.recs.filter(r=>Math.hypot(r.x+6,r.z-91)<150||Math.hypot(r.x-510,r.z+186)<150).map(r=>({...r}));
  return {tier:__hp.tier,gpu:__hp.gpu,trees,kits:system.kits.map(k=>k?{top:k.top,base:k.base,rad:k.rad,radMax:k.radMax,def:{r0:k.def.r0}}:null),spots:KITE_SPOTS.filter(s=>s.kind==='square'||s.area==='Vườn hoa Nguyễn Du')};
 });
 fs.writeFileSync(dest+'/runtime-trees.json',JSON.stringify(data,null,2));
 fs.mkdirSync('tests/fixtures',{recursive:true});fs.writeFileSync('tests/fixtures/j12bH_square_trees.json',JSON.stringify({source:'runtime treeSystem, input 095e332 (int/J12bG snapshot), TIER 1; captured by tests/j12bH_tree_probe.mjs',recs:data.trees.filter(r=>Math.hypot(r.x+6,r.z-91)<=90).map(r=>Object.fromEntries(['x','y','z','kit','sy','sxz','yaw','lift','cs','ox','oz','tiltX','tiltZ'].map(k=>[k,r[k]||0]))),kits:data.kits},null,1));
 await f.page.screenshot({path:dest+'/survey-world.jpg',type:'jpeg',quality:80});
 fs.writeFileSync(dest+'/tree-browser.json',JSON.stringify({trees:data.trees.length,errors:f.errors},null,2));console.log(JSON.stringify({trees:data.trees.length,errors:f.errors}));
}finally{await f.close();}
