// NQCOLLIDE6: keyboard input only after each route's initial placement.
import path from 'node:path';
import {stairEdgeRoutes} from './collision_stairs.mjs';
import {keyboardRoute} from './collision_tour.mjs';

export async function captureStairs(page,{ctx,out,save=()=>{}}) {
  const result={routes:[],probes:[],pass:false};
  await page.evaluate(()=>{
    const h=window.__hp,c=h.world.landmarkCollision;window.__nqStairRescues=0;
    if(c){const rescue=c.rescue;c.rescue=(...a)=>{const yes=rescue(...a);if(yes)window.__nqStairRescues++;return yes;};}
  });
  for(const route of stairEdgeRoutes(ctx).filter(q=>q.stair==='S8'||q.stair==='S9')){
    // The ordinary .18 m waypoint tolerance cuts across the .24 m flight gap.
    // Match the Node edge route's .04 m tolerance without adding path margin.
    const before=await page.evaluate(()=>window.__nqStairRescues),row=await keyboardRoute(page,route,{timeoutMs:45000,tolerance:.04});
    row.rescues=(await page.evaluate(()=>window.__nqStairRescues))-before;
    row.pass=row.pass&&row.rescues===0;
    result.routes.push(row);await page.screenshot({path:path.join(out,route.id+'.png'),timeout:30000});save(result);
  }
  for(const start of [{x:-207.37,y:4.065,z:311.33},{x:-207.09,y:3.899583333333333,z:310.66}]){
    const row=await page.evaluate(start=>{
      const h=window.__hp,c=h.world.landmarkCollision,attempts=[];
      for(let i=0;i<8;i++){const x=start.x+Math.cos(i*Math.PI/4)*.05,z=start.z+Math.sin(i*Math.PI/4)*.05,y=Math.max(2,h.world.decks.yAt(x,z,start.y));
        attempts.push({direction:i,canStep:c?c.canStep(start,x,z,y):true,hits:c?.hits({x,z,y:start.y},.45).map(v=>v.id)??[]});}
      return {start,attempts};
    },start);
    result.probes.push(row);
  }
  result.pass=result.routes.length===12&&result.routes.every(q=>q.pass);
  save(result);return result;
}
