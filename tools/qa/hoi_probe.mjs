// Read-only geometry probe: no character pose, time or authority writes.
import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/hoi-qa';
const g=await openGame({port:12140,quality:'lite',extra:'&server=off',blockServiceWorkers:true});
const result=[];
try{
 const source=fs.readFileSync('tools/qa/hoi_navigation.mjs','utf8');
 const body=source.split('const path=await p.evaluate(rough=>{')[1].split('},rough);')[0];
 for(const origin of [{x:-16.444,z:125.685},{x:-22.9,z:134.38}]){
  const goal={x:625,z:171};
  const route=await g.pg.evaluate(async({origin,goal})=>{const {buildRoadGraph}=await import('/js/roadgraph.js'),{route,LIMIT}=await import('/js/map2/core.js');const graph=buildRoadGraph(__hp.world.trafficRoads(),{radius:LIMIT,margin:50,includeFootways:true});return route(graph,origin,goal,'drive');},{origin,goal});
  const rough=[...(route?.points||[]).map(v=>({x:v[0],z:v[1]})),goal];
  const code=body.replace('const origin={x:__hp.pState.pos.x,z:__hp.pState.pos.z};','const origin='+JSON.stringify(origin)+';').replace('let from={x:__hp.pState.pos.x,z:__hp.pState.pos.z};','let from={...origin};').replaceAll('__hp.pState.mounted?2:.65','2');
  try{const path=await g.pg.evaluate(new Function('rough',code),rough);result.push({origin,routePoints:rough.length,pathPoints:path.length});}catch(e){result.push({origin,routePoints:rough.length,error:e.message});}
  const footCode=body.replace('const origin={x:__hp.pState.pos.x,z:__hp.pState.pos.z};','const origin='+JSON.stringify(origin)+';').replace('let from={x:__hp.pState.pos.x,z:__hp.pState.pos.z};','let from={...origin};').replaceAll('__hp.pState.mounted?2:.65','.65');
  try{const path=await g.pg.evaluate(new Function('rough',footCode),rough);result.push({kind:'foot-segmented',origin,pathPoints:path.length});}catch(e){result.push({kind:'foot-segmented',origin,error:e.message});}
 }
}finally{await g.close();fs.writeFileSync(out+'/navigation-probe-controls.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(result.some(v=>v.error))process.exitCode=1;}
