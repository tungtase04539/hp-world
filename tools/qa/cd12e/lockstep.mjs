// Two independent runtimes, exact per-update comparison; read-only hooks live
// solely in temporary copies. No frozen observer or production source is edited.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {Scene,PerspectiveCamera} from 'three';
const [before,after,seconds='900',output]=process.argv.slice(2);
if(!before||!after||!output)throw Error('lockstep.mjs BEFORE AFTER SECONDS OUTPUT.json.gz');
const center=JSON.parse(process.env.CEN||'[-211,116]'),seed=process.env.E1C_SEED;
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'e1c-lock-'));
process.on('exit',()=>fs.rmSync(scratch,{recursive:true,force:true}));
console.info=(...args)=>console.error(...args);
const windowLength=(p,ph)=>{const C=p.C||60,w=p.walk?.[ph??0];return w?((w[1]-w[0])%C+C)%C:0;};
const key=j=>`${j.x.toFixed(3)},${j.z.toFixed(3)}`;
const mods=[];let now=0;
for(const [index,root] of [before,after].entries()){
  const U=p=>pathToFileURL(path.resolve(root,'js',p)).href;
  const raw=fs.readFileSync(path.resolve(root,'js/traffic.js'),'utf8');
  let src=raw.replace(/from '\.\/([^']+)'/g,(_m,f)=>`from '${U(f)}'`);
  let hooks=0;
  src=src.replace(/(const clear=c\.j\.signal \? phase\.walk[^\n]+;)/g,(line)=>{
    const mouth=line.includes('2*margin');hooks++;
    return line+`\n        if(!clear)_e1cDecision?.(a,c,${mouth?'arm':'c.a'},phase,${mouth?'2*margin/a.walkV+1':'duration+1'},${mouth});`;
  });
  if(hooks!==2)throw Error('expected both actual refusal sites');
  const from=src.indexOf('  function walkerLimit('),to=src.indexOf('  // NGƯỜI CHƠI',from);
  const slice=src.slice(from,to).replace('a.kinematicBlocker=b;','a.kinematicBlocker=b;_e1cShadow?.(a,b);');
  src=src.slice(0,from)+slice+src.slice(to);
  src+='\nlet _e1cDecision,_e1cShadow; export function e1cHooks(d,s){_e1cDecision=d;_e1cShadow=s;}\nexport function reseed(seed){_seed=seed>>>0;}\nexport function e1cSeed(){return _seed;}\n';
  const file=path.join(scratch,`traffic-${index}.mjs`);fs.writeFileSync(file,src);
  const runtime=await import(pathToFileURL(file).href),{buildRoadNet}=await import(U('roadnet.js')),
    {ROADS_DT}=await import(U('mapdata.js')),marks=await import(U('roadmarks.js')),rules=await import(U('traffic_rules.js'));
  rules.setTrafficClock(()=>now*1000);
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
  if(seed!==undefined)runtime.reseed(+seed);
  const t=runtime.createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const m={t,runtime,hash:createHash('sha256').update(raw).digest('hex'),decisions:new WeakMap(),census:{},junctions:{},open:new Map(),long:[],shadowHits:0,seen:new Set(),dormant:new Set(),inViewVanishes:0,retirements:0,photoExamples:[]};
  runtime.e1cHooks((a,c,arm,phase,need,mouth)=>{
    const W=windowLength(phase.plan,mouth?(arm.ph??c.phase):c.phase),C=phase.plan.C||60;
    const cause=c.j.signal?(need>W?'window infeasible':t.junctionControl.ownersTowards(c,arm)?'ownersTowards':'signal phase'):'unsignalised';
    const d={junction:key(c.j),position:[c.j.x,c.j.z],signal:!!c.j.signal,need,W,C,mouth,cause,at:now};m.decisions.set(a,d);
    if(cause==='window infeasible'){
      const k=d.junction,r=m.census[k]??={position:d.position,C:[],W:[],needMin:Infinity,needMax:0,walkers:[],mouth:0,zebra:0};
      if(!r.C.includes(C))r.C.push(C);if(!r.W.includes(W))r.W.push(W);
      r.needMin=Math.min(r.needMin,need);r.needMax=Math.max(r.needMax,need);
      if(!r.walkers.includes(a.audioId)){r.walkers.push(a.audioId);r[mouth?'mouth':'zebra']++;}
    }
  },(_a,b)=>{if(b.retire?.anchor)m.shadowHits++;});
  mods.push(m);
}
const [x,z]=center,player={x,z,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);
camera.position.set(x,8.5,z+12);camera.lookAt(x,4,z);
const fields=['e','dir','s','x','z','h','y','v','lim','latCur','rb','pk','avoid','stationary','holdReason','replanAt','lane','crossDone','roundWaitAt','stopAt','curveStopAt','acc','progressAt','progressS','avT','blockedT','kill'];
const blockers=['leader','kinematicBlocker','slotBlocker','rollbackBlocker','pathBlocker','mergeBlocker','conflictBlocker','yieldBlocker','playerBlocker'];
const route=n=>n&&Object.fromEntries(Object.entries(n).filter(([,v])=>v===null||typeof v!=='object'));
const state=a=>[...fields.map(k=>a[k]),...blockers.map(k=>a[k]?.audioId),JSON.stringify(route(a.next))];
const junctionState=t=>JSON.stringify([...t.junctionControl.state].map(([j,s])=>[key(j),s.owner?.audioId,[...s.owners].map(a=>a.audioId),[...s.pedestrians].map(([a,arm])=>[a.audioId,arm.ref,arm.ph])]));
function close(m,a){const r=m.open.get(a);if(r?.seconds>61)m.long.push(r);m.open.delete(a);}
function observations(m){
  const live=new Set(m.t.agents);
  for(const a of m.open.keys())if(!live.has(a))close(m,a);
  for(const a of m.t.agents){
    if(a.type!=='walk')continue;
    const d=m.decisions.get(a);
    if(a.retire?.anchor&&!m.seen.has(a.audioId)){
      m.seen.add(a.audioId);m.retirements++;
      const k=d?.junction||'unknown';(m.junctions[k]??={max:0,retirements:0,causes:{}}).retirements++;
      if(m.photoExamples.length<8)m.photoExamples.push({id:a.audioId,since:a.retire.since,time:now,anchor:a.retire.anchor,end:a.retire.end,dir:a.dir,edge:a.e,lat:a.latCur});
    }
    if(a.retire?.end<0){
      if(!m.dormant.has(a.audioId)){m.dormant.add(a.audioId);m.inViewVanishes+=a.retire.inViewVanishes||0;}
      if(Number.isFinite(a.y))throw Error('dormant walker is visible');close(m,a);continue;
    }
    let j=d&&now-d.at<.251?d.junction:null,cause=d&&now-d.at<.251?d.cause:'other';
    if(!j){const c=m.t.junctionControl.walkControls.get(a.e*2+a.dir)||m.t.junctionControl.controls.get(a.e*2+a.dir);if(c&&Math.hypot(a.x-c.j.x,a.z-c.j.z)<=40)j=key(c.j);}
    if(!j){const c=[...m.t.junctionControl.state.keys()].find(j=>Math.hypot(a.x-j.x,a.z-j.z)<=40);if(c)j=key(c);}
    if(!j||!Number.isFinite(a.y)||a.v>.05||a.crossing||a.mouthCross){close(m,a);continue;}
    let r=m.open.get(a);if(r&&r.junction!==j){close(m,a);r=null;}
    if(!r){r={id:a.audioId,junction:j,start:now,end:now,seconds:0,causes:{}};m.open.set(a,r);}
    r.end=now;r.seconds=now-r.start;r.causes[cause]=(r.causes[cause]||0)+.05;
    const row=m.junctions[j]??={max:0,retirements:0,causes:{}};row.max=Math.max(row.max,r.seconds);row.causes[cause]=Math.max(row.causes[cause]||0,r.seconds);
  }
}
function overlap(a,b){
  const dx=a.x-b.x,dz=a.z-b.z,sh=Math.sin(b.h),ch=Math.cos(b.h),hl=b.type==='car'?(['van','truck'].includes(b.kind)?2.9:2.25):1.05,hw=b.type==='car'?1:.48;
  return Math.abs(dx*sh+dz*ch)<hl+.22&&Math.abs(dx*ch-dz*sh)<hw+.22;
}
let first=null,newOverlaps=0,baseSharedOverlaps=0,overlapExamples=[],updates=0;
const started=Date.now();
for(let f=0;f<+seconds*20&&!first;f++){
  now=f*.05;for(const m of mods)m.t.update(.05,now,player,camera.position,camera);updates++;
  const [aa,bb]=mods.map(m=>m.t.agents);
  if(aa.length!==bb.length||aa.some((a,i)=>a.audioId!==bb[i].audioId)){first={time:now,kind:'order',base:aa.map(a=>a.audioId),after:bb.map(a=>a.audioId)};break;}
  if(mods[0].runtime.e1cSeed()!==mods[1].runtime.e1cSeed()){first={time:now,kind:'rng'};break;}
  for(let i=0;i<aa.length;i++){
    const a=aa[i],b=bb[i],R=b.retire?.anchor;
    if(R){
      const inW=!!a.crossing||a.s<(a.prev?a.prevRb:0)+2||!!(a.next&&a.s>mods[0].t.graph.edges[a.e].L-a.rb-2);
      if(!(['x','z','h','e','dir','s'].every(k=>Object.is(a[k],R[k]))&&a.v===0&&inW===R.inW)){first={time:now,kind:'anchor',id:a.audioId,base:state(a),anchor:R};break;}
    }else{
      const sa=state(a),sb=state(b),k=sa.findIndex((v,i)=>!Object.is(v,sb[i]));
      if(k>=0){first={time:now,kind:'state',id:a.audioId,type:a.type,field:[...fields,...blockers,'next'][k],base:sa,after:sb};break;}
    }
  }
  if(!first&&junctionState(mods[0].t)!==junctionState(mods[1].t))first={time:now,kind:'junction',base:junctionState(mods[0].t),after:junctionState(mods[1].t)};
  for(const m of mods)observations(m);
  if(f%2===0)for(let i=0;i<bb.length;i++){
    const g=bb[i];if(!g.retire?.anchor||g.retire.end<0)continue;
    for(let k=0;k<bb.length;k++){
      const v=bb[k];if(v.type==='walk'||v.kill||!overlap(g,v))continue;
      if(overlap(aa[i],aa[k]))baseSharedOverlaps++;
      else{newOverlaps++;if(overlapExamples.length<10)overlapExamples.push({time:now,walker:g.audioId,vehicle:v.audioId,x:g.x,z:g.z});}
    }
  }
}
for(const m of mods)for(const a of m.open.keys())close(m,a);
const summarize=m=>({sourceHash:m.hash,census:m.census,junctions:m.junctions,longWaits:m.long,retirements:m.retirements,dormant:m.dormant.size,shadowHits:m.shadowHits,inViewVanishes:m.inViewVanishes,photoExamples:m.photoExamples});
const row={center,tier:+(process.env.HP_TIER||3),seed:seed===undefined?'default':+seed,seconds:+seconds,updates,wallSeconds:(Date.now()-started)/1000,first,newOverlaps,baseSharedOverlaps,overlapExamples,base:summarize(mods[0]),after:summarize(mods[1])};
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,gzipSync(JSON.stringify(row)));
console.log(JSON.stringify({center,tier:row.tier,seed:row.seed,first,retired:row.after.retirements,newOverlaps,baseSharedOverlaps,wall:row.wallSeconds}));
if(first||newOverlaps)process.exitCode=1;
