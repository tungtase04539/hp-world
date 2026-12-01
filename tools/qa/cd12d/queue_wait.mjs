// Actual walker waiting episodes, sampled after every update. Separate from frozen queue counts.
import {writeGzip} from '../traffic_cd8_stream.mjs';
const all=[];
process.once('beforeExit',async()=>{for(const r of all){const e=[...r.completed,...r.censored];r.meanObservedWait=e.reduce((s,v)=>s+v.duration,0)/Math.max(1,e.length);r.maxObservedWait=Math.max(0,...e.map(v=>v.duration));r.episodes=e.length;}const out=process.env.CD12D_WAITS||process.env.CD12D_ATTR?.replace('-attribution.json.gz','-waits.json.gz');if(out)await writeGzip(out,{definition:'stationary unregistered crossing wait, same location predicate as frozen walk_queue; duration per episode, at-end episodes censored; mean includes observed durations of censored episodes',rows:all});});
export function observeWaits(t){
 const row={center:null,frames:0,seconds:0,completed:[],censored:[],maxQueue:0,waiterSeconds:0,meanObservedWait:0,maxObservedWait:0},open=new Map();all.push(row);
 const update=t.update;
 t.update=function(...args){const result=update.apply(t,args),now=args[1],dt=args[0],present=new Set();row.center??=[args[2].x,args[2].z];row.frames++;row.seconds+=dt;
  for(const a of t.agents){if(a.type!=='walk'||a.kill||a.v>.05||a.crossing||a.mouthCross)continue;
   const ref=a.e*2+a.dir,c=t.junctionControl.walkControls.get(ref)||t.junctionControl.controls.get(ref),e=t.graph.edges[a.e];
   if(!c||Math.abs(a.s-c.stop-2.6)>.25&&e.L-a.s>Math.max(40,(a.rb||0)+1))continue;
   present.add(a);let r=open.get(a);
   if(r&&r.ref!==ref){row.completed.push({...r,end:now,reason:'changed crossing'});open.delete(a);r=null;}
   if(!r){r={id:a.audioId,ref,junction:[c.j.x,c.j.z],start:now,duration:0};open.set(a,r);}r.duration+=dt;row.waiterSeconds+=dt;
  }
  for(const [a,r]of open)if(!present.has(a)){row.completed.push({...r,end:now,reason:a.kill?'removed':'no longer stationary waiting'});open.delete(a);}
  row.maxQueue=Math.max(row.maxQueue,present.size);row.censored=[...open.values()].map(r=>({...r,end:now}));
  return result;
 };
 return t;
}
