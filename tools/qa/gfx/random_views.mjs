#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LM, ROADS_DT, ELEVATED_RI } from '../../../js/terrain.js';
import { SPAWNS, nearestSpawn } from '../../../js/shared/spawns.js';
import { PLAY_RADIUS } from '../../../js/shared/constants.js';
import { roadHW, sidewalkW } from '../../../js/xsection.js';
import { makeSpawnChecker } from '../../../server/test/helpers/spawn_check.mjs';
import { mulberry32, nearestRoad } from './golden_lib.mjs';
export const CONDITIONS=Object.freeze([
  {key:'day',hour:'10:00',weather:'clear',date:'2026-10-04',label:'Ban ngày'},
  {key:'night',hour:'21:00',weather:'clear',date:'2026-10-04',label:'Ban đêm'},
  {key:'rain',hour:'16:00',weather:'showers',date:'2026-10-04',label:'Mưa chiều'},
]);
export function sampleViews({seed,count=24}={}) {
  if(!Number.isInteger(seed)||count!==24)throw Error('A Gate C sample needs an integer seed and 24 views');
  const random=mulberry32(seed),check=makeSpawnChecker(),zones=SPAWNS.map(()=>[]);
  ROADS_DT.forEach((r,ri)=>{if(ELEVATED_RI.has(ri))return;for(let i=1;i<r.pts.length;i++){
    const a=r.pts[i-1],b=r.pts[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    // Subdivide long segments so each nearest-spawn region is represented.
    const n=Math.max(1,Math.ceil(length/30));for(let j=0;j<n;j++){const t=(j+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if(Math.hypot(x,z)>PLAY_RADIUS-20)continue;zones[nearestSpawn(x,z)].push({a,b,r,start:j/n,end:(j+1)/n});}
  }});
  const views=[];
  for(let zone=0;zone<SPAWNS.length;zone++)for(const condition of CONDITIONS){
    let found=null;const candidates=zones[zone];
    for(let attempt=0;attempt<10000&&!found;attempt++){
      const seg=candidates[Math.floor(random()*candidates.length)];if(!seg)throw Error('Empty spawn zone');
      const t=seg.start+(seg.end-seg.start)*random(),dx=seg.b[0]-seg.a[0],dz=seg.b[1]-seg.a[1],l=Math.hypot(dx,dz)||1;
      const side=random()<.5?-1:1,offset=(roadHW(seg.r)+.6+random()*Math.max(0,sidewalkW(seg.r)-1))*side;
      const x=seg.a[0]+t*dx-dz/l*offset,z=seg.a[1]+t*dz+dx/l*offset;
      if(nearestSpawn(x,z)!==zone||!check(x,z).ok)continue;
      const nearest=nearestRoad(x,z,ROADS_DT),yaw=nearest.yaw+(random()-.5)*Math.PI/3;
      const lm=Object.keys(LM).sort((a,b)=>Math.hypot(x-LM[a][0],z-LM[a][1])-Math.hypot(x-LM[b][0],z-LM[b][1]))[0];
      found={id:'R'+String(views.length+1).padStart(2,'0'),zone:SPAWNS[zone].id,name:SPAWNS[zone].name,conditionKey:condition.key,
        condition:Object.fromEntries(Object.entries(condition).filter(([k])=>k!=='key')),
        camera:{lm,dx:x-LM[lm][0],dz:z-LM[lm][1],eyeAboveGround:1.6,yaw,pitch:0,fov:62,note:'Seeded sidewalk view along the nearest road within its spawn region.'},
        road:nearest.road.name||null};
    }
    if(!found)throw Error('No safe point in '+SPAWNS[zone].id);views.push(found);
  }
  return {schema:'hp-random-views/1',seed,count:views.length,views};
}
// Runtime prop checks may reject a footprint-valid sample. Retry only nearby
// poses that still satisfy the same land/footprint and nearest-zone rules.
export function retryCameras(view){
  const check=makeSpawnChecker(),c=view.camera,p=LM[c.lm],x=p[0]+c.dx,z=p[1]+c.dz,zone=nearestSpawn(x,z),out=[];
  for(const distance of [4,-4,8,-8,12,-12])for(const lateral of [0,2,-2]){
    const nx=x+Math.sin(c.yaw)*distance+Math.cos(c.yaw)*lateral,nz=z+Math.cos(c.yaw)*distance-Math.sin(c.yaw)*lateral;
    if(nearestSpawn(nx,nz)!==zone||!check(nx,nz).ok)continue;
    const road=nearestRoad(nx,nz,ROADS_DT);if(road.distance<roadHW(road.road))continue;
    out.push({...c,dx:nx-p[0],dz:nz-p[1],note:c.note+' Runtime prop-clearance retry.'});
  }
  return out;
}
export function main(argv=process.argv.slice(2)){
  const get=(key,fallback)=>{const i=argv.indexOf('--'+key);return i<0?fallback:argv[i+1];};
  const result=sampleViews({seed:Number(get('seed','20261105')),count:Number(get('count','24'))}),out=path.resolve(get('out','random_views.json'));
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({out,count:result.count,seed:result.seed}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
