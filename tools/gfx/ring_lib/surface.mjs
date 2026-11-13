// Offline ring surfaces. Runtime street/terrain sources are import-only.
import path from 'node:path';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {WORLD,ROADS_DT} from '../../../js/mapdata.js';
import {LM_POLY} from '../../../js/landmark_polys.js';
import {groundHeightNoDeck,isWater} from '../../../js/terrain.js';
import {buildRoadNet,MK} from '../../../js/roadnet.js';
import {makeDeckIndex} from '../../../js/bridges.js';
import {roadHW,sidewalkW} from '../../../js/xsection.js';
import {SIDEWALK_BY_ROAD,SIDEWALK_DEFAULT} from '../../../js/sidewalks.js';
import {roadIndex} from '../../../js/gfx/kits/signature.js';
import {layout} from '../../../js/gfx/kits/grammar.js';
import {variantOf} from '../../../js/gfx/kits/variant.js';
import {readRing} from '../../data/ring_common.mjs';
import {joinIndex} from '../../data/ring_buildings.mjs';
import {containing} from '../../data/ring_lib/b_spatial.mjs';
import {detailContext,tileSurfaces} from '../../cityx_detail.mjs';
import {Grid,bbox} from '../../bgeom.mjs';
import {loadKits,prepare} from '../xb1_lib/data.mjs';
import {resolveRingRegion} from '../ring_regions.mjs';
import {measureCell,processCell} from './cell.mjs';
import {readHalo,readRows} from './stream.mjs';

const TILE=450,EMIT_RADIUS=10900,GRID=15;
const float32Quantum=2**(Math.floor(Math.log2(EMIT_RADIUS))-23);
export const RING_SEAM_TOLERANCE=Object.freeze({
  endpointM:1/20+0.1,
  heightM:0.03+float32Quantum,
  derivation:'endpoint = roadnet vkey 1/20 m + R0 0.1 m grid; height = gen_cityx band lift 0.03 m + float32 quantum 2^(floor(log2(10900))-23) m'
});
const sha=b=>createHash('sha256').update(b).digest('hex');
const terrainStates=new WeakMap(),cellDecks=new WeakMap(),decodedMeshes=new WeakMap();
const loaded=new Map();
function inputs(ringData,r0){
  if(r0)return {roads:r0.roads??{roads:[],alleys:[],areas:[]},graph:r0.graph??{edges:[]},water:r0.water??{polygons:[]},features:r0.features??{landuse:[],poi:[]}};
  const dir=path.resolve(ringData);if(!loaded.has(dir))loaded.set(dir,Object.fromEntries(['roads','graph','water','features'].map(k=>[k,readRing(dir,k)])));return loaded.get(dir);
}
const graphRoad=({w,pts,c,hw,ow})=>({id:w,pts,c:'pstrwh'.includes(c)&&c.length===1?c:c?.startsWith('h')?'h':'r',hw,traffic:{oneway:ow}});
const bridgeEdges=data=>(data.graph.edges??[]).filter(e=>e.br==='yes'||e.br==='viaduct');
const supported=e=>e.br==='yes'&&(e.layer??0)<=1;
function keyBox(key,pad=0){
  if(typeof key!=='string'||!/^(-?\d+),(-?\d+)$/.test(key))throw new RangeError('invalid ring cell key');
  const [x,z]=key.split(',').map(Number);if(!Number.isSafeInteger(x)||!Number.isSafeInteger(z))throw new RangeError('invalid ring cell key');
  return [x*TILE-pad,z*TILE-pad,(x+1)*TILE+pad,(z+1)*TILE+pad];
}
const intersects=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
const within=(x,z,b)=>x>=b[0]&&x<b[2]&&z>=b[1]&&z<b[3];
const select=(rows,box)=>rows.filter(r=>r.pts?.length&&intersects(bbox(r.pts),box));
// A bbox alone over-rejects cells inside the bend of a long viaduct.
function touches(pts,b){
  if(pts.some(([x,z])=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]))return true;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],d=[pts[i][0]-a[0],pts[i][1]-a[1]];let lo=0,hi=1;
    for(const [p,q]of [[-d[0],a[0]-b[0]],[d[0],b[2]-a[0]],[-d[1],a[1]-b[1]],[d[1],b[3]-a[1]]]){
      if(!p){if(q<0){hi=-1;break;}}else if(p<0)lo=Math.max(lo,q/p);else hi=Math.min(hi,q/p);
    }
    if(lo<=hi)return true;
  }return false;
}
function dense(pts){
  const out=[];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));for(let j=0;j<n;j++)out.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);}if(pts.length)out.push([...pts.at(-1)]);return out;
}
function footprint(edges,sidewalk=false){return makeDeckIndex(edges.map(e=>({kind:'deck',w:2*(roadHW(graphRoad(e))+(sidewalk?sidewalkW(graphRoad(e)):0)),pts:e.pts.map(([x,z])=>[x,z,0])})));}

