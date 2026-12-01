// Isolate whether the diagnostic NPC failure also occurs with upstream catalogs.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
const rows=[];
for(const baseline of [true,false]){
 let game;
 try{
  game=await openGame({port:11099,quality:'lite',beforeNavigate:baseline?async p=>{for(const name of ['main','dialogues','npcs']){const body=execFileSync('git',['show',`c5e423f4:content/dot3q/${name}.json`]);await p.route(`**/content/dot3q/${name}.json`,r=>r.fulfill({contentType:'application/json',body}));}}:null});
  await game.pg.waitForFunction(()=>__hp.npc4?.check,{timeout:60000});await game.pg.waitForTimeout(8000);
  const data=await game.pg.evaluate(()=>{const check=__hp.npc4.check();return {check,actors:check.invalid.map(id=>{const a=__hp.npc4.actors.find(a=>a.id===id);return {id,x:a.x,z:a.z,home:a.home,state:a.state,near:__hp.npc4.actors.filter(b=>a!==b&&Math.hypot(a.x-b.x,a.z-b.z)<2).map(b=>({id:b.id,x:b.x,z:b.z}))};})};});
  rows.push({baseline,revision:baseline?'c5e423f4':'working tree',tier:game.tier,gpu:game.gpu,errors:game.errors,...data});
 }finally{if(game)await game.close();fs.writeFileSync(new URL('../../../tour/TOUR-CONTENT/npc-baseline-probe.json',import.meta.url),JSON.stringify(rows,null,2));}
}
