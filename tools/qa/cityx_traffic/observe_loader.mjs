// Identical QA instrumentation for both snapshots. No runtime file is edited.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export async function load(url,context,next){
  const result=await next(url,context);
  if(url.endsWith('/js/traffic.js')||url.includes('/traffic-cpu-')&&url.endsWith('/traffic.mjs')){
    let source=String(result.source);
    const seed=Number(process.env.E5_SEED||1);
    const pattern=/let _seed = 0x5eed1234;/;
    if(!pattern.test(source))throw Error('E5 QA missing original seed declaration');
    source=source.replace(pattern,`let _seed = ${seed>>>0};`);
    if(url.endsWith('/js/traffic.js')){
      const marker='    setWalkDensity(value) {';
      if(source.split(marker).length!==2)throw Error('E5 QA observer insertion point');
      source=source.replace(marker,`    __e5Observe: () => ({seed:_seed,frameNo,logicMs,lastHash,lastFill,bubAt,bubX,bubZ,bubEdges,want,nextAgentId,hmap,wmap,agents,junctionControl,levelStats,parkStats,walkCap,walkDensity,enabled,recovered,honk}),\n${marker}`);
      if(process.env.E5_TRACE_STEPS==='1'){
        const step='const st = Math.min(a.acc, 0.2); a.acc = 0;';
        if(source.split(step).length!==2)throw Error('E5 QA integrated-step insertion point');
        source=source.replace(step,step+' globalThis.__e5StepTrace?.push({id:a.audioId,dt:st,frame:frameNo});');
      }
    }
    return {...result,source};
  }
  if(url.endsWith('/js/traffic_control.js')){
    const marker='  return { controls, walkControls, limit,';
    const source=String(result.source);
    if(source.split(marker).length!==2)throw Error('E5 QA control insertion point');
    return {...result,source:source.replace(marker,`  return { __e5Observe:()=>({roadVehicles,laneTails,laneFronts,occupancy,pending,starts,reserved,pendingByLane,internalRefs,breakerAt,prepared,routeCache}), controls, walkControls, limit,`)};
  }
  return result;
}
