import fs from 'node:fs';
import path from 'node:path';
import {register} from 'node:module';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {validateCityxGfx,decodeCityxDocument,decodeCityxBuffer} from '../../gfx/cityx_schema.mjs';
import {groundHeightNoDeck,groundHeight,isWater,ELEVATED_RI,BRIDGES} from '../../../js/terrain.js';
import {decodeRB,STYLE,FP_FIELDS,FP_ENUMS,EDGE,heightOf} from '../../../js/buildings_data.js';
import {legacyRS} from '../../../js/gfx/kits/types.js';
import {RB_B64} from '../../../js/buildings_real.js';
import {ROADS_DT,MEDIANS,PARKS,BRIDGE_WAYS} from '../../../js/mapdata.js';
import {buildRoadNet} from '../../../js/roadnet.js';
import {trimRoadEnds} from '../../../js/roadgraph.js';
import {SIDEWALK_BY_ROAD,SIDEWALK_DEFAULT} from '../../../js/sidewalks.js';
import * as MARK from '../../../js/roadmarks.js';
import {CITYX_ROADS,CITYX_ALLEYS} from '../../data/cityx_osm.mjs';
import {STREET_RULES} from '../../../js/gfx/street/street_data.js';
import {Grid,bbox} from '../../bgeom.mjs';
import {buildFacadeAtlas,MOD,SIGN_CELLS} from '../../../js/facade_atlas.js';
import {hash32} from '../../../js/gfx/kits/variant.js';
import {fallbackPixels} from '../../../js/gfx/kits/cards.js';
import MATERIALS from '../../../content/gfx/materials.json' with {type:'json'};
const catalogMaterialIds=new Set(MATERIALS.materials.map(m=>m.uid));
import {cityxLodRecords,cityxBudget,cityxSelect} from '../../../js/cityx_policy.js';
register('../../cityx_node_loader.mjs',import.meta.url);
const {createCityxPropAssets,cityxPropCost}=await import('../../../js/cityx_materials.js');
const {makeDeckIndex}=await import('../../../js/bridges.js');
buildFacadeAtlas(64,{layoutOnly:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const readGz=f=>JSON.parse(gunzipSync(fs.readFileSync(f)));
const round=v=>Math.round(v*100)/100;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const finite=v=>Number.isFinite(v);
const styleNames=Object.fromEntries(Object.entries(STYLE).map(([name,value])=>[value,name]));
const add=(a,b)=>{for(const k of Object.keys(b))a[k]=(a[k]||0)+b[k];return a;};
const csvFields=line=>{const a=[];let word='',quoted=false;for(let i=0;i<line.length;i++){if(line[i]==='"'){if(quoted&&line[i+1]==='"'){word+='"';i++;}else quoted=!quoted;}else if(line[i]===','&&!quoted){a.push(word);word='';}else word+=line[i];}a.push(word);return a;};
function rawBandStyle(rb,index,plan){
  const fpIndex=rb.fpE?.[index]??-1,fp=fpIndex<0?null:Object.fromEntries(FP_FIELDS.map(k=>{const v=rb.fp[k][fpIndex];return [k,FP_ENUMS[k]?FP_ENUMS[k][v]??null:v===255?null:v];}));
  let frontage=0;for(let v=rb.vStart[index];v<rb.vStart[index+1];v++)if(rb.edge[v]===EDGE.FRONT){const next=v+1===rb.vStart[index+1]?rb.vStart[index]:v+1;frontage=Math.max(frontage,Math.hypot(rb.x[next]-rb.x[v],rb.z[next]-rb.z[v]));}
  return legacyRS({floors:rb.floors[index],area:plan.area,legacyFrontage:frontage,rb:{styleName:styleNames[rb.style[index]],fp}});
}
// Independent join oracle: starts at raw WKT/UUID, never calls the generator,
// loadCityx, recordsFromGenerated, prepare or an output-provided source join.
export function rawSourceOracle(csv){
  const lines=fs.readFileSync(csv,'utf8').split(/\r?\n/),header=csvFields(lines.shift()),rows=new Map(),ux=111320*Math.cos(20.85750*Math.PI/180);let total=0;
  for(const line of lines){if(!line)continue;total++;const values=csvFields(line),r=Object.fromEntries(header.map((k,i)=>[k,values[i]])),ring=r.wkt?.match(/\(\(([^()]*)\)/)?.[1];if(!ring)continue;
    const footprint=ring.split(',').map(v=>v.trim().split(/\s+/).map(Number)).map(([lon,lat])=>[round((lon-106.68182)*ux),round(-(lat-20.85750)*110574)]);footprint.pop();
    rows.set(r.id,{wkt:sha(r.wkt),geometry:sha(JSON.stringify(footprint)),height:Number(r.height)||null,floors:Number(r.num_floors)||null,tags:{class:r.class||null,subtype:r.subtype||null,building:r.class||null}});
  }return {rows,total};
}
// Regenerate road triangles directly from the immutable raw road arrays and
// the owner roadnet API. No gen_cityx roadDeps/triangleKey/filter is called.
export function rawRoadOracle({frontOnly=false}={}){
  const decks=makeDeckIndex(BRIDGE_WAYS),bridgeRoads=new Set(BRIDGE_WAYS.filter(b=>b.kind==='deck').flatMap(b=>b.ri));
  const trimmed=trimRoadEnds(ROADS_DT,(x,z)=>{const delta=decks.topAt(x,z,.6)-groundHeight(x,z);return delta>.5&&delta<5.5;},i=>ELEVATED_RI.has(i)).roads;
  const gap=(ri,x,z)=>BRIDGE_WAYS.some(b=>b.kind==='deck'&&b.ri.includes(ri)&&b.pts.slice(0,-1).some((a,i)=>{if(i<(b.i0??0)||i>=(b.i1??b.pts.length-1))return false;const c=b.pts[i+1],dx=c[0]-a[0],dz=c[1]-a[1],t=((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz);return t>=0&&t<=1&&Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<4;}));
  const deps={groundHeightNoDeck,groundHeight,isWater,LAND_H:2,R:1600,T:450,MEDIANS,bridges:BRIDGES.slice(1),emitRadius:5100,skipWay:i=>ELEVATED_RI.has(i)&&!bridgeRoads.has(i),deckGapAt:gap,swTypeOf:i=>SIDEWALK_BY_ROAD[i]||SIDEWALK_DEFAULT,MARKS:MARK.ROAD_MARK_EVIDENCE,LABELS:MARK.ROAD_MARK_LABELS,OSM_SIGNALS:MARK.OSM_SIGNALS,OSM_CROSSINGS:MARK.OSM_CROSSINGS,PAVE:MARK.ROAD_PAVE_EVIDENCE,MARK_DEFAULT:MARK.ROAD_MARK_DEFAULT,PARKS};
  const sets=new Map();
  for(const [band,list]of frontOnly?[]:[[false,[...trimmed,...CITYX_ROADS]],[true,trimmed]]){
    const net=buildRoadNet(list,deps);
    for(const [key,tile]of net.tiles)for(const kind of ['roads','sidewalk']){const g=tile[kind];if(!g)continue;const set=new Set();for(let i=0;i<g.index.length;i+=3){const points=Array.from(g.index.slice(i,i+3),v=>[g.position[v*3],Math.fround(g.position[v*3+1]+(band?.03:0)),g.position[v*3+2]].join(','));set.add(points.sort().join('|'));}sets.set(key+':'+kind+(band?'Band':''),set);}
  }
  const frontSegments=new Map();for(const r of [...trimmed,...CITYX_ROADS,...CITYX_ALLEYS]){const id=r.id||0;if(!frontSegments.has(id))frontSegments.set(id,[]);for(let i=1;i<r.pts.length;i++)frontSegments.get(id).push([r.pts[i-1],r.pts[i]]);}
  return {triangles:sets,frontSegments};
}
function checkRawRoads(cell,oracle){let checked=0,misses=0;for(const kind of ['roads','sidewalk','roadsBand','sidewalkBand']){const g=cell.meshes[kind];if(!g)continue;const p=decodeCityxBuffer(g.position),indices=decodeCityxBuffer(g.index),source=oracle.triangles.get(cell.key+':'+kind);for(let i=0;i<indices.length;i+=3){checked++;const key=Array.from(indices.slice(i,i+3),v=>Array.from(p.slice(v*3,v*3+3)).join(',')).sort().join('|');if(!source?.has(key))misses++;}}return {checked,misses};}
export function rawFrontDistance(building,edge,source,segments){
  const P=building[0],a=P[edge],b=P[(edge+1)%P.length];if(!a||!b)return Infinity;
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;let distance=Infinity,area=0,cx=0,cz=0;
  const bounds=[Math.min(...P.map(p=>p[0]))-45,Math.min(...P.map(p=>p[1]))-45,Math.max(...P.map(p=>p[0]))+45,Math.max(...P.map(p=>p[1]))+45];
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],cross=a[0]*b[1]-b[0]*a[1];area+=cross;cx+=(a[0]+b[0])*cross;cz+=(a[1]+b[1])*cross;}cx/=3*area;cz/=3*area;
  // A road ID can span kilometres. Only segments intersecting the frontage
  // search box are candidates, including the segment nearest this edge.
  for(const [A,B]of segments.get(source)||[]){if(Math.min(A[0],B[0])>bounds[2]||Math.max(A[0],B[0])<bounds[0]||Math.min(A[1],B[1])>bounds[3]||Math.max(A[1],B[1])<bounds[1])continue;const dx=B[0]-A[0],dz=B[1]-A[1],length=dx*dx+dz*dz;if(length<.0025)continue;const t=Math.max(0,Math.min(1,((x-A[0])*dx+(z-A[1])*dz)/length)),qx=A[0]+t*dx,qz=A[1]+t*dz,d=Math.hypot(x-qx,z-qz);if((qx-x)*nx+(qz-z)*nz<d*.45-1e-8||(qx-cx)*(x-cx)+(qz-cz)*(z-cz)<-1e-8)continue;distance=Math.min(distance,d);}
  return distance;
}
export function terrainGrid(cell){
  const g=cell.meshes.ground,P=decodeCityxBuffer(g.position),F=decodeCityxBuffer(g.aFac),C=decodeCityxBuffer(g.color),grid=new Map();
  for(let i=0;i<Math.min(3600,P.length/3);i++)grid.set(`${P[i*3]},${P[i*3+2]}`,{x:P[i*3],z:P[i*3+2],y:P[i*3+1],kind:F[i*4+2],blend:F[i*4],color:Array.from(C.slice(i*3,i*3+3))});
  return grid;
}
function heightAt(grid,x,z){
  const x0=Math.floor(x/15)*15,z0=Math.floor(z/15)*15,u=(x-x0)/15,v=(z-z0)/15;
  const a=grid.get(`${x0},${z0}`)?.y,b=grid.get(`${x0},${z0+15}`)?.y,c=grid.get(`${x0+15},${z0+15}`)?.y,d=grid.get(`${x0+15},${z0}`)?.y;
  return v>=u?a*(1-v)+b*(v-u)+c*u:a*(1-u)+c*v+d*(u-v);
}
function triangleHeight(P,x,z){
  const [a,b,c]=P,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-9)return null;
  const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
  return u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8?a[1]*u+b[1]*v+c[1]*(1-u-v):null;
}
function meshTriangles(g){if(!g)return [];const P=decodeCityxBuffer(g.position),I=decodeCityxBuffer(g.index),tri=[];
  for(let k=0;k<I.length;k+=3){const p=Array.from(I.slice(k,k+3),v=>Array.from(P.slice(v*3,v*3+3))),[a,b,c]=p,n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];if(Math.abs(n[1])/Math.hypot(...n)>.95)tri.push(p);
  }return tri;
}
export function avenueSamples(cell,grid){
  const values=new Map();
  for(const k of ['roads','roadsBand'])for(const P of meshTriangles(cell.meshes[k])){
    const minX=Math.max(cell.x*450,Math.ceil(Math.min(...P.map(p=>p[0]))*2)/2),maxX=Math.min((cell.x+1)*450-.001,Math.max(...P.map(p=>p[0]))),minZ=Math.max(cell.z*450,Math.ceil(Math.min(...P.map(p=>p[2]))*2)/2),maxZ=Math.min((cell.z+1)*450-.001,Math.max(...P.map(p=>p[2])));
    for(let x=minX;x<=maxX;x+=.5)for(let z=minZ;z<=maxZ;z+=.5){const y=triangleHeight(P,x,z);if(y===null)continue;const key=`${x},${z}`,before=values.get(key);if(before===undefined||y<before)values.set(key,y);}
  }
  let failures=0,closeFailures=0,missing=0,minGap=Infinity,maxGap=-Infinity;const examples=[];
  for(const [key,y]of values){const [x,z]=key.split(',').map(Number),g=heightAt(grid,x,z),gap=y-g;if(!finite(g)){missing++;closeFailures++;continue;}minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap);if(gap<.02-1e-5)failures++;if(gap<.02-1e-5||gap>.03+1e-5){closeFailures++;if(examples.length<8)examples.push({x,z,ground:g,road:y,gap});}}
  return {key:cell.key,samples:values.size,failures,closeFailures,missing,minGap:finite(minGap)?minGap:null,maxGap:finite(maxGap)?maxGap:null,examples};
}
// This census uses emitted grid/road vertices, independently of the builder's
// cached rejected-plane audit. A nearby support corner need not lie on a road.
export function avenueVertexAudit(grid,triangles,impossible,{baseHeight=groundHeightNoDeck,waterAt=isWater,deckAt=()=>-Infinity}={}){
  const index=new Grid(30),records=new Map(impossible.map(p=>[`${p.x},${p.z}`,p])),roadValues=new Map();
  triangles.forEach((p,i)=>index.insert(i,bbox(p.map(v=>[v[0],v[2]]))));
  const result={gridVertices:grid.size,roadVertices:0,dryRoadVertices:0,closeFailures:0,lowerGapFailures:0,wideGapFailures:0,loweringLimitVertices:0,maxAppliedLowering:0,
    impossible:{unique:records.size,invalid:0,onGrid:0,offGrid:0,onRoad:0,offRoad:0,gapFailures:0,gapPasses:0,lowerGapFailures:0},
    landFallback:{maskedRoadVertices:0,withoutLandWouldLower:0,changedMaskedVertices:0,maxMaskedHeightChange:0,bridgeGridVertices:0,bridgeRoadVertices:0,changedBridgeGroundVertices:0,maxBridgeGroundChange:0}};
  for(const [key,p]of grid){
    let road=Infinity;index.query([p.x,p.z,p.x,p.z],i=>{const y=triangleHeight(triangles[i],p.x,p.z);if(y!==null)road=Math.min(road,y);});
    const original=baseHeight(p.x,p.z),dry=original>=.5&&!waterAt(p.x,p.z),change=p.y-.015-original,bridge=finite(deckAt(p.x,p.z));
    if(bridge){result.landFallback.bridgeGridVertices++;if(Math.abs(change)>1e-5)result.landFallback.changedBridgeGroundVertices++;result.landFallback.maxBridgeGroundChange=Math.max(result.landFallback.maxBridgeGroundChange,Math.abs(change));}
    if(!finite(road))continue;
    roadValues.set(key,road);result.roadVertices++;if(dry)result.dryRoadVertices++;
    if(bridge)result.landFallback.bridgeRoadVertices++;
    const gap=road-p.y,low=gap<.02-1e-5,wide=gap>.03+1e-5;
    if(low||wide)result.closeFailures++;if(low)result.lowerGapFailures++;if(wide)result.wideGapFailures++;
    const lower=original-(road-.036);
    if(dry){if(lower>.10000001)result.loweringLimitVertices++;result.maxAppliedLowering=Math.max(result.maxAppliedLowering,-change);}
    else{const mask=result.landFallback;mask.maskedRoadVertices++;if(lower>0&&lower<=.10000001)mask.withoutLandWouldLower++;if(Math.abs(change)>1e-5)mask.changedMaskedVertices++;mask.maxMaskedHeightChange=Math.max(mask.maxMaskedHeightChange,Math.abs(change));}
  }
  for(const [key,p]of records){
    const audit=result.impossible,original=baseHeight(p.x,p.z);
    if(!(p.lower>0&&original>=.5&&!waterAt(p.x,p.z)))audit.invalid++;
    if(!grid.has(key)){audit.offGrid++;continue;}audit.onGrid++;
    if(!roadValues.has(key)){audit.offRoad++;continue;}audit.onRoad++;
    const gap=roadValues.get(key)-grid.get(key).y;
    if(gap<.02-1e-5||gap>.03+1e-5)audit.gapFailures++;else audit.gapPasses++;
    if(gap<.02-1e-5)audit.lowerGapFailures++;
  }
  return result;
}
function geomCost(meshes){const out={triangles:0,bytes:0,calls:0,faceBytes:0};for(const m of meshes){out.calls++;for(const v of Object.values(m))if(v?.type)out.bytes+=decodeCityxBuffer(v).byteLength;out.triangles+=decodeCityxBuffer(m.index).length/3;
  if(m.cardFaces?.length){const texels=m.cardFaces.reduce((n,f)=>n+3+6*f.cells.length+5*(f.patches?.length||0)+4*(f.materials?.length||0)+6*(f.displays?.length||0),0),width=Math.min(1024,Math.max(1,texels));out.faceBytes+=width*Math.max(1,Math.ceil(texels/width))*16;}}
  return out;
}
function selectedProps(cell,tier){let p=cityxLodRecords(cell.props,tier),stride=tier===0?({'4,2':4,'5,5':8}[cell.key]||1):1;if(stride>1){const counts=[0,0,0];p=p.filter(p=>counts[p[2]]++%stride===0);}return {p,stride};}
export function measuredCosts(cell,full,geometries,cardBytes=0){const base=geomCost(Object.values(cell.meshes)),out={};
  for(const [profile,tier]of [['T3',3],['T2',2],['T2M',2],['T1',1],['T0',0]]){const {p,stride}=selectedProps(cell,tier),props=cityxPropCost(p,geometries),lod=profile==='T0'?cell.kit.lod2:['T3','T2'].includes(profile)?full?.lod1||cell.kit.lod1:cell.kit.lod1,kit=geomCost(lod.entries.flatMap(e=>e.chunks));
    const geometryBytes=base.bytes+props.bytes+kit.bytes,faceBytes=base.faceBytes+kit.faceBytes;
    out[profile]={triangles:base.triangles+props.triangles+kit.triangles,calls:base.calls+props.calls+kit.calls,bytes:geometryBytes+faceBytes,geometryBytes,faceBytes,cardBytes,residentBytes:geometryBytes+faceBytes+cardBytes,transientBytes:2*(geometryBytes+faceBytes),props:p.length,stride};
  }return out;
}
export function measureKitBuffers(cell,full=null){
  const result={buffers:0,values:0,nonFinite:0,indices:0,invalidIndices:0,materialReferences:0,invalidMaterials:0,flatMetalReferences:0};
  const valid=new Set(['flat:metal','flat:glass']);
  // The schema also validates card set addresses. This census independently
  // counts all decoded components and indices, including the FULL payload.
  for(const lod of [cell.kit.lod1,cell.kit.lod2,full?.lod1].filter(Boolean))for(const e of lod.entries)for(const c of e.chunks){
    const vertices=decodeCityxBuffer(c.positions).length/3;
    for(const [key,value]of Object.entries(c))if(value?.type){const array=decodeCityxBuffer(value);result.buffers++;result.values+=array.length;for(const v of array)if(!Number.isFinite(v))result.nonFinite++;
      if(key==='index')for(const i of array){result.indices++;if(!Number.isInteger(i)||i<0||i>=vertices)result.invalidIndices++;}
    }
    if(c.kind!=='lod2')for(const uid of c.uids||[]){result.materialReferences++;if(uid==='flat:metal')result.flatMetalReferences++;if(!valid.has(uid)&&!uid.startsWith('KITCARD/')&&!catalogMaterialIds.has(uid))result.invalidMaterials++;}
    if(c.kind!=='lod2'&&c.gfxMat)for(const i of decodeCityxBuffer(c.gfxMat))if(i>=(c.uids?.length||0))result.invalidMaterials++;
  }
  return result;
}
function signPoint(b,edge){const a=b[0][edge],q=b[0][(edge+1)%b[0].length],L=Math.hypot(q[0]-a[0],q[1]-a[1]);return [(a[0]+q[0])/2-(q[1]-a[1])/L*.035,(a[1]+q[1])/2+(q[0]-a[0])/L*.035];}
export function measureFrontGeometry(cell){
  const expected=(cell.kit.frontPolicy||[]).map((p,i)=>({...p,building:cell.buildings[i],roadClass:cell.fronts[i]?.[2]})).filter(p=>p.sign>=0||p.awning),g=cell.meshes.fronts;
  const result={signs:0,awnings:0,quads:0,failures:[],maxPositionError:0};
  if(!g){if(expected.length)result.failures.push('missing allocated front mesh');return result;}
  const P=decodeCityxBuffer(g.position),F=decodeCityxBuffer(g.aFac),UV=decodeCityxBuffer(g.uv),I=decodeCityxBuffer(g.index);
  result.quads=P.length/12;if(result.quads!==expected.length||I.length!==expected.length*6)result.failures.push('front geometry count');
  for(let q=0;q<result.quads;q++){
    const offset=q*4,mod=F[offset*4+2],isSign=mod>=MOD.SIGN0&&mod<MOD.SIGN0+SIGN_CELLS;
    if(isSign)result.signs++;else if(mod===MOD.D_AWN3)result.awnings++;else result.failures.push('unallocated front module');
    const p=expected[q];if(!p)continue;
    const variant=isSign?(mod-MOD.SIGN0)*4+Math.floor(UV[offset*2+1]*4):null;
    if(p.sign>=0?variant!==p.sign:isSign||mod!==MOD.D_AWN3)result.failures.push(p.id+': front module');
    const a=p.building[0][p.edge],b=p.building[0][(p.edge+1)%p.building[0].length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),width=Math.min(p.sign>=0?3.6:4.8,L-.5),left=(L-width)/2,right=(L+width)/2,depth=p.roadClass===2?.55:.9;
    const coordinates=p.sign>=0?[[left,.035],[right,.035],[right,.035],[left,.035]]:[[left,.035],[left,.035+depth],[right,.035+depth],[right,.035]];
    for(let v=0;v<4;v++){const [along,out]=coordinates[v],error=Math.hypot(P[(offset+v)*3]-(a[0]+dx/L*along-dz/L*out),P[(offset+v)*3+2]-(a[1]+dz/L*along+dx/L*out));result.maxPositionError=Math.max(result.maxPositionError,error);if(error>.001||F[(offset+v)*4+2]!==mod)result.failures.push(p.id+': front position/module');}
    if(![0,1,2,0,2,3].every((v,i)=>I[q*6+i]===offset+v))result.failures.push(p.id+': front indices');
  }
  return result;
}
function awningExpected(r){const cls=String(r.streetClass||'T').toUpperCase(),family=r.kit==='tube_old'?'tube_house_g1':r.kit==='tube_new'?'tube_house_g3':r.family==='fr_shop'?'french_shop':'tube_house_g2',p=Math.max(0,Math.min(1,(STREET_RULES.classes[cls]||STREET_RULES.classes.T).awnings*(STREET_RULES.ground_uses?.[r.groundUse]?.awning??0)*(STREET_RULES.families[family]?.mult?.awnings??1)));return (hash32(r.id)>>>0)/4294967296<p;}
export async function measureRegionCallbacks(){
  const {buildCityxGfx,CITYX_REGION}=await import('../../gfx/cityx_build.mjs');
  const calls={landuse:0,water:0,roads:0},row={id:'region-callback-probe',src:'cityx',ring:'cityx',seed16:17,footprint:[[2800,600],[2800,608],[2812,608],[2812,600]],cx:2806,cz:604,area:96,width:8,longSide:12,rectFill:1,height:10.5,floors:3,tags:{class:'residential'},rb:null,lm:false,frontEdge:0,frontDistance:4,frontage:8,streetClass:'r',edgeRoles:['front','side','back','side']};
  const roads=[{id:987,c:'r',pts:[[2795,590],[2795,620]]}],region={...CITYX_REGION,owns:()=>true,ownership:()=> 'cityx',landuseAt(){calls.landuse++;return 'industrial';},waterAt(){calls.water++;return true;},roadEmission(){calls.roads++;return {roads,alleys:[],areas:[]};}};
  const result=await buildCityxGfx({region,rows:[row],buildGeometry:false});
  return {calls,roadCount:result.roads.length,landuse:result.rows[0]?.landuse,water:result.rows[0]?.water,ok:calls.landuse===1&&calls.water===1&&calls.roads===1&&equal(result.roads,roads)&&result.rows[0]?.landuse==='industrial'&&result.rows[0]?.water===true};
}
export async function validateCityxDirectory(dir,{legacy=null,csv=null}={}){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))),schema=validateCityxGfx(manifest,{dir,deep:true}),report={schema:manifest.schema,checks:{schema:schema.ok},failures:[...schema.errors],metrics:{tiles:manifest.tiles?.length||0},measurements:{}};
  const check=(name,pass,detail)=>{report.checks[name]=!!pass;if(!pass)report.failures.push(name+': '+detail);};
  check('mainCells',manifest.tiles?.length===104,'expected 104');check('inputs',!!legacy&&!!csv,'--legacy and --csv are required for coverage');
  if(!legacy||!csv){report.checks.measurementCoverage=false;report.ok=false;return report;}
  const raw=rawSourceOracle(csv),rb=decodeRB(RB_B64),seen=new Set(),sources={csvRows:raw.total,unique:0,overture:0,band:0,explicitHeight:0,explicitFloors:0,legacyHeightProjections:[],missingPlans:[],failures:[]};
  check('csvHash',sha(fs.readFileSync(csv))===manifest.sources.csvSha256,'raw source differs');
  const expectedTools=Object.fromEntries([['builder','../../gfx/cityx_build.mjs'],['schema','../../gfx/cityx_schema.mjs'],['generator','../../gen_cityx.mjs'],['detail','../../cityx_detail.mjs'],['assemble','../../../js/gfx/kits/assemble.js']].map(([k,f])=>[k,sha(fs.readFileSync(new URL(f,import.meta.url)))]));check('toolHashes',equal(expectedTools,manifest.sources.tools),'final source hash differs');
  const rawRoads=rawRoadOracle(),grids=new Map(),policies=new Map(),roads={cells:0,rawTriangles:0,rawMisses:0,failures:[],sourceSegments:CITYX_ROADS.reduce((n,r)=>n+r.pts.length-1,0),alleySegments:CITYX_ALLEYS.reduce((n,r)=>n+r.pts.length-1,0)},styles=[],codes=new Set(),avenue=[],costs=[],profileTotals={},propGround={count:0,maxError:0,missing:0};
  const cards=readGz(path.join(dir,'cards.json.gz')),fallback=fallbackPixels(cards),cardBytes=cards.runtime?Object.values(cards.runtime.sets).reduce((n,s)=>n+Object.values(s).reduce((n,i)=>n+decodeCityxBuffer(i.data).byteLength,0),0):Object.values(fallback.sets).reduce((n,s)=>n+Object.values(s).reduce((n,i)=>n+i.data.byteLength,0),0),props=createCityxPropAssets();
  const frontGeometry={signs:0,awnings:0,quads:0,failures:[],maxPositionError:0};
  let collisionMismatch=0,datumMax=0,datumCount=0,maxLowering=0,plainLettering=0,impossibleRecords=0;
  const decks=makeDeckIndex(BRIDGE_WAYS),roadVertexPreservation={vertices:0,changed:0,bankVertices:0,changedBankVertices:0,bridgeDeckVertices:0,changedBridgeDeckVertices:0};
  const impossibleVertices=new Map(),avenueTriangles=[],geometry={buffers:0,values:0,nonFinite:0,indices:0,invalidIndices:0,materialReferences:0,invalidMaterials:0,flatMetalReferences:0,cells:[]};
  for(const t of manifest.tiles){const doc=readGz(path.join(dir,t.file)),cell=decodeCityxDocument(doc),full=t.fullFile?decodeCityxDocument(readGz(path.join(dir,t.fullFile)),doc):null,old=readGz(path.join(legacy,t.file)),grid=terrainGrid(cell);grids.set(cell.key,grid);
    const bufferCensus=measureKitBuffers(cell,full);geometry.cells.push({key:cell.key,...bufferCensus});add(geometry,bufferCensus);
    if(!equal(cell.buildings,old.buildings))collisionMismatch++;
    const plannedBuildings=new Set(cell.kit.plan.map(p=>p.buildingIndex));
    for(let i=0;i<cell.buildings.length;i++)if(!plannedBuildings.has(i))sources.missingPlans.push({cell:cell.key,buildingIndex:i,footprint:cell.buildings[i][0],height:cell.buildings[i][1]});
    for(const key of ['junctions','alleys','nav'])if(!equal(cell[key],old[key]))roads.failures.push(cell.key+':'+key);
    for(const [key,v]of Object.entries(old.meshes))if(!['ground','buildings'].includes(key)&&!equal(cell.meshes[key],v))roads.failures.push(cell.key+':meshes.'+key);
    // Existing building/night bytes are retained as an independently hashed archive.
    if(cell.kit.plan.some(p=>p.src==='band')&&!equal(cell.kit.legacyBand,old.meshes.buildings))roads.failures.push(cell.key+':band archive bytes');
    if(old.meshes.buildings&&!equal(cell.kit.legacyNight,{aFac:old.meshes.buildings.aFac,aFp:old.meshes.buildings.aFp}))roads.failures.push(cell.key+':building/night bytes');
    roads.cells++;const rawRoad=checkRawRoads(cell,rawRoads);roads.rawTriangles+=rawRoad.checked;roads.rawMisses+=rawRoad.misses;
    const hist={};for(const p of cell.kit.plan){const style=p.legacy?.rsName;hist[style]=(hist[style]||0)+1;const b=cell.buildings[p.buildingIndex];
      if(p.src!=='band'){codes.add(p.legacy?.cityxCode);if(['VILLA','COL'].includes(style))sources.failures.push({id:p.id,error:'forbidden Overture render style'});}
      if(seen.has(p.id))continue;seen.add(p.id);sources.unique++;
      if(p.src==='band'){sources.band++;const i=p.fadeIndex-1,P=Array.from({length:rb.vStart[i+1]-rb.vStart[i]},(_,j)=>[rb.x[rb.vStart[i]+j],rb.z[rb.vStart[i]+j]]);if(sha(JSON.stringify(P))!==p.sourceGeometrySha256||p.floors!==rb.floors[i]||Math.abs(p.height-heightOf(rb.floors[i]))>1e-6||style!==rawBandStyle(rb,i,p))sources.failures.push({id:p.id,error:'raw RB geometry/height/floors/named style'});}
      else{sources.overture++;const r=raw.rows.get(p.sourceId);if(!r||p.sourceWktSha256!==r.wkt||p.sourceGeometrySha256!==r.geometry||!equal(p.tags,r.tags))sources.failures.push({id:p.id,error:'raw UUID/WKT/geometry/tags'});else{if(r.height!==null){sources.explicitHeight++;if(p.height!==r.height)sources.failures.push({id:p.id,error:'explicit height'});}if(r.floors!==null){sources.explicitFloors++;if(p.floors!==r.floors)sources.failures.push({id:p.id,error:'explicit floors'});}}}
      if(!b||Math.abs(p.eave-p.height)>1e-6||p.sourceHeight===null&&Math.abs(p.height-b[1])>.011)sources.failures.push({id:p.id,error:'footprint/eave/collision height'});
      if(b&&p.sourceHeight!==null&&Math.abs(p.height-b[1])>.011)sources.legacyHeightProjections.push({id:p.id,sourceHeight:p.height,preservedCollisionHeight:b[1]});
      if(p.src!=='band'&&p.id!==`cx:${p.sourceId}:${p.sourceGeometrySha256.slice(0,16)}:${sha(JSON.stringify(b[0])).slice(0,16)}`)sources.failures.push({id:p.id,error:'stable ID does not bind source and collision rings'});
    }
    styles.push({key:cell.key,count:cell.kit.plan.length,histogram:hist,largestShare:Math.max(0,...Object.values(hist))/Math.max(1,cell.kit.plan.length)});
    cell.kit.frontPolicy?.forEach((p,i)=>{if(!policies.has(p.id))policies.set(p.id,{...p,building:cell.buildings[i],sourceRoad:cell.fronts[i]?.[1],cells:new Set()});policies.get(p.id).cells.add(cell.key);});
    const drawn=measureFrontGeometry(cell);for(const k of ['signs','awnings','quads'])frontGeometry[k]+=drawn[k];frontGeometry.maxPositionError=Math.max(frontGeometry.maxPositionError,drawn.maxPositionError);frontGeometry.failures.push(...drawn.failures.map(f=>cell.key+':'+f));
    const legacyFac=cell.kit.legacyNight?.aFp;if(legacyFac){const a=decodeCityxBuffer(legacyFac);for(let i=2;i<a.length;i+=4)if(a[i]!==0&&a[i]!==1)plainLettering++;}
    for(let i=0;i<cell.props.length;i++){const p=cell.props[i],actual=cell.kit.propGround?.[i],height=heightAt(grid,p[0],p[1]);propGround.count++;if(!finite(actual)||!finite(height))propGround.missing++;else propGround.maxError=Math.max(propGround.maxError,Math.abs(actual-height));}
    for(const p of grid.values()){if(Math.hypot(p.x,p.z)<1849&&!isWater(p.x,p.z)){datumCount++;datumMax=Math.max(datumMax,Math.abs(p.y-.015-groundHeightNoDeck(p.x,p.z)));}maxLowering=Math.max(maxLowering,groundHeightNoDeck(p.x,p.z)+.015-p.y);}
    for(const p of cell.kit.avenue?.impossible||[])impossibleVertices.set(`${p.x},${p.z}`,p);
    impossibleRecords+=cell.kit.avenue?.impossible?.length||0;
    avenue.push(avenueSamples(cell,grid));
    for(const kind of ['roads','roadsBand'])avenueTriangles.push(...meshTriangles(cell.meshes[kind]));
    for(const kind of ['roads','roadsBand']){
      const mesh=cell.meshes[kind];if(!mesh)continue;
      const P=decodeCityxBuffer(mesh.position),Q=old.meshes[kind]?decodeCityxBuffer(old.meshes[kind].position):[];
      for(let i=0;i<P.length;i+=3){
        const x=P[i],z=P[i+2],changed=P[i]!==Q[i]||P[i+1]!==Q[i+1]||P[i+2]!==Q[i+2],bank=groundHeightNoDeck(x,z)<.5||isWater(x,z),deck=decks.topAt(x,z,0),onDeck=finite(deck)&&Math.abs(P[i+1]-deck)<=.25;
        roadVertexPreservation.vertices++;if(changed)roadVertexPreservation.changed++;
        if(bank){roadVertexPreservation.bankVertices++;if(changed)roadVertexPreservation.changedBankVertices++;}
        if(onDeck){roadVertexPreservation.bridgeDeckVertices++;if(changed)roadVertexPreservation.changedBridgeDeckVertices++;}
      }
    }
    const measured=measuredCosts(cell,full,props.geometries,cardBytes),mismatches=[];for(const profile of Object.keys(measured)){for(const k of ['triangles','calls','geometryBytes','faceBytes','bytes','props','stride'])if(measured[profile][k]!==t.profileCosts?.[profile]?.[k])mismatches.push(profile+'.'+k);add(profileTotals[profile]??=( {}),measured[profile]);}
    costs.push({key:t.key,x:t.x,z:t.z,file:t.file,downloadBytes:t.downloadBytes,fullBytes:t.fullBytes||0,profiles:measured,mismatches});
  }
  props.dispose();for(const p of Object.values(profileTotals)){p.residentBytes-=Math.max(0,costs.length-1)*cardBytes;p.cardBytes=cardBytes;}
  const allGrid=new Map();for(const g of grids.values())for(const [k,v]of g)allGrid.set(k,v);
  const vertexAudit=avenueVertexAudit(allGrid,avenueTriangles,[...impossibleVertices.values()],{deckAt:(x,z)=>decks.topAt(x,z,0)});
  vertexAudit.roadVertexPreservation=roadVertexPreservation;
  const patches=[];for(const x of [2850,2950])for(const z of [570,670,770]){let lo=Infinity,hi=-Infinity,square=0,count=0;for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){const h=heightAt(allGrid,x+i*5,z+j*5);lo=Math.min(lo,h);hi=Math.max(hi,h);if(i<20&&j<20){square+=((heightAt(allGrid,x+(i+1)*5,z+j*5)-h)/5)**2+((heightAt(allGrid,x+i*5,z+(j+1)*5)-h)/5)**2;count++;}}patches.push({x,z,range:hi-lo,rmsSlope:Math.sqrt(square/count)});}
  const contour={edges:0,landEdges:0,bankEdges:0,bankSlopeFailures:0,switches:0,maxChannelStep:0,maxSlope:0,slopeFailures:0,allSlopeFailures:0};
  for(const p of allGrid.values())for(const [dx,dz]of [[15,0],[0,15]]){const q=allGrid.get(`${p.x+dx},${p.z+dz}`);if(!q)continue;contour.edges++;const slope=Math.abs(p.y-q.y)/15;contour.maxSlope=Math.max(contour.maxSlope,slope);if(slope>.22+1e-6)contour.allSlopeFailures++;if(isWater(p.x,p.z)||isWater(q.x,q.z)||p.y<.5||q.y<.5){contour.bankEdges++;if(slope>.22+1e-6)contour.bankSlopeFailures++;continue;}contour.landEdges++;contour.maxLandSlope=Math.max(contour.maxLandSlope||0,slope);if(slope>.22+1e-6)contour.slopeFailures++;if(p.kind!==q.kind)contour.switches++;for(let k=0;k<3;k++)contour.maxChannelStep=Math.max(contour.maxChannelStep,Math.abs(p.color[k]-q.color[k])/255);}
  const signCounts=new Map(),hoodCounts=new Map(),signs=[],awning={fronts:policies.size,signs:0,awnings:0,eligibilityFailures:0,densityFailures:0,spacingFailures:0,rawDistanceSamples:0,rawDistanceFailures:0,maxRawDistanceError:0,cellMax:0,hoodMax:0,plainLettering,frontGeometry};
  for(const p of policies.values()){const distance=rawFrontDistance(p.building,p.edge,p.sourceRoad,rawRoads.frontSegments);if(p.distance!==null){awning.rawDistanceSamples++;const error=Math.abs(distance-p.distance);awning.maxRawDistanceError=Math.max(awning.maxRawDistanceError,error);if(error>1e-5)awning.rawDistanceFailures++;}const eligible=['tube','fr_shop'].includes(p.family)&&p.distance!==null&&distance<=12+1e-8;if((p.awning||p.sign>=0)&&!eligible)awning.eligibilityFailures++;if(p.sign>=0){awning.signs++;const at=signPoint(p.building,p.edge);signs.push({id:p.id,variant:p.sign,at});const hoods=new Set();for(const key of p.cells){const k=key+':'+p.sign,n=(signCounts.get(k)||0)+1;signCounts.set(k,n);awning.cellMax=Math.max(awning.cellMax,n);const [x,z]=key.split(',').map(Number);for(let dx=0;dx<2;dx++)for(let dz=0;dz<2;dz++)hoods.add(`${x-dx},${z-dz}:${p.sign}`);}for(const k of hoods){const n=(hoodCounts.get(k)||0)+1;hoodCounts.set(k,n);awning.hoodMax=Math.max(awning.hoodMax,n);}}
    else{if(p.awning)awning.awnings++;const P=p.building[0],a=P[p.edge],b=P[(p.edge+1)%P.length],long=Math.hypot(b[0]-a[0],b[1]-a[1])>=3;if(p.awning!==(eligible&&long&&awningExpected(p)))awning.densityFailures++;}}
  const bins=new Map();for(const s of signs){const x=Math.floor(s.at[0]/55),z=Math.floor(s.at[1]/55);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const b of bins.get(`${s.variant}:${x+dx},${z+dz}`)||[])if(Math.hypot(s.at[0]-b[0],s.at[1]-b[1])<55-1e-6)awning.spacingFailures++;const k=`${s.variant}:${x},${z}`;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(s.at);}
  const pairs=[];for(let i=0;i<costs.length;i++)for(let j=i+1;j<costs.length;j++){const a=costs[i],b=costs[j];if(Math.abs(a.x-b.x)<=1&&Math.abs(a.z-b.z)<=1)pairs.push({a:a.key,b:b.key,triangles:a.profiles.T0.triangles+b.profiles.T0.triangles});}
  const selectable=[];for(const c of costs)for(let tier=0;tier<4;tier++){const m=c.profiles['T'+tier],limit=cityxBudget(tier),selected=cityxSelect([{...c,tierCosts:[0,1,2,3].map(t=>c.profiles['T'+t])}],{x:(c.x+.5)*450,z:(c.z+.5)*450},{x:(c.x+.5)*450,z:(c.z+.5)*450,y:10},tier);if(selected.length!==1)selectable.push({cell:c.key,tier,cost:m,limit});}
  const gzBytes=fs.readdirSync(dir).filter(f=>/\.json\.gz$/.test(f)).reduce((n,f)=>n+fs.statSync(path.join(dir,f)).size,0);
  report.measurements={sourceIdentity:sources,geometry,roads,relief:{patches,datumCount,datumMax,propGround},avenue:{cells:avenue,samples:avenue.reduce((n,c)=>n+c.samples,0),failures:avenue.reduce((n,c)=>n+c.failures,0),closeFailures:avenue.reduce((n,c)=>n+c.closeFailures,0),maxLowering,perVertexLimitMeters:.1,impossible:impossibleVertices.size,impossibleVertices:[...impossibleVertices.values()]},contour,awningPolicy:awning,renderStyles:styles,codes:[...codes].sort(),budget:{gzipBytes:gzBytes,cells:costs,pairs,selectableFailures:selectable,profileTotals,sharedCardBytes:cardBytes,plannedCards:cards.profiles}};
  check('finiteGeometry',geometry.buffers>0&&!geometry.nonFinite&&!geometry.invalidIndices&&!geometry.invalidMaterials,'decoded components, indices and material references');
  report.measurements.avenue.vertexAudit=vertexAudit;
  report.measurements.avenue.serializedImpossibleRecords=impossibleRecords;
  check('avenueAudit',vertexAudit.impossible.invalid===0&&vertexAudit.landFallback.changedMaskedVertices===0&&roadVertexPreservation.changed===0,'positive dry-land rejected lowerings and unchanged masked bank/road/deck vertices');
  check('sourceIdentity',raw.total===80994&&sources.unique===53021&&!sources.failures.length&&!sources.missingPlans.length&&!collisionMismatch,'raw join/height/floors/collisions and complete accepted-record coverage');
  check('legacyPreservation',roads.cells===104&&!roads.failures.length&&roads.rawTriangles>0&&!roads.rawMisses,'protected meshes/collision/night changed');
  report.measurements.relief.literalAllEdgePass=contour.allSlopeFailures===0;
  report.measurements.relief.bankExclusion='Edges with a water endpoint or endpoint height <0.5m are excluded from land roughness; all bank slopes remain measured.';
  check('relief',patches.every(p=>p.range>=3.6&&p.range<=4&&p.rmsSlope>=.05&&p.rmsSlope<=.06)&&datumMax<=.1&&!propGround.missing&&propGround.maxError<=.1&&contour.slopeFailures===0,'six patches: range 3.6-4.0m / RMS 5-6%; dry-land 15m slopes/contact/props; banks disclosed separately');
  const av=report.measurements.avenue;check('avenue',av.samples>0&&av.closeFailures/av.samples<=.001&&avenue.filter(c=>['3,-1','4,-1'].includes(c.key)).every(c=>c.closeFailures===0)&&maxLowering<=.10001,'0.5 m carriageway samples/lowering');
  check('contour',contour.landEdges>0&&!contour.switches&&contour.maxChannelStep<=18/255+1e-9,'land four-neighbour kinds/colour step');
  check('awningPolicy',awning.signs>=3676*.88&&awning.signs<=3676*1.12&&awning.rawDistanceSamples>0&&!awning.rawDistanceFailures&&!awning.eligibilityFailures&&!awning.densityFailures&&!awning.spacingFailures&&awning.cellMax<=4&&awning.hoodMax<=8&&!plainLettering&&!frontGeometry.failures.length,'actual front geometry, allocator and raw-road distances');
  check('renderStyleCap',styles.every(s=>s.count<60||s.largestShare<=.85),'name-based 85% cap');check('codes',equal([...codes].sort(),[0,2,3,5,6,7]),'Overture six codes');
  check('stride',costs.find(c=>c.key==='4,2')?.profiles.T0.stride===4&&costs.find(c=>c.key==='5,5')?.profiles.T0.stride===8,'actual filtered props');
  check('budget',gzBytes<=60*1048576&&pairs.length===336&&pairs.every(p=>p.triangles<=80000)&&!selectable.length&&costs.every(c=>!c.mismatches.length),'decoded cost/isolated/pairs/download cap');
  report.measurements.footprintWorkarounds=manifest.diagnostics?.footprintWorkarounds||[];
  check('footprintWorkarounds',manifest.e6?.geometryCut?.footprintWorkarounds===report.measurements.footprintWorkarounds.length,'workaround count');
  report.measurements.regionCallbacks=await measureRegionCallbacks();check('regionCallbacks',report.measurements.regionCallbacks.ok,'synthetic region callback results');
  report.checks.measurementCoverage=Object.values(report.checks).every(Boolean);report.ok=report.checks.measurementCoverage&&report.failures.length===0;return report;
}
if(process.argv[1]===new URL(import.meta.url).pathname){const get=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]},dir=get('--dir');if(!dir)throw Error('Usage: cityx_validate.mjs --dir <dir> --legacy <dir> --csv <csv> --out <json>');const r=await validateCityxDirectory(dir,{legacy:get('--legacy'),csv:get('--csv')}),out=get('--out');if(out)fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify({ok:r.ok,checks:r.checks,failures:r.failures.slice(0,40)},null,2));if(!r.ok)process.exitCode=2;}
