// Offline deterministic placement. Inputs are committed geometry; no downloads or RNG.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ROADS_DT} from '../js/mapdata.js';
import {RB_B64} from '../js/buildings_real.js';
import {decodeRB} from '../js/buildings_data.js';
import {LM_POLY} from '../js/landmark_polys.js';
import {STAND_ZONES} from '../js/shared/stand_zones.js';
import {waterSD} from '../js/terrain.js';
import {roadHW} from '../js/xsection.js';
import {buildRoadGraph} from '../js/roadgraph.js';
import {LIMIT,route} from '../js/map2/core.js';
import {FISHING_SPOTS,CHECKINS,MARKET} from '../js/shared/life2.js';
import {KITE_SPOTS} from '../js/shared/kite_spots.js';
import {segmentDistance,polyDistance} from './gen_kite_spots.mjs';
const HEADER='// SINH TỰ ĐỘNG bởi tools/gen_gear_shops.mjs — ĐỪNG SỬA TAY\n';
let propObstacles;
function surveyProps(){
 if(!propObstacles){const result=spawnSync(process.execPath,[fileURLToPath(new URL('./gear_shop_obstacles.mjs',import.meta.url))],{encoding:'utf8',timeout:120000,maxBuffer:32*1024*1024});if(result.status!==0)throw Error('Gear prop survey failed: '+result.stderr);propObstacles=JSON.parse(result.stdout);}
 return propObstacles;
}
const OUTPUT=new URL('../js/shared/gear_shops.js',import.meta.url);
const round=n=>Math.round(n*10)/10;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const convexHull=points=>{
 const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),lower=[],upper=[];
 for(const point of sorted){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),point)<=0)lower.pop();lower.push(point);}
 for(let i=sorted.length-1;i>=0;i--){const point=sorted[i];while(upper.length>1&&cross(upper.at(-2),upper.at(-1),point)<=0)upper.pop();upper.push(point);}
 return [...lower.slice(0,-1),...upper.slice(0,-1)];
};
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
export const CORE_SPOTS=Object.freeze([...FISHING_SPOTS,...KITE_SPOTS].filter(row=>row.zone==='core'));
export function coverage(shops){const values=CORE_SPOTS.map(spot=>Math.min(...shops.map(shop=>distance(spot,shop)))).sort((a,b)=>a-b);return {count:values.length,p50:values[Math.ceil(values.length*.5)-1],p90:values[Math.ceil(values.length*.9)-1],max:values.at(-1)};}
export function createGearSurvey(){
 const graph=buildRoadGraph(ROADS_DT,{radius:LIMIT,margin:50,includeFootways:true});
 const cells=new Map(),size=64;
 const add=(object,x0,z0,x1,z1)=>{for(let x=Math.floor(x0/size);x<=Math.floor(x1/size);x++)for(let z=Math.floor(z0/size);z<=Math.floor(z1/size);z++){const key=x+','+z;let list=cells.get(key);if(!list)cells.set(key,list=[]);list.push(object);}};
 const nearby=(x,z,r)=>{const found=new Set();for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++)for(const object of cells.get(i+','+j)||[])found.add(object);return [...found];};
 const rb=decodeRB(RB_B64);
 const addPoly=poly=>add({poly},Math.min(...poly.map(v=>v[0]))-4,Math.min(...poly.map(v=>v[1]))-4,Math.max(...poly.map(v=>v[0]))+4,Math.max(...poly.map(v=>v[1]))+4);
 for(let b=0;b<rb.nB;b++){const poly=[];for(let v=rb.vStart[b];v<rb.vStart[b+1];v++)poly.push([rb.x[v],rb.z[v]]);addPoly(poly);}
 for(const obstacle of surveyProps()){const poly=obstacle.poly;add({obstacle:poly},Math.min(...poly.map(p=>p[0]))-2,Math.min(...poly.map(p=>p[1]))-2,Math.max(...poly.map(p=>p[0]))+2,Math.max(...poly.map(p=>p[1]))+2);}
 for(const [id,poly]of Object.entries(LM_POLY))if(id!=='square')addPoly(poly);
 // The procedural stadium has no LM_POLY entry. Reserve its whole surveyed site,
 // including the pitch, rather than admitting a stall between the stand rings.
 addPoly(convexHull(STAND_ZONES.flatMap(zone=>zone.ring)));
 for(const road of ROADS_DT)for(let i=1;i<road.pts.length;i++){const a=road.pts[i-1],b=road.pts[i],hw=roadHW(road);add({a,b,hw,carriageway:['p','s','t','r'].includes(road.c)},Math.min(a[0],b[0])-hw-6,Math.min(a[1],b[1])-hw-6,Math.max(a[0],b[0])+hw+6,Math.max(a[1],b[1])+hw+6);}
 const graphSegments=[];for(const edge of graph.edges){const points=edge.xs?.length?Array.from(edge.xs,(x,i)=>[x,edge.zs[i]]):[[graph.nodes[edge.a].x,graph.nodes[edge.a].z],[graph.nodes[edge.b].x,graph.nodes[edge.b].z]];for(let i=1;i<points.length;i++)graphSegments.push({a:points[i-1],b:points[i]});}
 function graphDistance(door){let best=Infinity;for(const edge of graphSegments)best=Math.min(best,segmentDistance(door.x,door.z,edge.a,edge.b));return best;}
 function nearestRoad(x,z){let best=null,metres=Infinity;for(const row of nearby(x,z,80)){if(!row.a)continue;const d=segmentDistance(x,z,row.a,row.b);if(d<metres){metres=d;best=row;}}if(!best)return null;
  const dx=best.b[0]-best.a[0],dz=best.b[1]-best.a[1],t=Math.max(0,Math.min(1,((x-best.a[0])*dx+(z-best.a[1])*dz)/(dx*dx+dz*dz||1)));
  return {x:best.a[0]+t*dx,z:best.a[1]+t*dz};
 }
 function validate(stall,others=[]){
  const {x,z,yaw,door}=stall;
  if(Math.hypot(x,z)>LIMIT-20)return 'limit';
  if(waterSD(x,z)<3||waterSD(door.x,door.z)<3)return 'water';
  if(KITE_SPOTS.some(spot=>distance(stall,spot)<spot.r+2))return 'kite';
  if(FISHING_SPOTS.some(spot=>distance(stall,spot)<8))return 'fish';
  if(CHECKINS.some(spot=>distance(stall,spot)<12))return 'checkin';
  if(others.some(spot=>distance(stall,spot)<25))return 'spacing';
  const c=Math.cos(yaw),s=Math.sin(yaw),corners=[[-1.2,-.8],[-1.2,.8],[1.2,.8],[1.2,-.8]].map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]);
  for(const object of nearby(x,z,5)){
   // A circumscribed 2.4 x 1.6 m footprint plus 1.5 m is conservative for every yaw.
   if(object.poly&&polyDistance(object.poly,x,z)<Math.hypot(1.2,.8)+1.5)return 'building';
   if(object.carriageway){for(const point of [[x,z],...corners])if(segmentDistance(point[0],point[1],object.a,object.b)-object.hw<4)return 'road';}
  }
  if(graphDistance(door)>30)return 'graph';
  const road=nearestRoad(x,z);if(!road)return 'access';
  const length=distance(door,road);if(length<6)return 'access_length';
  // A 2.4 m corridor from the door all the way to its nearest road/footway.
  // The half-step margin makes sampling conservative between stations.
  const steps=Math.ceil(length/.25),margin=1.2+.125;
  for(let i=0;i<=steps;i++){
   const t=i/steps,px=door.x+(road.x-door.x)*t,pz=door.z+(road.z-door.z)*t;
   if(waterSD(px,pz)<margin)return 'access_water';
   for(const object of nearby(px,pz,5)){
    if(object.poly&&polyDistance(object.poly,px,pz)<margin)return 'access_building';
    if(object.obstacle&&polyDistance(object.obstacle,px,pz)<margin)return 'access_prop';
   }
  }
  for(const object of nearby(x,z,5))if(object.obstacle&&polyDistance(object.obstacle,x,z)<Math.hypot(1.2,.8)+.25)return 'prop';
  return null;
 }
 return {graph,validate,nearestRoad,graphDistance};
}
export function generateGearShops(){
 const survey=createGearSurvey(),stalls=[],skipped=[],used=new Map();
 const offsets=[];for(let z=-60;z<=60;z+=2)for(let x=-60;x<=60;x+=2)if(Math.hypot(x,z)<=60)offsets.push({x,z,d:Math.hypot(x,z)});offsets.sort((a,b)=>a.d-b.d||a.x-b.x||a.z-b.z);
 function place(target){
  const rejected={};
  const fishDistance=Math.min(...FISHING_SPOTS.map(spot=>distance(target,spot))),kiteDistance=Math.min(...KITE_SPOTS.map(spot=>distance(target,spot)));
  const preferBank=target.id==='tam_bac'||fishDistance<kiteDistance;
  const candidates=preferBank?[...offsets].sort((a,b)=>Number(waterSD(target.x+b.x,target.z+b.z)>=3&&waterSD(target.x+b.x,target.z+b.z)<=25)-Number(waterSD(target.x+a.x,target.z+a.z)>=3&&waterSD(target.x+a.x,target.z+a.z)<=25)||a.d-b.d||a.x-b.x||a.z-b.z):offsets;
  for(const off of candidates){const x=round(target.x+off.x),z=round(target.z+off.z),road=survey.nearestRoad(x,z);if(!road)continue;const yaw=Math.round(Math.atan2(road.x-x,road.z-z)*10000)/10000;
   const door={x:x+Math.sin(yaw)*1.6,z:z+Math.cos(yaw)*1.6};if(distance(door,target)>60)continue;
   const candidate={x,z,yaw,door,r:15,zone:'core'};const reason=survey.validate(candidate,stalls);if(reason){rejected[reason]=(rejected[reason]||0)+1;continue;}
   const nearest=[...CORE_SPOTS].sort((a,b)=>distance(candidate,a)-distance(candidate,b)).slice(0,3);
   if(nearest.some(spot=>!route(survey.graph,spot,door,'walk'))){rejected.route=(rejected.route||0)+1;continue;}
   const fish=[...FISHING_SPOTS].sort((a,b)=>distance(candidate,a)-distance(candidate,b))[0],kite=[...KITE_SPOTS].sort((a,b)=>distance(candidate,a)-distance(candidate,b))[0];
   const fd=distance(candidate,fish),kd=distance(candidate,kite),signKey=fd<=120&&kd<=120?'sign_both':fd<kd?'sign_fish':'sign_kite';
   const placeVi=fd<kd?fish.water:kite.vi.replace(/ · .*$/,'').replace(/^Quảng trường /,'').replace(/^Bãi cỏ (?:Cầu )?/,'').replace(/^Bãi ven /,'');
   const placeEn=fd<kd?fish.water:kite.en.replace(/ · .*$/,'').replace(/ Square$/,'').replace(/^Lawn by /,'');
   const stem='gs_'+slug(placeVi),number=(used.get(stem)||0)+1;used.set(stem,number);
   const vi=signKey==='sign_both'?'Sạp câu & diều':signKey==='sign_fish'?'Sạp đồ câu':'Sạp diều';
   const en=signKey==='sign_both'?'Fishing & kite stall':signKey==='sign_fish'?'Fishing stall':'Kite stall';
   const label={id:stem+(number>1?'_'+number:''),vi,en,...candidate,placeVi,placeEn,signKey};
   if([...vi].length>24||[...en].length>30||[...placeVi].length>32||[...placeEn].length>40)throw Error('gear label length: '+JSON.stringify(label));
   stalls.push(label);return true;
  }console.error('GEAR_SHOPS_NO_DOOR '+target.id+' '+JSON.stringify(rejected));return false;
 }
 for(const anchor of [{id:'tam_bac',x:-610,z:-14},{id:'nha_hat',x:30,z:95}])if(!place(anchor))throw Error('anchor has no valid door: '+anchor.id);
 while(stalls.length<9){const ranked=[...CORE_SPOTS].sort((a,b)=>Math.min(...[MARKET,...stalls].map(shop=>distance(b,shop)))-Math.min(...[MARKET,...stalls].map(shop=>distance(a,shop)))||a.id.localeCompare(b.id));let done=false;
  for(const spot of ranked){if(place(spot)){done=true;break;}skipped.push({id:spot.id,reason:'no valid routable door within 60 m'});}
  if(!done)throw Error('could not place nine stalls: '+JSON.stringify(skipped));
 }
 const before=coverage([MARKET]),after=coverage([MARKET,...stalls]);
 if(after.p90>600||after.max>850)throw Error('coverage gate: '+JSON.stringify({before,after}));
 const access=stalls.map(stall=>({id:stall.id,clearMetres:distance(stall.door,survey.nearestRoad(stall.x,stall.z)),waterEdgeMetres:waterSD(stall.x,stall.z)}));
 return {stalls,metrics:{version:2,stalls:9,cityx:0,before,after,skipped,access,obstacles:surveyProps().length,corridorHalfWidth:1.2},survey};
}
export function gearShopsCode(stalls){const rows=stalls.map(({placeVi,placeEn,...row})=>({...row,place:{vi:placeVi,en:placeEn}}));return HEADER+'export const GEAR_STALLS = Object.freeze('+JSON.stringify(rows,null,2)+'.map(row=>Object.freeze({...row,place:Object.freeze(row.place),placeVi:row.place.vi,placeEn:row.place.en,door:Object.freeze(row.door)})));\n';}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const {stalls,metrics}=generateGearShops(),code=gearShopsCode(stalls);
 console.log('GEAR_SHOPS '+JSON.stringify(metrics));
 if(process.argv.includes('--check')){if(fs.readFileSync(OUTPUT,'utf8')!==code){console.error('gear_shops.js differs');process.exitCode=1;}}
 else fs.writeFileSync(OUTPUT,code);
 const at=process.argv.indexOf('--metrics');if(at>=0)fs.writeFileSync(process.argv[at+1],JSON.stringify(metrics,null,2)+'\n');
}
