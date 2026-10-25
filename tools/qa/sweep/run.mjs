import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame,args} from '../launch.mjs';
import {makePlan} from './plan.mjs';
const a=args(),out=a.get('out','C:/Users/Admin/hp-world-work/phaseD/qasweep');
const port=+a.get('port','10150');if(port<10150||port>10159)throw Error('reserved sweep ports: 10150..10159');
fs.mkdirSync(path.join(out,'images'),{recursive:true});
const all=makePlan(), limit=+a.get('limit','0'),plan=limit?all.slice(0,limit):all;
fs.writeFileSync(path.join(out,'plan.json'),JSON.stringify({spacing:150,radius:1580,all:all.length,selected:plan.length,points:plan},null,2));
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const sourceHashes=Object.fromEntries(['js/traffic.js','js/world.js','js/main.js','js/props.js','js/mapdata.js','tools/qa/sweep/scene.js','tools/qa/sweep/geometry.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));
fs.writeFileSync(path.join(out,'source-hashes.json'),JSON.stringify({revision,sourceHashes},null,2));
let stopping=false;process.once('SIGINT',()=>{stopping=true;});process.once('SIGTERM',()=>{stopping=true;});
for(const quality of a.get('quality','lite,full').split(',')) {
 const log=path.join(out,quality+'.jsonl'),done=new Set(fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s).id):[]);
 const g=await openGame({port,quality,seed:20261025,viewport:{width:960,height:540},extra:'&timefreeze=1&perfstatic=1&weather=clear'});
 try {
  if(!g.hpReadyMs)throw Error(g.errors.join('\n'));
  await g.cleanUI();
  await g.pg.addStyleTag({content:'body > :not(canvas) { visibility:hidden !important; }'});
  const startup=await g.pg.evaluate(()=>({audit:__hp.world.placementAudit,geometry:__hp.world.sweepGeometry,diag:__hp.diag(),traffic:__hp.traffic.check(),npc:__hp.npc4?.check()}));
  fs.writeFileSync(path.join(out,quality+'-structural.json'),JSON.stringify({revision,tier:g.tier,gpu:g.gpu,...startup},null,2));
  const prepared=await g.pg.evaluate(async points=>{
   const h=__hp,{ROADS_DT}=await import('/js/mapdata.js'),{roadHW}=await import('/js/xsection.js');
   const valid=(x,z)=>Math.hypot(x,z)<h.PLAY_RADIUS-1&&h.gh(x,z)>1&&[[0,0],[.7,0],[-.7,0],[0,.7],[0,-.7]].every(([dx,dz])=>!h.footprints.blocked(x+dx,z+dz));
   return points.map(p=>{
    if(valid(p.x,p.z))return p;
    const c=[];
    for(const r of ROADS_DT)for(let i=1;i<r.pts.length;i++){
     const a=r.pts[i-1],b=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(!L)continue;
     const t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(L*L))),x=a[0]+t*dx,z=a[1]+t*dz;
     if(Math.hypot(x-p.x,z-p.z)>85)continue;
     for(const off of [roadHW(r)+.9,-roadHW(r)-.9,0]){const q={x:x-dz/L*off,z:z+dx/L*off};q.d=Math.hypot(q.x-p.x,q.z-p.z);if(q.d<=90)c.push(q);}
    }
    const q=c.sort((a,b)=>a.d-b.d).find(q=>valid(q.x,q.z));
    return q?{...p,requested:[p.x,p.z],x:+q.x.toFixed(2),z:+q.z.toFixed(2),relocated:true}:{...p,blockedView:true};
   });
  },plan);
  fs.writeFileSync(path.join(out,quality+'-prepared-plan.json'),JSON.stringify(prepared,null,2));
  let cachedPoint='',cachedFindings=[];
  scan: for(const [n,p] of prepared.entries())for(const tod of ['day','night'])for(let direction=0;direction<2;direction++) {
   if(stopping||fs.existsSync(path.join(out,'STOP')))break scan;
   const id=`${quality}-${p.id}-${tod}-${direction}`;if(done.has(id))continue;
   const yaw=(p.target?Math.atan2(p.x-p.target[0],p.z-p.target[1]):0)+direction*Math.PI;
   await g.pg.evaluate(({p,yaw,tod})=>{const h=__hp;h.aerialOff();h.camOcclusion(false);h.setTime(tod==='day'?.55:.92);h.weather.force('clear',true);h.teleport(p.x,p.z,yaw,.035,.1);h.player.group.visible=false;},{p,yaw,tod});
   await g.pg.waitForTimeout(n===0?3000:150);
   const key=p.id+'-'+tod;
   const result=await g.pg.evaluate(async({p,inspectPoint})=>{
    const {inspect}=await import('/tools/qa/sweep/scene.js');
    return {findings:inspectPoint?inspect(__hp,p):null,camera:__hp.camera.position.toArray(),traffic:__hp.traffic.check(),npc:__hp.npc4?.check()};
   },{p,inspectPoint:key!==cachedPoint});
   if(result.findings){cachedPoint=key;cachedFindings=result.findings;}else result.findings=cachedFindings;
   const file=`images/${id}.jpg`;
   await g.pg.screenshot({path:path.join(out,file),type:'jpeg',quality:83});
   // Same-camera temporal control distinguishes animation from microcamera differences.
   await g.pg.screenshot({path:path.join(out,`images/${id}-control.jpg`),type:'jpeg',quality:83});
   await g.pg.evaluate(({p,yaw})=>__hp.teleport(p.x+.003,p.z+.003,yaw,.035,.1),{p,yaw});
   await g.pg.waitForTimeout(90);
   await g.pg.screenshot({path:path.join(out,`images/${id}-micro.jpg`),type:'jpeg',quality:83});
   fs.appendFileSync(log,JSON.stringify({id,revision,quality,tod,direction,point:p,file,tier:g.tier,gpu:g.gpu,...result})+'\n');
   if(direction===1&&tod==='night')console.log(`${quality} ${n+1}/${plan.length} ${p.id}; JS=${g.errors.length}`);
  }
  fs.writeFileSync(path.join(out,quality+'-errors.json'),JSON.stringify(g.errors,null,2));
  if(g.errors.length)process.exitCode=1;
 } finally {await g.close();}
 if(stopping||fs.existsSync(path.join(out,'STOP')))break;
}
