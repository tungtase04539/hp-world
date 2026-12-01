// Diagnostic profile of the requested Centre fleet. Not an acceptance timing.
import {Session} from 'node:inspector';
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [root,out,frames='24000']=process.argv.slice(2),url=pathToFileURL(root+'/js/').href;
const {createTraffic}=await import(url+'traffic.js'),{buildRoadNet}=await import(url+'roadnet.js');
const {ROADS_DT}=await import(url+'mapdata.js'),marks=await import(url+'roadmarks.js');
const {setTrafficClock}=await import(url+'traffic_rules.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
 OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
const player={x:-5,z:72,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);
camera.position.set(-5,8.5,84);camera.lookAt(-5,4,72);
let now=0;setTrafficClock(()=>now*1000);
const fast=new Function('a','return %HasFastProperties(a);');
const sameMap=new Function('a','b','return %HaveSameMap(a,b);');
const shape=()=>{
 const maps=[];for(const a of t.agents.filter(a=>a.type!=='walk'))if(!maps.some(b=>sameMap(a,b)))maps.push(a);
 return {agents:t.agents.length,fast:t.agents.filter(fast).length,
 vehicles:t.agents.filter(a=>a.type!=='walk').length,fastVehicles:t.agents.filter(a=>a.type!=='walk'&&fast(a)).length,
 vehicleLayouts:maps.length};
};
for(let f=0;f<600;f++){now=f*.05;t.update(.05,now,player,camera.position,camera);}
const before=shape(),session=new Session();session.connect();
const post=(method,params={})=>new Promise((resolve,reject)=>session.post(method,params,(err,data)=>err?reject(err):resolve(data)));
await post('Profiler.enable');await post('Profiler.start');
for(let f=600;f<+frames;f++){now=f*.05;t.update(.05,now,player,camera.position,camera);}
const {profile}=await post('Profiler.stop');session.disconnect();
await writeGzip(out,{root,tier:+process.env.HP_TIER,seed:+process.env.CD8_HARNESS_SEED,frames:+frames,
 center:[-5,72],warmup:600,before,after:shape(),profile});
console.log(JSON.stringify({root,before,after:shape(),out}));
