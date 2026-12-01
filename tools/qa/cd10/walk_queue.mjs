// Read-only sidecar; count actual stationary walkers at each crossing every .1 s.
import {writeGzip} from '../traffic_cd8_stream.mjs';
const all=[];
process.once('beforeExit',async()=>{if(process.env.CD10_WALK_DIAG)await writeGzip(process.env.CD10_WALK_DIAG,all);});
export function observeWalk(t){
 const row={seconds:0,samples:0,totalWaiterSeconds:0,crossings:{}},update=t.update;
 all.push(row);let elapsed=0,last=0;
 t.update=function(...args){const result=update.apply(t,args);elapsed+=args[0];if(elapsed-last<.1-1e-7)return result;
  const dt=elapsed-last;last=elapsed;row.seconds=elapsed;row.samples++;
  const counts=new Map();
  for(const a of t.agents){
   if(a.type!=='walk'||a.v>.05||a.crossing||a.mouthCross)continue;
   const ref=a.e*2+a.dir,c=t.junctionControl.walkControls.get(ref)||t.junctionControl.controls.get(ref),e=t.graph.edges[a.e];
   if(!c||Math.abs(a.s-c.stop-2.6)>.25&&e.L-a.s>Math.max(40,(a.rb||0)+1))continue;
   counts.set(ref,(counts.get(ref)||0)+1);
  }
  for(const value of Object.values(row.crossings))value.atEnd=0;
  for(const [ref,n]of counts){const c=t.junctionControl.walkControls.get(ref)||t.junctionControl.controls.get(ref);
   const r=row.crossings[ref]??=( {junction:[c.j.x,c.j.z],waiterSeconds:0,max:0,atEnd:0});
   r.waiterSeconds+=n*dt;r.max=Math.max(r.max,n);r.atEnd=n;row.totalWaiterSeconds+=n*dt;
  }return result;
 };return t;
}
