// Real BASE refusals, enumerated slow outer walkers; no duplicated admission rule.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {setup} from '../../../tests/net/traffic_cd10_graph_fixture.mjs';
import {edgePoint} from '../../../js/roadgraph.js';
import {signalState,setTrafficClock,trafficNow} from '../../../js/traffic_rules.js';
import {SIDEWALK_W} from '../../../js/xsection.js';
const {graph,jc}=setup(),source=fs.readFileSync('/work/base-wt/js/traffic.js','utf8');
let code=source.slice(source.indexOf('  function courtWait('),source.indexOf('  function recoverStopped('));
code=code.replace('if(!clear)return courtWait(a,c,true);','if(!clear){note(a,c,true,2*margin/a.walkV+1,phase,arm.ph??c.phase);return courtWait(a,c,true);}')
 .replace('if(!clear)return courtWait(a,c,false);','if(!clear){note(a,c,false,duration+1,phase,c.phase);return courtWait(a,c,false);}');
const records=[],note=(a,c,mouth,need,phase,ph)=>{
 if(!c.j.signal)return;const C=phase.plan.C||60,w=phase.plan.walk?.[ph??0],W=w?((w[1]-w[0])%C+C)%C:0;if(need<=W)return;
 const end={};offsetPoint(graph.edges[a.e],a.dir^1,Math.max(graph.edges[a.e].L-a.s,Math.min(graph.edges[a.e].L-a.s+40,graph.edges[a.e].L-8)),-a.latCur,end);
 records.push({position:[a.x,a.z],exitEnd:[end.x,end.z],junction:[c.j.x,c.j.z],C,W,mouth,need,e:a.e,dir:a.dir,side:a.side,osmId:graph.edges[a.e].osmId,fallback:phase.plan!==c.plan});
};
const offsetPoint=(e,dir,s,lat,p)=>{edgePoint(e,dir,s,p);p.x-=p.tz*lat;p.z+=p.tx*lat;};
const step=new Function('junctionControl','edges','nodes','edgePoint','signalState','trafficNow','offsetPoint','SIDEWALK_W','note',
 'const _p={},_q={},world={},agents=[],fp=null; const outerSide=(dir,e)=>(dir===0?1:-1)*-e.partner;\n'+source.slice(source.indexOf('  function latFor('),source.indexOf('  const dirOK ='))+code+'\nreturn stepCrossing;')(jc,graph.edges,graph.nodes,edgePoint,signalState,trafficNow,offsetPoint,SIDEWALK_W,note);
setTrafficClock(()=>0);
for(const [ref,c] of jc.walkControls){if(!c.j.signal)continue;const e=graph.edges[ref>>1],dir=ref&1,node=graph.nodes[dir?e.a:e.b],p={};edgePoint(e,dir,e.L,p);
 const straight=node.out.find(nr=>{if((nr>>1)===(ref>>1))return false;const q={};edgePoint(graph.edges[nr>>1],nr&1,0,q);return p.tx*q.tx+p.tz*q.tz>.7;});
 for(const side of [-1,1])for(const mouth of [false,true]){
  if(mouth&&straight===undefined)continue;const lat=side*(e.hw+Math.max(.6,e.sw*.75));
  const a={type:'walk',e:ref>>1,dir,side,walkV:1.1,lat01:.75,latCur:lat,rb:Math.abs(lat)+4,v:1.1,crossDone:false,crossing:null,roundWaitAt:null,next:mouth?{e:straight>>1,dir:straight&1,cos:1}:null};a.s=mouth?e.L-a.rb-1:c.stop+2.6;offsetPoint(e,dir,a.s,lat,p);a.x=p.x;a.z=p.z;a.h=Math.atan2(p.tx,p.tz);step(a,.05);jc.state.get(c.j).pedestrians.delete(a);
 }
}
const out='/work/evidence/analysis/census-enumerated.json.gz';fs.writeFileSync(out,zlib.gzipSync(JSON.stringify({description:'Actual BASE stepCrossing refusals for enumerated walkV=1.1, lat01=.75 walkers; no simulated arrival distribution.',records})));console.log('enumerated refusals',records.length);
