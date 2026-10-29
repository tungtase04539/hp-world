import {edgePoint} from '../../js/roadgraph.js';
import {createMovementConflicts} from '../../js/traffic_movements.js';
import {laneCount,laneCenter} from '../../js/traffic_routes.js';
import {directionAllowed,turnAllowed} from '../../js/traffic_rules.js';

// Identical table-based definition for both source trees; no angle/perpendicular proxy.
export function createBoxConflictObserver(graph,controls,signalPhase) {
  const table=createMovementConflicts(graph,controls),byBox=new Map(),p={},q={};
  for(const [ref,c] of controls){
    if(!c.j.signal)continue;
    if(!byBox.has(c.j))byBox.set(c.j,[]);
    const e=graph.edges[ref>>1],dir=ref&1,node=graph.nodes[dir?e.a:e.b];edgePoint(e,dir,e.L,p);
    for(const next of node.out){
      const en=graph.edges[next>>1],nd=next&1;if((next>>1)===(ref>>1)||!directionAllowed(en,nd))continue;
      edgePoint(en,nd,0,q);const cos=p.tx*q.tx+p.tz*q.tz,turn=p.tx*q.tz-p.tz*q.tx;
      if(cos<-.8)continue;
      for(let li=0;li<laneCount(e,dir);li++){
        if(!turnAllowed(e,dir,li,cos>.7?'through':turn>0?'right':'left'))continue;
        if(laneCount(e,dir)>1&&cos<.7&&(turn>0?li!==laneCount(e,dir)-1:li!==0))continue;
        const lo=Math.min(li,laneCount(en,nd)-1);
        byBox.get(c.j).push({c,m:{approach:ref,next,e:ref>>1,dir,nextE:next>>1,nextDir:nd,entryLane:li,exitLane:lo,
          entryLat:laneCenter(e,dir,li),exitLat:laneCenter(en,nd,lo)}});
      }
    }
  }
  function conflictsWithGreen(a,origin,now) {
    if(!origin)return false;
    const raw=a.movement;
    let m;
    if(raw&&raw.approach!=null)m=raw;
    else if(raw&&raw.next!=null)m={...raw,approach:raw.e*2+raw.dir,next:raw.next*2+raw.nextDir,nextE:raw.next};
    else if(a.next)m={approach:a.e*2+a.dir,next:a.next.e*2+a.next.dir,e:a.e,dir:a.dir,nextE:a.next.e,nextDir:a.next.dir};
    if(!m)return false;
    return (byBox.get(origin.j)||[]).some(({c,m:other})=>signalPhase(c,now).vehicle===2&&!!table.conflict(m,other));
  }
  return {conflictsWithGreen,table,byBox};
}
