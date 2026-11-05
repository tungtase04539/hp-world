import { TILE, R, round1, lineLength, cityxKey, absArea } from './ring_common.mjs';
import { coreExcludedCount, SQUARE } from './ring_sectors.mjs';
import { gridSegments, boundsOf } from './ring_lib/geometry.mjs';
import { waterRaster, clipRing } from './ring_water.mjs';
const motor = c => ['p','s','t','r'].includes(c);
const sum = xs => xs.reduce((n,x)=>n+x,0);
function tally(list,key,value=()=>1) {
  const out={};for(const x of list){const k=key(x);out[k]=(out[k]||0)+value(x);}return Object.fromEntries(Object.entries(out).sort(([a],[b])=>a<b?-1:1));
}
export function connectivity(graph,sectors,onlyMotor=true) {
  const edges=graph.edges.filter(e=>!onlyMotor||motor(e.c)),parent=new Map(),rank=new Map();
  const find=a=>{if(!parent.has(a)){parent.set(a,a);rank.set(a,0);}let b=a;while(parent.get(b)!==b)b=parent.get(b);while(a!==b){const next=parent.get(a);parent.set(a,b);a=next;}return b;};
  const join=(a,b)=>{a=find(a);b=find(b);if(a===b)return;if(rank.get(a)<rank.get(b))[a,b]=[b,a];parent.set(b,a);if(rank.get(a)===rank.get(b))rank.set(a,rank.get(a)+1);};
  for(const e of edges)join(e.a,e.b);
  const sm=new Map(sectors.map(s=>[s.key,s])),groups=new Map();
  for(const n of graph.nodes){if(!parent.has(n.id))continue;const id=find(n.id);if(!groups.has(id))groups.set(id,{id:n.id,nodes:0,edges:0,length:0,rings:{A:0,B:0,core:0,outside:0},bbox:{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity}});const g=groups.get(id);g.id=Math.min(g.id,n.id);g.nodes++;g.bbox.minX=Math.min(g.bbox.minX,n.x);g.bbox.maxX=Math.max(g.bbox.maxX,n.x);g.bbox.minZ=Math.min(g.bbox.minZ,n.z);g.bbox.maxZ=Math.max(g.bbox.maxZ,n.z);}
  for(const e of edges){
    const g=groups.get(find(e.a));g.edges++;g.length+=e.len;for(const p of e.pts){g.bbox.minX=Math.min(g.bbox.minX,p[0]);g.bbox.maxX=Math.max(g.bbox.maxX,p[0]);g.bbox.minZ=Math.min(g.bbox.minZ,p[1]);g.bbox.maxZ=Math.max(g.bbox.maxZ,p[1]);}
    for(const s of gridSegments(e.pts,TILE)){const key=sm.get(s.key)?.ring||(Math.hypot(...s.mid)<R.CORE?'core':'outside');g.rings[key]+=s.len;}
  }
  const components=[...groups.values()].sort((a,b)=>b.length-a.length||a.id-b.id),largest=components[0]||null,total=sum(components.map(g=>g.length));
  const perRing={};for(const ring of ['A','B']){const length=sum(components.map(g=>g.rings[ring]));perRing[ring]={length:round1(length),largestLength:round1(largest?.rings[ring]||0),largestShare:length?(largest?.rings[ring]||0)/length:0};}
  const outside=components.slice(1).filter(g=>g.length>=200);
  const clean=g=>({id:g.id,nodes:g.nodes,edges:g.edges,length:round1(g.length),bbox:g.bbox});
  return {nodes:parent.size,edges:edges.length,components:components.length,totalLength:round1(total),largest:largest?clean(largest):null,largestShare:total?largest.length/total:0,perRing,islandsAtLeast200m:outside.length,islandsTop30:outside.slice(0,30).map(clean)};
}
function pieceTotals(records,alley=false) {
  const rows={};for(const p of records){const k=`${p.ring}:${alley?p.kind:p.c}`;if(!rows[k])rows[k]={ring:p.ring,class:alley?p.kind:p.c,pieces:0,length:0};rows[k].pieces++;rows[k].length+=lineLength(p.pts);}return Object.entries(rows).sort(([a],[b])=>a<b?-1:1).map(([,v])=>({...v,length:round1(v.length)}));
}
export function sectorStats(sectors,roads,graph,bridges,water,features,terrain) {
  const tm=new Map(terrain.stats.map(s=>[s.key,s])),records=sectors.map(s=>({key:s.key,roads:{p:0,s:0,t:0,r:0,w:0},alleys:{0:0,1:0,2:0,3:0,4:0},junctions:0,bridges:0,water:{osm:0,terrain:tm.get(s.key).wet},terrain:Object.fromEntries(Object.entries(tm.get(s.key)).filter(([k])=>k!=='key')),landuse:{},poi:{},places:[]}));
  const byKey=new Map(records.map(s=>[s.key,s]));
  for(const p of roads.roads)for(const q of gridSegments(p.pts)){const row=byKey.get(q.key);if(row)row.roads[p.c]+=q.len;}
  for(const p of roads.alleys)for(const q of gridSegments(p.pts)){const row=byKey.get(q.key);if(row)row.alleys[p.kind]+=q.len;}
  const degree=new Map();for(const e of graph.edges){degree.set(e.a,(degree.get(e.a)||0)+1);degree.set(e.b,(degree.get(e.b)||0)+1);}
  for(const n of graph.nodes)if(degree.get(n.id)>=3){const row=byKey.get(cityxKey(n.x,n.z));if(row)row.junctions++;}
  for(const b of bridges.bridges)for(const key of new Set(b.sectors)){const row=byKey.get(key);if(row)row.bridges++;}
  const raster=waterRaster(water.polygons,20,SQUARE),cells=new Map(),wet=new Map();
  const accumulate=(r,fn)=>{for(let j=0;j<r.height;j++)for(let i=0;i<r.width;i++){const key=cityxKey(r.bounds.minX+(i+.5)*r.step,r.bounds.minZ+(j+.5)*r.step);if(byKey.has(key))fn(key,r.data[j*r.width+i]);}};
  accumulate(raster,(key,v)=>{cells.set(key,(cells.get(key)||0)+1);wet.set(key,(wet.get(key)||0)+v);});
  for(const row of records)row.water.osm=(wet.get(row.key)||0)/cells.get(row.key);
  const kinds=[...new Set(features.landuse.map(p=>p.kind))].sort();
  for(const kind of kinds){const r=waterRaster(features.landuse.filter(p=>p.kind===kind).map(p=>({...p,kind:'landuse'})),20,SQUARE),totals=new Map();accumulate(r,(key,v)=>{if(v)totals.set(key,(totals.get(key)||0)+1);});for(const [key,n] of totals)byKey.get(key).landuse[kind]=n/cells.get(key);}
  for(const p of features.poi){const row=byKey.get(cityxKey(p.x,p.z));if(row)row.poi[p.kind]=(row.poi[p.kind]||0)+1;}
  for(let i=0;i<records.length;i++){
    const row=records[i],sector=sectors[i];row.places=features.places.filter(p=>p.name).map(p=>({name:p.name,id:p.id,d:Math.hypot(p.x-sector.cx,p.z-sector.cz)})).sort((a,b)=>a.d-b.d||a.id.localeCompare(b.id)).slice(0,3).map(p=>p.name);
    for(const group of [row.roads,row.alleys])for(const key in group)group[key]=round1(group[key]);
  }
  return {result:{schema:'hp.ring.stats_osm/1',stats:records},raster,rasterCells:Object.fromEntries(cells),rasterWet:Object.fromEntries(wet)};
}
function droppedWaterStats(dropped,sectors) {
  const perKind={},perSector={};
  for(const p of dropped){if(!perKind[p.kind])perKind[p.kind]={count:0,area:0};perKind[p.kind].count++;perKind[p.kind].area+=p.area;const b=boundsOf(p.outer);
    for(const s of sectors){const x=s.x*TILE,z=s.z*TILE;if(b.maxX<=x||b.minX>=x+TILE||b.maxZ<=z||b.minZ>=z+TILE)continue;const outer=clipRing(p.outer,x,x+TILE,z,z+TILE),holes=p.holes.map(h=>clipRing(h,x,x+TILE,z,z+TILE));const area=absArea(outer)-sum(holes.map(absArea));if(area<=0)continue;if(!perSector[s.key])perSector[s.key]={};if(!perSector[s.key][p.kind])perSector[s.key][p.kind]={count:0,area:0};perSector[s.key][p.kind].count++;perSector[s.key][p.kind].area+=area;}}
  for(const v of Object.values(perKind))v.area=round1(v.area);for(const row of Object.values(perSector))for(const v of Object.values(row))v.area=round1(v.area);
  return {count:dropped.length,area:round1(sum(dropped.map(p=>p.area))),perKind,perSector};
}
export function validate(sectors,roadResult,waterResult,featureResult,terrain,statResult,duplicates) {
  const {roads,graph,bridges}=roadResult,water=waterResult.result,features=featureResult.result,stats=statResult.result.stats;
  const motorGraph=connectivity(graph,sectors,true),allGraph=connectivity(graph,sectors,false),motorCells=new Set();
  for(const e of graph.edges)if(motor(e.c))for(const p of gridSegments(e.pts))motorCells.add(p.key);
  const noMotor=stats.filter(s=>s.terrain.land>.5&&!motorCells.has(s.key)).map(s=>s.key);
  const kindRows=Object.entries(Object.groupBy(water.polygons,p=>p.kind)).sort(([a],[b])=>a<b?-1:1).map(([kind,ps])=>({kind,count:ps.length,area:round1(sum(ps.map(p=>p.area))),holes:sum(ps.map(p=>p.holes.length))}));
  const perRing={};
  for(const ring of ['A','B']){const keys=new Set(sectors.filter(s=>s.ring===ring).map(s=>s.key)),ss=stats.filter(s=>keys.has(s.key)),cells=sum(ss.map(s=>statResult.rasterCells[s.key])),wet=sum(ss.map(s=>statResult.rasterWet[s.key]));perRing[ring]={sectors:ss.length,osmCells:cells,osmWetCells:wet,osmShare:wet/cells,terrainSamples:ss.length*900,terrainShare:sum(ss.map(s=>s.terrain.wet))/ss.length,outsideWorldShare:sum(ss.map(s=>s.terrain.outsideWorld))/ss.length};}
  return {schema:'hp.ring.validation_osm/1',sectors:{count:sectors.length,rings:tally(sectors,s=>s.ring),excludedCore:coreExcludedCount(),crosses:Object.fromEntries([1600,1750,1760,1850,6000,10000].map(r=>[r,sectors.filter(s=>s.crosses.includes(r)).length])),bounds:SQUARE,cityx:sectors.filter(s=>s.cityx).length,world:tally(sectors,s=>s.world),reachesOutsideWorld:sectors.filter(s=>s.world!=='in').length},duplicates,
    roads:{count:roads.roads.length,alleys:roads.alleys.length,areas:roads.areas.length,byRingClass:pieceTotals(roads.roads),byRingKind:pieceTotals(roads.alleys,true),bridgeValuesEnteringPieces:roadResult.bridgeValues,names:roadResult.names},
    graph:{nodes:graph.nodes.length,edges:graph.edges.length},bridges:{count:bridges.bridges.length,anchors:roadResult.anchors},
    water:{polygons:water.polygons.length,byKind:kindRows,smallDropped:droppedWaterStats(waterResult.dropped,sectors),unclosable:waterResult.unclosable,waterways:waterResult.waterways.lines.length,coast:waterResult.waterways.coast.length,names:waterResult.names,perRing},
    features:{landuse:features.landuse.length,landuseArea:tally(features.landuse,p=>p.kind,p=>p.area),poi:features.poi.length,poiKinds:tally(features.poi,p=>p.kind),places:features.places.length,rail:features.rail.length,diagnostics:featureResult.diagnostics},
    terrain:{step:15,sectors:sectors.length,samples:sectors.length*900,rawBytes:terrain.buffer.length,min:Math.min(...terrain.stats.map(s=>s.min)),max:Math.max(...terrain.stats.map(s=>s.max)),reliefIncluded:false},
    connectivity:{motor:motorGraph,all:allGraph,sectorsLandOverHalfNoMotor:noMotor}};
}
