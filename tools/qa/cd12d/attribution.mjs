// Read-only, one sample after every prepare, plus exact ownersTowards call refusals.
import {makeGeometry,walkerSegment,armSegment,remainingTime,areas,requestedCrossing} from './geometry.mjs';
import {observeWaits} from './queue_wait.mjs';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const all=[];
process.once('beforeExit',async()=>{if(process.env.CD12D_ATTR)await writeGzip(process.env.CD12D_ATTR,{method:'Every prepare; previous limit decision, current remaining swept path, full crossing segment, .3 m width margin. Missed counts are admitted/passing vehicle ticks with no ped hold and earliest arrival <= remaining walking time + 1 s; 12 m/s optimistic front speed. Approach misses are counted separately from intermediate chain links. Unknown off-chain excluded. Walker refusal counts deduplicated per walker per prepare tick; actual pending mouth/zebra geometry reconstructed independently of the stored arm.',areas:areas(),rows:all});});
export function observePedestrians(t){
 observeWaits(t);
 const jc=t.junctionControl,G=t.graph,geo=makeGeometry(G,jc),row={center:null,ticks:0,boxes:{},lock:{max:0},unknown:0};all.push(row);
 let tick=0;const seen=new WeakMap(),boxes=new Map();
 const box=j=>{if(!boxes.has(j)){const v={center:[j.x,j.z],members:(j.members||[j]).length,falseVehicle:0,pedTicks:0,missedFinal:0,missedIntermediate:0,missedApproach:0,falseWalker:0,walkerRefused:0,rearPassed:0,differentArm:0,unknown:0,examples:[]};boxes.set(j,v);row.boxes[`${j.x},${j.z}`]=v;}return boxes.get(j);};
 const example=(b,v)=>{if(b.examples.length<12)b.examples.push(v);};
 // The observed-only wrapper passes walker identity at the two original call sites.
 // The returned runtime decision and production Map values stay unchanged.
 const oldTowards=jc.ownersTowards;
 jc.ownersTowards=function(c,arm,currentWalker){const answer=oldTowards.call(jc,c,arm);if(!answer)return answer;
  if(!currentWalker||seen.get(currentWalker)===tick)return answer;seen.set(currentWalker,tick);
  const b=box(c.j);b.walkerRefused++;let actual=false,unknown=false,past=false,different=false;
  for(const a of jc.state.get(c.j).owners){const m=jc.state.get(c.j).movements.get(a);if(!m)continue;
   const segment=requestedCrossing(currentWalker,c,arm,G,jc),hit=geo.hits(a,m,segment);if(hit.unknown){unknown=true;continue;}if(hit.hits.length){actual=true;break;}
   const pos=geo.position(a,m),fake={...a,s:a.s-10000};
   const ever=geo.hits(fake,m,segment).hits.length>0;
   if(ever&&pos!=null)past=true;else different=true;
  }
  if(!actual&&!unknown){b.falseWalker++;if(past)b.rearPassed++;if(different)b.differentArm++;example(b,{kind:'falseWalker',arm:armSegment(arm),past,different});}else if(unknown)b.unknown++;
  return answer;
 };
 const prepare=jc.prepare;
 jc.prepare=function(...args){const result=prepare.apply(jc,args);tick++;row.ticks++;
  for(const [j,s]of jc.state){if(!s.pedestrians.size)continue;const b=box(j);
   const vehicles=new Set(s.owners);for(const a of t.agents){if(a.type==='walk'||a.kill)continue;const c=jc.controls.get(a.e*2+a.dir);if(c?.j===j)vehicles.add(a);}
   for(const a of vehicles){const c=jc.controls.get(a.e*2+a.dir),m=s.movements.get(a)||a.controlMovement;
    if(!m||!(m.profile?.length))continue;let meets=false,unknown=false,final=false,intermediate=false,approach=false;
    for(const [w,arm]of s.pedestrians){const hit=geo.hits(a,m,walkerSegment(w,arm,G));unknown||=hit.unknown;
     if(hit.hits.length)meets=true;
     const time=remainingTime(w,G)+1;
     for(const h of hit.hits)if(h.distance/12<=time){if(h.link===(m.chain?.length??1)-1)final=true;else if(h.link>=0)intermediate=true;else approach=true;}
    }
    if(a.holdReason==='ped'){b.pedTicks++;if(!meets&&!unknown){b.falseVehicle++;example(b,{kind:'falseVehicle',id:a.audioId,ref:a.e*2+a.dir,s:a.s});}}
    if((s.owners.has(a)||a.controlPassed===c)&&a.holdReason!=='ped'){if(final)b.missedFinal++;if(intermediate)b.missedIntermediate++;if(approach)b.missedApproach++;}
    if(unknown){b.unknown++;row.unknown++;}
   }
  }return result;
 };
 const update=t.update;
 t.update=function(...args){row.center??=[args[2].x,args[2].z];const r=update.apply(t,args);
  for(const a of t.agents)if(a.type!=='walk'&&(a.stationary||0)>row.lock.max){const c=jc.controls.get(a.e*2+a.dir),j=a.movement?.active?a.movement.junction:c?.j;row.lock={max:a.stationary,id:a.audioId,x:a.x,z:a.z,box:j?[j.x,j.z]:null,holdReason:a.holdReason};}return r;
 };return t;
}