/** The partition environment and water flags use the exact R0/terrain exports.
 * deckTop is lazy: its makeDeckIndex profiles come from emitted road triangles.
 */
export function ringTerrain({ringData='tools/data/ring',r0}={}){
  const data=inputs(ringData,r0),roads=data.roads,features=data.features,water=data.water;
  const env={roads:roadIndex([...ROADS_DT,...roads.roads,...roads.alleys.map(a=>({...a,c:'h'}))]),joins:joinIndex(features,water.polygons),height:groundHeightNoDeck,landmarks:LM_POLY,world:WORLD};
  const terrain={env,height:groundHeightNoDeck,isWater,
    terrainWet:(x,z)=>groundHeightNoDeck(x,z)<1,
    osmWet:(x,z)=>!!containing(env.joins.water,x,z).length,
    outsideWorld:(x,z)=>x<WORLD.minX||x>WORLD.maxX||z<WORLD.minZ||z>WORLD.maxZ,
    deckTop(x,z){
      if(!Number.isFinite(x)||!Number.isFinite(z))return null;
      const key=`${Math.floor(x/TILE)},${Math.floor(z/TILE)}`,state=terrainStates.get(terrain);
      if(!state.decks.has(key))buildSurface({key,terrain,data,haloM:60});
      const y=state.decks.get(key)?.topAt(x,z,0);return Number.isFinite(y)?y:null;
    },
    sources:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,sha(JSON.stringify(v))]))
  };
  terrainStates.set(terrain,{data,decks:new Map()});return terrain;
}

function triangle(g,k){return [0,1,2].map(j=>{const i=g.index[k+j]*3;return [g.position[i],g.position[i+1],g.position[i+2]];});}
function rayY(P,x,z){
  const [a,b,c]=P,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-10)return null;
  const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
  return u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7?a[1]*u+b[1]*v+c[1]*(1-u-v):null;
}
function triangleIndex(triangles){
  const grid=new Grid(32);triangles.forEach((P,i)=>grid.insert(i,bbox(P.map(p=>[p[0],p[2]]))));
  return (x,z)=>{let top=null;grid.query([x,z,x,z],i=>{const y=rayY(triangles[i],x,z);if(y!==null&&(top===null||y>top))top=y;});return top;};
}
function allTriangles(net){const out=[];for(const t of net.tiles.values())if(t.roads)for(let k=0;k<t.roads.index.length;k+=3)out.push(triangle(t.roads,k));return out;}
const round=v=>Math.round(v*100)/100;
// Verbatim types + pack from gen_cityx.mjs SHA-256
// f8f46a09bffdded44b06c356967d6ba05f9e875a27cc861ad667ed1b2fc809c6.
const types={position:['Float32Array',3],normal:['Int8Array',3],uv:['Float32Array',2],color:['Uint8Array',3],aFac:['Uint8Array',4],aFp:['Uint8Array',4],aSurf:['Float32Array',4],aZeb:['Float32Array',2],index:['Uint32Array',1]};
function pack(g){const out={};for(const [k,a]of Object.entries(g)){if(!a.length)continue;const [type,size]=types[k];const A=new globalThis[type](k==='normal'?Array.from(a,x=>round(x*127)):a);out[k]={type,size,data:Buffer.from(A.buffer).toString('base64')};}return out;}

