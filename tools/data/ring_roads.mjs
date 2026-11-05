import fs from 'node:fs';
import path from 'node:path';
import { osmTraffic } from '../../js/traffic_rules.js';
import { WORLD_BOUNDS as WORLD, isWater } from '../../js/terrain.js';
import { R,TILE,CITYX_BOUNDS,cityxKey,cityxInBounds,round1,roundPts,lineLength,writeGz,writeJSON,contentSha } from './ring_common.mjs';
import { buildSectors, coreCell } from './ring_sectors.mjs';
import { readFamily, projectGeometry, filterName } from './ring_lib/osm.mjs';
import { pointInPolygon, polygonIndex } from './ring_water.mjs';
import { pointSegment, segmentIntersection, sampleLine, midpoint, boundsOf, overlap, worldStatus, gridSegments } from './ring_lib/geometry.mjs';
export { filterName };
const CITY_CLASS={primary:'p',primary_link:'p',secondary:'s',secondary_link:'s',tertiary:'t',tertiary_link:'t',residential:'r',unclassified:'r',service:'h'};
const RING_CLASS={...CITY_CLASS,trunk:'p',trunk_link:'p',motorway:'p',motorway_link:'p',pedestrian:'w'};
const CITY_ALLEY={service:0,footway:1,path:2,living_street:3};
const RING_ALLEY={...CITY_ALLEY,track:4};
export const graphClass = tags => RING_ALLEY[tags.highway]!==undefined?'h'+RING_ALLEY[tags.highway]:RING_CLASS[tags.highway];
export function loadRoadsDT(file=new URL('../../js/mapdata.js',import.meta.url)) {
  return JSON.parse(fs.readFileSync(file,'utf8').match(/export const ROADS_DT = (.*);/)[1]);
}
function coveredIndex(dt) {
  const existing=new Map();for(const r of dt){const id=String(r.id).split(':')[0];if(!existing.has(id))existing.set(id,[]);existing.get(id).push(...r.pts.slice(1).map((p,j)=>[r.pts[j],p]));}return existing;
}
function rawNode(p,way,raw) {
  for(let i=0;i<raw.length;i++)if(Math.hypot(p[0]-raw[i][0],p[1]-raw[i][1])<=.05)return way.nodes?.[i]??null;
  return null;
}
export function extractPieces(elements,roadsDT=[],opts={}) {
  const mode=opts.mode||'ring',city=mode==='cityx',bounds=opts.cityxBounds||CITYX_BOUNDS;
  const sectors=opts.sectors||(!city?buildSectors():[]),sm=opts.sectorMap||new Map(sectors.map(s=>[s.key,s]));
  const existing=coveredIndex(roadsDT),classMap=city?CITY_CLASS:RING_CLASS,alleyMap=city?CITY_ALLEY:RING_ALLEY;
  const ways=[...new Map(elements.map(w=>[w.id,w])).values()];if(!city)ways.sort((a,b)=>a.id-b.id);
  const roads=[],alleys=[],areas=[],names=opts.names||{kept:0,dropped:0};
  for(const way of ways){
    const tags=way.tags||{},alley=alleyMap[tags.highway],c=classMap[tags.highway];
    if((!c&&alley===undefined)||!way.geometry||tags.bridge==='yes'||tags.tunnel==='yes'||tags.access==='private'||tags.footway==='sidewalk')continue;
    const P=projectGeometry(way.geometry),pieces=[];let run=[],start=null,end=null;
    const flush=()=>{if(run.length>1)pieces.push({pts:run,start,end});run=[];start=end=null;};
    for(let j=0;j<P.length-1;j++){
      const a=P[j],b=P[j+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12));
      for(let k=0;k<n;k++){
        const point=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],p=point(k/n),q=point((k+1)/n),m=point((k+.5)/n);
        const covered=(existing.get(String(way.id))||[]).some(([a,b])=>pointSegment(m,a,b).distance<5);
        const region=city?m[0]>=bounds.minX&&m[0]<=bounds.maxX&&m[1]>=bounds.minZ&&m[1]<=bounds.maxZ:sm.has(cityxKey(...m));
        if(Math.hypot(...m)<(alley===undefined?R.ROAD:R.ALLEY)||!region||covered){flush();continue;}
        if(!run.length){run.push(p.map(round1));start=p;}run.push(q.map(round1));end=q;
      }
    }
    flush();
    const name=!city&&pieces.length?filterName(tags.name,names):null;
    for(const {pts,start,end} of pieces){
      const lanes=Number(tags.lanes)||0,w=Number.parseFloat(tags.width)||((c==='p'||c==='s')&&lanes>=3?Math.min(28,lanes*3.2):undefined);
      let rec;
      if(alley!==undefined)rec={id:way.id,kind:alley,w:Math.max(1.2,Math.min(5,Number.parseFloat(tags.width)||(alley===0||alley===4?3:alley===3?4:1.8))),pts};
      else rec={id:way.id,c,pts,...(w>0?{w}:{}),traffic:osmTraffic(tags)};
      if(!city){
        rec.hw=tags.highway;if(name)rec.name=name;if(tags.ref)rec.ref=tags.ref;
        if(tags.layer!==undefined&&Number.isInteger(Number(tags.layer)))rec.layer=Number(tags.layer);
        rec.n0=rawNode(start,way,P);rec.n1=rawNode(end,way,P);rec.sector=cityxKey(...pts[0]);
        const [ix,iz]=rec.sector.split(',').map(Number);
        rec.ring=sm.get(rec.sector)?.ring||(Math.hypot((ix+.5)*TILE,(iz+.5)*TILE)<R.AB?'A':'B');rec.inCityx=cityxInBounds(...pts[0]);
      }
      (alley===undefined?roads:alleys).push(rec);
    }
  }
  for(const way of ways){
    const tags=way.tags||{},kind=tags.amenity==='parking'?4:/^(park|garden)$/.test(tags.leisure)||/^(grass|meadow|forest)$/.test(tags.landuse)?2:/^(brownfield|construction)$/.test(tags.landuse)?3:-1;
    if(kind<0||!way.geometry||way.geometry.length<4||tags.building)continue;
    const pts=roundPts(projectGeometry(way.geometry));
    if(Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])>1)continue;
    pts.pop();
    if(pts.some(p=>Math.hypot(...p)>R.ALLEY&&(city?p[0]>bounds.minX&&p[0]<bounds.maxX&&p[1]>bounds.minZ&&p[1]<bounds.maxZ:sm.has(cityxKey(...p)))))areas.push({id:way.id,kind,pts});
  }
  return {roads,alleys,areas};
}
export function serializeCityx(r){return '// Generated by tools/process_osm.mjs --cityx.\n// CITYX-only OSM roads, alleys and areas; never imported by runtime game modules.\nexport const CITYX_ROADS = '+JSON.stringify(r.roads)+';\nexport const CITYX_ALLEYS = '+JSON.stringify(r.alleys)+';\nexport const CITYX_AREAS = '+JSON.stringify(r.areas)+';\n';}
function scopeWays(elements,sectors) {
  const sm=new Set(sectors.map(s=>s.key));
  return elements.filter(e=>e.type==='way'&&graphClass(e.tags||{})&&e.geometry?.length>=2&&projectGeometry(e.geometry).some(p=>sm.has(cityxKey(...p))||coreCell(...p))).sort((a,b)=>a.id-b.id);
}
export function buildGraph(elements,opts={}) {
  const ways=scopeWays(elements,opts.sectors||buildSectors()),counts=new Map();
  for(const w of ways)for(const n of new Set(w.nodes||[]))counts.set(n,(counts.get(n)||0)+1);
  const nodeMap=new Map(),edges=[],names=opts.names||{kept:0,dropped:0};
  for(const w of ways){
    if(!w.nodes||w.nodes.length!==w.geometry.length)throw Error(`way ${w.id}: node/geometry alignment`);
    const pts=projectGeometry(w.geometry),nodes=w.nodes,idx=[0],tags=w.tags||{},name=filterName(tags.name,names);
    for(let i=1;i<nodes.length-1;i++)if(counts.get(nodes[i])>=2)idx.push(i);idx.push(nodes.length-1);
    for(let s=0;s<idx.length-1;s++){
      const i=idx[s],j=idx[s+1],raw=pts.slice(i,j+1);
      edges.push({w:w.id,s,a:nodes[i],b:nodes[j],c:graphClass(tags),hw:tags.highway,len:round1(lineLength(raw)),ow:osmTraffic(tags).oneway,br:tags.bridge||0,tn:tags.tunnel||0,layer:Number.parseInt(tags.layer,10)||0,name,pts:roundPts(raw)});
      for(const k of [i,j])if(!nodeMap.has(nodes[k]))nodeMap.set(nodes[k],{id:nodes[k],x:round1(pts[k][0]),z:round1(pts[k][1])});
    }
  }
  return {schema:'hp.ring.graph/1',nodes:[...nodeMap.values()].sort((a,b)=>a.id-b.id),edges};
}
export function sampleTerrainWet(geometry) {
  let wet=0,samples=0;for(const p of sampleLine(projectGeometry(geometry))){wet+=+isWater(...p);samples++;}return {wet,samples};
}
export function buildBridges(elements,water={polygons:[],lines:[]},opts={}) {
  const sectors=opts.sectors||buildSectors(),names=opts.names||{kept:0,dropped:0},out=[];
  const polygons=water.polygons.filter(p=>p.kind!=='wetland').map(p=>({p,box:boundsOf(p.outer)}));
  const lineDefs=water.lines.map(l=>({l,box:boundsOf(l.pts)}));
  const index=polygonIndex(water.polygons),pieceIds=opts.pieceIds||new Set();
  for(const w of scopeWays(elements,sectors)){
    const tags=w.tags||{};if(!tags.bridge||tags.bridge==='no')continue;
    const pts=projectGeometry(w.geometry),box=boundsOf(pts),samples=[...sampleLine(pts)],crossings=[],crossPoints=[],polyHits=[];
    for(const {p,box:pb} of polygons){
      if(!overlap(box,pb))continue;
      const wet=samples.filter(q=>pointInPolygon(...q,p.outer,p.holes));
      const intersections=[];
      for(let i=1;i<pts.length;i++)for(const ring of [p.outer,...p.holes])for(let j=0;j<ring.length;j++){
        const v=segmentIntersection(pts[i-1],pts[i],ring[j],ring[(j+1)%ring.length]);if(v)intersections.push(v);
      }
      if(wet.length||intersections.length){crossings.push({kind:'polygon',id:p.id,name:p.name});crossPoints.push(...wet,...intersections);polyHits.push({p,wet:wet.length});}
    }
    for(const {l,box:lb} of lineDefs){
      if(!overlap(box,lb))continue;let intersects=false;
      for(let i=1;i<pts.length;i++)for(let j=1;j<l.pts.length;j++){const q=segmentIntersection(pts[i-1],pts[i],l.pts[j-1],l.pts[j]);if(q){crossPoints.push(q);intersects=true;}}
      if(intersects)crossings.push({kind:'waterway',id:l.id,name:l.name});
    }
    polyHits.sort((a,b)=>b.wet-a.wet||(a.p.id<b.p.id?-1:1));
    let river=polyHits.find(x=>x.p.name)?.p.name||null;
    if(!river){
      let nearest=150;
      for(const {l} of lineDefs){if(!l.name)continue;for(const q of crossPoints)for(let i=1;i<l.pts.length;i++){const d=pointSegment(q,l.pts[i-1],l.pts[i]).distance;if(d<nearest){nearest=d;river=l.name;}}}
    }
    const sec=[...new Set([...gridSegments(pts)].map(s=>s.key))];
    const osmWet=samples.reduce((n,q)=>n+index.wet(...q),0),terrainWet=sampleTerrainWet(w.geometry);
    out.push({id:w.id,name:filterName(tags.name,names),hw:tags.highway,c:graphClass(tags),bridge:tags.bridge,layer:Number.parseInt(tags.layer,10)||0,len:round1(lineLength(pts)),sectors:sec,crossings,river,osmWet:samples.length?osmWet/samples.length:0,terrainWet:terrainWet.samples?terrainWet.wet/terrainWet.samples:0,world:worldStatus(pts,WORLD),inPieces:pieceIds.has(w.id)});
  }
  return out;
}
export function checkAnchors(anchors,elements,bridges) {
  const currentTerrain=contentSha(new URL('../../js/terrain.js',import.meta.url).pathname),currentMap=contentSha(new URL('../../js/mapdata.js',import.meta.url).pathname);
  const pinned=currentTerrain===anchors.terrainSha256&&currentMap===anchors.mapdataSha256;
  const rows=[];
  for(const a of anchors.ways){
    const sampler=sampleTerrainWet(a.geometry);
    if(pinned&&(sampler.wet!==a.terrainWet.wet||sampler.samples!==a.terrainWet.samples))throw Error(`anchor sampler mismatch ${a.id}`);
    let way=elements.find(w=>w.type==='way'&&w.id===a.id),match='id';
    if(!way){match='name';way=elements.filter(w=>w.type==='way'&&w.tags?.name?.normalize('NFC')===a.name&&w.geometry?.length).map(w=>({w,d:Math.hypot(...midpoint(projectGeometry(w.geometry)).map((v,i)=>v-a.midXZ[i]))})).filter(x=>x.d<=300).sort((a,b)=>a.d-b.d)[0]?.w;}
    if(!way)throw Error(`anchor bridge missing ${a.id}`);
    const identical=way.geometry.length===a.geometry.length&&way.geometry.every((g,i)=>Math.abs(g.lat-a.geometry[i].lat)<=1e-7&&Math.abs(g.lon-a.geometry[i].lon)<=1e-7);
    const pp=projectGeometry(way.geometry),ap=projectGeometry(a.geometry);
    const oldNodes=new Map(a.nodes.map((id,i)=>[id,ap[i]])),newNodes=new Map(way.nodes.map((id,i)=>[id,pp[i]]));let displacement=0;
    for(const [id,p] of newNodes){const old=oldNodes.get(id);displacement=Math.max(displacement,old?Math.hypot(p[0]-old[0],p[1]-old[1]):Math.min(...ap.slice(1).map((q,i)=>pointSegment(p,ap[i],q).distance)));}
    for(const [id,p] of oldNodes)if(!newNodes.has(id))displacement=Math.max(displacement,Math.min(...pp.slice(1).map((q,i)=>pointSegment(p,pp[i],q).distance)));
    const now=sampleTerrainWet(way.geometry),bridge=bridges.find(b=>b.id===way.id);
    if(!bridge)throw Error(`anchor bridge outside prepared scope ${way.id}`);
    if(pinned&&identical&&(now.wet!==a.terrainWet.wet||now.samples!==a.terrainWet.samples))throw Error(`identical anchor wet count mismatch ${a.id}`);
    const required=!!a.expectRiver&&a.expectRiver!=='outside WORLD';
    if(required&&bridge.river!==a.expectRiver)throw Error(`anchor river mismatch ${a.id}: ${bridge.river}`);
    rows.push({id:a.id,matchedId:way.id,name:a.name,match,geometryIdentical:identical,oldVertices:ap.length,newVertices:pp.length,displacementMethod:'matched OSM node displacement; added/removed vertices to other polyline',maxVertexDisplacementM:round1(displacement),samplerPinned:pinned,sampler,oldTerrainWet:a.terrainWet,newTerrainWet:now,river:bridge.river,expectRiver:a.expectRiver});
  }
  return rows;
}
export function buildRoads(inputDir,outDir='tools/data/ring',opts={}) {
  const fam=opts.family||readFamily(inputDir,'hw'),poi=opts.poiFamily||readFamily(inputDir,'poi'),sectors=opts.sectors||buildSectors();
  const names={pieces:{kept:0,dropped:0},graph:{kept:0,dropped:0},bridges:{kept:0,dropped:0}};
  const pieces=extractPieces(fam.elements,loadRoadsDT(),{mode:'ring',sectors,names:names.pieces});
  pieces.areas=extractPieces(poi.elements.filter(e=>e.type==='way'),[],{mode:'ring',sectors}).areas;
  const roads={schema:'hp.ring.roads/1',...pieces},graph=buildGraph(fam.elements,{sectors,names:names.graph});
  const pieceIds=new Set([...pieces.roads,...pieces.alleys].map(p=>p.id));
  const bridges=buildBridges(fam.elements,opts.water||{polygons:[],lines:[]},{sectors,pieceIds,names:names.bridges});
  const bridgeValues={};for(const w of fam.elements)if(w.tags?.bridge&&pieceIds.has(w.id))bridgeValues[w.tags.bridge]=(bridgeValues[w.tags.bridge]||0)+1;
  const anchors=checkAnchors(JSON.parse(fs.readFileSync(path.join(inputDir,'anchors/bridge_anchors_20260715.json'))),fam.elements,bridges);
  if(outDir){writeGz(path.join(outDir,'roads.json.gz'),roads);writeGz(path.join(outDir,'graph.json.gz'),graph);writeJSON(path.join(outDir,'bridges.json'),{schema:'hp.ring.bridges/1',bridges});}
  return {roads,graph,bridges:{schema:'hp.ring.bridges/1',bridges},duplicate:fam.duplicate,bridgeValues,names,anchors};
}
