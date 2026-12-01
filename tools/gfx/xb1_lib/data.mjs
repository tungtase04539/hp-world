import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodeRB,STYLE,ROOF,EDGE,FLAG,INFO,FP_ENUMS,FP_FIELDS,WALL_PALETTE,infoRoad,infoUse,infoParcel} from '../../../js/buildings_data.js';
import {RB_B64} from '../../../js/buildings_real.js';
import {ROADS_DT,LM} from '../../../js/mapdata.js';
import {LM_POLY} from '../../../js/landmark_polys.js';
import {heroAt,heroProg,HP} from '../../../js/herokit.js';
import {CITYX_ROADS,CITYX_ALLEYS} from '../../data/cityx_osm.mjs';
import {classify,rules} from '../../../js/gfx/kits/types.js';
import {stableId,variantSeed,roadIndex,frontage,compareId} from '../../../js/gfx/kits/signature.js';
import {shape,centroid,landmarkTest,inside} from './geometry.mjs';
import {nearestPaint} from './colour.mjs';
import {smallHouse} from './cellmix.mjs';
export {LM};
const names=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[v,k]));
const styles=names(STYLE),roofs=names(ROOF),edges=names(EDGE),heroes=names(HP);
let coreCache=null,kitsCache=null;
export function loadKits(){if(kitsCache)return kitsCache;const base=new URL('../../../content/gfx/kits/',import.meta.url),index=JSON.parse(fs.readFileSync(new URL('index.json',base))),raw={},variants={};for(const {family}of index.kits){raw[family]=JSON.parse(fs.readFileSync(new URL(family+'.json',base)));variants[family]=JSON.parse(fs.readFileSync(new URL('variant/'+family+'.json',base)));}const paints=JSON.parse(fs.readFileSync(new URL('variant/paints.json',base)));return kitsCache={raw,variants,paints,index};}
function addCivicRanks(records){const cells=new Map();for(const r of records){const key=Math.floor(r.cx/300)+','+Math.floor(r.cz/300);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(r);}for(const cell of cells.values()){const eligible=cell.filter(r=>r.area>=900&&r.rectFill>=.8&&r.longSide>=30&&r.frontDistance>=6).sort((a,b)=>variantSeed(a.id)-variantSeed(b.id)||compareId(a.id,b.id));for(const r of eligible.slice(0,Math.floor(cell.length*.03)))r.civicGuessAllowed=true;}}
export function loadCore(){if(coreCache)return coreCache;const D=decodeRB(RB_B64),roads=roadIndex(ROADS_DT),records=[];
 for(let index=0;index<D.nB;index++){
  const start=D.vStart[index],end=D.vStart[index+1],P=Array.from({length:end-start},(_,j)=>[D.x[start+j],D.z[start+j]]),g=shape(P),id=stableId('rb',D.seed[index],P),fe=D.fpE?.[index]??-1;let fp=null;
  if(fe>=0){fp={};for(const k of FP_FIELDS){const v=D.fp[k][fe];fp[k]=FP_ENUMS[k]?FP_ENUMS[k][v]??null:v===255?null:v;}}
  const colour=fe>=0?(D.fp.wallR[fe]<<16)|(D.fp.wallG[fe]<<8)|D.fp.wallB[fe]:WALL_PALETTE[D.wall[index]%WALL_PALETTE.length];
  const r={src:'rb',id,index,seed16:D.seed[index],footprint:P,edgeRoles:Array.from(D.edge.slice(start,end),x=>edges[x].toLowerCase()),edgeCover:Array.from(D.edgeCover.slice(start,end)),...g,ring:'core',floors:D.floors[index],height:3.9+Math.max(0,D.floors[index]-1)*3.3,tags:null,rb:{styleName:styles[D.style[index]],roofName:roofs[D.roof[index]&15],useName:['home','shop','office','gate'][infoUse(D.info[index])],roadClass:infoRoad(D.info[index]),corner:!!(D.info[index]&INFO.CORNER),parcelName:['unknown','compound','market','home'][infoParcel(D.info[index])],synth:!!(D.flags[index]&FLAG.SYNTH),fp,heroProgName:heroes[heroProg(heroAt(g.cx,g.cz))]},wallColour:colour,lm:!!landmarkTest(P,LM_POLY),frenchQuarter:false,landuse:null,rowInfo:null};
  Object.assign(r,frontage(r,roads));r.legacyFrontage=Math.max(0,...P.map((a,i)=>r.edgeRoles[i]==='front'?Math.hypot(P[(i+1)%P.length][0]-a[0],P[(i+1)%P.length][1]-a[1]):0));records.push(r);
 }
 addCivicRanks(records);return coreCache={D,records,roads};
}
export function csvLine(s){const out=[];let value='',quoted=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){out.push(value);value='';}else value+=c;}out.push(value);return out;}
export function readCSV(file){
 const lines=fs.readFileSync(file,'utf8').split(/\r?\n/),header=csvLine(lines.shift()),rows=[],bySeed=new Map(),tagCounts={};const ux=111320*Math.cos(20.85750*Math.PI/180);
 for(const line of lines){if(!line)continue;const vals=csvLine(line),r=Object.fromEntries(header.map((k,i)=>[k,vals[i]||''])),m=r.wkt.match(/\(\(([^()]*)\)/);if(!m)continue;
  const P=m[1].split(',').map(s=>s.trim().split(/\s+/).map(Number)).map(([lo,la])=>[(lo-106.68182)*ux,-(la-20.85750)*110574]);if(P.length>1&&Math.hypot(P[0][0]-P.at(-1)[0],P[0][1]-P.at(-1)[1])<.01)P.pop();if(P.length<3)continue;
  const seed=parseInt(createHash('sha256').update(r.id).digest('hex').slice(0,8),16)>>>0,[cx,cz]=centroid(P);const row={id:r.id,name:r.name,height:Number(r.height)||null,floors:Number(r.num_floors)||null,tags:{class:r.class||null,subtype:r.subtype||null,amenity:null,building:r.class||null,name:r.name||null},seed16:seed&65535,seed,cx,cz,footprint:P};
  rows.push(row);if(!bySeed.has(row.seed16))bySeed.set(row.seed16,[]);bySeed.get(row.seed16).push(row);const key=(r.class||'(empty)')+'/'+(r.subtype||'(empty)');tagCounts[key]=(tagCounts[key]||0)+1;
 }return {rows,bySeed,tagCounts};
}
export function csvCoverage(csv){
 const rows=csv.rows||csv;const result={religious:{total:0,landmarks:0,misses:0},market:{total:0,landmarks:0,misses:0},records:[]};
 for(const row of rows){const kind=row.tags.subtype==='religious'?'religious':/^(market|marketplace)$/.test(row.tags.class||'')||/^Chợ /iu.test((row.tags.name||'').normalize('NFC'))?'market':null;if(!kind)continue;
  const g=shape(row.footprint),lm=!!landmarkTest(row.footprint,LM_POLY),r={...row,...g,src:'cityx',ring:'cityx',rb:null,lm,streetClass:'',streetName:'',landuse:null,rowInfo:null},type=classify(r),expected=kind==='religious'?'temple':'market';
  result[kind].total++;result[kind].landmarks+=+lm;result[kind].misses+=+(!lm&&type.family!==expected);result.records.push({id:row.id,kind,lm,family:type.family,rule:type.rule});
 }return result;
}
export function oldCityx(r,row){if(r.src==='band')return {cityxCode:r.oldCode,rsName:r.rb.styleName};const cls=(row?.tags.class+' '+row?.tags.subtype).toLowerCase(),a=r.area,retail=r.id==='8a915d1a-881d-43a3-8b96-dfe6e931709e';let code=/industrial|warehouse|manufactur|shed/.test(cls)?5:/commercial|office|retail/.test(cls)?3:/education|medical|civic|hospital/.test(cls)?6:/apartments/.test(cls)?2:a>350?4:0;if(retail)code=7;else if(code===4&&a>800)code=2;return {cityxCode:code,rsName:styles[code]||'CIVIC'};}
export function loadCityx(file,core=loadCore()){
 const csv=readCSV(file),root=new URL('../../../content/cityx/',import.meta.url),files=fs.readdirSync(root).filter(f=>/^-?\d+_-?\d+\.json\.gz$/.test(f)).sort(),dedup=new Map();
 for(const f of files){const cell=JSON.parse(gunzipSync(fs.readFileSync(new URL(f,root))));for(const b of cell.buildings||[]){const key=JSON.stringify(b[0]);let entry=dedup.get(key);if(!entry){entry={b,cells:[]};dedup.set(key,entry);}entry.cells.push(cell.key||f.replace('.json.gz',''));}}
 const roads=roadIndex([...ROADS_DT,...CITYX_ROADS,...CITYX_ALLEYS.map(r=>({...r,c:'h'}))]),coreBySeed=new Map();for(const r of core.records){if(!coreBySeed.has(r.seed16))coreBySeed.set(r.seed16,[]);coreBySeed.get(r.seed16).push(r);}
 const records=[],join={total:0,matched:0,unmatched:0,band:0,bandMatched:0,ambiguous:0,maxDistance:0},unmatched=[];
 for(const {b,cells}of dedup.values()){
  const P=b[0],g=shape(P),band=Math.hypot(g.cx,g.cz)<=1750;
  if(band){join.band++;const found=(coreBySeed.get(b[5])||[]).map(r=>({r,d:Math.hypot(r.cx-g.cx,r.cz-g.cz)})).filter(q=>q.d<15).sort((a,b)=>a.d-b.d)[0]?.r;if(found){join.bandMatched++;records.push({...found,src:'band',ring:'band',footprint:P,cells,oldCode:b[2]});continue;}}
  join.total++;const candidates=(csv.bySeed.get(b[5])||[]).map(r=>({r,d:Math.hypot(r.cx-g.cx,r.cz-g.cz)})).filter(q=>q.d<=15).sort((a,b)=>a.d-b.d||compareId(a.r.id,b.r.id)),row=candidates[0]?.r;
  if(row){join.matched++;join.maxDistance=Math.max(join.maxDistance,candidates[0].d);join.ambiguous+=+(candidates.length>1);}else{join.unmatched++;unmatched.push({seed16:b[5],cx:g.cx,cz:g.cz});}
  const r={src:'cityx',id:stableId('cityx',b[5],P,row?.id),seed16:b[5],footprint:P,...g,ring:'cityx',floors:row?.floors||Math.max(1,Math.round((b[1]-3.9)/3.3)+1),height:row?.height||b[1],tags:row?.tags||null,rb:null,wallColour:b[3],lm:!!landmarkTest(P,LM_POLY),frenchQuarter:false,landuse:null,rowInfo:null,cells,oldCode:b[2],csvJoined:!!row};Object.assign(r,frontage(r,roads));r.edgeRoles=P.map((_,i)=>i===r.frontEdge?'front':'side');r.before=oldCityx(r,row);records.push(r);
 }
 records.sort((a,b)=>compareId(a.id,b.id));join.rate=join.total?join.matched/join.total:1;addCivicRanks(records);return {records,join,unmatched,csvTagCounts:csv.tagCounts,csvRows:csv.rows.length,sourceCoverage:csvCoverage(csv),cells:files.length};
}
function values(spec){if(spec?.type==='choice')return spec.values;if(spec?.type==='switch')return [...new Set(Object.values(spec.cases).flatMap(values))];return [];}
export function prepare(records,kits){return records.map(rec=>{
 const type=classify(rec),kit=kits.variants[type.kit],ctx={};if(!type.kitted)return {...rec,type,ctx,variantSeed:variantSeed(rec.id)};
 for(const [k,v]of Object.entries(type.pins)){if(!kit.params[k])continue;if(k==='roof'){const allowed=values(kit.params.roof);let roof=v;if(!allowed.includes(roof)){const regex=v==='hip_tile'?/hip|tile|marseille/:v.includes('ton')?/ton|metal|gable|mono/:/flat|parapet/;roof=allowed.find(x=>typeof x==='string'&&regex.test(x));}ctx.roof=roof??v;}else ctx[k]=v;}
 if(rec.rb&&kit.params.paint&&rec.wallColour!=null){const token=nearestPaint(rec.wallColour,kits.paints.families[type.kit]);if(token)ctx.paint=token;}
 if(kit.params.ring)ctx.ring=['ringA','ringB'].includes(rec.ring)?rec.ring:'core';
 if(kit.params.context)ctx.context=rec.ring==='ringB'?(rec.landuse==='residential-village'?'ringB_village':'ringB_roadside'):'ringA_backlane';
 if(kit.params.streetContext)ctx.streetContext=['p','s'].includes(rec.streetClass)?'avenue':['w','h'].includes(rec.streetClass)?'lane':'estate';
 if(kit.params.tallSite)ctx.tallSite=(rec.floors??Math.max(1,Math.round(((rec.height||10.5)-3.9)/3.3)+1))>=7;
 if(kit.params.commercial)ctx.commercial=['p','s'].includes(rec.streetClass)?.9:['w','h'].includes(rec.streetClass)?.2:.5;
 if(kit.params.flats_top)ctx.flats_top=Math.max(1,Math.min(64,Math.round(rec.frontage/7)));
 if(type.family==='highrise_new'&&type.sub.includes('.'))ctx.subtype=type.sub.split('.')[1];
 if(type.family==='civic'){ctx.programme=type.sub.split('.')[1]||'office';if(['neoclassical','colonial','villa'].includes(rec.rb?.fp?.style))ctx.style='fr';}
 if(type.family==='temple')ctx.style=type.sub.split('.')[1];
 if(type.family==='f12_roadside')ctx.subkit=type.sub.split('.')[1]||'kiosk';
 if(kit.params.bayCount)ctx.bayCount=Math.max(1,Math.min(256,Math.floor(rec.frontage/6.75)));
 if(kit.params.yardRows)ctx.yardRows=Math.max(1,Math.min(64,Math.floor(rec.frontage*.6/9.3)));
 if(kit.params.industrialLanduse)ctx.industrialLanduse=['industrial','port'].includes(rec.landuse);
 if(kit.params.daytime)ctx.daytime=rec.daytime??true;
 if(type.family==='port_warehouse'&&!inside([rec.cx,rec.cz],rules.portRegion.polygon)){
  // Weighted conditional selection excludes the geographically forbidden brick subtype.
  const s=kit.params.subtype,allowed=s.values.map((v,i)=>({v,w:s.weights[i]})).filter(x=>x.v!=='brick_store'),total=allowed.reduce((a,b)=>a+b.w,0);let draw=(variantSeed('port-subtype:'+rec.id)/4294967296)*total;ctx.subtype=allowed.at(-1).v;for(const a of allowed){draw-=a.w;if(draw<=0){ctx.subtype=a.v;break;}}
 }
 return {...rec,type,ctx,variantSeed:variantSeed(rec.id),...(rec.src!=='rb'&&smallHouse({...rec,type})?{strictNeighbour:true}:{})};
 });}

/** Compute estate row geometry for future ring sources; caller still supplies landuse/era. */
export function rowContexts(records){
 const streets=new Map();for(const r of records){if(!['ringA','ringB'].includes(r.ring)||r.rectFill<.85)continue;const key=r.streetKey||r.streetName;if(!streets.has(key))streets.set(key,[]);streets.get(key).push(r);}
 const out=new Map();
 for(const list of streets.values()){
  list.sort((a,b)=>(a.along||0)-(b.along||0)||compareId(a.id,b.id));let run=[];
  const flush=()=>{if(run.length>=4){const mean=run.reduce((a,r)=>a+r.width,0)/run.length,sd=Math.sqrt(run.reduce((a,r)=>a+(r.width-mean)**2,0)/run.length),depth=run.reduce((a,r)=>a+r.longSide,0)/run.length;for(const r of run)out.set(r.id,{count:run.length,widthSD:sd,depth});}run=[];};
  for(const r of list){const p=run.at(-1);if(p&&(Math.hypot(p.front[0]-r.front[0],p.front[1]-r.front[1])>(p.frontage+r.frontage)/2+2||Math.abs(p.width-r.width)>1.2))flush();run.push(r);}flush();
 }return out;
}