// Water ownership is checked at vertices, edge midpoints and centroid. Where
// a wet roadnet triangle straddles a deck, retain its intersection with the
// union of deck strips; discarding it whole would cut holes through the bridge.
function wetTriangle(P,terrain,decks){
  const points=[...P,...P.map((a,i)=>a.map((v,j)=>(v+P[(i+1)%3][j])/2)),P[0].map((v,j)=>(v+P[1][j]+P[2][j])/3)];
  return points.some(p=>terrain.isWater(p[0],p[2])&&!decks.covers(p[0],p[2],.15));
}
function deckRectangles(edges,sidewalk=false){
  const rects=[];
  for(const e of edges){const road=graphRoad(e),half=roadHW(road)+(sidewalk?sidewalkW(road):0);
    for(let i=1;i<e.pts.length;i++){
      const a=e.pts[i-1],b=e.pts[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<1e-6)continue;
      const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length,nx=-uz,nz=ux;
      rects.push({box:bbox([[a[0]+nx*half,a[1]+nz*half],[b[0]+nx*half,b[1]+nz*half],[b[0]-nx*half,b[1]-nz*half],[a[0]-nx*half,a[1]-nz*half]]),
        planes:[[ux,uz,ux*a[0]+uz*a[1]],[-ux,-uz,-ux*b[0]-uz*b[1]],[nx,nz,nx*a[0]+nz*a[1]-half],[-nx,-nz,-nx*a[0]-nz*a[1]-half]]});
    }
  }return rects;
}
function deckFragments(P,rectangles){
  // Barycentric vertices retain every original attribute and the road plane.
  const at=w=>P[0].map((_,j)=>w.reduce((n,v,i)=>n+v*P[i][j],0));
  const cut=(poly,[nx,nz,c],outside=false)=>{
    const out=[],sign=outside?-1:1;
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],A=at(a),B=at(b),da=sign*(nx*A[0]+nz*A[2]-c),db=sign*(nx*B[0]+nz*B[2]-c),ina=da>=-1e-9,inb=db>=-1e-9;
      if(ina)out.push(a);if(ina!==inb){const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t));}
    }return out;
  };
  const area=poly=>Math.abs(poly.reduce((sum,w,i)=>{const a=at(w),b=at(poly[(i+1)%poly.length]);return sum+a[0]*b[2]-a[2]*b[0];},0))/2;
  let remaining=[[[1,0,0],[0,1,0],[0,0,1]]];const kept=[],box=bbox(P.map(p=>[p[0],p[2]]));
  for(const rect of rectangles){if(!intersects(box,rect.box))continue;const next=[];
    for(const poly of remaining){let inside=poly;
      // Successively carve the disjoint outside pieces before retaining the
      // inside. Later rectangles see only the remainder, avoiding overdraw.
      for(const plane of rect.planes){if(inside.length<3)break;const outside=cut(inside,plane,true);if(outside.length>=3&&area(outside)>1e-8)next.push(outside);inside=cut(inside,plane);}
      if(inside.length>=3&&area(inside)>1e-8)kept.push(inside);
    }remaining=next;if(!remaining.length)break;
  }return kept;
}
function surfaceMesh(g,terrain,decks,diagnostics,rectangles){
  if(!g)return null;const result=Object.fromEntries(Object.keys(g).map(k=>[k,[]])),remap=new Map();let removed=0,clipped=0;
  for(let k=0;k<g.index.length;k+=3){const ids=[g.index[k],g.index[k+1],g.index[k+2]];
    if(wetTriangle(triangle(g,k),terrain,decks)){
      removed++;
      for(const poly of deckFragments(triangle(g,k),rectangles)){
        const base=result.position.length/3;
        for(const weights of poly)for(const a of Object.keys(g).filter(a=>a!=='index'))for(let j=0;j<types[a][1];j++)result[a].push(weights.reduce((sum,w,i)=>sum+w*g[a][ids[i]*types[a][1]+j],0));
        for(let j=1;j<poly.length-1;j++){result.index.push(base,base+j,base+j+1);clipped++;}
      }continue;
    }
    for(const old of ids){if(!remap.has(old)){remap.set(old,result.position.length/3);for(const a of Object.keys(g).filter(a=>a!=='index')){const n=types[a][1];result[a].push(...g[a].subarray(old*n,(old+1)*n));}}result.index.push(remap.get(old));}
  }
  // Gray-box output retains surface/vertical-face semantics, suppressing paint.
  for(let i=1;i<result.aSurf.length;i+=4)result.aSurf[i]=Math.round(result.aSurf[i])&(MK.WUV|MK.FACE|MK.BACK);
  for(let i=0;i<result.aZeb.length;i+=2){result.aZeb[i]=-1e4;result.aZeb[i+1]=1e4;}
  if(removed)diagnostics.fallbacks.push({reason:'wet-triangle-omitted',triangles:removed});
  if(clipped)diagnostics.fallbacks.push({reason:'wet-triangle-clipped-to-deck',triangles:clipped});
  return result.index.length?result:null;
}
function buildSurface({key,terrain,data,haloM}){
  const started=performance.now(),box=keyBox(key),halo=keyBox(key,haloM),edges=select(bridgeEdges(data),halo),good=edges.filter(supported),bad=edges.filter(e=>!supported(e));
  const diagnostics={terrainWetShare:0,osmWetShare:0,outsideWorldShare:0,fallbacks:[],roadOverWater:0,decks:[],ms:0};
  const unsupported=[];const reject=(e,reason)=>{if(touches(e.pts,box)&&!unsupported.some(r=>r.wayId===e.w&&r.reason===reason))unsupported.push({wayId:e.w,reason});};
  for(const e of bad)reject(e,e.br==='viaduct'?'viaduct':'layer > 1');
  let samples=0;for(let x=box[0]+GRID/2;x<box[2];x+=GRID)for(let z=box[1]+GRID/2;z<box[3];z+=GRID){samples++;diagnostics.terrainWetShare+=+terrain.terrainWet(x,z);diagnostics.osmWetShare+=+terrain.osmWet(x,z);diagnostics.outsideWorldShare+=+terrain.outsideWorld(x,z);}
  for(const k of ['terrainWetShare','osmWetShare','outsideWorldShare'])diagnostics[k]/=samples;
  const finish=cell=>{diagnostics.ms=performance.now()-started;return {key,cell,unsupported:unsupported.sort((a,b)=>a.wayId-b.wayId||a.reason.localeCompare(b.reason)),diagnostics};};
  const state=terrainStates.get(terrain);
  if(unsupported.length){state?.decks.set(key,makeDeckIndex([]));return finish(null);}
  const bridgeIds=new Set(edges.map(e=>e.w)),roads=[...select(data.roads.roads,halo).filter(r=>!bridgeIds.has(r.id)),...good.map(graphRoad)],alleys=select(data.roads.alleys,halo),areas=select(data.roads.areas,halo),coverage=footprint(good);
  const net=buildRoadNet(roads,{groundHeightNoDeck:terrain.height,groundHeight:terrain.height,isWater:terrain.isWater,LAND_H:2,R:1600,T:TILE,emitRadius:EMIT_RADIUS,
    swTypeOf:ri=>SIDEWALK_BY_ROAD[ROADS_DT.indexOf(roads[ri])]||SIDEWALK_DEFAULT});
  const rectangles=deckRectangles(good),filtered=new Map();
  for(const [tile,t]of net.tiles)filtered.set(tile,{roads:surfaceMesh(t.roads,terrain,coverage,tile===key?diagnostics:{fallbacks:[]},rectangles)});
  const emitted=allTriangles({tiles:filtered}),topAt=triangleIndex(emitted),profiles=[];
  for(const e of good){
    const pts=dense(e.pts).map(([x,z])=>[x,z,topAt(x,z)]);
    if(pts.length<2||pts.some(p=>p[2]===null)){reject(e,'empty emission');continue;}
    const w=2*roadHW(graphRoad(e));diagnostics.decks.push({wayId:e.w,kind:'deck',w,pts});
    // makeDeckIndex adds .11 for kind=deck; subtract exactly that library lift.
    profiles.push({kind:'deck',w,pts:pts.map(([x,z,y])=>[x,z,y-.11])});
  }
  const deckIndex=makeDeckIndex(profiles);state?.decks.set(key,deckIndex);
  if(unsupported.length)return finish(null);
  const [x,z]=key.split(',').map(Number),cell={key,x,z,buildings:[],props:[],junctions:JSON.parse(JSON.stringify(net.junctions.filter(j=>within(j.x,j.z,box)))),meshes:{},fronts:[],alleys:[],nav:[]};
  const roadsMesh=filtered.get(key)?.roads,sidewalk=surfaceMesh(net.tiles.get(key)?.sidewalk,terrain,footprint(good,true),diagnostics,deckRectangles(good,true));
  if(roadsMesh){for(let k=0;k<roadsMesh.index.length;k+=3)diagnostics.roadOverWater+=+wetTriangle(triangle(roadsMesh,k),terrain,coverage);cell.meshes.roads=pack(roadsMesh);}
  if(sidewalk)cell.meshes.sidewalk=pack(sidewalk);
  const roadTriangles=emitted;
  const ctx=detailContext({roads,alleys,areas,buildings:[],height:terrain.height,isWater:terrain.isWater,nearJunction:net.nearJunction,roadTriangles,
    triangulate:P=>THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(...p)),[])});
  tileSurfaces(cell,ctx,TILE);
  const ground=cell.meshes.ground;
  for(let i=3;i<3600*4;i+=4)ground.aFp[i]=1;
  for(let i=0;i<3600;i++){
    const X=ground.position[i*3],Z=ground.position[i*3+2],nx=terrain.height(X-GRID,Z)-terrain.height(X+GRID,Z),nz=terrain.height(X,Z-GRID)-terrain.height(X,Z+GRID),ny=GRID*2,length=Math.hypot(nx,ny,nz);
    ground.normal.splice(i*3,3,nx/length,ny/length,nz/length);
  }
  cell.meshes.ground=pack(ground);cellDecks.set(cell,deckIndex);return finish(cell);
}

