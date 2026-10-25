import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { toXZ } from '../osm_projection.mjs';
import { osmTraffic } from '../../js/traffic_rules.js';
import { roadW,sidewalkW,treePitLine,furnitureLine,CURB_RISE } from '../../js/xsection.js';
import { chooseWidths } from '../street_fit.mjs';
import { centroid,absArea,Grid } from '../bgeom.mjs';
import { bbox,overlaps,expand,footprintOnRoad,pointRoadDistance,pointInPoly,tileKeys } from './geometry.mjs';
import { encode,VERSION,CELL,LAYERS } from './format.mjs';
export const sha = data => createHash('sha256').update(data).digest('hex');
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const roadClass=t=>({motorway:'p',trunk:'p',primary:'p',secondary:'s',tertiary:'t',residential:'r',unclassified:'r',living_street:'r',service:'h',pedestrian:'w',footway:'w',path:'w',cycleway:'w'}[t?.replace(/_link$/,'')]);
export function makeRoad(e) {
  const t=e.tags||{},c=roadClass(t.highway);
  if(!c||!e.geometry||e.geometry.length<2)return null;
  const traffic=osmTraffic(t),pts=e.geometry.map(v=>toXZ(v.lon,v.lat));
  // Preserve OSM point order. Reverse one-way is encoded 2, as in traffic_rules.
  return {id:`osm:way:${e.id}`,c,pts,name:t.name||'',tags:t,traffic,oneway:traffic.oneway,lanes:traffic.lanes|| (traffic.oneway?1:2),bridge:!!t.bridge&&t.bridge!=='no',layer:Number(t.layer)||0};
}
export const buildingKind=t=>t.shop==='mall'?'retail':t.building==='yes'?'house':t.building;
export function buildingHeight(h,levels,kind) {
  if(Number(h)>=2&&Number(h)<=250)return {height:Number(h),heightSource:'source'};
  if(Number(levels)*3.3>=2&&Number(levels)*3.3<=250)return {height:Number(levels)*3.3,heightSource:'levels'};
  return {height:kind==='industrial'?10:kind==='apartments'?19.8:7.5,heightSource:'inferred'};
}
export async function build({osm,source,out,supplement}) {
  const provenance=JSON.parse(fs.readFileSync(path.join(source,'source.json'),'utf8'));
  const inputs={},load=name=>{const file=path.join(osm,name),data=fs.readFileSync(file);inputs[name]=sha(data);return JSON.parse(data).elements;};
  const elements=new Map();for(const name of ['osm_roads_region.json','osm_roads_dt.json','osm_alleys.json'])for(const e of load(name))if(e.type==='way')elements.set(e.id,e);
  let roads=[...elements.values()].map(makeRoad).filter(Boolean);
  const anchors=roads.filter(r=>/nguyen van linh|le hong phong/.test(norm(r.name)));
  if(!anchors.some(r=>norm(r.name).includes('nguyen van linh'))||!anchors.some(r=>norm(r.name).includes('le hong phong')))throw Error('Both named corridor roads are required');
  // Contiguous rectangle includes the core and all named road geometry, plus 400 m shopping district margin.
  const bounds=expand(bbox([[0,0],...anchors.flatMap(r=>r.pts)]),400);
  roads=roads.filter(r=>overlaps(expand(bbox(r.pts),40),bounds));
  const widths=chooseWidths(roads,roads.map(()=>null));
  roads.forEach((r,i)=>{if(widths[i].w>0)r.w=widths[i].w;if(widths[i].sw>=0)r.sw=widths[i].sw;r.w=roadW(r);r.sw=sidewalkW(r);r.widthSource=widths[i].src;delete r.tags;});
  const grid=new Grid(100);roads.forEach((r,i)=>grid.insert(i,expand(bbox(r.pts),r.w/2+1)));
  const nearby=b=>{const ids=new Set();grid.query(b,i=>ids.add(i));return [...ids].map(i=>roads[i]);};
  const tiles={};for(const key of tileKeys(bounds)){const [x,z]=key.split('_').map(Number);tiles[key]={version:VERSION,id:key,bbox:[x*CELL,z*CELL,(x+1)*CELL,(z+1)*CELL],...Object.fromEntries(LAYERS.map(k=>[k,[]]))};}
  const add=(layer,item,b)=>{for(const key of tileKeys(b))if(tiles[key])tiles[key][layer].push(item);};
  for(const r of roads) {
    add('roads',r,expand(bbox(r.pts),r.w/2));
    if(r.name)add('labels',{id:r.id,kind:'street',text:r.name,at:r.pts[0]},bbox(r.pts));
    if(r.sw>0&&!r.bridge)for(const side of [-1,1]) {
      const base={id:`${r.id}:${side}`,roadId:r.id,pts:r.pts,side,inner:r.w/2,outer:r.w/2+r.sw,rise:CURB_RISE};
      add('sidewalks',base,expand(bbox(r.pts),base.outer));add('kerbs',{...base,outer:base.inner},expand(bbox(r.pts),base.outer));
    }
  }
  const stats={rejectedRoadOverlap:0,rejectedDuplicate:0,rejectedInvalid:0,buildings:0,inferredHeights:0};
  const buildingGrid=new Grid(100),buildings=[];
  function accept(b) {
    if(!overlaps(bbox(b.p),bounds))return;
    if(b.p.length<3||absArea(b.p)<8){stats.rejectedInvalid++;return;}
    if(nearby(bbox(b.p)).some(r=>!r.bridge&&r.layer===0&&footprintOnRoad(b.p,r,.25))){stats.rejectedRoadOverlap++;return;}
    const center=centroid(b.p);let duplicate=false;
    buildingGrid.query(bbox(b.p),i=>{const q=buildings[i];if(pointInPoly(q.p,...center)||pointInPoly(b.p,...centroid(q.p)))duplicate=true;});
    if(duplicate){stats.rejectedDuplicate++;return;}
    buildingGrid.insert(buildings.length,bbox(b.p));buildings.push(b);stats.buildings++;if(b.heightSource==='inferred')stats.inferredHeights++;
    add('buildings',b,bbox(b.p));
    if(b.kind==='retail')add('labels',{id:b.id,kind:'generic',text:'Trung tâm thương mại',at:center},bbox(b.p));
  }
  // OSM wins over duplicate Overture. No business names or brand properties are exported.
  const osmBuildings=new Map(load('osm_buildings.json').filter(e=>e.type==='way').map(e=>[e.id,e]));
  if(supplement){const data=fs.readFileSync(supplement);inputs['osm_malls.json']=sha(data);const supplementData=JSON.parse(data);provenance.sources.push({source:'OSM Overpass mall extract',url:'https://overpass-api.de/api/interpreter',license:'ODbL-1.0',attribution:'? OpenStreetMap contributors',timestamp:supplementData.osm3s?.timestamp_osm_base||null});for(const e of supplementData.elements)if(e.type==='way')osmBuildings.set(e.id,e);}
  for(const e of osmBuildings.values())if((e.tags?.building||e.tags?.shop==='mall')&&e.geometry?.length>=4) {
    const t=e.tags;accept({id:`osm:way:${e.id}`,p:e.geometry.slice(0,-1).map(v=>toXZ(v.lon,v.lat)),holes:[],kind:buildingKind(t),...buildingHeight(t.height,t['building:levels'],buildingKind(t)),source:'OSM'});
  }
  for await(const line of readline.createInterface({input:fs.createReadStream(path.join(source,'buildings.ndjson')),crlfDelay:Infinity})) {
    const b=JSON.parse(line),rings=b.rings.map(r=>r.slice(0,-1).map(p=>toXZ(...p)));
    accept({id:`overture:${b.id}`,p:rings[0],holes:rings.slice(1),kind:b.subtype||b.kind||'house',...buildingHeight(b.height,b.levels,b.kind),source:'Overture'});
  }
  const water=[];
  for(const e of load('osm_water_dt.json'))if(e.type==='way'&&e.geometry?.length>=4) {
    const first=e.geometry[0],last=e.geometry.at(-1);if(first.lon!==last.lon||first.lat!==last.lat)continue;
    const item={id:`osm:way:${e.id}`,p:e.geometry.slice(0,-1).map(v=>toXZ(v.lon,v.lat)),source:'OSM'};water.push(item);add('water',item,bbox(item.p));
  }
  const cover=fs.readFileSync(path.join(source,'cover.raw'));
  if(cover.length!==provenance.width*provenance.height)throw Error('WorldCover byte length mismatch');
  const wet=p=>water.some(w=>overlaps(bbox(w.p),[...p,...p])&&pointInPoly(w.p,...p));
  const occupied=p=>{let found=false;buildingGrid.query([p[0]-1,p[1]-1,p[0]+1,p[1]+1],i=>{if(pointInPoly(buildings[i].p,...p))found=true;});return found;};
  const coverAt=p=>{const x=Math.floor((p[0]-provenance.origin[0])/provenance.step),z=Math.floor((p[1]-provenance.origin[1])/provenance.step);return x>=0&&z>=0&&x<provenance.width&&z<provenance.height?cover[z*provenance.width+x]:0;};
  const safe=(p,radius)=>![0,80,90,95].includes(coverAt(p))&&!wet(p)&&!occupied(p)&&!nearby([p[0]-radius,p[1]-radius,p[0]+radius,p[1]+radius]).some(r=>!r.bridge&&r.layer===0&&pointRoadDistance(p,r)<r.w/2+radius);
  for(const tile of Object.values(tiles)) {
    const [x,z]=tile.bbox,values=[];
    // 10 m mask, sampling existing 20 m WorldCover; this adds no source resolution.
    for(let j=0;j<25;j++)for(let i=0;i<25;i++) {
      const px=Math.floor((x+i*10+5-provenance.origin[0])/provenance.step),pz=Math.floor((z+j*10+5-provenance.origin[1])/provenance.step);
      values.push(px>=0&&pz>=0&&px<provenance.width&&pz<provenance.height?cover[pz*provenance.width+px]:0);
    }
    tile.landuse.push({id:tile.id,source:'ESA WorldCover 2021 v200',origin:[x,z],step:10,width:25,height:25,values});
  }
  const nodes=new Map();for(const r of roads)for(const p of r.pts) {const key=p.join(',');if(!nodes.has(key))nodes.set(key,{at:p,roadIds:[]});nodes.get(key).roadIds.push(r.id);}
  for(const [key,j] of nodes)if(new Set(j.roadIds).size>1)add('junctions',{id:`junction:${key}`,...j},[...j.at,...j.at]);
  for(const r of roads)if(r.sw>0&&!r.bridge&&r.layer===0) {
    let station=0;for(let i=1;i<r.pts.length;i++) {
      const a=r.pts[i-1],b=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)continue;
      for(let d=20;d<len-12;d+=30)for(const side of [-1,1])for(const kind of ['lamp','tree']) {
        const offset=kind==='tree'?treePitLine(r):furnitureLine(r),radius=kind==='tree'?.3:.15;
        const at=[a[0]+dx*d/len-dz/len*offset*side,a[1]+dz*d/len+dx/len*offset*side];
        if(!safe(at,radius))continue;
        const seed={id:`${r.id}:${i}:${d}:${side}:${kind}`,at,kind,radius,roadId:r.id,seed:parseInt(sha(`${r.id}:${station+d}:${side}`).slice(0,8),16)};
        add(kind==='tree'?'trees':'props',seed,[...at,...at]);
      }station+=len;
    }
  }
  fs.mkdirSync(path.join(out,'assets_tiles'),{recursive:true});fs.mkdirSync(path.join(out,'tiles'),{recursive:true});
  const index={};let bytes=0;for(const [key,tile] of Object.entries(tiles)) {
    const data=encode(tile);fs.writeFileSync(path.join(out,'assets_tiles',`${key}.bin`),data);bytes+=data.length;
    index[key]={bytes:data.length,sha256:sha(data),layers:LAYERS.filter(k=>tile[k].length),bbox:tile.bbox};
  }
  fs.writeFileSync(path.join(out,'tiles/index.json'),JSON.stringify(index,null,2));
  const summary={version:VERSION,cell:CELL,bounds,tiles:Object.keys(index).length,bytes,MB:bytes/1e6,roads:roads.length,...stats,layerRecords:Object.fromEntries(LAYERS.map(k=>[k,Object.values(tiles).reduce((n,t)=>n+t[k].length,0)])),sources:provenance.sources,inputs:{...inputs,...provenance.inputs},ownership:'Spatial replication; deduplicate by layer + id across resident tiles. Global metre coordinates. Do not clip footprints.',limitations:['Rectangle includes core; engine must retain core ownership until handoff.','No new survey: heights and class-default widths are estimates.','OSM water relations not assembled; WorldCover water mask remains available.','Sidewalk/kerb descriptors require engine junction trimming.','Clearance rejects entire conflicting footprint; rejected counts are recorded.']};
  fs.writeFileSync(path.join(out,'tiles/manifest.json'),JSON.stringify(summary,null,2));
  fs.writeFileSync(path.join(out,'tiles/LICENSE.txt'),'Derived database: ODbL-1.0. © OpenStreetMap contributors; Overture Maps Foundation, release 2026-09-23.0. https://www.openstreetmap.org/copyright\nWorldCover: CC BY 4.0. © ESA WorldCover project 2021. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Zanaga et al. (2022), doi:10.5281/zenodo.7254221.\n');
  return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const args=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,all)=>{if(v.startsWith('--'))a.push([v.slice(2),all[i+1]]);return a;},[]));
  if(!args.osm||!args.source||!args.out)throw Error('Usage: node tools/tiles/build.mjs --osm DIR --source PREPARED_DIR --out EXTERNAL_DIR');
  console.log(JSON.stringify(await build(args),null,2));
}
