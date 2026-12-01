// Offline ring surfaces. Runtime street/terrain sources are import-only.
import path from 'node:path';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {WORLD,ROADS_DT} from '../../../js/mapdata.js';
import {LM_POLY} from '../../../js/landmark_polys.js';
import {groundHeightNoDeck,isWater} from '../../../js/terrain.js';
import {buildRoadNet,MK} from '../../../js/roadnet.js';
import {makeDeckIndex} from '../../../js/bridges.js';
import {roadHW,sidewalkW,ROAD_TOP} from '../../../js/xsection.js';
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
export const RING_DECK_RULE=Object.freeze({clearM:5,maxGrade:0.06,
  derivation:'road top to deck top: TCVN 4.75 m + 0.25 m margin; ramp lift changes by at most 6 percent along the whole R0 chain'});
const sha=b=>createHash('sha256').update(b).digest('hex');
const terrainStates=new WeakMap(),cellDecks=new WeakMap(),decodedMeshes=new WeakMap();
const loaded=new Map(),subsets=new WeakMap(),elevatedCache=new WeakMap(),footprints=new WeakMap();
function inputs(ringData,r0){
  if(r0){if(!subsets.has(r0))subsets.set(r0,{roads:r0.roads??{roads:[],alleys:[],areas:[]},graph:r0.graph??{edges:[]},water:r0.water??{polygons:[]},features:r0.features??{landuse:[],poi:[]}});return subsets.get(r0);}
  const dir=path.resolve(ringData);if(!loaded.has(dir))loaded.set(dir,Object.fromEntries(['roads','graph','water','features'].map(k=>[k,readRing(dir,k)])));return loaded.get(dir);
}
const graphRoad=({w,pts,c,hw,ow})=>({id:w,pts,c:'pstrwh'.includes(c)&&c.length===1?c:c?.startsWith('h')?'h':'r',hw,traffic:{oneway:ow}});
const bridgeEdges=data=>(data.graph.edges??[]).filter(e=>e.br==='yes'||e.br==='viaduct');
const supported=e=>e.br==='yes'&&(e.layer??0)<=1;
const elevated=e=>e.br==='viaduct'||e.br==='yes'&&(e.layer??0)>=2;
const validEdge=e=>Array.isArray(e.pts)&&e.pts.length>0&&e.pts.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
const rankOf=r=>({p:5,s:4,t:3,r:2,w:1,h:0})[r.c]??2;
const baseTop=(e,p,terrain)=>Math.max(terrain.height(...p),2)+ROAD_TOP+.004*rankOf(graphRoad(e));
/** Classify the four R1 port shapes from R0, without changing either input. */
export function portSurfaceKind(port,{ringData='tools/data/ring',r0}={}){
  if(port.bridge)return 'deck';
  if(/^alleys?$/.test(port.source))return 'alley';
  const data=inputs(ringData,r0);
  const way=port.wayId??port.roadId??Number(String(port.edgeId).replace(/^(graph|road|alley):/,'').split(':')[0]);
  return data.roads.alleys.some(a=>a.id===way)||data.graph.edges.some(e=>e.w===way&&/^h/.test(e.c))?'alley':'road';
}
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
function deckPoints(e){
  const pts=e.pts;if(pts.some(p=>Math.hypot(p[0]-pts[0][0],p[1]-pts[0][1])>1e-6))return pts;
  // A collapsed supported way still has a finite cap, rather than nulling
  // the cell. Use one roadnet position quantum, centred on its R0 point.
  const [x,z]=pts[0];return [[x-.025,z],[x+.025,z]];
}
function footprint(edges,sidewalk=false){return makeDeckIndex(edges.map(e=>({kind:'deck',w:2*(roadHW(graphRoad(e))+(sidewalk?sidewalkW(graphRoad(e)):0)),pts:deckPoints(e).map(([x,z])=>[x,z,0])})));}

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
    const pts=deckPoints(e);for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<1e-6)continue;
      const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length,nx=-uz,nz=ux;
      const corners=[[a[0]+nx*half,a[1]+nz*half],[b[0]+nx*half,b[1]+nz*half],[b[0]-nx*half,b[1]-nz*half],[a[0]-nx*half,a[1]-nz*half]];
      rects.push({corners,box:bbox(corners),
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
function surfaceMesh(g,terrain,decks,diagnostics,rectangles,auditBox){
  if(!g)return null;const result=Object.fromEntries(Object.keys(g).map(k=>[k,[]])),remap=new Map();let removed=0,clipped=0;
  for(let k=0;k<g.index.length;k+=3){const ids=[g.index[k],g.index[k+1],g.index[k+2]];
    const P=triangle(g,k);
    if(wetTriangle(P,terrain,decks)){
      const visible=poly=>!auditBox||polygonHasArea(squareClip(poly.map(p=>({p,w:[]})),auditBox));
      if(visible(P))removed++;
      for(const poly of deckFragments(P,rectangles)){
        const base=result.position.length/3;
        for(const weights of poly)for(const a of Object.keys(g).filter(a=>a!=='index'))for(let j=0;j<types[a][1];j++)result[a].push(weights.reduce((sum,w,i)=>sum+w*g[a][ids[i]*types[a][1]+j],0));
        for(let j=1;j<poly.length-1;j++){result.index.push(base,base+j,base+j+1);if(visible([poly[0],poly[j],poly[j+1]].map(w=>P[0].map((_,axis)=>w.reduce((sum,v,i)=>sum+v*P[i][axis],0)))))clipped++;}
      }continue;
    }
    for(const old of ids){if(!remap.has(old)){remap.set(old,result.position.length/3);for(const a of Object.keys(g).filter(a=>a!=='index')){const n=types[a][1];result[a].push(...g[a].slice(old*n,(old+1)*n));}}result.index.push(remap.get(old));}
  }
  // Gray-box output retains surface/vertical-face semantics, suppressing paint.
  for(let i=1;i<result.aSurf.length;i+=4)result.aSurf[i]=Math.round(result.aSurf[i])&(MK.WUV|MK.FACE|MK.BACK);
  for(let i=0;i<result.aZeb.length;i+=2){result.aZeb[i]=-1e4;result.aZeb[i+1]=1e4;}
  if(removed)diagnostics.fallbacks.push({reason:'wet-triangle-omitted',triangles:removed});
  if(clipped)diagnostics.fallbacks.push({reason:'wet-triangle-clipped-to-deck',triangles:clipped});
  return result.index.length?result:null;
}
function squareClip(poly,box){
  for(const [axis,edge,sign]of [[0,box[0],1],[0,box[2],-1],[2,box[1],1],[2,box[3],-1]]){const next=[];
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=sign*(a.p[axis]-edge),db=sign*(b.p[axis]-edge);
      if(da>=0)next.push(a);
      if((da>=0)!==(db>=0)){const t=da/(da-db),p=a.p.map((v,j)=>v+(b.p[j]-v)*t),w=a.w.map((v,j)=>v+(b.w[j]-v)*t);p[axis]=edge;next.push({p,w});}
    }poly=next;if(poly.length<3)break;
  }return poly;
}
const polygonHasArea=poly=>poly.some((v,i)=>i>1&&nonzero([poly[0].p,poly[i-1].p,v.p]));
// Roadnet assigns a whole primitive to its centroid's tile. Gather all tiles,
// then intersect each triangle with the cell square, retaining its attributes.
function clipTiles(tiles,kind,box){
  const meshes=[...tiles].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,t])=>t[kind]).filter(Boolean);
  if(!meshes.length)return null;
  const out=Object.fromEntries(Object.keys(meshes[0]).map(k=>[k,[]]));
  const planes=[[0,box[0],1],[0,box[2],-1],[2,box[1],1],[2,box[3],-1]];
  for(const g of meshes){const attrs=Object.keys(g).filter(k=>k!=='index'),remap=new Map();
    for(let k=0;k<g.index.length;k+=3){
      const ids=[g.index[k],g.index[k+1],g.index[k+2]],P=triangle(g,k);
      if(planes.some(([axis,edge,sign])=>P.every(p=>sign*(p[axis]-edge)<0)))continue;
      if(planes.every(([axis,edge,sign])=>P.every(p=>sign*(p[axis]-edge)>=0))){
        if(!nonzero(P))continue;
        for(const old of ids){if(!remap.has(old)){remap.set(old,out.position.length/3);for(const a of attrs){const n=types[a][1];for(let j=0;j<n;j++)out[a].push(g[a][old*n+j]);}}out.index.push(remap.get(old));}continue;
      }
      const poly=squareClip(P.map((p,i)=>({p,w:[+(i===0),+(i===1),+(i===2)]})),box);
      for(let j=1;j<poly.length-1;j++){const tri=[poly[0],poly[j],poly[j+1]];if(!nonzero(tri.map(v=>v.p)))continue;const base=out.position.length/3;
        for(const v of tri)for(const a of attrs)for(let n=0;n<types[a][1];n++)out[a].push(a==='position'?v.p[n]:v.w.reduce((sum,w,i)=>sum+w*g[a][ids[i]*types[a][1]+n],0));
        out.index.push(base,base+1,base+2);
      }
    }
  }return out.index.length?out:null;
}
function nonzero(points){
  // A cut sliver can collapse only when packed. Test the actual Float32
  // positions so the emitted mesh also has no zero-area triangles.
  const [a,b,c]=points.map(p=>p.map(Math.fround));
  const u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10;
}
// Short decks can lose their endpoint hits to roadnet's Float32 cap rounding,
// or be swallowed by junction trims. A source-aligned strip supplies the deck
// at the same LAND_H/ROAD_TOP/class lift rule, independent of tile ownership.
function deckStrip(e,terrain){
  const r=graphRoad(e),rank={p:5,s:4,t:3,r:2,w:1,h:0}[r.c],half=roadHW(r),g={position:[],normal:[],uv:[],aSurf:[],aZeb:[],index:[]};
  const pts=dense(deckPoints(e));
  for(let i=1;i<pts.length;i++){let a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len<1e-6){if(i>1)continue;a=[a[0]-.025,a[1]];b=[b[0]+.025,b[1]];dx=.05;dz=0;len=.05;}
    const ux=dx/len,uz=dz/len,nx=-uz*half,nz=ux*half,pad=.001,base=g.position.length/3;
    const A=[a[0]-ux*pad,a[1]-uz*pad],B=[b[0]+ux*pad,b[1]+uz*pad];
    for(const [x,z]of [[A[0]+nx,A[1]+nz],[B[0]+nx,B[1]+nz],[B[0]-nx,B[1]-nz],[A[0]-nx,A[1]-nz]]){
      g.position.push(x,Math.max(terrain.height(x,z),2)+ROAD_TOP+.004*rank,z);g.normal.push(0,1,0);g.uv.push(x/4,z/4);g.aSurf.push(r.c==='h'?1:0,0,half,99);g.aZeb.push(-1e4,1e4);
    }g.index.push(base,base+1,base+2,base,base+2,base+3);
  }return g.index.length?g:null;
}
function corridorIndex(ways,sidewalk=false){
  return makeDeckIndex(ways.map(r=>({kind:'deck',w:2*(roadHW(r)+(sidewalk?sidewalkW(r):0)),pts:r.pts.map(([x,z])=>[x,z,0])})));
}
function planCrossing(a,b,c,d){
  const dx=b[0]-a[0],dz=b[1]-a[1],vx=d[0]-c[0],vz=d[1]-c[1],det=dx*vz-dz*vx;
  if(Math.abs(det)<1e-9)return null;
  const t=((c[0]-a[0])*vz-(c[1]-a[1])*vx)/det,u=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/det;
  if(t<-1e-8||t>1+1e-8||u<-1e-8||u>1+1e-8)return null;
  return Math.max(0,Math.min(1,t));
}
// Multi-source Dijkstra also computes the clearance envelope: initialise each
// crossing with -need/G, then negate G times its shortest-distance label.
function distances(nodes,seeds){
  const ds=nodes.map(()=>Infinity),heap=[];
  const push=(id,d)=>{let i=heap.length;heap.push([id,d]);while(i){const p=(i-1)>>1;if(heap[p][1]<=d)break;heap[i]=heap[p];i=p;}heap[i]=[id,d];};
  for(const [id,d]of seeds)if(d<ds[id]){ds[id]=d;push(id,d);}
  while(heap.length){const [id,d]=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(heap[c][1]>=last[1])break;heap[i]=heap[c];i=c;}heap[i]=last;}
    if(d!==ds[id])continue;
    for(const [to,len]of nodes[id].links)if(d+len<ds[to]){ds[to]=d+len;push(to,d+len);}
  }return ds;
}
function elevatedProfiles(data,terrain){
  if(!elevatedCache.has(data))elevatedCache.set(data,new WeakMap());
  const cache=elevatedCache.get(data);if(cache.has(terrain.height))return cache.get(terrain.height);
  const graph=data.graph.edges??[],edges=graph.filter(e=>elevated(e)&&validEdge(e)),ids=new Set(edges.map(e=>e.w));
  const endId=(e,end)=>e[end]===undefined?'xy:'+e.pts[end==='a'?0:e.pts.length-1].join(','):'node:'+e[end];
  const degree=new Map(),nonElevated=new Set(),wayNodes=new Map();
  for(const e of graph.filter(validEdge))for(const end of ['a','b']){const id=endId(e,end);degree.set(id,(degree.get(id)??0)+1);if(!elevated(e)){nonElevated.add(id);if(!wayNodes.has(e.w))wayNodes.set(e.w,new Set());wayNodes.get(e.w).add(id);}}
  const anchors=new Set([...degree].filter(([id,d])=>d===1||nonElevated.has(id)).map(([id])=>id));
  const crossSegments=[],grid=new Grid(64),seenWays=new Set();
  const addCrossed=e=>{if(!validEdge(e)||ids.has(e.w))return;const tag=JSON.stringify([e.w,e.pts]);if(seenWays.has(tag))return;seenWays.add(tag);
    for(let j=1;j<e.pts.length;j++){const a=e.pts[j-1],b=e.pts[j],i=crossSegments.length;crossSegments.push({e,a,b});grid.insert(i,bbox([a,b]));}
  };
  for(const e of graph)if(!elevated(e))addCrossed(e);
  for(const r of data.roads.roads)addCrossed({...r,w:r.id});
  for(const r of data.roads.alleys)addCrossed({...r,w:r.id,c:'h'});
  const nodes=[],ends=new Map(),profiles=[];
  const vertex=(p,id)=>{if(id!==undefined&&ends.has(id))return ends.get(id);const i=nodes.length;nodes.push({p,links:[],anchor:id!==undefined&&anchors.has(id)});if(id!==undefined)ends.set(id,i);return i;};
  for(const e of edges){const P=dense(deckPoints(e)),points=[],crossings=[],seen=new Set();
    for(let j=1;j<P.length;j++){const a=P[j-1],b=P[j],cuts=[{t:0,p:a},{t:1,p:b}];
      grid.query(bbox([a,b]),k=>{const c=crossSegments[k],t=planCrossing(a,b,c.a,c.b);if(t===null)return;
        const p=a.map((v,i)=>v+(b[i]-v)*t);
        if(['a','b'].some(end=>wayNodes.get(c.e.w)?.has(endId(e,end))&&Math.hypot(p[0]-e.pts[end==='a'?0:e.pts.length-1][0],p[1]-e.pts[end==='a'?0:e.pts.length-1][1])<1e-6))return;
        const key=c.e.w+':'+p.map(v=>v.toFixed(6)).join(',');if(seen.has(key))return;seen.add(key);
        const need=baseTop(c.e,p,terrain)+RING_DECK_RULE.clearM-baseTop(e,p,terrain),event={wayId:e.w,crossWayId:c.e.w,p,need};cuts.push({t,p,event});
      });
      cuts.sort((a,b)=>a.t-b.t);
      for(const cut of cuts){let id;
        if(cut.t<1e-9&&j===1)id=endId(e,'a');else if(cut.t>1-1e-9&&j===P.length-1)id=endId(e,'b');
        let n=points.at(-1);if(n===undefined||Math.hypot(nodes[n].p[0]-cut.p[0],nodes[n].p[1]-cut.p[1])>1e-7){const next=vertex(cut.p,id);if(n!==undefined){const len=Math.hypot(nodes[n].p[0]-cut.p[0],nodes[n].p[1]-cut.p[1]);nodes[n].links.push([next,len]);nodes[next].links.push([n,len]);}points.push(next);n=next;}
        if(cut.event){cut.event.node=n;crossings.push(cut.event);}
      }
    }profiles.push({e,points,crossings});
  }
  const G=RING_DECK_RULE.maxGrade,dA=distances(nodes,nodes.flatMap((n,i)=>n.anchor?[[i,0]]:[]));
  const need=distances(nodes,profiles.flatMap(p=>p.crossings.map(c=>[c.node,-c.need/G])));
  for(const p of profiles){const floor=p.e.br==='yes'?Math.max(0,(p.e.layer??0)-1)*RING_DECK_RULE.clearM:0;
    p.lifts=p.points.map(i=>Math.max(0,Math.min(G*dA[i],Math.max(floor,-G*need[i]))));
    p.pts=p.points.map((i,j)=>[...nodes[i].p,baseTop(p.e,nodes[i].p,terrain)+p.lifts[j]]);
    p.anchors=p.points.flatMap((i,j)=>nodes[i].anchor?[p.pts[j]]:[]);
    p.short=p.crossings.flatMap(c=>{const got=p.lifts[p.points.indexOf(c.node)];return got<c.need-RING_SEAM_TOLERANCE.heightM?[{reason:'clearance-short',wayId:c.wayId,crossWayId:c.crossWayId,needM:c.need,gotM:got}]:[];});
  }
  cache.set(terrain.height,profiles);return profiles;
}
function elevatedStrip(profile){
  const half=roadHW(graphRoad(profile.e)),g={position:[],normal:[],uv:[],aSurf:[],aZeb:[],index:[]};
  for(let i=1;i<profile.pts.length;i++){const a=profile.pts[i-1],b=profile.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<1e-6)continue;
    const ux=dx/len,uz=dz/len,nx=-uz*half,nz=ux*half,pad=.001,start=g.position.length/3,slope=(b[2]-a[2])/len,normalLength=Math.hypot(slope,1);
    for(const [x,z,y]of [[a[0]+nx-ux*pad,a[1]+nz-uz*pad,a[2]],[b[0]+nx+ux*pad,b[1]+nz+uz*pad,b[2]],[b[0]-nx+ux*pad,b[1]-nz+uz*pad,b[2]],[a[0]-nx-ux*pad,a[1]-nz-uz*pad,a[2]]]){
      g.position.push(x,y,z);g.normal.push(-slope*ux/normalLength,1/normalLength,-slope*uz/normalLength);g.uv.push(x/4,z/4);g.aSurf.push(profile.e.c?.startsWith('h')?1:0,0,half,98);g.aZeb.push(-1e4,1e4);
    }g.index.push(start,start+1,start+2,start,start+2,start+3);
  }return g.index.length?g:null;
}
function buildSurface({key,terrain,data,haloM}){
  const started=performance.now(),box=keyBox(key),halo=keyBox(key,haloM),allEdges=bridgeEdges(data),edges=select(allEdges.filter(validEdge),halo),good=edges.filter(supported);
  const diagnostics={terrainWetShare:0,osmWetShare:0,outsideWorldShare:0,fallbacks:[],roadOverWater:0,decks:[],ms:0};
  const unsupported=[];const reject=(e,reason)=>{if(touches(e.pts,box)&&!unsupported.some(r=>r.wayId===e.w&&r.reason===reason))unsupported.push({wayId:e.w,reason});};
  for(const e of allEdges.filter(e=>!validEdge(e))){const pts=(e.pts??[]).filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]));if(pts.length)reject({...e,pts},'degenerate');}
  let samples=0;for(let x=box[0]+GRID/2;x<box[2];x+=GRID)for(let z=box[1]+GRID/2;z<box[3];z+=GRID){samples++;diagnostics.terrainWetShare+=+terrain.terrainWet(x,z);diagnostics.osmWetShare+=+terrain.osmWet(x,z);diagnostics.outsideWorldShare+=+terrain.outsideWorld(x,z);}
  for(const k of ['terrainWetShare','osmWetShare','outsideWorldShare'])diagnostics[k]/=samples;
  const finish=cell=>{diagnostics.ms=performance.now()-started;return {key,cell,unsupported:unsupported.sort((a,b)=>a.wayId-b.wayId||a.reason.localeCompare(b.reason)),diagnostics};};
  const state=terrainStates.get(terrain);
  if(unsupported.length){state?.decks.set(key,makeDeckIndex([]));return finish(null);}
  const bridgeIds=new Set(edges.map(e=>e.w)),roadIds=new Set(data.roads.roads.map(r=>r.id)),graph=select(data.graph.edges,halo);
  const elevatedHere=elevatedProfiles(data,terrain).filter(p=>deckRectangles([p.e]).some(r=>intersects(r.box,box)&&polygonHasArea(squareClip(r.corners.map(([x,z])=>({p:[x,0,z],w:[]})),box))));
  const approachSources=graph.filter(e=>!elevated(e)&&validEdge(e)&&elevatedHere.some(p=>p.anchors.some(a=>e.pts.some(q=>Math.hypot(q[0]-a[0],q[1]-a[1])<1e-6))));
  // R0 omits pieces already covered by core ROADS_DT. Its graph still holds
  // those full, authoritative ways, including their extensions into ring B.
  const graphOnly=graph.filter(e=>!e.br&&!/^h/.test(e.c)&&!roadIds.has(e.w)).map(graphRoad);
  const elevatedIds=new Set(allEdges.filter(elevated).map(e=>e.w));
  const roads=[...select(data.roads.roads,halo).filter(r=>!bridgeIds.has(r.id)&&!elevatedIds.has(r.id)),...graphOnly.filter(r=>!elevatedIds.has(r.id)),...good.map(graphRoad)],alleys=select(data.roads.alleys,halo).filter(r=>!elevatedIds.has(r.id)),areas=select(data.roads.areas,halo),coverage=footprint(good);
  // The terrain river mask is intentionally coarse. A non-bridge R0 highway
  // present in BOTH the graph and the surface inventory, on OSM-dry land,
  // remains an authored surface. This does not change terrain, water flags,
  // bridge classification or the water plane. Uncorroborated wet roads still
  // take the original omission path (including custom/subset inputs). A
  // source-aligned non-E approach strip is also part of that inventory.
  const graphIds=new Set(graph.filter(e=>!e.br).map(e=>e.w)),corridors=corridorIndex([...roads,...alleys.map(a=>({...a,c:'h'})),...approachSources.map(graphRoad)].filter(r=>graphIds.has(r.id)),true);
  const surfaceTerrain={...terrain,isWater:(x,z)=>terrain.isWater(x,z)&&(terrain.osmWet(x,z)||!corridors.covers(x,z,.15))};
  const net=buildRoadNet(roads,{groundHeightNoDeck:terrain.height,groundHeight:terrain.height,isWater:terrain.isWater,LAND_H:2,R:1600,T:TILE,emitRadius:EMIT_RADIUS,skipWay:ri=>elevatedIds.has(roads[ri].id),
    swTypeOf:ri=>SIDEWALK_BY_ROAD[ROADS_DT.indexOf(roads[ri])]||SIDEWALK_DEFAULT});
  const rectangles=deckRectangles(good),filtered=new Map();
  for(const [tile,t]of net.tiles)filtered.set(tile,{roads:surfaceMesh(t.roads,surfaceTerrain,coverage,diagnostics,rectangles,box)});
  let emitted=allTriangles({tiles:filtered}),topAt=triangleIndex(emitted);const profiles=[];
  // Repair actual absent emission as well as cap-rounding misses before
  // constructing the deck index; supported decks never reject a whole cell.
  for(let i=0;i<good.length;i++){const e=good[i];if(dense(deckPoints(e)).some(([x,z])=>topAt(x,z)===null)){
    const strip=deckStrip(e,terrain);if(strip){filtered.set('deck:'+String(i).padStart(6,'0'),{roads:strip});diagnostics.fallbacks.push({reason:'supported-deck-strip',wayId:e.w});}
  }}
  emitted=allTriangles({tiles:filtered});topAt=triangleIndex(emitted);
  for(const e of good){
    const pts=dense(deckPoints(e)).map(([x,z])=>[x,z,topAt(x,z)]);
    if(pts.length<2||pts.some(p=>p[2]===null))throw new Error('supported deck has no strip: '+e.w);
    const w=2*roadHW(graphRoad(e));diagnostics.decks.push({wayId:e.w,kind:'deck',w,pts});
    // makeDeckIndex adds .11 for kind=deck; subtract exactly that library lift.
    profiles.push({kind:'deck',w,pts:pts.map(([x,z,y])=>[x,z,y-.11])});
  }
  // Keep detailContext and supported-deck topAt strictly on the lower roads.
  const roadTriangles=emitted;
  if(elevatedHere.length){
    diagnostics.clearanceShort=elevatedHere.flatMap(p=>p.short);
    for(const [i,p]of elevatedHere.entries()){
      const strip=elevatedStrip(p),w=2*roadHW(graphRoad(p.e));if(strip)filtered.set('elev:'+p.e.w+':'+String(i).padStart(6,'0'),{roads:strip});
      profiles.push({kind:'deck',w,pts:p.pts.map(([x,z,y])=>[x,z,y-.11])});
      diagnostics.decks.push({wayId:p.e.w,kind:'elevated',layer:p.e.layer??0,w,pts:p.pts});
      // At an anchor roadnet may have no lower-road hit (junction trim or
      // water omission). Its non-E source strip follows the SAME wet-road
      // filter as layer<=1 roads; it never acquires elevated water coverage.
      for(const a of p.anchors)if(topAt(a[0],a[1])===null){
        const touching=approachSources.filter(e=>e.pts.some(q=>Math.hypot(q[0]-a[0],q[1]-a[1])<1e-6));
        for(const [j,e]of touching.entries()){const fallback=surfaceMesh(deckStrip(e,terrain),surfaceTerrain,coverage,diagnostics,rectangles,box);if(fallback)filtered.set('approach:'+p.e.w+':'+i+':'+j,{roads:fallback});}
      }
    }
  }
  const deckIndex=makeDeckIndex(profiles);state?.decks.set(key,deckIndex);
  if(unsupported.length)return finish(null);
  const [x,z]=key.split(',').map(Number),cell={key,x,z,buildings:[],props:[],junctions:JSON.parse(JSON.stringify(net.junctions.filter(j=>within(j.x,j.z,box)))),meshes:{},fronts:[],alleys:[],nav:[]};
  const sidewalkCoverage=footprint(good,true),sidewalkRects=deckRectangles(good,true);
  for(const [tile,t]of net.tiles){const entry=filtered.get(tile);entry.sidewalk=surfaceMesh(t.sidewalk,surfaceTerrain,sidewalkCoverage,diagnostics,sidewalkRects,box);}
  const roadsMesh=clipTiles(filtered,'roads',box),sidewalk=clipTiles(filtered,'sidewalk',box);
  if(roadsMesh&&elevatedHere.length){
    // Clipping introduces new vertices/midpoints that the source triangle's
    // seven water probes never visited. Recheck lower strips at their final
    // Float32 coordinates, with supported coverage only. In particular an
    // approach cannot borrow the elevated deck's permission to span water.
    const kept=[];let omitted=0;
    for(let k=0;k<roadsMesh.index.length;k+=3){const ids=roadsMesh.index.slice(k,k+3),isElevated=ids.every(i=>Math.abs(roadsMesh.aSurf[i*4+3]-98)<1e-3);
      if(!isElevated&&wetTriangle(triangle(roadsMesh,k).map(p=>p.map(Math.fround)),surfaceTerrain,coverage))omitted++;else kept.push(...ids);
    }roadsMesh.index=kept;if(omitted)diagnostics.fallbacks.push({reason:'wet-strip-triangle-omitted',triangles:omitted});
  }
  diagnostics.meshTriangles={roads:(roadsMesh?.index.length??0)/3,sidewalk:(sidewalk?.index.length??0)/3};
  diagnostics.terrainWaterRoadTriangles=0;
  if(roadsMesh){for(let k=0;k<roadsMesh.index.length;k+=3){
    if(roadsMesh.index.slice(k,k+3).every(i=>Math.abs(roadsMesh.aSurf[i*4+3]-98)<1e-3))continue;
    const P=triangle(roadsMesh,k);diagnostics.roadOverWater+=+wetTriangle(P,surfaceTerrain,coverage);diagnostics.terrainWaterRoadTriangles+=+wetTriangle(P,terrain,coverage);
  }cell.meshes.roads=pack(roadsMesh);}
  if(sidewalk)cell.meshes.sidewalk=pack(sidewalk);
  const ctx=detailContext({roads,alleys,areas,buildings:[],height:terrain.height,isWater:surfaceTerrain.isWater,nearJunction:net.nearJunction,roadTriangles,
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
  if(!['road','alley','sidewalk','ground','deck'].includes(kind))throw new RangeError('unknown surface kind '+kind);
  if(!cell||!Number.isFinite(x)||!Number.isFinite(z))return null;
  if(kind==='deck'){
    let decks=cellDecks.get(cell);
    if(!decks){const data=inputs('tools/data/ring');if(!footprints.has(data))footprints.set(data,footprint(bridgeEdges(data).filter(e=>validEdge(e)&&(supported(e)||elevated(e)))));decks=footprints.get(data);}
    if(!decks.covers(x,z,0))return null;
  }
  const packed=cell.meshes?.[kind==='road'||kind==='deck'?'roads':kind==='alley'?'ground':kind];if(!packed)return null;
  const g=unpackMesh(packed);let top=null;for(let k=0;k<g.index.length;k+=3){
    if(kind==='road'&&[g.index[k],g.index[k+1],g.index[k+2]].every(v=>Math.abs((g.aSurf?.[v*4+3]??0)-98)<1e-3))continue;
    if(kind==='alley'&&![g.index[k],g.index[k+1],g.index[k+2]].every(v=>v>=3600&&g.aFac?.[v*4+2]===0))continue;
    const y=rayY(triangle(g,k),x,z);if(y!==null&&(top===null||y>top))top=y;
  }return top;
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
