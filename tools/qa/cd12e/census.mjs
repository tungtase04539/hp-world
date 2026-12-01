// Exercise actual BASE refusals on every real signal arm, then check the capped
// wait on the same geometry. This supplements (does not replace) dynamic runs.
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {setup} from '../../../tests/net/traffic_cd10_graph_fixture.mjs';
import {crossingHarness,walker} from '../../../tests/net/traffic_cd12e_fixture.mjs';
import {edgePoint} from '../../../js/roadgraph.js';
import {setTrafficClock,signalState,trafficNow} from '../../../js/traffic_rules.js';
const {graph,jc}=setup(),src=fs.readFileSync('/work/base-wt/js/traffic.js','utf8');
let slice=src.slice(src.indexOf('  function courtWait('),src.indexOf('  function recoverStopped('));
let decisions=[];
slice=slice.replace(/(const clear=c\.j\.signal \? phase\.walk[^\n]+;)/g,line=>{
  const mouth=line.includes('2*margin');
  return line+`\n        if(!clear)record(a,c,${mouth?'arm':'c.a'},phase,${mouth?'2*margin/a.walkV+1':'duration+1'},${mouth});`;
});
const offsetPoint=(e,dir,s,lat,p)=>{edgePoint(e,dir,s,p);p.x-=p.tz*lat;p.z+=p.tx*lat;};
const record=(a,c,arm,phase,need,mouth)=>{
  const C=phase.plan.C||60,w=phase.plan.walk?.[mouth?(arm.ph??c.phase):c.phase],W=w?((w[1]-w[0])%C+C)%C:0;
  if(c.j.signal&&need>W)decisions.push({junction:[c.j.x,c.j.z],C,W,need,mouth,ref:a.e*2+a.dir,osmId:graph.edges[a.e].osmId,side:a.side});
};
const base=new Function('junctionControl','edges','nodes','edgePoint','signalState','trafficNow','offsetPoint','record',
  'const _p={},_q={},fp=null,world={},agents=[];'+slice+'\nreturn stepCrossing;')
  (jc,graph.edges,graph.nodes,edgePoint,signalState,trafficNow,offsetPoint,record);
const after=crossingHarness(graph,jc).cross;
let now=0;setTrafficClock(()=>now*1000);const rows=[],coverage={};
const controls=new Map([...jc.controls,...jc.walkControls]);
for(const [ref,c] of controls){
  if(!c.j.signal)continue;
  const plan=signalState(c).plan,C=plan.C||60,w=plan.walk?.[c.phase??0];
  const group=coverage[C]??={arms:0,noWindow:0};group.arms++;if(!w)group.noWindow++;
  for(const side of [1,-1])for(const mouth of [false,true]){
    if(!mouth&&!c.a.spec.zebra)continue;
    if(mouth){
      const e=graph.edges[ref>>1],p={};edgePoint(e,ref&1,e.L,p);
      const node=graph.nodes[ref&1?e.a:e.b];
      if(!node.out.some(out=>{if((out>>1)===(ref>>1))return false;const q={};edgePoint(graph.edges[out>>1],out&1,0,q);return p.tx*q.tx+p.tz*q.tz>.7;}))continue;
    }
    const a=walker(graph,ref,c,{mouth,side}),b=walker(graph,ref,c,{mouth,side});
    decisions=[];now=0;base(a,.05);
    const d=decisions[0];if(!d){for(const s of jc.state.values())s.pedestrians.delete(a);continue;}
    const initial=[a.x,a.z,a.dir,a.s];after(b,.05);
    now=59.95;base(a,.05);after(b,.05);assert.ok(!b.retire?.anchor);
    assert.deepEqual([a.x,a.z,a.dir,a.s],initial);
    now=60.05;base(a,.05);after(b,.05);assert.ok(b.retire?.anchor);
    assert.deepEqual([a.x,a.z,a.dir,a.s],initial);
    assert.equal(jc.state.get(c.j).pedestrians.has(b),false);
    rows.push({...d,baseStillFrozen:true,finalRetiredAt:now});
  }
}
const hash=s=>createHash('sha256').update(s).digest('hex');
const result={baseHash:hash(src),afterHash:hash(fs.readFileSync(new URL('../../../js/traffic.js',import.meta.url))),rows,coverage,pass:rows.length>0};
fs.mkdirSync('/work/evidence/analysis',{recursive:true});fs.writeFileSync('/work/evidence/analysis/census.json.gz',gzipSync(JSON.stringify(result)));
console.log(JSON.stringify({cases:rows.length,cycles:[...new Set(rows.map(r=>r.C))],defaultWindowCases:rows.filter(r=>r.W===0).length,pass:true}));
