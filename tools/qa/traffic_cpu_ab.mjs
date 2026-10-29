// Paired serial pure-CPU traffic frames, excluding network/renderer/boot time.
// node --import ./tests/net/register.mjs tools/qa/traffic_cpu_ab.mjs
// --baseline <snapshot> --out <external.json> [--minutes 4 --seed 1]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const minutes=+opt('minutes',4),seed=+opt('seed',1),centres=String(opt('centers','-5,72;150,-455;260,450')).split(';').map(v=>v.split(',').map(Number));
if(args.includes('--worker')) {
  const root=path.resolve(opt('root',process.cwd())),U=f=>pathToFileURL(path.join(root,f)).href;
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'traffic-cpu-'));
  try {
    const file=path.join(scratch,'traffic.mjs'),src=fs.readFileSync(path.join(root,'js/traffic.js'),'utf8').replace(/from '\.\/([^']+)'/g,(_,f)=>`from '${U('js/'+f)}'`);
    fs.writeFileSync(file,src+'\nexport const reseed=n=>{_seed=n>>>0;};');
    const {createTraffic,reseed}=await import(pathToFileURL(file));
    const {buildRoadNet}=await import(U('js/roadnet.js')),{ROADS_DT}=await import(U('js/mapdata.js'));
    const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(U('js/roadmarks.js'));
    const {setTrafficClock}=await import(U('js/traffic_rules.js')),{Scene,PerspectiveCamera}=await import('three');
    const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE}),runs=[];
    for(const [x,z] of centres) {
      let now=0;setTrafficClock(()=>now*1000);reseed(seed);
      const boot=performance.now(),traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),bootMs=performance.now()-boot;
      const camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(x,8.5,z+12);camera.lookAt(x,4,z);
      const times=[],player={x,z,y:100},cpuStart=process.cpuUsage();
      for(let frame=0;frame<minutes*60*60;frame++){now=frame/60;const start=performance.now();traffic.update(1/60,now,player,camera.position,camera);times.push(performance.now()-start);}
      const cpu=process.cpuUsage(cpuStart),sum=times.reduce((a,b)=>a+b,0);times.sort((a,b)=>a-b);
      runs.push({center:[x,z],frames:times.length,meanMs:sum/times.length,p95Ms:times[Math.ceil(times.length*.95)-1],processCpuMeanMs:(cpu.user+cpu.system)/1000/times.length,bootMs,stats:traffic.stats()});
    }
    fs.writeFileSync(opt('out'),JSON.stringify({root,minutes,seed,tier:+(process.env.HP_TIER||3),runs},null,2));
  }finally{if(!path.resolve(scratch).startsWith(path.resolve(os.tmpdir())+path.sep))throw Error('scratch cleanup outside temp directory');fs.rmSync(scratch,{recursive:true,force:true});}
} else {
  const baseline=opt('baseline');if(!baseline)throw Error('--baseline is required');
  const out=path.resolve(opt('out')),runs=[];fs.mkdirSync(path.dirname(out),{recursive:true});
  for(const [name,root] of [['live',baseline],['r3',process.cwd()],['r3',process.cwd()],['live',baseline]]) {
    const file=out.replace(/\.json$/,`-${runs.length}-${name}.json`);
    const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs',import.meta.filename,'--worker','--root',root,'--minutes',String(minutes),'--seed',String(seed),'--centers',centres.map(c=>c.join(',')).join(';'),'--out',file],{stdio:['ignore','pipe','pipe'],encoding:'utf8',env:{...process.env,HP_TIER:process.env.HP_TIER||'3'},maxBuffer:8*1024*1024});
    if(r.status!==0)throw Error(r.stderr||r.error||`worker exit ${r.status}`);
    runs.push({name,...JSON.parse(fs.readFileSync(file,'utf8'))});
  }
  const mean=(name,i,key)=>runs.filter(r=>r.name===name).reduce((s,r)=>s+r.runs[i][key],0)/2;
  const comparison=centres.map((center,i)=>({center,liveMeanMs:mean('live',i,'meanMs'),r3MeanMs:mean('r3',i,'meanMs'),ratio:mean('r3',i,'meanMs')/mean('live',i,'meanMs'),liveP95Ms:mean('live',i,'p95Ms'),r3P95Ms:mean('r3',i,'p95Ms')}));
  fs.writeFileSync(out,JSON.stringify({runs,comparison,pass:comparison.every(r=>r.ratio<=1.2)},null,2));
  console.log(JSON.stringify(comparison));
}
