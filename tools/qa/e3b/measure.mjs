// Số đo báo cáo từ bảng RB, quyết định ảnh, geometry thật và log browser.
import fs from 'node:fs';
import {readJSON,writeJSON} from './rb_table.mjs';
import {ROADS_DT} from '../../../js/mapdata.js';
import {cbWallSegments,cbWallPieces,cbFitFence,CB_WALLS} from '../../../js/anchorwalls.js';
import {segDist} from '../../bgeom.mjs';
const dir=process.argv[2]||'/work/evidence/e3b',base=readJSON(dir+'/base_regen.json.gz'),final=readJSON(dir+'/final.json.gz');
const before=Object.values(base.rows).flat(),after=Object.values(final.rows).flat(),probe=readJSON(dir+'/base_proof.json.gz');
const near=(rows,c)=>rows.reduce((a,b)=>Math.hypot(...a.centroid.map((v,i)=>v-c[i]))<Math.hypot(...b.centroid.map((v,i)=>v-c[i]))?a:b);
const hospitals=probe.osm.filter(o=>[1019670903,1019670902,1019670905,1019670904].includes(o.id)).map(o=>{
  const a=near(before,o.c),b=near(after,o.c);return {id:o.id,sourceCentroid:o.c,sourceArea:o.area,distance:Math.hypot(b.centroid[0]-o.c[0],b.centroid[1]-o.c[1]),before:{centroid:a.centroid,area:a.area,floors:a.floors,style:a.style,roof:a.roof&15},after:{centroid:b.centroid,area:b.area,floors:b.floors,style:b.style,roof:b.roof&15,info:b.info}};
});
function gate(g){
  const segments=cbWallSegments(ROADS_DT),s=segments.reduce((a,b)=>segDist(g[0],g[1],a.ax,a.az,a.bx,a.bz)<segDist(g[0],g[1],b.ax,b.az,b.bx,b.bz)?a:b);
  let along=0,at=null;const P=cbFitFence(CB_WALLS.cb_wall_dbp,ROADS_DT);
  for(let i=0;i+1<P.length;i++){const [ax,az]=P[i],[bx,bz]=P[i+1],L=Math.hypot(bx-ax,bz-az);if(Math.abs(ax-s.ax)+Math.abs(az-s.az)<1e-6)at=along+(g[0]-ax)*s.ux+(g[1]-az)*s.uz;along+=L;}
  return {row:g,offset:segDist(g[0],g[1],s.ax,s.az,s.bx,s.bz),angleDegrees:Math.acos(Math.min(1,Math.abs(Math.cos(g[2])*s.ux+Math.sin(g[2])*s.uz)))*180/Math.PI,at,segment:s};
}
const g0=gate(base.parcels.gates.find(g=>g[4]===4)),g1=gate(final.parcels.gates.find(g=>g[4]===4)),pieces=cbWallPieces(ROADS_DT,final.parcels.gates).filter(p=>p.name==='cb_wall_dbp');
const hd=readJSON(dir+'/hd_decisions.json').decisions.map(c=>{
  const b=near(after,c.c);return {id:c.id,near:c.near,mid:c.mid,status:c.status,floors:c.floors,proposedFloors:c.proposedFloors,reason:c.reason,source:c.c,matched:c.status==='restore'?{centroid:b.centroid,area:b.area,floors:b.floors,distance:Math.hypot(b.centroid[0]-c.c[0],b.centroid[1]-c.c[1])}:null,support:c.support};
});
const hotel=readJSON(dir+'/hotel.json.gz').meta.stats.e3b_tranphu,hotelScope=readJSON(dir+'/hotel_scope.json.gz').summary;
const runtime={};
for(const which of ['base-night','final-t1','final-t3','final-night']){
  const file=dir+'/'+which+'/shots.json';if(!fs.existsSync(file))continue;const shot=readJSON(file),proof=shot.runtime||shot.runtimeEarly;if(!proof)continue;
  const s=g1.segment,project=(x,z)=>(x-g1.row[0])*s.ux+(z-g1.row[1])*s.uz;
  const spans=proof.anchorWall.map(b=>{const [x,,z]=b.position,dx=Math.cos(b.rotationY)*b.width/2,dz=-Math.sin(b.rotationY)*b.width/2;return [project(x-dx,z-dz),project(x+dx,z+dz)].sort((a,b)=>a-b);});
  runtime[which]={finished:!!shot.finished,houses:proof.houses,scatterIntersections:proof.scatterIntersections,wallBoxes:spans.length,spans,openingFree:spans.length>0&&spans.every(([lo,hi])=>hi<=-g1.row[3]/2-.6+.02||lo>=g1.row[3]/2+.6-.02)};
}
const out={hospitals,gate:{before:g0,after:g1,opening:[g1.at-g1.row[3]/2-1.02,g1.at+g1.row[3]/2+1.02],pieces},hd,hotel:{...hotel,scope:hotelScope},runtime};
writeJSON(dir+'/measurements.json',out);console.log(JSON.stringify({hospitals,gate:{beforeOffset:g0.offset,afterOffset:g1.offset,opening:out.gate.opening},hd:hd.filter(h=>h.status==='restore').length,hotel:{bodyArea:hotel.bodyArea,lots:hotel.frontReadings.length},runtime:Object.fromEntries(Object.entries(runtime).map(([k,v])=>[k,{wallBoxes:v.wallBoxes,openingFree:v.openingFree,houses:v.houses?.length}]))}));
