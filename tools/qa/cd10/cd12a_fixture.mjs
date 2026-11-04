// Minimal closure around the actual production crossing functions, not a policy copy.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setup} from '../../../tests/net/traffic_cd10_graph_fixture.mjs';
import {edgePoint,edgeY} from '../../../js/roadgraph.js';
import {lanePoint} from '../../../js/traffic_path.js';
import {signalState,trafficNow,setTrafficClock} from '../../../js/traffic_rules.js';

export function crossingFixture(target,osm,heading){
  const {net,graph,jc}=setup(),{edges,nodes}=graph;
  const found=[...jc.walkControls].filter(([ref,c])=>{
    if(Math.hypot(c.j.x-target[0],c.j.z-target[1])>=1)return false;
    const e=edges[ref>>1],p={};edgePoint(e,ref&1,e.L,p);
    return e.osmId===osm&&p.tx*heading[0]+p.tz*heading[1]>.9;
  });
  assert.equal(found.length,1,'unique approach by junction geometry, OSM way and heading');
  const [ref,c]=found[0],e=edges[ref>>1],node=nodes[ref&1?e.a:e.b],p={};edgePoint(e,ref&1,e.L,p);
  const routes=node.out.filter(r=>(r>>1)!==(ref>>1)).map(r=>{
    const q={};edgePoint(edges[r>>1],r&1,0,q);
    return {e:r>>1,dir:r&1,cos:p.tx*q.tx+p.tz*q.tz,turn:p.tx*q.tz-p.tz*q.tx,side:0};
  });
  const a={type:'walk',audioId:1,e:ref>>1,dir:ref&1,s:c.stop+2.6,side:1,latCur:7.45,lat01:.7,
    walkV:1.1,v:1.1,rb:10,prev:null,next:routes.find(n=>n.cos>.7)||routes[0],crossing:null,mouthCross:null,crossDone:false,roundWaitAt:null};
  const source=fs.readFileSync(new URL('../../../js/traffic.js',import.meta.url),'utf8');
  const start=source.indexOf('  function courtWait('),end=source.indexOf('  function recoverStopped(',start);
  assert.ok(start>0&&end>start);
  const body=source.slice(start,end);
  const step=new Function('edges','nodes','junctionControl','edgePoint','edgeY','offsetPoint','signalState','trafficNow','world','fp','agents',
    `const _p={},_q={};\n${body}\nreturn stepCrossing;`)(edges,nodes,jc,edgePoint,edgeY,lanePoint,signalState,trafficNow,{roadNet:net},null,[a]);
  function position(){const point={};lanePoint(edges[a.e],a.dir,a.s,a.latCur,point);a.x=point.x;a.z=point.z;a.h=Math.atan2(point.tx,point.tz);}
  position();let now=0;
  setTrafficClock(()=>now*1000);
  return {a,c,e,graph,jc,routes,position,
    tick(seconds,dt=.05){now=seconds;return step(a,dt);},
    dispose(){setTrafficClock(()=>Date.now());}};
}
