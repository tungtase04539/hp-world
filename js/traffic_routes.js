import { edgePoint } from './roadgraph.js';
import { directionAllowed, turnAllowed } from './traffic_rules.js';
import { insideBox } from './traffic_boxes.js';

export const laneCount=(e,dir)=>Math.max(1,Math.min(6,(dir?e.traffic?.backward:e.traffic?.forward)||
  (e.oneway?e.traffic?.lanes:(dir?Math.floor((e.traffic?.lanes||2)/2):Math.ceil((e.traffic?.lanes||2)/2)))||1));
export const laneCenter=(e,dir,lane)=>(e.oneway?-e.hw:0)+(lane+.5)*(e.oneway?2*e.hw:e.hw)/laneCount(e,dir);

// A route is immutable and shared by admission, storage and conflict geometry.
// Commit all short/internal continuations before the first line, never after entry.
export function createBoxRoutes(graph,controls) {
  const cache=new Map(),p={},q={};
  function route(approach,next,lane=0) {
    const key=`${approach}/${next}/${lane}`;
    if(cache.has(key))return cache.get(key);
    const c=controls.get(approach),steps=[],seen=new Set([approach>>1]);
    const incoming=graph.edges[approach>>1],node=incoming&&graph.nodes?.[approach&1?incoming.a:incoming.b];
    const connected=!node||node.out.includes(next);
    let ref=next,ln=lane,complete=false;
    for(let depth=0;depth<16;depth++) {
      const e=graph.edges[ref>>1],dir=ref&1;if(!e)break;
      ln=Math.min(ln,laneCount(e,dir)-1);
      steps.push({ref,e:ref>>1,dir,lane:ln});seen.add(ref>>1);
      const far=graph.nodes?.[dir?e.a:e.b];
      if(!connected||!far||(!c||!insideBox(c.j,far.x,far.z,2))&&e.L>=16){complete=true;break;}
      edgePoint(e,dir,e.L,p);let best=-1,score=-Infinity;
      for(const r of far.out) {
        const ne=graph.edges[r>>1],nd=r&1;
        if(seen.has(r>>1)||!directionAllowed(ne,nd))continue;
        edgePoint(ne,nd,0,q);const cos=p.tx*q.tx+p.tz*q.tz,turn=p.tx*q.tz-p.tz*q.tx;
        if(cos<-.8||!turnAllowed(e,dir,ln,cos>.7?'through':turn>0?'right':'left'))continue;
        if(laneCount(e,dir)>1&&cos<.7&&(turn>0?ln!==laneCount(e,dir)-1:ln!==0))continue;
        const value=cos*10+Math.min(ne.L,100)*.001;
        if(value>score){score=value;best=r;}
      }
      if(best<0)break;ref=best;
    }
    const value={steps,complete,key};cache.set(key,value);return value;
  }
  return {route,cache};
}