/** Whole R0 ways are selected by bbox + halo, never by quadrant ownership. */
export async function ringSurfaceCell({key,terrain,ringData='tools/data/ring',r0,haloM=60}){
  if(!Number.isFinite(haloM)||haloM<60)throw new RangeError('ring surface haloM must be at least 60 m');
  terrain??=ringTerrain({ringData,r0});const state=terrainStates.get(terrain);
  return buildSurface({key,terrain,data:r0?inputs(ringData,r0):state?.data??inputs(ringData),haloM});
}
function unpackMesh(packed){
  if(decodedMeshes.has(packed))return decodedMeshes.get(packed);
  const out=Object.fromEntries(Object.entries(packed).map(([k,a])=>{const b=Buffer.from(a.data,'base64');return [k,new globalThis[a.type](b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))];}));
  decodedMeshes.set(packed,out);return out;
}
/** Vertical ray, top-most triangle, including packed legacy buffers. */
export function sampleSurfaceY(cell,x,z,{kind='road'}={}){
  if(!['road','sidewalk','ground','deck'].includes(kind))throw new RangeError('unknown surface kind '+kind);
  if(!cell||!Number.isFinite(x)||!Number.isFinite(z))return null;
  if(kind==='deck'){
    const decks=cellDecks.get(cell)??footprint(bridgeEdges(inputs('tools/data/ring')).filter(supported));
    if(!decks.covers(x,z,0))return null;
  }
  const packed=cell.meshes?.[kind==='road'||kind==='deck'?'roads':kind];if(!packed)return null;
  const g=unpackMesh(packed);let top=null;for(let k=0;k<g.index.length;k+=3){const y=rayY(triangle(g,k),x,z);if(y!==null&&(top===null||y>top))top=y;}return top;
}

