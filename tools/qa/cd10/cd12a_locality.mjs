// Paired deterministic execution: stop at the first physical decision difference.
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [before,after,out,kind,tier,cell,area='0']=process.argv.slice(2);
const roots=[before,after].map(p=>pathToFileURL(p+'/js/').href),mods=[];
for(const R of roots){const {createTraffic}=await import(R+'traffic.js'),{buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js'),marks=await import(R+'roadmarks.js'),rules=await import(R+'traffic_rules.js');
 const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
 mods.push({t:createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),rules});}
const centers=[[-5,72],[150,-455],[260,450]];
const center=kind==='headline'?centers[+area]:JSON.parse(process.env.CD12A_CENTER),[x,z]=center,player={x,z,y:100};
const camera=new PerspectiveCamera(kind==='headline'?55:70,16/9,.1,2000);camera.position.set(x,kind==='headline'?8.5:170,z+(kind==='headline'?12:20));camera.lookAt(x,kind==='headline'?4:2,z);
let now=0;for(const m of mods)m.rules.setTrafficClock(()=>now*1000);
const route=n=>n&&[n.e,n.dir,n.lane,n.cos,n.turn,n.side,n.offset,n.lateral,n.radius,route(n.follow)];
const state=a=>[a.audioId,a.type,a.e,a.dir,a.s,a.x,a.z,a.h,a.v,a.lim,a.latCur,a.rb,a.pk,a.avoid,a.stationary,a.holdReason,a.replanAt,a.lane,route(a.next),a.prev,a.crossDone,a.crossing,a.mouthCross&&[a.mouthCross.e,a.mouthCross.margin]];
function detail(a,t){if(!a)return null;const c=t.junctionControl.walkControls.get(a.e*2+a.dir)||t.junctionControl.controls.get(a.e*2+a.dir);return {id:a.audioId,type:a.type,position:[a.x,a.z],osmId:t.graph.edges[a.e].osmId,heading:a.h,walkV:a.walkV,latCur:a.latCur,roundWaitAt:a.roundWaitAt,crossing:!!a.crossing,mouth:!!a.mouthCross,junction:c&&[c.j.x,c.j.z],phases:c?.plan?.phases?.length,signal:!!c?.j.signal,court:!!c&&t.junctionControl.walkTurnbackBoxes.has(c.j)};}
const row={before,after,kind,tier:+tier,cell:+cell,area:+area,center,seconds:kind==='headline'?900:1800,identical:true,first:null};
for(let f=0;f<row.seconds*20;f++){
 now=f*.05;for(const m of mods)m.t.update(.05,now,player,camera.position,camera);
 const [a,b]=mods.map(m=>m.t.agents);
 let i=0;for(;i<Math.max(a.length,b.length);i++)if(JSON.stringify(a[i]&&state(a[i]))!==JSON.stringify(b[i]&&state(b[i])))break;
 if(i<Math.max(a.length,b.length)){row.identical=false;row.first={time:now,index:i,before:detail(a[i],mods[0].t),after:detail(b[i],mods[1].t),beforeState:a[i]&&state(a[i]),afterState:b[i]&&state(b[i])};break;}
}
await writeGzip(out,row);console.log(JSON.stringify(row.first?{kind,tier,cell,area,first:row.first.time,before:row.first.before,after:row.first.after}:{kind,tier,cell,area,identical:true}));
