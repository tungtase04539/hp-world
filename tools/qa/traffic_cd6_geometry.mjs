// Read-only graph evidence for cross-version physical-location matching.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {Scene} from 'three';
const [root,out]=process.argv.slice(2),u=pathToFileURL(root.replaceAll('\\','/')+'/js/').href;
const {createTraffic}=await import(u+'traffic.js'),{buildRoadNet}=await import(u+'roadnet.js'),{ROADS_DT}=await import(u+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(u+'roadmarks.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
fs.writeFileSync(out,zlib.gzipSync(JSON.stringify({source:root,roadsHash:createHash('sha256').update(JSON.stringify(ROADS_DT)).digest('hex'),nodes:t.graph.nodes,
 edges:t.graph.edges.map((e,id)=>({id,a:e.a,b:e.b,L:e.L,hw:e.hw,c:e.c,oneway:e.oneway,traffic:e.traffic,
 sourceRoad:e.ri,osmId:e.osmId,
 points:Array.from(e.xs,(x,i)=>[x,e.zs[i]]),controls:[0,1].map(dir=>{const c=t.junctionControl.controls.get(id*2+dir);return c&&{stop:c.stop,x:c.j.x,z:c.j.z,rad:c.j.rad,signal:c.j.signal};})}))})));
