// Run each revision serially with ROOT; pair rows by tier/seed/centre externally.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {Scene,PerspectiveCamera} from 'three';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(process.env.ROOT||process.cwd()),url=f=>pathToFileURL(path.join(root,'js',f)).href;
const seed=+opt('seed',1),minutes=+opt('minutes',4),centers=opt('centers','-5,72;150,-455;260,450').split(';').map(s=>s.split(',').map(Number));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'traffic-cpu-')),source=fs.readFileSync(path.join(root,'js/traffic.js'),'utf8');
try{
  const code=source.replace(/from '\.\/([^']+)'/g,(_,f)=>`from '${url(f)}'`)+'\nexport function reseed(seed){_seed=seed>>>0;}\n';
  const file=path.join(temp,'traffic.mjs');fs.writeFileSync(file,code);
  const {createTraffic,reseed}=await import(pathToFileURL(file)),{setTrafficClock}=await import(url('traffic_rules.js'));
  const {buildRoadNet}=await import(url('roadnet.js')),{ROADS_DT}=await import(url('mapdata.js'));
  const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(url('roadmarks.js'));
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  const results=[];
  const cpuTicks=()=>os.cpus().reduce((r,c)=>{r.idle+=c.times.idle;r.total+=Object.values(c.times).reduce((a,b)=>a+b,0);return r;},{idle:0,total:0});
  for(const [x,z] of centers){
    reseed(seed);let now=0;setTrafficClock(()=>now*1000);
    const boot=performance.now(),traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),startupMs=performance.now()-boot;
    const camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(x,8.5,z+12);camera.lookAt(x,4,z);
    const player={x,z,y:100},samples=[],hostLoad=[];let lastCpu=cpuTicks();
    for(let frame=0;frame<minutes*3600;frame++){
      now=frame/60;const start=performance.now();traffic.update(1/60,now,player,camera.position,camera);samples.push(performance.now()-start);
      if(frame%240===239){const next=cpuTicks();hostLoad.push(1-(next.idle-lastCpu.idle)/(next.total-lastCpu.total));lastCpu=next;}
    }
    const mean=samples.reduce((s,n)=>s+n,0)/samples.length;samples.sort((a,b)=>a-b);
    results.push({center:[x,z],frames:samples.length,meanMs:mean,p95Ms:samples[Math.ceil(samples.length*.95)-1],startupMs,hostCpu:{samples:hostLoad,mean:hostLoad.reduce((s,v)=>s+v,0)/hostLoad.length,max:Math.max(...hostLoad)},fleet:traffic.stats(),check:traffic.check()});
  }
  const report={root,seed,tier:+(process.env.HP_TIER||3),gpu:'node CPU stub; no FPS claim',minutes,sourceHash:createHash('sha256').update(source).digest('hex'),results};
  const out=opt('out',null);if(out){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));}
  process.stdout.write(JSON.stringify(report)+'\n');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
