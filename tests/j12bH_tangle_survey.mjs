// Natural wind, deterministic clocks, real obstacle data and captured runtime trunks.
// Explicit CLI (not part of the fast test runner). No geometry or weather overrides.
import fs from 'node:fs';import {pathToFileURL} from 'node:url';
import {createSurvey} from '../tools/gen_kite_spots.mjs';
import {groundHeightNoDeck} from '../js/terrain.js';
import {kiteWind} from '../js/shared/kite.js';
import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from '../js/hobby/kite_sim.js';
const evidence='/work/evidence/j12bH';
export async function surveyFlights({root=process.cwd(),trees,spots,seeds=[1793481600000,1793481700000,1793481800000],hours=[10,21],radii=[3.5],exact=false,kits=null,production=false}={}){
 const {kiteObstacles,kiteObstacleAt}=await import(pathToFileURL(root+'/js/hobby/kite_obst.js'));
 const survey=await createSurvey(),rows=[];
 let treeModule=null;if(production&&fs.existsSync(root+'/js/hobby/kite_trees.js'))treeModule=await import(pathToFileURL(root+'/js/hobby/kite_trees.js'));
 const body=fs.readFileSync(root+'/js/hobby/kite_world.js','utf8').match(/\/\/ @frame\r?\n  (function obstacle[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
 for(const spot of spots)for(const hour of hours)for(const seed of seeds)for(const radius of radii){
  const state=createKiteState(),wind={ms:0,dx:0,dz:0},groundAtHand=groundHeightNoDeck(spot.x,spot.z),hand={x:spot.x,y:groundAtHand+1.55,z:spot.z},table=kiteObstacles(spot.id),events=[];
  const collider=treeModule?.createKiteTreeObstacles({recs:trees,kits},spot),trunkNear=(x,z,r)=>trees.some(t=>(x-t.x)**2+(z-t.z)**2<r*r);
  const collide=new Function('kiteObstacleAt','table','footprints','trunkNear','trees','session',body+';return obstacle;')(kiteObstacleAt,table,{topAt:()=>-1},trunkNear,collider,{state});
  let tangles=0,landed=0,launches=1,next=0;launchKite(state);
  for(let frame=0;frame<180*60;frame++){
   const age=frame/60;
   if(state.mode==='tangled'||state.mode==='landed'){if(age<next)continue;launchKite(state);launches++;}
   kiteWind(seed+age*1000,{wind:.1},hour,0,wind);stepKite(state,1/60,wind.ms,0,state.L<30?1:0);kitePosition(state,wind,hand);
   const ground=groundHeightNoDeck(state.x,state.z),cell=kiteObstacleAt(table,spot,state.x,state.z),point=survey.obstacleTop(state.x,state.z),near=trees.filter(t=>Math.hypot(state.x-t.x,state.z-t.z)<radius);
   const h=exact?point:cell,top=production?collide(spot,state.x,state.z,ground):Math.max(h?ground+h:-Infinity,near.length?ground+9:-Infinity);
   resolveKite(state,1/60,ground,top);
   if(state.mode==='tangled'||state.mode==='landed'){
    if(state.mode==='tangled')tangles++;else landed++;
    events.push({seconds:age,mode:state.mode,position:[state.x,state.y,state.z],altitude:state.altitude,line:state.L,wind:{...wind},cell,point,trees:near.map(t=>[t.x,t.z])});next=age+5;
   }
  }
  rows.push({spot:spot.id,x:spot.x,z:spot.z,hour,seed,radius,exact,tangles,landed,launches,events});
 }
 return rows;
}
if(process.argv[1]===new URL(import.meta.url).pathname){
 const label=process.argv[2]||'before',snapshot=JSON.parse(fs.readFileSync(evidence+'/runtime-trees.json'));
 const {KITE_SPOTS}=await import('../js/shared/kite_spots.js'),spots=KITE_SPOTS.filter(s=>s.kind==='square');
 const rows=await surveyFlights({root:label==='before'?'/work/j12bh-base':process.cwd(),trees:snapshot.trees,spots,radii:label==='diagnose'?[3.5,2.5,1.5,0]:[3.5],exact:label==='exact',kits:snapshot.kits,production:label==='before'||label==='after'});
 fs.writeFileSync(evidence+'/tangles-'+label+'.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows.map(({events,...r})=>({...r,causes:events.reduce((o,e)=>{o[e.trees.length?'tree':e.cell!==e.point?'cell':'point']++;return o;},{tree:0,cell:0,point:0})}))));
}
