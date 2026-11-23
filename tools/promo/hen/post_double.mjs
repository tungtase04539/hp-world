import {castLoader} from '/js/cast/skin.js';
import {loadPlayer} from './meshy.mjs';
import {dressDouble} from './standin.mjs';
import {soleSet} from './cast.mjs';

// For blocking reviews when the approved Hến rig is unavailable.
export async function loadStageDouble(renderer){
  const actor=await loadPlayer('hen-double',{name:'Hến',height:1.68},{url:'/assets/N1_Nam.glb',animation:'Idle'},castLoader(renderer));
  const sample=actor.sample;
  actor.dress=dressDouble(actor);actor.soles=soleSet(actor);actor.isDouble=true;
  let duration;
  actor.start=clip=>{duration=actor.select(clip==='walk'?'Walk':'Idle');};
  actor.sample=(clip,time,options)=>{
    sample((options.clipTime??time)%duration);
    actor.blocking.steadyBody(options.bodyBearing);
  };
  return actor;
}
