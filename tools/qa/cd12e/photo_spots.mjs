// Numeric host photo cues only; no browser, screenshots or visual claims.
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Scene,PerspectiveCamera} from 'three';
import {buildRoadNet} from '../../../js/roadnet.js';
import {ROADS_DT} from '../../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../../js/roadmarks.js';
import {createTraffic} from '../../../js/traffic.js';
import {setTrafficClock} from '../../../js/traffic_rules.js';
import {lanePoint} from '../../../js/traffic_path.js';
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
const player={x:-211,z:116,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);
camera.position.set(-211,8.5,128);camera.lookAt(-211,4,116);
let now=0;setTrafficClock(()=>now*1000);const rows=new Map();
for(let f=0;f<6000;f++){
  now=f*.05;t.update(.05,now,player,camera.position,camera);
  for(const a of t.agents){
    const r=a.retire,R=r?.anchor;if(!R||Math.hypot(R.x+211,R.z-116)>=40)continue;
    if(!rows.has(a.audioId)){
      const p={};lanePoint(t.graph.edges[a.e],a.dir,r.end,a.latCur+a.pk,p);
      rows.set(a.audioId,{id:a.audioId,since:r.since,retireAt:now,anchor:R,walkV:a.walkV,plannedEnd:[p.x,p.z],plannedDistance:r.end-a.s,dormantAt:null});
    }
    const row=rows.get(a.audioId);
    if(r.end<0&&row.dormantAt===null){row.dormantAt=now;row.actualEnd=[a.x,a.z];row.inViewVanishes=r.inViewVanishes;}
  }
}
const result={center:[-211,116],camera:[-211,8.5,128],lookAt:[-211,4,116],tier:+(process.env.HP_TIER||3),seed:'default',seconds:300,sourceHash:createHash('sha256').update(fs.readFileSync(new URL('../../../js/traffic.js',import.meta.url))).digest('hex'),rows:[...rows.values()]};
fs.writeFileSync('/work/evidence/analysis/photo-spots.json.gz',gzipSync(JSON.stringify(result)));
console.log(JSON.stringify({photoCues:rows.size,first:result.rows[0]}));
