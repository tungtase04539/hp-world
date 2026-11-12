/** Three-line integration. Default path adds API handles only; the frame hook has one branch.
 * QA permission is checked again at invocation, not just at URL parsing.
 */
import { qaAllowed } from '../qagate.js';
import { GRAPHICS, IS_MOBILE } from '../device.js';
import * as budget from './budget.js';
import { createStats } from './stats.js';
import { createBench, parseBench, resolveProfile } from './bench.js';
import { createHud } from './perf_hud.js';
import { groundHeight } from '../terrain.js';
let current=null;
export function gfxPerfFrameBegin(ts){if(current?.active)current.frameBegin(ts);}
export function installGfxPerf({renderer,scene,hooks,hp}) {
  hp.gfx ||= {};
  const stats=createStats({renderer,scene,hooks});
  const profileInfo=()=>resolveProfile(hp,new URLSearchParams(globalThis.location?.search||'').get('qaProfile'));
  let storage;try{storage=globalThis.localStorage;}catch{}
  const bench=createBench({hp,stats,hooks,graphics:GRAPHICS,storage,profileInfo,groundHeight});
  const start=stats.start,stop=stats.stop;
  stats.start=function(opts){if(!qaAllowed())return false;bench.startTracking();return start({...opts,cap:opts?.cap??(()=>GRAPHICS.battery||GRAPHICS.fps==='30'||(GRAPHICS.fps==='auto'&&IS_MOBILE)?30:60)});};
  stats.stop=function(){stop();if(!bench.running)bench.stopTracking();};
  hp.gfx.stats=stats;hp.gfx.budget=budget;hp.gfx.bench=bench;hp.gfx.hud=createHud({hp,stats,profileInfo});current=stats;
  if(!qaAllowed())return;
  const params=new URLSearchParams(globalThis.location?.search||'');
  if(params.get('perf')==='1')hp.gfx.hud.show();
  if(params.has('bench')){
    // Reading stale heartbeat is part of run() even if the new run is not a soak.
    let options;try{options=parseBench(params);}catch(error){console.warn('[gfx bench]',error.message);return;}if(!options)return;bench.startTracking();
    window.addEventListener('hp3d:world-started',()=>setTimeout(()=>bench.run(options),3000),{once:true});
  }
}
