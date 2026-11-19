// NQCOLLIDE7: "natural human" stair controller on the production movement functions.
// node tools/qa/nqcampus/collision_natural_stairs.mjs [--seeds 200] [--out report.json] [--require-safe]
// A look-ahead target 1.5-2.5 m along the centre path cuts the corners of each dog-leg, the desired direction is
// quantised to the eight keyboard directions (fixed camera yaw, or a lagging mouse-look yaw) and seeded sideways taps
// push the body into edges, rails and walls. Each run is repeated with the campus player solids removed (= the build
// without NQCOLLIDE3..6) so that a stall can be attributed to the collider data or to the unchanged movement code.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {COLLISION_RUNTIME_FILES} from './collision_manifest.mjs';
import {stairEdgeRoutes} from './collision_stairs.mjs';

export const NATURAL_STAIRS=['S9','S8','S2'];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const rng=seed=>{let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};
const f2=v=>+v.toFixed(2);

export function centrePath(ctx,stair,dir='up'){
  const r=stairEdgeRoutes(ctx).find(q=>q.id===stair+'_centre_'+dir);if(!r)throw Error('no centre route '+stair);
  const P=r.points.map(p=>({x:p.x,y:p.y,z:p.z})),cum=[0];
  for(let i=1;i<P.length;i++)cum.push(cum[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
  const at=s=>{s=Math.max(0,Math.min(cum.at(-1),s));let i=1;while(i<P.length-1&&cum[i]<s)i++;const t=(s-cum[i-1])/((cum[i]-cum[i-1])||1),a=P[i-1],b=P[i];return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};};
  // Progress only searches a short window around the previous value: the two flights overlap in plan.
  const project=(p,s0)=>{let best=s0,bd=Infinity;for(let s=Math.max(0,s0-.4);s<=Math.min(cum.at(-1),s0+1.2);s+=.05){const q=at(s),d=(q.x-p.x)**2+(q.z-p.z)**2+((q.y-p.y)*2)**2;if(d<bd){bd=d;best=s;}}return best;};
  return {points:P,length:cum.at(-1),at,project};
}

// The reason the production tryMove refuses the held direction (full, x-only and z-only attempts).
export function blockers(ctx,collision,pos,dir,step=.05){
  const out={};
  for(const [name,nx,nz] of [['xz',pos.x+dir.x*step,pos.z+dir.z*step],['x',pos.x+dir.x*step,pos.z],['z',pos.x,pos.z+dir.z*step]]){
    const s=ctx.surfaceY(nx,nz,pos.y),why=[];
    if(collision)for(const v of [...collision.hits({x:nx,z:nz,y:pos.y},.45),...collision.hits({x:nx,z:nz,y:s},.45)])if(!why.includes(v.id))why.push(v.id);
    if(s<ctx.surfaceY(pos.x,pos.z,pos.y)-1.2)why.push('CLIFF');
    if(ctx.world.decks?.crossesParapet(pos.x,pos.z,nx,nz,pos.y))why.push('PARAPET');
    if(Math.hypot(nx-pos.x,nz-pos.z)<1e-9)why.push('no_component');
    out[name]=why;
  }
  return out;
}

export function naturalRun(prepared,{stair,dir='up',seed=1,camera='fixed',collision=true,yaw0=0,maxSeconds=30,noise=true,dt=1/60}={}){
  const {ctx,host}=prepared,live=ctx.world.landmarkCollision,route=centrePath(ctx,stair,dir),random=rng(seed*2654435761+stair.charCodeAt(1)*97+(dir==='up'?1:2)+(camera==='fixed'?0:7));
  const look=1.5+random(),start=route.points[0],goal=route.points.at(-1);
  const r={stair,dir,seed,camera,collision,reached:false,seconds:maxSeconds,stalls:[],longestStall:0,ghostFrames:0,rescues:0};
  let rescue=null;
  if(!collision)ctx.world.landmarkCollision=null;
  else if(live){rescue=live.rescue;live.rescue=(...a)=>{const yes=rescue(...a);if(yes)r.rescues++;return yes;};}
  try{
    host.place({x:start.x,y:ctx.surfaceY(start.x,start.z,start.y),z:start.z});host.pState.yaw=0;host.input.run=false;
    let s=0,yaw=yaw0,wobble=0,tapUntil=-1,tapKey=0,nextTap=1+random(),anchor={x:start.x,y:start.y,z:start.z,t:0,seen:false};
    if(camera==='follow'){const q=route.at(look);yaw=Math.atan2(-(q.x-start.x),-(q.z-start.z));}
    const frames=Math.round(maxSeconds/dt);
    for(let i=0;i<frames;i++){
      const t=i*dt,p=host.pState.pos;s=route.project(p,s);
      if(s>=route.length-.35||(Math.hypot(p.x-goal.x,p.z-goal.z)<.5&&Math.abs(p.y-goal.y)<.3)){r.reached=true;r.seconds=f2(t);break;}
      const q=route.at(s+look);let dx=q.x-p.x,dz=q.z-p.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
      if(camera==='follow'){ // mouse look: the view lags the look-ahead point and wobbles by a few degrees
        if(noise&&i%30===0)wobble=(random()-.5)*.5;
        yaw+=wrap(Math.atan2(-dx,-dz)+wobble-yaw)*(1-Math.exp(-5*dt));
      }
      const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;
      const a=Math.round(Math.atan2(dx*rx+dz*rz,dx*fx+dz*fz)/(Math.PI/4));
      let forward=Math.round(Math.cos(a*Math.PI/4)),right=Math.round(Math.sin(a*Math.PI/4));
      if(noise){
        if(t>=nextTap){tapUntil=t+.3+random()*.3;tapKey=random()<.5?-1:1;nextTap=t+1+random();}
        if(t<tapUntil){if(forward===0&&right!==0)forward=tapKey;else right=tapKey;} // sideways relative to the held travel key
      }
      host.cam.yaw=yaw;host.input.forward=forward;host.input.right=right;host.update(dt,t);
      if(live&&!collision&&live.hits(host.pState.pos,.3).length)r.ghostFrames++;
      const e=host.pState.pos;
      if(Math.hypot(e.x-anchor.x,e.z-anchor.z)>.08||Math.abs(e.y-anchor.y)>.05)anchor={x:e.x,y:e.y,z:e.z,t,seen:false};
      else{
        const still=t-anchor.t;r.longestStall=Math.max(r.longestStall,f2(still));
        if(still>1&&!anchor.seen){
          anchor.seen=true;const m=Math.hypot(forward,right)||1,d={x:(fx*forward+rx*right)/m,z:(fz*forward+rz*right)/m};
          r.stalls.push({t:f2(t),pos:{x:f2(e.x),y:f2(e.y),z:f2(e.z)},exact:{x:e.x,y:e.y,z:e.z},keys:{forward,right},yaw:f2(yaw),dir:{x:f2(d.x),z:f2(d.z)},blockers:blockers(ctx,collision?live:null,e,d)});
        }
      }
    }
  }finally{ctx.world.landmarkCollision=live;if(rescue)live.rescue=rescue;host.input.forward=0;host.input.right=0;}
  return r;
}

// A drop of more than 1.2 m is refused by tryMove itself; solids listed with it are only the ones under that drop.
export const stallKind=s=>{const b=s.blockers.xz.length?s.blockers.xz:[...s.blockers.x,...s.blockers.z];return b.includes('CLIFF')?'EDGE_DROP':b.find(id=>id!=='PARAPET'&&id!=='no_component')??b[0]??'none';};
// edge = the open side of a flight (tryMove's own drop guard, or the flight mass under a low side drop); wall = a drawn
// room/stairwell wall; guard = low-headroom volumes under a flight or landing; other = no refusal found for the move.
export const stallClass=kind=>kind==='EDGE_DROP'||/_lower_under$/.test(kind)?'edge':kind==='wall'||/_shell_(ground|upper|stairband)$|_closed_shell$/.test(kind)?'wall':kind==='none'?'other':'guard';

export function naturalSummary(runs){
  const rows=[],key=r=>[r.stair,r.dir,r.camera,r.collision?'on':'off'].join('|'),groups=new Map();
  for(const r of runs){if(!groups.has(key(r)))groups.set(key(r),[]);groups.get(key(r)).push(r);}
  const pct=(a,p)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:null;
  for(const [k,g] of groups){
    const [stair,dir,camera,collision]=k.split('|'),times=g.filter(r=>r.reached).map(r=>r.seconds).sort((a,b)=>a-b),kinds={};
    for(const r of g)for(const s of r.stalls){const id=stallKind(s);kinds[id]=(kinds[id]??0)+1;}
    const classes={edge:0,wall:0,guard:0,other:0};for(const [id,n] of Object.entries(kinds))classes[stallClass(id)]+=n;
    rows.push({stair,dir,camera,collision,runs:g.length,completed:times.length,median:pct(times,.5),p95:pct(times,.95),stalledRuns:g.filter(r=>r.stalls.length).length,stalls:g.reduce((n,r)=>n+r.stalls.length,0),...classes,kinds,rescues:g.reduce((n,r)=>n+r.rescues,0),ghostRuns:g.filter(r=>r.ghostFrames>0).length});
  }
  return rows;
}

export function naturalAB(prepared,{seeds=200,stairs=NATURAL_STAIRS,cameras=['fixed','follow'],maxSeconds=30}={}){
  const runs=[];
  for(const stair of stairs)for(const dir of ['up','down'])for(const camera of cameras)for(const collision of [true,false])for(let seed=1;seed<=seeds;seed++)
    runs.push(naturalRun(prepared,{stair,dir,seed,camera,collision,maxSeconds}));
  return {seeds,maxSeconds,rows:naturalSummary(runs),runs};
}

// NQCOLLIDE8 option (b): paired completion outcomes, not an aggregate ON/OFF score.
// Noise is bounded to at most 2 net losses / 200 seeds AND no one-sided sign-test
// evidence of regression at alpha=.05. This does not establish zero regressions.
export function signTail(wins,losses) {
  const n=wins+losses;if(!n)return 1;
  let probability=2**-n,tail=0;
  for(let k=0;k<=n;k++){if(k>=losses)tail+=probability;probability*= (n-k)/(k+1);}
  return Math.min(1,tail);
}

export function pairedSeedAnalysis(before,after) {
  const rows=[];
  for(const stair of NATURAL_STAIRS)for(const dir of ['up','down'])for(const camera of ['fixed','follow']){
    const cell=r=>r.stair===stair&&r.dir===dir&&r.camera===camera&&r.collision===true;
    const base=before.filter(cell),head=after.filter(cell),bySeed=new Map(base.map(r=>[r.seed,r]));
    let wins=0,losses=0,tiedComplete=0,tiedIncomplete=0;
    for(const r of head){const b=bySeed.get(r.seed);if(!b)continue;
      if(r.reached&&!b.reached)wins++;else if(!r.reached&&b.reached)losses++;else if(r.reached)tiedComplete++;else tiedIncomplete++;
    }
    const regressionP=signTail(wins,losses),improvementP=signTail(losses,wins),net=wins-losses;
    rows.push({stair,dir,camera,seeds:head.length,baseCompleted:base.filter(r=>r.reached).length,completed:head.filter(r=>r.reached).length,
      wins,losses,tiedComplete,tiedIncomplete,net,regressionP,improvementP,twoSidedP:Math.min(1,2*Math.min(regressionP,improvementP)),
      pass:head.length===200&&base.length===200&&net>=-2&&(net>=0||regressionP>=.05)});
  }
  return rows;
}

export function naturalProofFailures(report,hashes,baseHashes) {
  const failures=[];
  for(const file of COLLISION_RUNTIME_FILES)if(report?.runtimeSha?.[file]!==hashes[file])failures.push('natural source '+file);
  if(report?.seeds!==200||report.maxSeconds!==30||report.runs?.length!==4800)return [...failures,'natural matrix incomplete'];
  if(report.runs.some(r=>typeof r.reached!=='boolean'||!Number.isFinite(r.seconds)||r.seconds<0||r.seconds>30))failures.push('natural outcome or deadline invalid');
  for(const stair of NATURAL_STAIRS)for(const dir of ['up','down'])for(const camera of ['fixed','follow']){
    const cell=on=>report.runs.filter(r=>r.stair===stair&&r.dir===dir&&r.camera===camera&&r.collision===on);
    const on=cell(true),off=cell(false),id=[stair,dir,camera].join('/');
    if([on,off].some(rows=>rows.length!==200||new Set(rows.map(r=>r.seed)).size!==200||rows.some(r=>!Number.isInteger(r.seed)||r.seed<1||r.seed>200)))failures.push(id+' incomplete seeds');
    if(on.some(r=>r.rescues!==0))failures.push(id+' rescue');
    if(report.acceptance!=='NQCOLLIDE8_fallback'&&on.filter(r=>r.reached).length<off.filter(r=>r.reached).length)failures.push(id+' collision ON completes fewer runs than OFF');
  }
  if(report.acceptance==='NQCOLLIDE8_fallback'){
    const base=report.baseline;
    for(const file of COLLISION_RUNTIME_FILES)if(!baseHashes?.[file]||base?.runtimeSha?.[file]!==baseHashes[file])failures.push('paired baseline source '+file);
    if(base?.seeds!==200||base.maxSeconds!==30||base.runs?.length!==4800)return [...failures,'paired baseline matrix incomplete'];
    if(base.runs.some(r=>typeof r.reached!=='boolean'||!Number.isFinite(r.seconds)||r.seconds<0||r.seconds>30))failures.push('baseline outcome or deadline invalid');
    for(const stair of NATURAL_STAIRS)for(const dir of ['up','down'])for(const camera of ['fixed','follow'])for(const collision of [true,false]){
      const rows=base.runs.filter(r=>r.stair===stair&&r.dir===dir&&r.camera===camera&&r.collision===collision);
      if(rows.length!==200||new Set(rows.map(r=>r.seed)).size!==200||rows.some(r=>!Number.isInteger(r.seed)||r.seed<1||r.seed>200))failures.push([stair,dir,camera,collision,'baseline seeds'].join('/'));
    }
    const paired=pairedSeedAnalysis(base.runs,report.runs);
    for(const r of paired)if(!r.pass)failures.push([r.stair,r.dir,r.camera,'paired regression'].join('/'));
    if(!paired.some(r=>r.dir==='up'&&r.net>=20&&r.improvementP<.05))failures.push('no measured climb improvement');
  }
  return failures;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
  const {prepare}=await import('./collision_audit.mjs'),p=await prepare(arg('--root')),t0=Date.now();
  const report=naturalAB(p,{seeds:Number(arg('--seeds','200')),maxSeconds:Number(arg('--max-seconds','30'))});
  report.runtimeSha=Object.fromEntries(COLLISION_RUNTIME_FILES.map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(p.ctx.root,file))).digest('hex')]));
  // NQCOLLIDE8: the audit independently binds baseline hashes to --base-root.
  const baselineFile=arg('--base-proof');
  if(baselineFile){report.acceptance='NQCOLLIDE8_fallback';report.baseline=JSON.parse(fs.readFileSync(baselineFile,'utf8'));report.paired=pairedSeedAnalysis(report.baseline.runs,report.runs);}
  const clusters={};
  for(const r of report.runs)for(const s of r.stalls){
    const k=[r.stair,r.collision?'on':'off',stallKind(s),Math.round(s.pos.x*2)/2,Math.round(s.pos.y*2)/2,Math.round(s.pos.z*2)/2].join(' ');
    (clusters[k]??={n:0,sample:{...s.pos,dir:s.dir,camera:r.camera,travel:r.dir,blockers:s.blockers}}).n++;
  }
  report.clusters=clusters;report.ms=Date.now()-t0;
  const out=arg('--out');if(out){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report)+'\n');}
  console.table(report.rows.map(({kinds,...r})=>({...r,kinds:JSON.stringify(kinds)})));
  for(const [k,v] of Object.entries(clusters).sort((a,b)=>b[1].n-a[1].n).slice(0,60))console.log(String(v.n).padStart(5),k,JSON.stringify(v.sample));
  console.log('NQCOLLIDE7_NATURAL '+JSON.stringify({seeds:report.seeds,ms:report.ms}));
  // Collision may not complete fewer runs than the same inputs without the player solids.
  const worse=report.rows.filter(r=>r.collision==='on').filter(r=>{const off=report.rows.find(q=>q.collision==='off'&&q.stair===r.stair&&q.dir===r.dir&&q.camera===r.camera);return r.completed<off.completed||r.rescues;});
  if(baselineFile){const failures=naturalProofFailures(report,report.runtimeSha,report.baseline.runtimeSha);console.log('NQCOLLIDE8_PAIRED '+JSON.stringify({rows:report.paired,failures}));if(process.argv.includes('--require-safe')&&failures.length)process.exitCode=2;}
  else if(process.argv.includes('--require-safe')&&worse.length){console.log('NQCOLLIDE7_WORSE '+JSON.stringify(worse));process.exitCode=2;}
}