// Debt: roadEmission receives only roads/alleys/areas/region, not baseCells or
// dimensioned rows. This verbatim cell.mjs helper is pinned by the parity test.
// Function SHA-256: 9689a24c350454b1dbc7975235b702cccd7c0852d772b5902e8831e3ff96ecd8.
function dimensions(row,kits){
  const validFloors=Number.isInteger(row.floors)&&row.floors>=1,validHeight=Number.isFinite(row.height)&&row.height>0;
  if(validFloors&&validHeight)return row;
  let floors=validFloors?row.floors:Number.isFinite(row.height)?Math.max(1,Math.min(60,Math.round(row.height/3.2))):null;
  if(validHeight)return {...row,floors};
  // Reuse the class kit's existing storeys, rather than inventing another
  // eave rule. Missing floor counts use that class's sampled layout default.
  const rec=prepare([{...row,floors}],kits)[0],raw=kits.raw[rec.type.kit],variant=kits.variants[rec.type.kit];
  let lay;
  if(raw&&variant){
    const params=variantOf(variant,rec.variantSeed,0,rec.ctx);
    lay=layout(rec,raw,params);
    floors??=1+lay.storeys.upper.length;
  }
  floors??=1;
  return {...row,floors,height:Number.isFinite(lay?.eave)&&lay.eave>0?lay.eave:floors*3.2};
}

