// Replays the frozen harness population without editing that observer.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {Scene,PerspectiveCamera} from 'three';
import {observeOwners} from './owners.mjs';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [root,out,indexArg]=process.argv.slice(2),index=Number(indexArg);
const R=pathToFileURL(root+'/js/').href;
const {buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js');
const rules=await import(R+'traffic_rules.js');
const plan=JSON.parse(zlib.gunzipSync(fs.readFileSync('/work/evidence/plan.json.gz'))).plan;
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const world={groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net};
let now=0;rules.setTrafficClock(()=>now*1000);
const {createTraffic:initialCreate}=await import(R+'traffic.js');initialCreate(new Scene(),world);
const {createTraffic}=await import(R+'traffic.js?cd6bubble='+index),t=createTraffic(new Scene(),world);
const observer=observeOwners(t,{rules});
const [x,z]=plan[index].center,player={x,z,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
camera.position.set(x,170,z+20);camera.lookAt(x,2,z);
const frames=Number(process.env.CD12B_FRAMES||36000);
let nativeMax=0,cycleSamples=0,overlapSamples=0;
const save=()=>writeGzip(out,{source:root,trafficSHA256:createHash('sha256').update(fs.readFileSync(root+'/js/traffic.js')).digest('hex'),controllerSHA256:createHash('sha256').update(fs.readFileSync(root+'/js/traffic_control.js')).digest('hex'),tier:Number(process.env.HP_TIER||3),index,center:[x,z],frames,completedFrames:Math.round(now/.05)+1,nativeMax,cycleSamples,overlapSamples,...observer.output()});
for(let f=0;f<frames;f++){
  now=f*.05;t.update(.05,now,player,camera.position,camera);
  for(const a of t.agents)if(a.type!=='walk'){
    nativeMax=Math.max(nativeMax,a.stationary||0);
    if(f%20===0)for(const b of t.agents)if(b!==a&&b.type!=='walk'&&a.audioId<b.audioId&&rules.vehicleOverlap(a,b))overlapSamples++;
  }
  cycleSamples+=(t.junctionControl.findWaitCycles(t.agents)||[]).length;
  if(f&&f%6000===0)await save();
}
await save();console.log(JSON.stringify({index,tier:Number(process.env.HP_TIER||3),max:observer.output().max,nativeMax,cycleSamples,overlapSamples}));
