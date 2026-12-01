// Committed inputs only. Run from any working directory: node tools/gen_kite_spots.mjs.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, dirname} from 'node:path';
import {inflateRawSync} from 'node:zlib';
import {PARKS, GARDENS, EXTRAS, LM_FACE, BEACHES, STREETS, ROADS_DT, WATER} from '../js/mapdata.js';
import {RB_B64} from '../js/buildings_real.js';
import {decodeRB, heightOf, PARAPET_H} from '../js/buildings_data.js';
import {LM_POLY} from '../js/landmark_polys.js';
import {LU_META, LU_CLS} from '../js/landuse_data.js';
import {luUnfilter} from '../js/landuse.js';
import {waterSD, isWater, groundHeightNoDeck} from '../js/terrain.js';
import {roadHW, sidewalkW} from '../js/xsection.js';
import {CITYX_BOUNDS} from '../js/cityx_policy.js';
import {KITE_FIELDS} from '../js/shared/life2.js';

export const BASE_AZIMUTH = Math.atan2(.3, 1);
export const KITE_GENERATOR_OUTPUT_VERSION = 1;
const ROOT = new URL('../', import.meta.url);
const HEADER = '// SINH TỰ ĐỘNG bởi tools/gen_kite_spots.mjs — ĐỪNG SỬA TAY\n';
const round = n => Math.round(n * 10) / 10;
export function segmentDistance(x,z,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
export function inside(poly,x,z) {
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
export function polyDistance(poly,x,z) {
  if(inside(poly,x,z))return 0;
  let d=Infinity;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++)d=Math.min(d,segmentDistance(x,z,poly[i],poly[j]));
  return d;
}
function box(poly) {
  return {x0:Math.min(...poly.map(p=>p[0])),z0:Math.min(...poly.map(p=>p[1])),x1:Math.max(...poly.map(p=>p[0])),z1:Math.max(...poly.map(p=>p[1]))};
}
const inBox=(b,x,z,r=0)=>x>=b.x0-r&&x<=b.x1+r&&z>=b.z0-r&&z<=b.z1+r;
function index(records) {
  const cells=new Map(),size=64;
  for(const o of records){
    o.box=box(o.poly);const pad=o.pad||0;
    for(let x=Math.floor((o.box.x0-pad)/size);x<=Math.floor((o.box.x1+pad)/size);x++)for(let z=Math.floor((o.box.z0-pad)/size);z<=Math.floor((o.box.z1+pad)/size);z++){
      const key=x+','+z;let a=cells.get(key);if(!a)cells.set(key,a=[]);a.push(o);
    }
  }
  return (x,z,r=0)=>{
    const found=new Set();
    for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
      for(const o of cells.get(i+','+j)||[])if(inBox(o.box,x,z,r+(o.pad||0)))found.add(o);
    }
    return found;
  };
}
function nearestStreet(x,z){
  let best=STREETS[0],d=Infinity;
  for(const s of STREETS){const q=Math.hypot(x-s.x,z-s.z);if(q<d){d=q;best=s;}}
  return best.n;
}
const streetEn=n=>n.replace(/^Đường /,'').replace(/^Phố /,'').replace(/^Cầu /,'')+(n.startsWith('Cầu ')?' Bridge':' Street');
const slug=n=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[Đđ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');

export async function createSurvey() {
  const D=decodeRB(RB_B64),objects=[];
  for(let b=0;b<D.nB;b++){
    const poly=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)poly.push([D.x[v],D.z[v]]);
    objects.push({poly,top:heightOf(D.floors[b])+PARAPET_H,type:'building'});
  }
  // LM_POLY.square is the paved surface itself, not a building (same distinction as footprintIndex).
  for(const [id,poly] of Object.entries(LM_POLY))if(id!=='square')objects.push({poly,top:20,type:'landmark'});
  for(const r of ROADS_DT)for(let i=1;i<r.pts.length;i++)objects.push({poly:[r.pts[i-1],r.pts[i]],pad:roadHW(r)+sidewalkW(r)+1,top:8,type:'street'});
  const near=index(objects),cls=luUnfilter(new Uint8Array(inflateRawSync(Buffer.from(LU_CLS,'base64'))),LU_META.n);
  let exclusions=[];try{exclusions=JSON.parse(await readFile(new URL('tools/data/kite_spots_exclude.json',ROOT),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const excluded=(x,z)=>exclusions.some(e=>Math.hypot(x-e.x,z-e.z)<=(e.r??.2));
  const openClass=(x,z)=>{
    const i=Math.floor((x-LU_META.x0)/LU_META.res),j=Math.floor((z-LU_META.z0)/LU_META.res);
    if(i<0||i>=LU_META.n||j<0||j>=LU_META.n)return false;
    const c=cls[j*LU_META.n+i];return c===3||c===8||c===10;
  };
  const rivers=WATER.filter(w=>w.n==='Sông Cấm'||w.n==='Sông Tam Bạc').map(w=>({...w,box:box(w.pts)}));
  function riverAt(x,z){
    for(const w of rivers)if(inBox(w.box,x,z,40)&&polyDistance(w.pts,x,z)<=40)return w.n;
    return null;
  }
  function obstacleTop(x,z,pad=0){
    let h=0;
    for(const o of near(x,z,pad))if(polyDistance(o.poly,x,z)<=(o.pad||0)+pad)h=Math.max(h,o.top);
    return h;
  }
  function clearance(x,z){
    if(excluded(x,z)||isWater(x,z)||groundHeightNoDeck(x,z)<1)return 0;
    let r=Math.min(60,waterSD(x,z)-.5);
    for(const o of near(x,z,61))r=Math.min(r,polyDistance(o.poly,x,z)-(o.pad||0)-.25);
    if(Math.hypot(x,z)<=1580)r=Math.min(r,1580-Math.hypot(x,z));
    else r=Math.min(r,x-CITYX_BOUNDS.minX,CITYX_BOUNDS.maxX-x,z-CITYX_BOUNDS.minZ,CITYX_BOUNDS.maxZ-z);
    // Outside the exact polygon terrain, the river/land blend can lower an otherwise dry disc.
    if(Math.hypot(x,z)>1580){
      const limit=r;
      for(let dz=-limit;dz<=limit;dz+=2)for(let dx=-limit;dx<=limit;dx+=2){
        const d=Math.hypot(dx,dz);if(d<=limit&&groundHeightNoDeck(x+dx,z+dz)<1)r=Math.min(r,d-2);
      }
    }
    return Math.floor(Math.max(0,r)*10)/10;
  }
  function skyClear(x,z){
    // Cover the entire sector with 2 m cells; half-diagonal padding catches even a narrow wall/wire.
    for(let dz=-57;dz<=57;dz+=2)for(let dx=-57;dx<=57;dx+=2){
      const d=Math.hypot(dx,dz);if(d<8||d>57)continue;
      const a=Math.atan2(dz,dx);
      // Whole bins intersecting the base ±60° sector: −45°..90°, plus the cell padding.
      if(a>=-Math.PI/4-.025&&a<=Math.PI/2+.025&&obstacleTop(x+dx,z+dz,Math.SQRT2)>10)return false;
    }
    return true;
  }
  function polarTable(x,z){
    const table=new Uint8Array(24*12);
    // Each bin is a conservative maximum over its full annular wedge, not just a centre ray.
    for(let bin=0;bin<24;bin++)for(let ring=0;ring<12;ring++){
      let top=0;
      for(let r=ring*5;r<=(ring+1)*5;r+=1)for(let k=0;k<=8;k++){
        const a=(bin+k/8)*Math.PI/12;
        top=Math.max(top,obstacleTop(x+r*Math.cos(a),z+r*Math.sin(a),.75));
      }
      table[bin*12+ring]=Math.min(255,Math.ceil(top*2));
    }
    return table;
  }
  return {clearance,skyClear,polarTable,obstacleTop,openClass,riverAt,excluded,exclusions};
}

// outDir is a filesystem root (relative to the caller's cwd); inputs always use ROOT.
export async function generate({write=true,candidatesPath=null,outDir=null}={}){
  if(outDir!==null&&(typeof outDir!=='string'||!outDir.trim()))throw new TypeError('outDir must be a non-empty directory string or null');
  const outputRoot=outDir===null?fileURLToPath(ROOT):resolve(outDir);
  const spotsPath=resolve(outputRoot,'js/shared/kite_spots.js'),obstaclesPath=resolve(outputRoot,'js/hobby/kite_obst.js');
  const survey=await createSurvey(),areas=[];
  const add=(poly,area,en,kind)=>areas.push({poly,box:box(poly),area,en,kind});
  // The rendered opera plaza is a 55 m paved disc, 9 m forward of EXTRAS.square (world.js).
  const operaSurface=Array.from({length:64},(_,i)=>[EXTRAS.square[0]+LM_FACE.opera[0]*9+55*Math.cos(i*Math.PI/32),EXTRAS.square[1]+LM_FACE.opera[1]*9+55*Math.sin(i*Math.PI/32)]);
  add(operaSurface,'Quảng trường Nhà hát lớn','Opera House Square','square');
  for(const g of GARDENS)add([[g.x-g.w/2,g.z-g.d/2],[g.x+g.w/2,g.z-g.d/2],[g.x+g.w/2,g.z+g.d/2],[g.x-g.w/2,g.z+g.d/2]],'Vườn hoa '+g.n,g.n+' Garden','garden');
  for(const p of BEACHES)add(p,'Bãi bồi Tam Bạc','Tam Bạc Sandbar','beach');
  for(const p of PARKS){const b=box(p),s=nearestStreet((b.x0+b.x1)/2,(b.z0+b.z1)/2);add(p,'Công viên '+s,'Park by '+streetEn(s),'park');}
  const candidates=[];
  // The square uses its authored EXTRAS origin; all other 6 m grids use the map origin.
  // Keeping this phase matters near the narrow gap between the fountain trees and the street.
  for(let z=EXTRAS.square[1]-54;z<=EXTRAS.square[1]+60;z+=6)for(let x=EXTRAS.square[0]-54;x<=EXTRAS.square[0]+54;x+=6){
    if(!inside(operaSurface,x,z))continue;
    const r=survey.clearance(x,z);if(r>=12&&survey.skyClear(x,z))candidates.push({x,z,r,area:areas[0].area,en:areas[0].en,kind:'square',zone:'core'});
  }
  const minX=Math.min(-1580,CITYX_BOUNDS.minX),minZ=Math.min(-1580,CITYX_BOUNDS.minZ);
  for(let z=Math.ceil(minZ/6)*6;z<=CITYX_BOUNDS.maxZ;z+=6)for(let x=Math.ceil(minX/6)*6;x<=CITYX_BOUNDS.maxX;x+=6){
    const core=Math.hypot(x,z)<=1580;
    if(!core&&(x<CITYX_BOUNDS.minX||x>CITYX_BOUNDS.maxX||z<CITYX_BOUNDS.minZ||z>CITYX_BOUNDS.maxZ))continue;
    let a=areas.find(a=>inBox(a.box,x,z)&&inside(a.poly,x,z));
    if(a?.kind==='square')continue;
    let river=null;
    if(!a&&!survey.openClass(x,z)){
      if(waterSD(x,z)>40)continue;river=survey.riverAt(x,z);if(!river)continue;
    }
    if(!a){river??=survey.riverAt(x,z);const s=nearestStreet(x,z);a=river?{area:'Bãi ven '+river.toLowerCase().replace('sông','sông'),en:(river==='Sông Cấm'?'Cấm':'Tam Bạc')+' Riverbank',kind:'riverbank'}:{area:'Bãi cỏ '+s,en:'Lawn by '+streetEn(s),kind:'park'};if(river)a.area=river==='Sông Cấm'?'Bãi ven sông Cấm':'Bãi ven sông Tam Bạc';}
    const r=survey.clearance(x,z);if(r<12||!survey.skyClear(x,z))continue;
    candidates.push({x,z,r,area:a.area,en:a.en,kind:a.kind,zone:core?'core':'cityx'});
  }
  if(candidatesPath)await writeFile(candidatesPath,JSON.stringify(candidates));
  candidates.sort((a,b)=>b.r-a.r||a.z-b.z||a.x-b.x);
  const chosen=[],counts=new Map();
  // Reserve the named opera surface before its surrounding garden/landuse candidates.
  const opera=candidates.find(c=>c.kind==='square');
  if(!opera)throw Error('No valid opera-square candidate; inspect data, do not invent a spot.');
  const ordered=[opera,...candidates.filter(c=>c!==opera)];
  for(const c of ordered){
    if((counts.get(c.area)||0)>=4||chosen.some(p=>Math.hypot(c.x-p.x,c.z-p.z)<40))continue;
    chosen.push(c);counts.set(c.area,(counts.get(c.area)||0)+1);
  }
  const ids=new Set(),numbers=new Map();
  const spots=chosen.map(c=>{
    const n=(numbers.get(c.area)||0)+1;numbers.set(c.area,n);
    let id=c.kind==='square'&&n===1?'square':slug(c.area)+'_'+n;
    for(const legacy of KITE_FIELDS)if(!ids.has(legacy.id)&&Math.hypot(c.x-legacy.x,c.z-legacy.z)<=60&&(legacy.id!=='square'||c.kind==='square')){id=legacy.id;break;}
    ids.add(id);return {id,vi:c.area+(counts.get(c.area)>1?' · bãi '+n:''),en:c.en+(counts.get(c.area)>1?' · field '+n:''),area:c.area,kind:c.kind,zone:c.zone,x:round(c.x),z:round(c.z),r:round(c.r)};
  });
  const tables={};for(const s of spots)tables[s.id]=Buffer.from(survey.polarTable(s.x,s.z)).toString('base64');
  const spotCode=HEADER+`import {KITE_FIELDS} from './life2.js';\nexport const KITE_SPOTS = ${JSON.stringify(spots,null,2)};\nconst aliases = KITE_FIELDS.map(s => ({...s, area:s.vi, kind:s.id==='river'?'riverbank':'square', zone:'core', r:85}));\nexport function kiteSpotById(id) { return KITE_SPOTS.find(s=>s.id===id) || aliases.find(s=>s.id===id) || null; }\nexport function kiteSpotNear(pos,id) {\n  if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.z))return false;\n  const legacy=aliases.find(s=>s.id===id);\n  if(legacy&&Math.hypot(pos.x-legacy.x,pos.z-legacy.z)<=85)return true;\n  const s=KITE_SPOTS.find(s=>s.id===id);\n  return !!s&&Math.hypot(pos.x-s.x,pos.z-s.z)<=s.r+8;\n}\n`;
  const obstCode=HEADER+`// 24 azimuth wedges counterclockwise from +X towards +Z; 12 outer radii 5..60 m. Units: 0.5 m above local ground.\nconst B64 = ${JSON.stringify(tables,null,2)};\nconst decoded = new Map();\nexport function kiteObstacles(id) {\n  if(decoded.has(id))return decoded.get(id);\n  const raw=B64[id];if(!raw)return null;\n  const str=atob(raw),out=new Uint8Array(288);\n  for(let i=0;i<288;i++)out[i]=str.charCodeAt(i);\n  decoded.set(id,out);return out;\n}\n// @frame\nexport function kiteObstacleAt(table,spot,x,z) {\n  if(!table)return 0;\n  const dx=x-spot.x,dz=z-spot.z,d=Math.hypot(dx,dz);\n  if(d>60)return 0;\n  const a=(Math.atan2(dz,dx)+Math.PI*2)%(Math.PI*2);\n  return table[Math.min(23,Math.floor(a*12/Math.PI))*12+Math.min(11,Math.max(0,Math.ceil(d/5-1e-9)-1))]*.5;\n}\n// @endframe\n`;
  if(write){await mkdir(dirname(spotsPath),{recursive:true});await mkdir(dirname(obstaclesPath),{recursive:true});await writeFile(spotsPath,spotCode);await writeFile(obstaclesPath,obstCode);}
  return {spots,counts:Object.fromEntries(counts),candidates:candidates.length,exclusions:survey.exclusions.length};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const options={},seen=new Set();
  for(let i=2;i<process.argv.length;i++){
    const option=process.argv[i];
    if(option!=='--out-dir'&&option!=='--candidates')throw new Error('Unknown option: '+option);
    if(seen.has(option))throw new Error('Duplicate option: '+option);
    seen.add(option);
    const value=process.argv[++i];
    if(typeof value!=='string'||!value.trim()||value.startsWith('-'))throw new Error('Missing directory/path value for '+option);
    options[option==='--out-dir'?'outDir':'candidatesPath']=value;
  }
  console.log(JSON.stringify(await generate(options),null,2));
}
