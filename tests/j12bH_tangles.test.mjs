import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {kiteWind} from '../js/shared/kite.js';import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from '../js/hobby/kite_sim.js';import {kiteObstacles,kiteObstacleAt} from '../js/hobby/kite_obst.js';import {KITE_SPOTS} from '../js/shared/kite_spots.js';import {groundHeightNoDeck} from '../js/terrain.js';
const source=fs.readFileSync(new URL('../js/hobby/kite_world.js',import.meta.url),'utf8'),body=source.match(/\/\/ @frame\r?\n  (function obstacle[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
const factory=fs.existsSync(new URL('../js/hobby/kite_trees.js',import.meta.url))?(await import('../js/hobby/kite_trees.js')).createKiteTreeObstacles:null;
function collider(system,spot,state,roof=-1){
 const trees=factory?.(system,spot),table=kiteObstacles(spot.id),trunkNear=(x,z,r)=>system.recs.some(t=>(x-t.x)**2+(z-t.z)**2<r*r);
 return new Function('kiteObstacleAt','table','footprints','trunkNear','trees','session',body+';return obstacle;')(kiteObstacleAt,table,{topAt:()=>roof},trunkNear,trees,{state});
}
test('H8: a sapling is not a 9 m wall; actual canopy and trunk still tangle, and roofs remain authoritative',()=>{
 const system={recs:[{x:0,y:2,z:0,kit:0,sy:1,sxz:1},{x:20,y:2,z:0,kit:1,sy:1,sxz:1}],kits:[{base:3,top:5,rad:1.2,def:{r0:.07}},{base:5,top:14,rad:5,def:{r0:.25}}]},spot={id:'none',x:0,z:0},s=createKiteState(),hit=collider(system,spot,s);
 for(const [x,y,z,expected] of [[0,11,0,false],[3,6,0,false],[0,6,0,true],[.2,3,0,true],[22,11,0,true],[23,3,0,false]]){
  launchKite(s);Object.assign(s,{x,y,z});resolveKite(s,1/60,2,hit(spot,x,z,2));assert.equal(s.mode==='tangled',expected,JSON.stringify({x,y,z,expected}));
 }
 launchKite(s);Object.assign(s,{x:50,y:10,z:0});resolveKite(s,1/60,2,collider(system,spot,s,12)(spot,50,0,2));assert.equal(s.mode,'tangled','runtime roof still wins');
});
test('H8: every opera spot has at most one tangle in 3 minutes for three natural-wind seeds',t=>{
 const system=JSON.parse(fs.readFileSync(new URL('./fixtures/j12bH_square_trees.json',import.meta.url),'utf8')),rows=[];
 for(const spot of KITE_SPOTS.filter(s=>s.kind==='square'))for(const seed of [1793481600000,1793481700000,1793481800000]){
  const s=createKiteState(),w={},hand={x:spot.x,y:groundHeightNoDeck(spot.x,spot.z)+1.55,z:spot.z},hit=collider(system,spot,s);let tangles=0,next=0;launchKite(s);
  for(let i=0;i<180*60;i++){
   if(s.mode==='tangled'||s.mode==='landed'){if(i/60<next)continue;launchKite(s);}
   kiteWind(seed+i*1000/60,{wind:.1},10,0,w);stepKite(s,1/60,w.ms,0,s.L<30?1:0);kitePosition(s,w,hand);const g=groundHeightNoDeck(s.x,s.z);resolveKite(s,1/60,g,hit(spot,s.x,s.z,g));
   if(s.mode==='tangled'||s.mode==='landed'){if(s.mode==='tangled')tangles++;next=i/60+5;}
  }
  rows.push({spot:spot.id,seed,tangles});
 }
 t.diagnostic(JSON.stringify(rows));assert.ok(rows.every(r=>r.tangles<=1),JSON.stringify(rows));
});
