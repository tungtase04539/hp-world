import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {clubFronts} from '../../server/src/game/club_fronts.js';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
const fronts=clubFronts(quest3PublicPoints()),out='C:/Users/Admin/hp-world-work/phaseD/club-qa';
const software=process.argv.includes('--software'),tag=software?'-cpu':'';
const g=await openGame({port:9730,quality:'lite',software});
try{
 const report=await g.pg.evaluate(async fronts=>{
  const hp=window.__hp,d=hp.world.rbData;
  const houses=fronts.map(f=>({...f,dead:d.dead[f.building],floors:d.floors[f.building]}));
  const {createClubWorld}=await import('/js/club_world.js'),decor=createClubWorld({scene:hp.scene,surfaceY:hp.gh});
  const state={serverAt:Date.now(),headquarters:fronts,trophies:[],flags:[],clubs:fronts.map((f,i)=>({id:'qa-'+i,name:'Hội phố '+i,badge:{part:'anchor',color:'#168b88'},level:5,headquarters:f.id,lease_until:new Date(Date.now()+86400000).toISOString(),notice:'Ghé ngồi cùng nhé.'}))};
  await decor.apply(state);window.__clubQA=decor;return {houses,tier:hp.tier,gpu:hp.gpu};
 },fronts);
 await g.pg.waitForTimeout(1000);await g.pg.screenshot({path:`${out}/inworld${tag}.jpg`,quality:85});
 fs.writeFileSync(`${out}/inworld${tag}.json`,JSON.stringify({...report,errors:g.errors},null,2));
 assert.ok(report.houses.every(h=>h.dead===0),'Every rented frontage must belong to a rendered existing house');assert.deepEqual(g.errors,[]);
 await g.pg.evaluate(()=>window.__clubQA.dispose());
}finally{await g.close();}
