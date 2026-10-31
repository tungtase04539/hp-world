// CD7 portable extension of the supplied verifier memtour: saved route, raw frames and GC entries.
// Long-session tour: player drives through the whole city; record heap, memo sizes, frame spikes.
// node --expose-gc --import <wt>/tests/net/register.mjs memtour.mjs <jsDirAbs> <minutes> <speed m/s> <out.json>
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {PerformanceObserver, constants} from 'node:perf_hooks';
import {setImmediate as nextTurn} from 'node:timers/promises';
const gcEvents=[];
const gcObserver=new PerformanceObserver(list=>{for(const e of list.getEntries())gcEvents.push({start:e.startTime,duration:e.duration,kind:e.detail.kind,flags:e.detail.flags});});
gcObserver.observe({entryTypes:['gc']});
import {pathToFileURL} from 'node:url';
const [jsDir,minutesArg,speedArg,out]=process.argv.slice(2);
const R=pathToFileURL(jsDir.endsWith('/')?jsDir:jsDir+'/').href;
const {Scene,PerspectiveCamera}=await import('three');
const {createTraffic}=await import(R+'traffic.js');
const {buildRoadNet}=await import(R+'roadnet.js');
const {ROADS_DT}=await import(R+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js');
const {setTrafficClock,vehicleOverlap}=await import(R+'traffic_rules.js');
const minutes=+minutesArg||60,V=+speedArg||12;
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
let now=0;setTrafficClock(()=>now*1000);
global.gc();const heap0=process.memoryUsage().heapUsed;
const tb=performance.now();
const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
const buildMs=performance.now()-tb;
global.gc();const heapBuilt=process.memoryUsage().heapUsed;
const memo=()=>{const m=globalThis.__cd4memo?.at(-1);return m?{swept:m.swept.size,bodyPairs:m.bodyPairs.size,sweepN:m.sweepN,bodyN:m.bodyN,bodyMs:+m.bodyMs.toFixed(1),sweepMs:+m.sweepMs.toFixed(1),primed:m.primed?.size,primedUsed:m.used?.size}:null;};
const memoryBuilt=process.memoryUsage();
const memoBuilt=memo();
// nearest-neighbour tour over all junctions, starting at the centre
const js=[...traffic.junctionControl.state.keys()].map(j=>({x:j.x,z:j.z,signal:!!j.signal}));
let tour=[{x:-5,z:72}];const left=js.slice();
while(left.length){const p=tour.at(-1);let bi=0,bd=Infinity;for(let i=0;i<left.length;i++){const d=Math.hypot(left[i].x-p.x,left[i].z-p.z);if(d<bd){bd=d;bi=i;}}tour.push(left.splice(bi,1)[0]);}
const tourPath=process.env.TRAFFIC_FIXED_TOUR;
if(!tourPath)throw Error('TRAFFIC_FIXED_TOUR is required: create it with CD3, then reuse unchanged');
if(fs.existsSync(tourPath))tour=JSON.parse(fs.readFileSync(tourPath));
else fs.writeFileSync(tourPath,JSON.stringify(tour));
const tourHash=createHash('sha256').update(fs.readFileSync(tourPath)).digest('hex');
if(process.env.CD7_TOUR_ONLY)process.exit(0);
const allFrames=[],threadFrames=[];
let seg=0,segT=0;const player={x:tour[0].x,z:tour[0].z,y:100};
function advance(dist){while(dist>0&&seg<tour.length-1){const a=tour[seg],b=tour[seg+1],L=Math.hypot(b.x-a.x,b.z-a.z)||1e-6,rem=L*(1-segT);if(dist<rem){segT+=dist/L;dist=0;}else{dist-=rem;seg++;segT=0;}}
  if(seg>=tour.length-1){tour.reverse();seg=0;segT=0;}
  const a=tour[seg],b=tour[seg+1];player.x=a.x+(b.x-a.x)*segT;player.z=a.z+(b.z-a.z)*segT;}
const camera=new PerspectiveCamera(55,16/9,.1,2000);
const rows=[];let frameTimes=[],frameBody=[];let maxFrame=0,maxFrameAt=0,maxBodyFrame=0,maxBodyAt=0;
const frames=minutes*60*20;let overlaps=0,nonFinite=0;
for(let f=0;f<frames;f++){
  now=f*.05;advance(V*.05);
  camera.position.set(player.x,8.5,player.z+12);camera.lookAt(player.x,4,player.z);
  const m=globalThis.__cd4memo?.at(-1);if(m)m.frameBodyMs=0;
  const cpuStart=process.threadCpuUsage?.();
  const t0=performance.now();traffic.update(.05,now,player,camera.position,camera);const ft=performance.now()-t0;
  allFrames.push(ft);if(cpuStart){const cpu=process.threadCpuUsage(cpuStart);threadFrames.push((cpu.user+cpu.system)/1000);}
  frameTimes.push(ft);if(ft>maxFrame){maxFrame=ft;maxFrameAt=now;}
  if(m){frameBody.push(m.frameBodyMs);if(m.frameBodyMs>maxBodyFrame){maxBodyFrame=m.frameBodyMs;maxBodyAt=now;}}
  if(f%200===0){for(const a of traffic.agents){if(a.type==='walk')continue;if(!Number.isFinite(a.v)||!Number.isFinite(a.s)||!Number.isFinite(a.x))nonFinite++;}}
  if((f+1)%1200===0){
    const sorted=frameTimes.slice().sort((a,b)=>a-b),bs=frameBody.slice().sort((a,b)=>a-b);
    global.gc();const heap=process.memoryUsage().heapUsed;await nextTurn();
    rows.push({min:(f+1)/1200,heapMB:+(heap/1048576).toFixed(1),agents:traffic.agents.filter(a=>a.type!=='walk').length,player:[Math.round(player.x),Math.round(player.z)],
      frameP50:+sorted[sorted.length>>1].toFixed(2),frameP99:+sorted[Math.floor(sorted.length*.99)].toFixed(2),frameMax:+sorted.at(-1).toFixed(1),over33:sorted.filter(v=>v>33).length,
      bodyP99:bs.length?+bs[Math.floor(bs.length*.99)].toFixed(2):null,bodyMax:bs.length?+bs.at(-1).toFixed(1):null,memo:memo()});
    console.log(JSON.stringify(rows.at(-1)));frameTimes=[];frameBody=[];
  }
}
let h=2166136261;for(const a of traffic.agents){const t=a.audioId+':'+a.e+':'+a.dir+':'+(Number.isFinite(a.s)?a.s.toFixed(6):'nan')+':'+(Number.isFinite(a.latCur)?a.latCur.toFixed(6):'nan');for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}}
// dt=0 probe (first-frame / zero-delta update)
let nan0=0;traffic.update(0,now,player,camera.position,camera);
for(const a of traffic.agents)if(a.type!=='walk'&&(!Number.isFinite(a.v)||!Number.isFinite(a.s)||!Number.isFinite(a.x)))nan0++;
now+=.05;traffic.update(.05,now,player,camera.position,camera);now+=.05;traffic.update(.05,now,player,camera.position,camera);
let nan1=0;for(const a of traffic.agents)if(a.type!=='walk'&&(!Number.isFinite(a.v)||!Number.isFinite(a.s)||!Number.isFinite(a.x)))nan1++;
await nextTurn();await nextTurn();
const sortedAll=allFrames.slice().sort((a,b)=>a-b),majorGc=gcEvents.filter(e=>e.kind===constants.NODE_PERFORMANCE_GC_MAJOR);
const res={tourHash,tourPath,memoryBuilt,gcEvents,majorGcMaxMs:Math.max(0,...majorGc.map(e=>e.duration)),frameP99:sortedAll[Math.floor(sortedAll.length*.99)],frameTimes:allFrames,threadFrames,stateHash:h.toString(16),jsDir,tier:process.env.HP_TIER||3,minutes,speed:V,junctions:js.length,buildMs:+buildMs.toFixed(0),heapBeforeMB:+(heap0/1048576).toFixed(1),heapBuiltMB:+(heapBuilt/1048576).toFixed(1),memoBuilt,maxFrame:+maxFrame.toFixed(1),maxFrameAt,maxBodyFrame:+maxBodyFrame.toFixed(1),maxBodyAt,nonFiniteSamples:nonFinite,dtZeroProbe:{nanAfterDt0:nan0,nanAfter2Frames:nan1,vehicles:traffic.agents.filter(a=>a.type!=='walk').length},rows};
fs.writeFileSync(out,JSON.stringify(res,null,1));gcObserver.disconnect();console.log('DONE',JSON.stringify({stateHash:res.stateHash,tier:res.tier,tourHash,buildMs:res.buildMs,frameP99:res.frameP99,maxFrame:res.maxFrame,majorGcMaxMs:res.majorGcMaxMs}));
