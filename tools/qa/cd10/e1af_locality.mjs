// Compare every live, never-isolated agent at every update; object identity and
// self references are represented by stable audioId, not array position.
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [before,after,out,seconds='900']=process.argv.slice(2),mods=[];
for(const root of [before,after]){
  const R=pathToFileURL(root+'/js/').href;
  const {createTraffic}=await import(R+'traffic.js'),{buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js'),marks=await import(R+'roadmarks.js'),rules=await import(R+'traffic_rules.js');
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
  mods.push({t:createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),rules});
}
const [x,z]=JSON.parse(process.env.E1AF_CENTER||'[-5,72]'),player={x,z,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);
camera.position.set(x,8.5,z+12);camera.lookAt(x,4,z);
let now=0;for(const m of mods)m.rules.setTrafficClock(()=>now*1000);
const fields=['e','dir','s','x','z','h','v','lim','latCur','rb','pk','avoid','stationary','holdReason','replanAt','lane','crossDone','roundWaitAt'];
const state=a=>Object.fromEntries([...fields.map(k=>[k,a[k]]),['next',a.next&&[a.next.e,a.next.dir,a.next.cos,a.next.turn]],...['leader','kinematicBlocker','slotBlocker','rollbackBlocker','pathBlocker'].map(k=>[k,a[k]?.audioId])]);
const detail=(a,t)=>a&&({id:a.audioId,type:a.type,osmId:t.graph.edges[a.e].osmId,walkSeed:a.walkSeed,...state(a)});
const row={before,after,seconds:+seconds,first:null,firstOrder:null,isolated:[]},isolated=new Set();
for(let f=0;f<+seconds*20;f++){
  now=f*.05;for(const m of mods)m.t.update(.05,now,player,camera.position,camera);
  const [aa,bb]=mods.map(m=>m.t.agents),aMap=new Map(aa.map(a=>[a.audioId,a]));
  for(const b of bb)if(b.walkSeed!=null&&!isolated.has(b.audioId)){isolated.add(b.audioId);row.isolated.push({time:now,...detail(b,mods[1].t)});}
  if(!row.firstOrder&&aa.map(a=>a.audioId).join(',')!==bb.map(a=>a.audioId).join(','))row.firstOrder={time:now,before:aa.map(a=>a.audioId),after:bb.map(a=>a.audioId)};
  for(const b of bb){
    if(isolated.has(b.audioId))continue;
    const a=aMap.get(b.audioId);
    if(!a||JSON.stringify(state(a))!==JSON.stringify(state(b))){
      row.first={time:now,before:detail(a,mods[0].t),after:detail(b,mods[1].t),
        nearIsolated:bb.filter(a=>isolated.has(a.audioId)&&Math.hypot(a.x-b.x,a.z-b.z)<40).map(a=>detail(a,mods[1].t))};break;
    }
  }
  if(row.first)break;
}
await writeGzip(out,row);console.log(JSON.stringify(row));
