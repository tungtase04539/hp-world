import fs from 'node:fs';
import assert from 'node:assert/strict';
import {applyA,baselineA,valuesA} from '../../server/src/game/talent/effects-a.js';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/tal-a-evidence';
const rows=[];
let active;
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,async()=>{if(active) await active.close();process.exit(1);});
for(const quality of ['lite','full']) {
 let g;
 try {
  g=await openGame({port:10420,quality,seed:26});
  active=g;
  if(!g.hpReadyMs) throw new Error('game_not_ready');
  const result=await g.pg.evaluate(async()=>{
   const {applyA,baselineA,valuesA}=await import('/js/shared/talent/branches-a.js');
   const input={nodes:['craft.t2','craft.t4'],context:{catalogVersion:'talent-1',activity:'cooking'},base:baselineA};
   return {tier:window.__hp.tier,gpu:window.__hp.gpu,prediction:applyA(input),values:valuesA(applyA(input),baselineA),fixtureOnly:true};
  });
  assert.deepEqual(result.prediction,applyA({nodes:['craft.t2','craft.t4'],context:{catalogVersion:'talent-1',activity:'cooking'},base:baselineA}));
  assert.deepEqual(result.values,valuesA(result.prediction,baselineA));
  await g.pg.screenshot({path:`${out}/${quality}.png`});
  rows.push({quality,...result,errors:g.errors});
 } finally {if(g) await g.close();active=null;}
}
fs.writeFileSync(`${out}/gameplay.json`,JSON.stringify(rows,null,2));
console.log(JSON.stringify(rows,null,2));
if(rows.some(r=>r.errors.length))process.exitCode=1;
