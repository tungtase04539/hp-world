import path from 'node:path';
import { writeGz, toXZ, round1, roundPts, absArea } from './ring_common.mjs';
import { readFamily, filterName, projectGeometry } from './ring_lib/osm.mjs';
import { closedGeo, polygonGeometry, stitchRelations, pointInPolygon } from './ring_water.mjs';
import { polygonCentroid, boundsOf, contains, midpoint, clipLine } from './ring_lib/geometry.mjs';
import { SQUARE } from './ring_sectors.mjs';
const AMENITY={marketplace:'market',bus_station:'bus_station',ferry_terminal:'ferry_terminal',fuel:'fuel',school:'school',kindergarten:'kindergarten',college:'college',university:'university',hospital:'hospital',clinic:'clinic',place_of_worship:'worship',townhall:'townhall',police:'police',fire_station:'fire_station',post_office:'post_office',parking:'parking',grave_yard:'cemetery'};
const PUBLIC=new Set(['market','bus_station','ferry_terminal','bus_stop','platform','stop_position','pt_station','rail_station','airport','school','kindergarten','college','university','hospital','worship','townhall','park']);
const LEISURE=new Set(['park','garden','pitch','sports_centre','stadium','playground']);
const NATURAL=new Set(['wood','scrub','grassland','sand','beach','bare_ground']);
function classification(t) {
  if(AMENITY[t.amenity])return {kind:AMENITY[t.amenity],cat:t.amenity,amenity:true};
  if(t.highway==='bus_stop')return {kind:'bus_stop',cat:t.highway};
  if(['platform','stop_position','station'].includes(t.public_transport))return {kind:t.public_transport==='station'?'pt_station':t.public_transport,cat:t.public_transport};
  if(['station','halt'].includes(t.railway))return {kind:'rail_station',cat:t.railway};
  if(['aerodrome','terminal'].includes(t.aeroway))return {kind:'airport',cat:t.aeroway};
  if(['pier','works','wastewater_plant'].includes(t.man_made))return {kind:t.man_made==='wastewater_plant'?'wastewater':t.man_made,cat:t.man_made};
  if(t.shop!==undefined)return {kind:'shop',cat:t.shop};
  if(t.harbour!==undefined)return {kind:'harbour',cat:t.harbour};
  if(t.industrial!==undefined)return {kind:'industrial',cat:t.industrial};
  if(LEISURE.has(t.leisure))return {kind:t.leisure,cat:t.leisure};
  if(NATURAL.has(t.natural))return {kind:t.natural,cat:t.natural};
  return null;
}
function position(e,geometry=null) {
  if(e.type==='node')return toXZ(e.lon,e.lat);
  if(geometry){
    const outerArea=absArea(geometry.outer),oc=polygonCentroid(geometry.outer);let area=outerArea,x=oc[0]*area,z=oc[1]*area;
    for(const h of geometry.holes){const a=absArea(h),c=polygonCentroid(h);area-=a;x-=a*c[0];z-=a*c[1];}
    return area>0?[x/area,z/area]:oc;
  }
  if(e.geometry?.length)return midpoint(projectGeometry(e.geometry));
  return null;
}
export function extractFeatures(elements) {
  const diagnostics={unclosable:[],names:{kept:0,dropped:0},nonPublicNamesOmitted:0},geometries=new Map();
  for(const e of elements){
    if(e.type==='way'&&closedGeo(e.geometry)){const p=polygonGeometry(e.geometry,[],{clip:false});if(p)geometries.set('w'+e.id,[p]);}
    if(e.type==='relation'){
      const parts=stitchRelations([e],diagnostics.unclosable).map(s=>polygonGeometry(s.outer,s.holes,{clip:false})).filter(Boolean);
      if(parts.length)geometries.set('r'+e.id,parts);
    }
  }
  const landuse=[],places=[],poi=[],rail=[];
  const key=e=>e.type[0]+e.id;
  const village=elements.filter(e=>e.type==='node'&&['village','hamlet'].includes(e.tags?.place)).map(e=>toXZ(e.lon,e.lat));
  const harbour=elements.filter(e=>e.tags?.harbour!==undefined).flatMap(e=>{const ps=geometries.get(key(e));return ps?.length?ps.map(p=>position(e,p)):[position(e)];}).filter(Boolean);
  for(const e of elements){
    const t=e.tags||{},parts=geometries.get(key(e))||[];
    if(t.landuse||['port','shipyard'].includes(t.industrial))for(const p of parts){
      const box=boundsOf(p.outer),inside=q=>contains(box,...q)&&pointInPolygon(...q,p.outer,p.holes);
      let kind=t.landuse||'industrial';
      if(t.landuse==='residential'&&(['rural','village'].includes(t.residential)||village.some(inside)))kind='residential-village';
      if(['port','harbour'].includes(t.landuse)||['port','shipyard'].includes(t.industrial)||t.landuse==='industrial'&&harbour.some(inside))kind='port';
      const osm={landuse:t.landuse||null};if(t.residential!==undefined)osm.residential=t.residential;if(t.industrial!==undefined)osm.industrial=t.industrial;
      landuse.push({id:key(e),osm,kind,outer:p.outer,holes:p.holes,area:p.area});
    }
    if(e.type==='node'&&t.place){
      const [x,z]=position(e),name=filterName(t.name,diagnostics.names);
      places.push({id:key(e),place:t.place,name,x:round1(x),z:round1(z)});
    }
    const spec=classification(t);
    if(spec){
      const name=PUBLIC.has(spec.kind)?filterName(t.name,diagnostics.names):null;
      if(!PUBLIC.has(spec.kind)&&t.name)diagnostics.nonPublicNamesOmitted++;
      for(const p of parts.length?parts:[null]){
        const pos=position(e,p);if(!pos)continue;
        poi.push({id:key(e),kind:spec.kind,cat:spec.cat,x:round1(pos[0]),z:round1(pos[1]),poly:p&&(spec.amenity||p.area<=500000)?p.outer:null,area:p?.area||0,name});
      }
    }
    if(e.type==='way'&&['rail','light_rail'].includes(t.railway)&&e.geometry?.length>=2)for(const pts of clipLine(projectGeometry(e.geometry),SQUARE))rail.push({id:e.id,kind:t.railway,pts:roundPts(pts)});
  }
  for(const a of [landuse,places,poi,rail])a.sort((a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);
  return {result:{schema:'hp.ring.features/1',landuse,places,poi,rail},diagnostics};
}
export function buildFeatures(inputDir,outDir='tools/data/ring') {
  const fam=readFamily(inputDir,'poi'),out=extractFeatures(fam.elements);
  if(outDir)writeGz(path.join(outDir,'features.json.gz'),out.result);
  return {...out,duplicate:fam.duplicate};
}
if(import.meta.url===`file://${process.argv[1]}`)buildFeatures(process.argv[2],process.argv[3]);
