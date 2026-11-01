// Serial runner measures update() only; hash construction is outside timed calls.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {Scene,PerspectiveCamera} from 'three';
import {writeGzip} from './traffic_cd8_stream.mjs';
const [root,out,frames='12000']=process.argv.slice(2),R=pathToFileURL(root+'/js/').href;
const {buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js'),{setTrafficClock}=await import(R+'traffic_rules.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const results=[];
for(const [index,[x,z]] of [[-5,72],[150,-455],[260,450]].entries()){
  const {createTraffic}=await import(R+'traffic.js?perf='+index);
  let now=0;setTrafficClock(()=>now*1000);
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(x,8.5,z+12);camera.lookAt(x,4,z);const player={x,z,y:100};
  const wall=[],cpu=[],hash=createHash('sha256');
  for(let f=0;f<+frames;f++){
    now=f*.05;
    const c0=process.cpuUsage(),t0=performance.now();t.update(.05,now,player,camera.position,camera);
    const elapsed=performance.now()-t0,used=process.cpuUsage(c0);
    if(f>=600){wall.push(elapsed);cpu.push((used.user+used.system)/1000);}
    if(f%120===0||f===+frames-1)hash.update(JSON.stringify(t.agents.map(a=>[a.audioId,a.type,a.e,a.dir,a.s,a.x,a.z,a.h,a.v,a.latCur,a.next?.e,a.next?.dir,a.holdReason,a.movement?.grantOrder])));
  }
  const stats=xs=>{const sum=xs.reduce((s,x)=>s+x,0);xs.sort((a,b)=>a-b);return {samples:xs.length,mean:sum/xs.length,p95:xs[Math.floor(xs.length*.95)],p99:xs[Math.floor(xs.length*.99)],max:xs.at(-1)};};
  results.push({center:[x,z],wallMs:stats(wall),cpuMs:stats(cpu),stateHash:hash.digest('hex'),fleet:t.stats(),check:t.check()});
}
await writeGzip(out,{root,tier:+process.env.HP_TIER,seed:+process.env.CD8_HARNESS_SEED,frames:+frames,dt:.05,warmupFrames:600,results});
console.log(JSON.stringify({out,means:results.map(r=>r.cpuMs.mean)}));
