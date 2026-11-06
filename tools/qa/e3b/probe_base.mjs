// Đo base từ đầu ra thô; chỉ xuất geometry/thuộc tính cần cho E3b, không xuất tên/brand OSM.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readJSON, writeJSON, diffTables, sha } from './rb_table.mjs';
import { centroid, absArea, segDist, bbox, clipHalf, cleanPoly, outward, pointInPoly } from '../../bgeom.mjs';
import { loadFacadeFP, mapFacadeFP } from '../../gen_facade_fp.mjs';
import { ROADS_DT, PARKS } from '../../../js/mapdata.js';
import { facadeLine } from '../../../js/xsection.js';
import { luAt, LU } from '../../parcels_ev.mjs';
const dir='/work/evidence/e3b',before=readJSON(path.join(dir,'base_committed.json.gz')),after=readJSON(path.join(dir,'base_regen.json.gz'));
const drift=diffTables(before,after),rows=Object.values(after.rows).flat(),polys=rows.map(r=>r.pts);
const FP=loadFacadeFP(),R=mapFacadeFP(polys,FP,{keepPts:true}),C=Object.fromEntries(FP.cols.map((k,i)=>[k,i]));
const hospital=[1019670903,1019670902,1019670905,1019670904],ux=111320*Math.cos(20.8575*Math.PI/180);
const osm=JSON.parse(fs.readFileSync(new URL('../../osm_buildings.json',import.meta.url))).elements.filter(e=>hospital.includes(e.id)||e.id===737465374).map(e=>{
  const pts=e.geometry.slice(0,-1).map(p=>[(p.lon-106.68182)*ux,-(p.lat-20.8575)*110574]),c=centroid(pts);
  const b=rows.reduce((a,b)=>Math.hypot(a.centroid[0]-c[0],a.centroid[1]-c[1])<Math.hypot(b.centroid[0]-c[0],b.centroid[1]-c[1])?a:b);
  return {id:e.id,c,area:absArea(pts),pts,rb:{centroid:b.centroid,area:b.area,floors:b.floors,roof:b.roof,style:b.style,info:b.info},hasName:!!e.tags?.name,levels:+e.tags?.['building:levels']||0};
});
const hotel=osm.find(o=>o.id===737465374),bi=rows.findIndex(r=>r.area>8000&&Math.hypot(r.centroid[0]-hotel.c[0],r.centroid[1]-hotel.c[1])<3),fr=R.fp.get(bi),per=R.per.get(bi)||[];
const edgeDetails=polys[bi].map((a,i,P)=>{const b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L;
  return {L,eligible:fr.widthM>0&&L>Math.max(2*fr.widthM,fr.widthM+6),hits:per.filter(e=>e.w>=0.05).reduce((n,e)=>n+(e.pts||[]).filter(p=>{const du=(p[0]-a[0])*ux+(p[1]-a[1])*uz,dv=(p[0]-a[0])*-uz+(p[1]-a[1])*ux;return Math.abs(dv)<=2.5&&du>=-1&&du<=L+1;}).length,0)};});
const observations=per.map(e=>{const o=FP.obs[e.oi];return {oi:e.oi,pano:FP.panos[o[C.pano]][0],heading:o[C.heading],depth:o[C.depth],floors:o[C.floors],sure:o[C.sure],width:o[C.widthM],style:FP.enums.style[o[C.style]],weight:e.w,points:e.pts};});
const candidateData=readJSON(path.join(dir,'hd_support.json'));
const segments=[];for(const road of ROADS_DT)for(let i=0;i+1<road.pts.length;i++){const [ax,az]=road.pts[i],[bx,bz]=road.pts[i+1],L=Math.hypot(bx-ax,bz-az);if(L<0.5)continue;segments.push({ax,az,bx,bz,L,ux:(bx-ax)/L,uz:(bz-az)/L,flR:Math.min(facadeLine(road),facadeLine(road.c)),fl:facadeLine(road),c:road.c,id:road.id});}
const hd=candidateData.decisions.map(c=>{
  let P=c.pts,events=[];const bb=bbox(P);
  for(const s of segments){if(Math.min(s.ax,s.bx)>bb[2]+22||Math.max(s.ax,s.bx)<bb[0]-22||Math.min(s.az,s.bz)>bb[3]+22||Math.max(s.az,s.bz)<bb[1]-22)continue;
    const local=(x,z)=>[((x-s.ax)*s.ux+(z-s.az)*s.uz)/s.L,(x-s.ax)*-s.uz+(z-s.az)*s.ux];
    const intr=P.some(([x,z])=>{const[t,v]=local(x,z);return t>=0&&t<=1&&Math.abs(v)<s.flR-0.05;})||[0.25,0.5,0.75].some(t=>pointInPoly(P,s.ax+(s.bx-s.ax)*t,s.az+(s.bz-s.az)*t));
    if(!intr)continue;const cc=centroid(P),sg=local(...cc)[1]>=0?1:-1,parts=clipHalf(P,-sg*s.uz,sg*s.ux,sg*(-s.ax*s.uz+s.az*s.ux)+s.flR).map(q=>outward(cleanPoly(q))).sort((a,b)=>absArea(b)-absArea(a));
    const keep=parts.length?absArea(parts[0]):0;
    if((s.c==='h'||s.c==='w')&&keep<0.65*absArea(P))continue;
    events.push({road:s.id,c:s.c,flR:s.flR,beforeArea:absArea(P),afterArea:keep});P=parts[0]||[];if(!P.length)break;
  }
  const area=P.length?absArea(P):0;return {id:c.id,c:c.c,status:c.status,events,afterArea:area,afterCentroid:P.length?centroid(P):null,dropped:area<12||area<0.35*c.area};
});
const points=[[499.3,-266.8],[582.4,-235.9]],heroes=points.map(c=>({c,landuse:Object.entries(LU).find(([,v])=>v===luAt(...c))?.[0],parks:PARKS.filter(p=>pointInPoly(p,...c)),nearest:rows.map(r=>({c:r.centroid,d:Math.hypot(r.centroid[0]-c[0],r.centroid[1]-c[1])})).sort((a,b)=>a.d-b.d).slice(0,3)}));
const result={drift:{...drift,causes:drift.changed.map(r=>({centroid:r.centroid,radius:r.radius,fields:r.fields,cause:r.centroid[0]<-600?'J5 pano_533: collectFP floor=1 + FP_PIN_V2 floors weight=15 → applyFP (step 11).':'J5 pano_331: FP_PIN_V2 weight=3 → mapFacadeFP/applyFP colour and facade fields (steps 10b/11).'})),geometryChanges:drift.added.length+drift.removed.length+drift.changed.filter(r=>r.fields.includes('vertices')).length},osm,hotel:{bi,fr,edgeDetails,observations,splitRows:readJSON(path.join(dir,'base_dump_split.json.gz')).filter(r=>Math.hypot(r.c[0]-hotel.c[0],r.c[1]-hotel.c[1])<3)},hd,heroes};
writeJSON(path.join(dir,'base_proof.json.gz'),result);
console.log(JSON.stringify({drift:drift.counts,hotel:{widthM:fr.widthM,edges:edgeDetails,observations:observations.length},hd:hd.filter(r=>r.events.length).map(r=>({id:r.id.slice(0,8),events:r.events,afterArea:r.afterArea,afterCentroid:r.afterCentroid,dropped:r.dropped})),heroes}));