/** Absent surface delegates exactly; a result/cell/options object enables it. */
export async function measureRingCell({key,rows,region,out,retain=false,surface}){
  if(surface===undefined)return measureCell({key,rows,region,out,retain});
  const result=surface?.cell!==undefined?surface:surface?.meshes?{key,cell:surface,unsupported:[]}:await ringSurfaceCell({key,...(surface===true?{}:surface)});
  if(!result.cell)return {...result,records:0,sourceRecords:rows.filter(r=>r.cells?.includes(key)).length};
  if(result.cell.key!==key)throw new RangeError('surface cell key mismatch');
  const kits=loadKits(),own=rows.map(row=>dimensions(row,kits)).filter(r=>r.cells?.includes(key)),base=result.cell;
  const merged={...base,buildings:own.map(r=>[r.footprint,r.height,0,0xd0c0a0,0x888888,r.seed16??0]),fronts:own.map(r=>[r.frontEdge,0,0,Number.isFinite(r.frontDistance)?r.frontDistance:-1,-1])};
  const view={...region,roadEmission(args){const emitted=region.roadEmission?.(args)??{};return {...emitted,cells:[merged]};}};
  return measureCell({key,rows,region:view,out,retain});
}

/** Context loading is the unmodified processCell readHalo/readRows path. */
export async function processRingCell({key,rowsDir,contextDir,ringData,workDir,retain=false,surface}){
  if(surface===undefined)return processCell({key,rowsDir,contextDir,ringData,workDir,retain});
  const rows=(await readHalo(rowsDir,key)).filter(r=>r.eligibleRing),contexts=new Map();
  const neighbourKeys=new Set(rows.map(r=>r.cells[0]));
  for(const k of neighbourKeys)for await(const c of readRows(path.join(contextDir,k+'.ndjson')))contexts.set(c.id,{...contexts.get(c.id),...c});
  for(const row of rows){Object.assign(row,contexts.get(row.id)??{});if(row.frontDistance===null)row.frontDistance=Infinity;}
  const region=resolveRingRegion({ringData});
  const resolved=surface===true?await ringSurfaceCell({key,ringData}):surface?.cell!==undefined||surface?.meshes?surface:await ringSurfaceCell({key,ringData,...surface});
  return measureRingCell({key,rows,region,out:workDir,retain,surface:resolved});
}
