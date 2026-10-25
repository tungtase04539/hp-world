import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const out=process.env.HPW_NPC4_OUT||'C:/Users/Admin/hp-world-work/phaseD/npc4prod/review';
const port=Number(process.env.HPW_NPC4_PORT||10560);
fs.mkdirSync(out,{recursive:true});
const intercepted=[];
const g=await openGame({port,quality:'lite',extra:'&assetsrc=pages',seed:26010,captureNetwork:true,blockServiceWorkers:true,
  beforeNavigate:pg=>pg.context().route('**/*',route=>{
    const url=route.request().url();
    if(/\/assets(?:_lite)?\/npc4_[^/]+\.glb(?:\?|$)/.test(url)){intercepted.push(url);return route.abort('failed');}
    return route.continue();
  })});
try{
  if(!g.hpReadyMs)throw new Error('Boot failed before fallback could be checked');
  await g.pg.evaluate(()=>{const a=__hp.npc4?.actors.find(a=>a.id==='guide');if(a)__hp.teleport(a.x,a.z,0,.05,2);});
  await g.pg.waitForFunction(()=>window.__hp?.npc4&&!__hp.npc4.isEnabled(),null,{timeout:15000}).catch(()=>{});
  await g.pg.waitForTimeout(3000);
  const state=await g.pg.evaluate(()=>{
    let restored=0,total=0;
    __hp.scene.traverse(o=>{if(/^props_people(?:_|$)/.test(o.name)){total++;if(o.layers.mask!==(1<<31))restored++;}});
    return {tier:__hp.tier,gpu:__hp.gpu,npc:__hp.npc4?.stats(),walkers:__hp.traffic.stats().walkers,restored,total,
      player:{x:__hp.pState.pos.x,z:__hp.pState.pos.z}};
  });
  const ok=!!state.npc&&!state.npc.enabled&&state.npc.modelFailures>0&&state.walkers>0&&state.total>0&&state.restored===state.total;
  const assetRequests=g.networkRequests.filter(url=>url.includes('npc4_')).slice(0,12);
  fs.writeFileSync(path.join(out,'fallback.json'),JSON.stringify({ok,state,errors:g.errors,networkFailures:g.networkFailures,assetRequests,intercepted},null,2));
  console.log(JSON.stringify({ok,state,errors:g.errors,networkFailures:g.networkFailures,assetRequests,intercepted}));
  if(!ok)process.exitCode=1;
}finally{await g.close();}
