// V8-only read-only layout diagnosis. Never used by an acceptance observer.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
const [root,out]=process.argv.slice(2),url=file=>pathToFileURL(root+'/js/'+file).href;
const fast=new Function('object','return %HasFastProperties(object)');
const {createTraffic}=await import(url('traffic.js')),{setTrafficClock}=await import(url('traffic_rules.js'));
const {buildRoadNet}=await import(url('roadnet.js')),{ROADS_DT}=await import(url('mapdata.js'));
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(url('roadmarks.js'));
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
let now=0;setTrafficClock(()=>now*1000);
const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
const camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(-5,8.5,84);camera.lookAt(-5,4,72);
const rows=[];
for(let frame=0;frame<2400;frame++){
  now=frame*.05;traffic.update(.05,now,{x:-5,z:72,y:100},camera.position,camera);
  if(frame%200)continue;
  const values={agent:traffic.agents.filter(a=>a.type!=='walk'),candidate:traffic.agents.map(a=>a.controlMovement).filter(Boolean),
    grant:traffic.agents.map(a=>a.movement).filter(Boolean),rollback:traffic.agents.map(a=>a.rollback).filter(Boolean)};
  rows.push({now,objects:Object.fromEntries(Object.entries(values).map(([kind,list])=>[kind,{total:list.length,fast:list.filter(fast).length,
    dictionaryExamples:list.filter(a=>!fast(a)).slice(0,1).map(a=>Object.keys(a))}]))});
}
fs.writeFileSync(out,JSON.stringify({root,tier:process.env.HP_TIER,rows}));
