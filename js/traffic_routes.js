import {edgePoint} from './roadgraph.js';
import {directionAllowed,turnAllowed} from './traffic_rules.js';
import {insideBox} from './traffic_boxes.js';

export const trafficLanes=(e,dir)=>Math.max(1,Math.min(6,(dir?e.traffic?.backward:e.traffic?.forward)||
  (e.oneway?e.traffic?.lanes:dir?Math.floor((e.traffic?.lanes||2)/2):Math.ceil((e.traffic?.lanes||2)/2))||1));

// A route ends at the first real storage edge beyond this compound box.
// Enumerate topology once; admission commits exactly one of these chains.
export function createTrafficRoutes(graph,controls){
  const cache=new Map(),p={},q={};let nextId=1;
  function turn(before,after){
    const e=graph.edges[before>>1],en=graph.edges[after>>1];
    edgePoint(e,before&1,e.L,p);edgePoint(en,after&1,0,q);
    return {cos:p.tx*q.tx+p.tz*q.tz,turn:p.tx*q.tz-p.tz*q.tx};
  }
  function fits(route,lane){
    for(let i=0;i<route.refs.length-1;i++){
      const ref=route.refs[i],e=graph.edges[ref>>1],t=turn(ref,route.refs[i+1]),n=trafficLanes(e,ref&1);
      lane=Math.min(n-1,lane);
      if(t.cos<-.8||!turnAllowed(e,ref&1,lane,t.cos>.7?'through':t.turn>0?'right':'left')||
        n>1&&t.cos<.7&&(t.turn>0?lane!==n-1:lane!==0))return false;
      const next=route.refs[i+1];lane=Math.min(lane,trafficLanes(graph.edges[next>>1],next&1)-1);
    }
    return true;
  }
  function get(approach,first){
    const key=approach*4096+first;if(cache.has(key))return cache.get(key);
    const c=controls.get(approach),out=[];cache.set(key,out);if(!c)return out;
    const byPath=new Map(),firstCount=trafficLanes(graph.edges[first>>1],first&1);
    for(let firstLane=0;firstLane<firstCount;firstLane++){
      const queue=[{refs:[first],lane:firstLane,weight:1,cost:0}],seen=new Set();
      while(queue.length){
        queue.sort((a,b)=>b.cost-a.cost);const item=queue.pop(),refs=item.refs,ref=refs[refs.length-1];
        const key=ref*8+item.lane;if(seen.has(key))continue;seen.add(key);
        const e=graph.edges[ref>>1],far=graph.nodes?.[ref&1?e.a:e.b];
        if(!far||!insideBox(c.j,far.x,far.z,2)){
          const pathKey=refs.join(','),existing=byPath.get(pathKey);
          if(existing)existing.lanes[firstLane]=true;
          else{const route={id:nextId++,approach,refs,weight:item.weight,lanes:Array(firstCount).fill(false)};route.lanes[firstLane]=true;byPath.set(pathKey,route);out.push(route);}
          continue;
        }
        if(refs.length>=8)continue;
        for(const next of far.out){
          if((next>>1)===(approach>>1)||refs.some(r=>(r>>1)===(next>>1))||!directionAllowed(graph.edges[next>>1],next&1))continue;
          const t=turn(ref,next),n=trafficLanes(e,ref&1),lane=item.lane;
          if(t.cos<-.8||!turnAllowed(e,ref&1,lane,t.cos>.7?'through':t.turn>0?'right':'left')||n>1&&t.cos<.7&&(t.turn>0?lane!==n-1:lane!==0))continue;
          const en=graph.edges[next>>1],w=(.15+(1+t.cos)**2)*({p:1.6,s:1.3,t:1,r:.55}[en.c]||.55);
          queue.push({refs:[...refs,next],lane:Math.min(lane,trafficLanes(en,next&1)-1),weight:item.weight*w,cost:item.cost+e.L+(1-t.cos)*4});
        }
      }
    }
    return out;
  }
  for(const [approach] of controls){
    const e=graph.edges[approach>>1],n=graph.nodes?.[approach&1?e.a:e.b];
    for(const first of n?.out||[])if((first>>1)!==(approach>>1)&&directionAllowed(graph.edges[first>>1],first&1))get(approach,first);
  }
  return {get,turn,cache};
}
