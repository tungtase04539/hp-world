// Source-bound, read-only sidecars. Usage: HP_TIER=3 CEN='[-211,116]'
// node --max-old-space-size=1024 --import ./tests/net/register.mjs tools/qa/cd12e/lockstep.mjs BEFORE AFTER 900 OUT.json.gz [headlineSeed]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
const [before,after,seconds='900',out,seed]=process.argv.slice(2),mods=[];
if(!out)throw Error('output required');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'cd12e-lock-'));
process.on('exit',()=>fs.rmSync(scratch,{recursive:true,force:true}));
const key=j=>[j.x,j.z].map(v=>v.toFixed(3)).join(',');
let now=0;
for(const [index,root] of [before,after].entries()){
 const R=pathToFileURL(path.resolve(root,'js')+'/').href;
 let source=fs.readFileSync(path.join(root,'js/traffic.js'),'utf8');
 const hash=createHash('sha256').update(source).digest('hex');
 for(const [mouth,needle,need,arm] of [
  [true,'const clear=c.j.signal ? phase.walk && phase.walkRemaining>=2*margin/a.walkV+1 && !junctionControl.ownersTowards(c,arm) : junctionControl.safeToCross(c,agents);','2*margin/a.walkV+1','arm'],
  [false,'const clear=c.j.signal ? phase.walk && phase.walkRemaining>=duration+1 && !junctionControl.ownersTowards(c,c.a) : junctionControl.safeToCross(c,agents);','duration+1','c.a']]){
  if(source.split(needle).length!==2)throw Error('refusal site changed');
  source=source.replace(needle,needle+`\nqa.note(a,c,${mouth},${need},phase,${arm},clear,trafficNow(),junctionControl.ownersTowards(c,${arm}));`);
 }
 source=source.replace(/from '\.\/([^']+)'/g,(_m,f)=>`from '${R+f}'`);
 source+='\nexport function reseed(seed){_seed=seed>>>0;}\nexport function readSeed(){return _seed;}\nexport const qa={note:null};\n';
 const file=path.join(scratch,`traffic-${index}.mjs`);fs.writeFileSync(file,source);
 const m=await import(pathToFileURL(file)),{buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js'),marks=await import(R+'roadmarks.js'),rules=await import(R+'traffic_rules.js');
 const decisions=new WeakMap(),census=new Map();
 m.qa.note=(a,c,mouth,need,phase,arm,clear,time,owners)=>{
  const C=phase.plan.C||60,w=phase.plan.walk?.[(mouth?arm.ph??c.phase:c.phase)??0],W=w?((w[1]-w[0])%C+C)%C:0;
  const d={junction:key(c.j),signal:!!c.j.signal,court:false,mouth,need,W,C,clear,time,owners};decisions.set(a,d);
  if(!clear&&c.j.signal&&need>W){const k=[d.junction,C,W,mouth].join('/');let r=census.get(k);if(!r)census.set(k,r={junction:d.junction,C,W,mouth,needMin:need,needMax:need,ids:new Set(),refusals:0});r.needMin=Math.min(r.needMin,need);r.needMax=Math.max(r.needMax,need);r.ids.add(a.audioId);r.refusals++;}
 };
 rules.setTrafficClock(()=>now*1000);
 if(seed!==undefined)m.reseed(+seed);
 const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
 const t=m.createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
 mods.push({t,rules,readSeed:m.readSeed,hash,decisions,census,open:new Map(),long:[],junctions:{},targetMax:0,retirements:{},retired:new Set(),dormant:new Set(),inView:0});
}
const [x,z]=JSON.parse(process.env.CEN||'[-211,116]'),player={x,z,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);
camera.position.set(x,8.5,z+12);camera.lookAt(x,4,z);
const F=['e','dir','s','x','z','h','v','lim','latCur','rb','pk','avoid','stationary','holdReason','replanAt','lane','crossDone','roundWaitAt','stopAt','curveStopAt','acc'];
const B=['leader','kinematicBlocker','slotBlocker','rollbackBlocker','pathBlocker','mergeBlocker','conflictBlocker','yieldBlocker'];
function state(a){return [...F.map(k=>a[k]),...B.map(k=>a[k]?.audioId),a.next&&JSON.stringify(a.next)];}
function diff(a,b){const u=state(a),v=state(b);for(let i=0;i<u.length;i++)if(!Object.is(u[i],v[i]))return {field:[...F,...B,'next'][i],base:u[i],after:v[i]};return null;}
const joints=mods.map(m=>[...m.t.junctionControl.state].map(([j,s])=>({j,s})));
function jointState({j,s}){return JSON.stringify([[...s.owners].map(a=>a.audioId),[...s.pedestrians].map(([a,arm])=>[a.audioId,arm.ref,arm.ph,arm.x,arm.z])]);}
function finish(m,a){const r=m.open.get(a);if(!r)return;if(r.seconds>61)m.long.push(r);m.open.delete(a);}
function observe(m){
 const live=new Set(m.t.agents);for(const a of m.open.keys())if(!live.has(a))finish(m,a);
 for(const a of m.t.agents){if(a.type!=='walk')continue;
  const d=m.decisions.get(a),R=a.retire?.anchor;
  if(R&&!m.retired.has(a.audioId)){m.retired.add(a.audioId);const j=d?.junction||'unknown';m.retirements[j]=(m.retirements[j]||0)+1;}
  if(a.retire?.end<0){if(!m.dormant.has(a.audioId)){m.dormant.add(a.audioId);if(a.retire.inView)m.inView++;}finish(m,a);continue;}
  const stopped=a.v<=.05&&!a.crossing&&!a.mouthCross;
  if(!stopped){finish(m,a);continue;}
  const fresh=d&&now-d.time<.251;
  let c=m.t.junctionControl.walkControls.get(a.e*2+a.dir)||m.t.junctionControl.controls.get(a.e*2+a.dir);
  if(!c||Math.hypot(a.x-c.j.x,a.z-c.j.z)>40)c=[...m.t.junctionControl.state.keys()].map(j=>({j})).find(c=>Math.hypot(a.x-c.j.x,a.z-c.j.z)<=40);
  const j=fresh?d.junction:c?key(c.j):'outside';
  const cause=fresh&&!d.clear?(d.signal&&d.need>d.W?'window infeasible':d.owners?'ownersTowards':d.signal?'signal phase':'unsignalised'):(a.replanRequest||a.replanAt>now*1000?'replan':'other movement');
  let r=m.open.get(a);if(r&&r.junction!==j){finish(m,a);r=null;}
  if(!r){r={id:a.audioId,junction:j,start:now,end:now,seconds:0,causes:{},infeasible:0};m.open.set(a,r);}
  r.end=now;r.seconds=now-r.start;r.causes[cause]=(r.causes[cause]||0)+.05;if(cause==='window infeasible')r.infeasible+=.05;
  m.junctions[j]=Math.max(m.junctions[j]||0,r.seconds);
  if(Math.hypot(a.x+211,a.z-116)<40)m.targetMax=Math.max(m.targetMax,r.seconds);
 }
}
function overlap(g,v){const dx=g.x-v.x,dz=g.z-v.z,sh=Math.sin(v.h),ch=Math.cos(v.h),hl=v.type==='car'?(['van','truck'].includes(v.kind)?2.9:2.25):1.05,hw=v.type==='car'?1:.48;return Math.abs(dx*sh+dz*ch)<hl+.22&&Math.abs(dx*ch-dz*sh)<hw+.22;}
let first=null,newOverlaps=0,sharedOverlaps=0,shadowHits=0,overlapExamples=[],frames=0;
const started=Date.now();
for(let f=0;f<+seconds*20&&!first;f++){
 now=f*.05;for(const m of mods)m.t.update(.05,now,player,camera.position,camera);frames++;
 const [aa,bb]=mods.map(m=>m.t.agents);
 if(aa.length!==bb.length||aa.some((a,i)=>a.audioId!==bb[i].audioId)){first={time:now,kind:'order',base:aa.map(a=>a.audioId),after:bb.map(a=>a.audioId)};break;}
 if(mods[0].readSeed()!==mods[1].readSeed()){first={time:now,kind:'rng',base:mods[0].readSeed(),after:mods[1].readSeed()};break;}
 for(let i=0;i<aa.length;i++){const a=aa[i],b=bb[i],R=b.retire?.anchor;
  if(R){const inW=!!a.crossing||a.s<(a.prev?a.prevRb:0)+2||!!(a.next&&a.s>mods[0].t.graph.edges[a.e].L-a.rb-2);
   const bad=['x','z','h','e','dir','s'].find(k=>!Object.is(a[k],R[k]));if(bad||a.v!==0||inW!==R.inW){first={time:now,kind:'anchor',id:b.audioId,field:bad,base:state(a),anchor:R,inW};break;}
  }else{const d=diff(a,b);if(d){first={time:now,kind:'agent',id:b.audioId,type:b.type,...d};break;}}
  if(b.type!=='walk'&&b.kinematicBlocker?.retire?.anchor)shadowHits++;
 }
 for(let i=0;!first&&i<joints[0].length;i++)if(jointState(joints[0][i])!==jointState(joints[1][i]))first={time:now,kind:'junction',junction:key(joints[0][i].j),base:jointState(joints[0][i]),after:jointState(joints[1][i])};
 for(const m of mods)observe(m);
 // Same 0.1-second body sampling as the supplied prototype; identity is 0.05s.
 if(f%2===0){for(let i=0;i<bb.length;i++){const g=bb[i];if(!g.retire?.anchor||g.retire.end<0)continue;for(let k=0;k<bb.length;k++){const v=bb[k];if(v.type==='walk'||v.kill||!overlap(g,v))continue;if(overlap(aa[i],aa[k]))sharedOverlaps++;else{newOverlaps++;if(overlapExamples.length<5)overlapExamples.push({time:now,walker:g.audioId,vehicle:v.audioId,x:g.x,z:g.z});}}}}
}
for(const m of mods)for(const a of m.open.keys())finish(m,a);
const pack=m=>({sourceSHA256:m.hash,retired:m.retired.size,retirements:m.retirements,dormant:m.dormant.size,inViewVanishes:m.inView,visibleMaxAtTarget:m.targetMax,visibleMaxPerJunction:m.junctions,longWaits:m.long,census:[...m.census.values()].map(r=>({...r,ids:[...r.ids]}))});
const baseline=pack(mods[0]),final=pack(mods[1]),longOther=final.longWaits.filter(r=>!r.infeasible);
const row={center:[x,z],tier:+(process.env.HP_TIER||3),seed:seed===undefined?'default':+seed,seconds:+seconds,frames,wallSeconds:(Date.now()-started)/1000,first,baseline,final,newOverlaps,sharedOverlaps,shadowHits,overlapExamples,otherLongWaitsIdentical:longOther.every(r=>baseline.longWaits.some(b=>JSON.stringify(b)===JSON.stringify(r))),infeasibleLongWaits:final.longWaits.filter(r=>r.infeasible>61).length};
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(row)));
console.log(JSON.stringify({center:row.center,tier:row.tier,seed:row.seed,wall:row.wallSeconds,first,retired:final.retired,baseMax:baseline.visibleMaxAtTarget,finalMax:final.visibleMaxAtTarget,newOverlaps,sharedOverlaps,shadowHits,inView:final.inViewVanishes,otherLongWaitsIdentical:row.otherLongWaitsIdentical,infeasibleLongWaits:row.infeasibleLongWaits}));
if(first||newOverlaps||final.visibleMaxAtTarget>61||!row.otherLongWaitsIdentical||row.infeasibleLongWaits)process.exitCode=1;
