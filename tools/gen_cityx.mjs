// Offline, deterministic, licensed data only. Never rewrites mapdata or RB01.
// node tools/gen_cityx.mjs --csv <existing fetch_overture.py CSV>
import fs from 'node:fs';
import path from 'node:path';
import {register} from 'node:module';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {CITYX_TILE as T,CITYX_CORE,CITYX_BOUNDS,cityxInBounds,cityxLodRecords} from '../js/cityx_policy.js';
import {ROADS_DT,MEDIANS,PARKS,BRIDGE_WAYS,WORLD,MASK,RIVERS,ROADS_REGION,WATER,EXTRAS} from '../js/mapdata.js';
import {CITYX_ROADS,CITYX_ALLEYS,CITYX_AREAS} from './data/cityx_osm.mjs';
import {groundHeightNoDeck,groundHeight,isWater,ELEVATED_RI,BRIDGES,waterSD} from '../js/terrain.js';
import {buildRoadNet} from '../js/roadnet.js';
import {trimRoadEnds} from '../js/roadgraph.js';
import {SIDEWALK_BY_ROAD,SIDEWALK_DEFAULT} from '../js/sidewalks.js';
import * as marks from '../js/roadmarks.js';
import {decodeRB,heightOf,WALL_PALETTE,ROOF_PALETTE,FLAG} from '../js/buildings_data.js';
import {RB_B64} from '../js/buildings_real.js';
import {buildFacadeAtlas,MOD,SIGN_CELLS} from '../js/facade_atlas.js';
import {centroid,absArea,outward,Grid,overlapArea,bbox,clipHalf,segDist,pointInPoly} from './bgeom.mjs';
import {detailContext,gfx2DetailContext,gfx2Awning,GFX2_STRIDES,tileSurfaces,facadeDetails} from './cityx_detail.mjs';
import {rules as CITYX_TYPE_RULES} from '../js/gfx/kits/types.js';
export const CITYX_TYPES=Object.freeze(Object.fromEntries(Object.entries(CITYX_TYPE_RULES.legacyByFamily).map(([k,v])=>[k,Object.freeze({...v})])));
register('./cityx_node_loader.mjs',import.meta.url);
const THREE=await import('three');
const {createCityxPropAssets,cityxPropCost}=await import('../js/cityx_materials.js');
buildFacadeAtlas(64,{layoutOnly:true});
const {makeDeckIndex}=await import('../js/bridges.js');
const sha=b=>createHash('sha256').update(b).digest('hex');
const round=v=>Math.round(v*100)/100;
export const CITYX_LAMP_START=1600;
export const CITYX_LAMP_SPACING=32;
export const CITYX_MIN_FOOTPRINT_WIDTH=2.5;
export const CITYX_SIGN_CAP=Object.freeze({cell:4,neighbourhood:8,neighbourhoodCells:2,minDistance:55,distanceFrom:'sign-centre'});
export const CITYX_RELIEF=Object.freeze({maxRise:3.2,clearance:24,fade:60,grid:15,emptyVariance:.08,
  broadWavelength:[120,90],broadAmplitude:2,fineAmplitude:.2});
// The runtime's two SHA-guarded exceptions both keep every fourth low-tier
// prop. All other corrections are authored here, without new runtime rules.
export const CITYX_TIER0_STRIDE=Object.freeze({'4,2':4,'5,5':4});
function thinNeighbourProps(tiles,meshCosts,geometries,strides=CITYX_TIER0_STRIDE){
  const target=79500,costs=new Map(),queues=new Map(),removed=new Map();
  const measure=(t,records=t.props)=>{
    let props=cityxLodRecords(records,0);const stride=strides[t.key];
    if(stride){const counts=[0,0,0];props=props.filter(p=>counts[p[2]]++%stride===0);}
    return meshCosts.get(t.key).triangles+cityxPropCost(props,geometries).triangles;
  };
  for(const t of tiles){
    costs.set(t.key,measure(t));
    // Stable tie-breaking; lamp rhythm and furniture sites stay intact.
    queues.set(t.key,t.props.filter(p=>p[2]===0).map(p=>({p,rank:sha(JSON.stringify(p))})).sort((a,b)=>a.rank.localeCompare(b.rank)));
  }
  const pairs=[];
  for(let i=0;i<tiles.length;i++)for(let j=i+1;j<tiles.length;j++){
    const a=tiles[i],b=tiles[j];if(Math.abs(a.x-b.x)<=1&&Math.abs(a.z-b.z)<=1)pairs.push([a,b]);
  }
  for(;;){
    const pair=pairs.find(([a,b])=>costs.get(a.key)+costs.get(b.key)>target);if(!pair)break;
    // Removing a record reindexes the stochastic LOD of later records.
    // Measure each candidate's real saving, rather than deleting hundreds of
    // full-tier trees blindly to move a few low-tier instances out of budget.
    // Keep the already sparse guarded cells intact while an ordinary
    // neighbour can absorb the correction. Balance ordinary neighbours by
    // cost so one stays light enough for its other (possibly guarded) edge.
    const candidates=pair.filter(t=>queues.get(t.key).length).sort((a,b)=>(strides[a.key]||1)-(strides[b.key]||1)||costs.get(b.key)-costs.get(a.key)||a.key.localeCompare(b.key));
    const t=candidates[0];let best=null;
    for(const {p}of t?queues.get(t.key):[]){
      const props=t.props.filter(q=>q!==p),triangles=measure(t,props),saving=costs.get(t.key)-triangles;
      if(!best||saving>best.saving)best={t,p,props,triangles,saving};
    }
    if(!best)throw Error(`CITYX TIER 0 pair cannot fit by thinning trees: ${pair.map(t=>t.key).join(' + ')}`);
    const {p,props,triangles}=best;t.props=props;queues.set(t.key,queues.get(t.key).filter(q=>q.p!==p));
    removed.set(t.key,(removed.get(t.key)||0)+1);costs.set(t.key,triangles);
  }
  return {triangleCap:80000,pairTarget:target,guardedStride:strides,pairs:pairs.length,
    maxPairTriangles:Math.max(...pairs.map(([a,b])=>costs.get(a.key)+costs.get(b.key))),
    thinned:[...removed].map(([key,treesRemoved])=>({key,treesRemoved,triangles:costs.get(key)}))};
}
function reliefHeight(detail){
  const cache=new Map(),ease=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
  return (x,z)=>{
    const key=`${x},${z}`;if(cache.has(key))return cache.get(key);
    const original=groundHeightNoDeck(x,z);if(original<1||Math.hypot(x,z)<1849)return original;
    const reach=CITYX_RELIEF.clearance+CITYX_RELIEF.fade;let wall=reach,street=reach;
    detail.bg.query([x-reach,z-reach,x+reach,z+reach],i=>{
      const P=detail.buildings[i][0];if(pointInPoly(P,x,z))wall=0;
      else for(let j=0;j<P.length;j++)wall=Math.min(wall,segDist(x,z,...P[j],...P[(j+1)%P.length]));
    });
    for(const s of detail.query([x,z,x,z],reach)){
      const sw=s.alley?1:(s.r.sw??({p:3.64,s:3.5,t:3,r:2}[s.r.c]||0));
      street=Math.min(street,segDist(x,z,...s.a,...s.b)-detail.width(s.r)-sw);
    }
    const edge=Math.min(x-CITYX_BOUNDS.minX,CITYX_BOUNDS.maxX-x,z-CITYX_BOUNDS.minZ,CITYX_BOUNDS.maxZ-z);
    const mask=ease((Math.min(wall,street)-CITYX_RELIEF.clearance)/CITYX_RELIEF.fade)*ease((Math.hypot(x,z)-1849)/100)*ease(edge/45)*ease((waterSD(x,z)-18)/30);
    // Broad mounds and swales, sampled by the existing 15 m contact grid.
    // Retain the old variation as a small layer; swales never cut below the
    // original terrain, and the clearance mask still owns occupied ground.
    const tau=2*Math.PI,u=.8*x+.6*z,v=-.6*x+.8*z;
    const broad=CITYX_RELIEF.broadAmplitude*(1+Math.sin(tau*u/CITYX_RELIEF.broadWavelength[0]+.6)*Math.cos(tau*v/CITYX_RELIEF.broadWavelength[1]-.4));
    const fine=CITYX_RELIEF.fineAmplitude*(.6*Math.sin(x/20+.6)*Math.cos(z/26-.4)+.4*Math.sin((x+z)/17+1.7));
    const rise=Math.max(0,Math.min(CITYX_RELIEF.maxRise,broad+fine));
    const height=original+mask*rise;cache.set(key,height);return height;
  };
}
// Minimum caliper width of the convex hull, independent of footprint rotation.
// Short survey edges alone are not slivers; the complete occupied width is.
export function footprintWidth(P){
  const points=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const chain=list=>{const h=[];for(const p of list){while(h.length>1&&cross(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p);}return h;};
  const hull=[...chain(points).slice(0,-1),...chain(points.slice().reverse()).slice(0,-1)];
  if(hull.length<3)return 0;
  let width=Infinity;
  for(let i=0;i<hull.length;i++){
    const a=hull[i],b=hull[(i+1)%hull.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    width=Math.min(width,Math.max(...hull.map(p=>Math.abs(cross(a,b,p))/length)));
  }
  return width;
}
// These values (plus the separately hashed CSV/RB payload) are the actual
// data dependencies, not unrelated runtime buildings/trees/landmark exports.
export const cityxInputsHash=()=>sha(JSON.stringify({ROADS_DT,MEDIANS,PARKS,BRIDGE_WAYS,
  WORLD,MASK,RIVERS,ROADS_REGION,WATER,bridges:EXTRAS.bridges,SIDEWALK_BY_ROAD,SIDEWALK_DEFAULT,
  MARKS:marks.ROAD_MARK_EVIDENCE,LABELS:marks.ROAD_MARK_LABELS,OSM_SIGNALS:marks.OSM_SIGNALS,
  OSM_CROSSINGS:marks.OSM_CROSSINGS,PAVE:marks.ROAD_PAVE_EVIDENCE,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT,
  WALL_PALETTE,ROOF_PALETTE,CITYX_ROADS,CITYX_ALLEYS,CITYX_AREAS}));
function query(grid,bb,pad=0){const ids=[];grid.query([bb[0]-pad,bb[1]-pad,bb[2]+pad,bb[3]+pad],id=>ids.push(id));return ids;}
export function csvLine(s){const out=[];let value='',quoted=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){out.push(value);value='';}else value+=c;}out.push(value);return out;}
function buffer(){return {position:[],normal:[],uv:[],color:[],aFac:[],aFp:[],index:[]};}
function vertex(g,p,n,uv,color,fac,fp=[0,0,0,0]){const i=g.position.length/3;g.position.push(...p);g.normal.push(...n);g.uv.push(...uv);g.color.push(...color);g.aFac.push(...fac);g.aFp.push(...fp);return i;}
export function signAllocator(buildings,detail){
  const fronts=new Map(),cells=new Map(),neighbourhoods=new Map(),sites=Array.from({length:SIGN_CELLS*4},()=>new Map());
  const radius=CITYX_SIGN_CAP.minDistance;
  const count=(map,key,v)=>map.get(key)?.[v]||0;
  const add=(map,key,v)=>{if(!map.has(key))map.set(key,new Uint16Array(SIGN_CELLS*4));map.get(key)[v]++;};
  const ranked=buildings.map(b=>({b,rank:sha(detail.gfx2?String(detail.records?.get(b)?.id||JSON.stringify(b)):JSON.stringify(b))})).sort((a,b)=>a.rank.localeCompare(b.rank));
  for(const {b}of ranked){
    const front=detail.front(b[0]);front.sign=-1;front.awning=false;fronts.set(b,front);
    const a=b[0][front.edge],q=b[0][(front.edge+1)%b[0].length],length=Math.hypot(q[0]-a[0],q[1]-a[1]);
    const rec=detail.gfx2?detail.records?.get(b):null;
    if(detail.gfx2){
      const family=rec?.type?.family,shophouse=family==='tube'||family==='fr_shop';
      if(!shophouse||front.distance>12||length<3)continue;
      front.awning=gfx2Awning(rec,front,{groundUse:rec.groundUse||'retail'});
    }else{if(![0,1,3,4].includes(b[2])||round(front.distance)>18||length<3)continue;front.awning=true;}
    // A long/rotated building's centre can be far from its visible sign.
    const centre=[(a[0]+q[0])/2-(q[1]-a[1])/length*.035,(a[1]+q[1])/2+(q[0]-a[0])/length*.035];
    const sx=Math.floor(centre[0]/radius),sz=Math.floor(centre[1]/radius);
    const bb=bbox(b[0]),keys=[],hoods=new Set();
    for(let x=Math.floor(bb[0]/T);x<=Math.floor(bb[2]/T);x++)for(let z=Math.floor(bb[1]/T);z<=Math.floor(bb[3]/T);z++){
      if(!cityxInBounds((x+.5)*T,(z+.5)*T))continue;keys.push(`${x},${z}`);
      // Every sliding 2x2-cell neighbourhood, including across grid boundaries.
      for(let dx=0;dx<2;dx++)for(let dz=0;dz<2;dz++)hoods.add(`${x-dx},${z-dz}`);
    }
    // Local same-variant spacing is the primary rule. Try the remaining SIGN
    // artwork before falling back to an actual awning, never a blank sign.
    const choices=[];
    for(let j=0;j<sites.length;j++){
      const variant=(b[5]+j*7)%sites.length;let nearby=false;
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const p of sites[variant].get(`${sx+dx},${sz+dz}`)||[]){
        if(Math.hypot(p[0]-centre[0],p[1]-centre[1])<radius)nearby=true;
      }
      if(nearby)continue;
      const pressure=Math.max(0,...keys.map(k=>count(cells,k,variant)/CITYX_SIGN_CAP.cell),...[...hoods].map(k=>count(neighbourhoods,k,variant)/CITYX_SIGN_CAP.neighbourhood));
      choices.push({variant,pressure,order:j});
    }
    for(const {variant}of choices.sort((a,b)=>a.pressure-b.pressure||a.order-b.order)){
      if(keys.some(k=>count(cells,k,variant)>=CITYX_SIGN_CAP.cell)||[...hoods].some(k=>count(neighbourhoods,k,variant)>=CITYX_SIGN_CAP.neighbourhood))continue;
      front.sign=variant;front.awning=false;keys.forEach(k=>add(cells,k,variant));hoods.forEach(k=>add(neighbourhoods,k,variant));
      const key=`${sx},${sz}`;if(!sites[variant].has(key))sites[variant].set(key,[]);sites[variant].get(key).push(centre);break;
    }
  }
  return fronts;
}
function signFace(g,b,front){
  if(front.sign<0&&!front.awning)return;
  const P=b[0],a=P[front.edge],q=P[(front.edge+1)%P.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]);
  const dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L,n=[-dz,0,dx],w=Math.min(front.awning?4.8:3.6,L-.5),h=w/4,lo=(L-w)/2,hi=lo+w;
  const at=(u,y)=>[a[0]+dx*u+n[0]*.035,y,a[1]+dz*u+n[2]*.035];
  if(front.awning){
    const depth=front.alley?.55:.9,drop=.55,length=Math.hypot(depth,drop),normal=[n[0]*drop/length,depth/length,n[2]*drop/length];
    const point=(u,out,y)=>{const p=at(u,y);p[0]+=n[0]*out;p[2]+=n[2]*out;return p;};
    const points=[point(lo,0,5.7),point(lo,depth,5.7-drop),point(hi,depth,5.7-drop),point(hi,0,5.7)];
    const color=linear([0x647d74,0x76848b,0x806e62][b[5]%3]),start=g.position.length/3;
    points.forEach((p,i)=>vertex(g,p,normal,[[0,0],[0,1],[1,1],[1,0]][i],color,[b[5]&255,5,MOD.D_AWN3,b[5]&255]));
    g.index.push(start,start+1,start+2,start,start+2,start+3);return;
  }
  const row=front.sign%4,mod=MOD.SIGN0+Math.floor(front.sign/4),start=g.position.length/3;
  const uv=[[.001,(row+.001)/4],[.999,(row+.001)/4],[.999,(row+.999)/4],[.001,(row+.999)/4]];
  [at(lo,4.95),at(hi,4.95),at(hi,4.95+h),at(lo,4.95+h)].forEach((p,i)=>vertex(g,p,n,uv[i],[255,255,255],[b[5]&255,5,mod,b[5]&255]));
  g.index.push(start,start+1,start+2,start,start+2,start+3);
}
const linear=hex=>new THREE.Color(hex).toArray().map(x=>Math.round(x*255));
function foundationEdge(a,b,groundAt){
  const cuts=new Set([0,1]),step=CITYX_RELIEF.grid;
  // The square grid and its diagonal delimit every linear ground triangle.
  for(const [start,end]of [[a[0],b[0]],[a[1],b[1]],[a[0]-a[1],b[0]-b[1]]]){
    if(Math.abs(end-start)<1e-8)continue;
    for(let v=(Math.floor(Math.min(start,end)/step)+1)*step;v<Math.max(start,end)-1e-7;v+=step){
      const t=(v-start)/(end-start);if(t>1e-7&&t<1-1e-7)cuts.add(t);
    }
  }
  const points=[...cuts].sort((a,b)=>a-b).map(t=>({t,x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t}));
  points.forEach(p=>p.y=groundAt(p.x,p.z));
  const first=points[0],last=points.at(-1);
  return points.every(p=>Math.abs(p.y-(first.y*(1-p.t)+last.y*p.t))<.04)?[first,last]:points;
}
export function extrude(g,b,front,groundAt){
  const [P,h,style,wall,roof,seed]=b,edges=P.map((p,i)=>foundationEdge(p,P[(i+1)%P.length],groundAt)),base=Math.max(...edges.flat().map(p=>p.y)),top=base+h,fl=Math.max(1,Math.round((h-3.9)/3.3+1));
  const wc=linear(wall),rc=linear(roof),big=style===2||style===3||style===4||style===6||style===7;
  for(let i=0;i<P.length;i++){
    const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<.05)continue;
    const n=[-dz/L,0,dx/L];
    // Only the frontage gets a street class. Exposed-side (XP) modules contain
    // baked wall adverts, which would bypass the explicit SIGN repeat caps.
    const kind=i===front.edge?1:0,rc=kind?front.rc:0,f=[seed&255,kind+(big?8:0)+rc*64,style+((seed>>>3)%3)*16,fl];
    // fpMode=1 suppresses stochastic shop/panel lettering. Counted signs are
    // explicit atlas quads, so their caps describe what the GPU actually draws.
    const fp=[0,0,1,0];
    for(let j=1;j<edges[i].length;j++){
      const a=edges[i][j-1],b=edges[i][j],q=g.position.length/3;
      vertex(g,[a.x,a.y,a.z],n,[a.t*L/4,a.y-base],wc,f,fp);vertex(g,[b.x,b.y,b.z],n,[b.t*L/4,b.y-base],wc,f,fp);
      vertex(g,[b.x,top,b.z],n,[b.t*L/4,h],wc,f,fp);vertex(g,[a.x,top,a.z],n,[a.t*L/4,h],wc,f,fp);
      g.index.push(q,q+1,q+2,q,q+2,q+3);
    }
  }
  const q=g.position.length/3;
  const roofMod=style===5||style===0&&seed%3===0?MOD.R_TON:seed%3===1?MOD.R_TERR:MOD.R_CONC;
  for(const p of P)vertex(g,[p[0],top,p[1]],[0,1,0],[p[0]/4,p[1]/4],rc,[seed&255,4,roofMod,fl]);
  for(const tri of THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(...p)),[])){
    // Three's 2D triangulation is CCW in XY; XZ needs the reverse winding.
    g.index.push(q+tri[0],q+tri[2],q+tri[1]);
  }
  const detailsStart=g.position.length;
  facadeDetails(g,b,front,vertex,linear,MOD);
  signFace(g,b,front);
  for(let i=detailsStart+1;i<g.position.length;i+=3)g.position[i]+=base-2;
}
const types={position:['Float32Array',3],normal:['Int8Array',3],uv:['Float32Array',2],color:['Uint8Array',3],aFac:['Uint8Array',4],aFp:['Uint8Array',4],aSurf:['Float32Array',4],aZeb:['Float32Array',2],index:['Uint32Array',1]};
function pack(g){const out={};for(const [k,a]of Object.entries(g)){if(!a.length)continue;const [type,size]=types[k];const A=new globalThis[type](k==='normal'?Array.from(a,x=>round(x*127)):a);out[k]={type,size,data:Buffer.from(A.buffer).toString('base64')};}return out;}
function cost(g){let bytes=0;for(const [k,a]of Object.entries(g))bytes+=a.length*globalThis[types[k][0]].BYTES_PER_ELEMENT;return {triangles:g.index.length/3,bytes};}
export function triangleKey(g,k){return [0,1,2].map(j=>{const i=g.index[k+j]*3;return `${g.position[i]},${g.position[i+1]},${g.position[i+2]}`;}).sort().join('|');}
export function roadDeps(extended=false){
  const decks=makeDeckIndex(BRIDGE_WAYS),dr=new Set(BRIDGE_WAYS.filter(b=>b.kind==='deck').flatMap(b=>b.ri));
  const roads=trimRoadEnds(ROADS_DT,(x,z)=>{const t=decks.topAt(x,z,.6),h=groundHeight(x,z);return t>h+.5&&t-h<5.5;},ri=>ELEVATED_RI.has(ri)).roads;
  const gap=(ri,x,z)=>BRIDGE_WAYS.some(b=>b.kind==='deck'&&b.ri.includes(ri)&&b.pts.some((a,i)=>{
    if(i<(b.i0??0)||i>=(b.i1??b.pts.length-1))return false;const q=b.pts[i+1],dx=q[0]-a[0],dz=q[1]-a[1],l=dx*dx+dz*dz,t=((x-a[0])*dx+(z-a[1])*dz)/l;
    return t>=0&&t<=1&&Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<4;
  }));
  return {roads:extended?[...roads,...CITYX_ROADS]:roads,deps:{groundHeightNoDeck,groundHeight,isWater,LAND_H:2,R:CITYX_CORE,T,MEDIANS,bridges:BRIDGES.slice(1),
    skipWay:ri=>ELEVATED_RI.has(ri)&&!dr.has(ri),deckGapAt:gap,swTypeOf:ri=>SIDEWALK_BY_ROAD[ri]||SIDEWALK_DEFAULT,
    // Frozen CITYX cells/sidecar retain the documented 26-signal OSM/pano policy.
    // An explicit override keeps direct builds and structured clones identical.
    OWNER_SIGNALS:[],
    MARKS:marks.ROAD_MARK_EVIDENCE,LABELS:marks.ROAD_MARK_LABELS,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,PAVE:marks.ROAD_PAVE_EVIDENCE,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT,PARKS}};
}
export async function generate(csvFile,outDir,options={}){
  const started=performance.now(),tiles=new Map(),buildings=[],sourceRecords=options.collect||options.gfx2?new Map():null;let sliversDropped=0;
  // Hash only inputs that affect CITYX output; do not hash the runtime mapdata blob.
  const inputHash=cityxInputsHash();
  const tile=(x,z)=>{const key=`${x},${z}`;if(!tiles.has(key))tiles.set(key,{key,x,z,buildings:[],props:[],junctions:[],meshes:{}});return tiles.get(key);};
  const {roads,deps}=roadDeps();console.log('CITYX roadnet core/extension...');
  const core=buildRoadNet(roads,deps),baseFull=buildRoadNet(roads,{...deps,emitRadius:5100}),full=buildRoadNet(roadDeps(true).roads,{...deps,emitRadius:5100});
  const coreTotal=[...core.tiles.values()].reduce((s,t)=>s+(t.roads?.index.length||0)/3+(t.sidewalk?.index.length||0)/3,0);
  let maxCoreRoadRadius=0;
  for(const t of core.tiles.values())for(const kind of ['roads','sidewalk']){const g=t[kind];if(g)for(let i=0;i<g.position.length;i+=3)maxCoreRoadRadius=Math.max(maxCoreRoadRadius,Math.hypot(g.position[i],g.position[i+2]));}
  const roadSeam=Math.ceil(maxCoreRoadRadius+2);
  let removed=0,extra=0,missing=0,compared=0;
  // The old network owns the entire outer edge of its last primitive. Beyond
  // that boundary the extended junction graph takes over. No old cap/turn is
  // removed or overdrawn when a new continuation changes the outer graph.
  for(const network of [{net:baseFull,band:true},{net:full,band:false}])for(const [key,t]of network.net.tiles){
    const [x,z]=key.split(',').map(Number);if(!cityxInBounds((x+.5)*T,(z+.5)*T))continue;
    for(const kind of ['roads','sidewalk']){
      const g=t[kind];if(!g)continue;const old=core.tiles.get(key)?.[kind],seen=new Set();
      if(old)for(let k=0;k<old.index.length;k+=3)seen.add(triangleKey(old,k));
      if(network.band)compared+=(old?.index.length||0)/3;const remaining=new Set(seen);
      const B={position:[],normal:[],uv:[],aSurf:[],aZeb:[],index:[]},remap=new Map();
      for(let k=0;k<g.index.length;k+=3){const s=triangleKey(g,k);if(seen.has(s)){remaining.delete(s);removed++;continue;}
        const radii=[0,1,2].map(j=>{const i=g.index[k+j]*3;return Math.hypot(g.position[i],g.position[i+2]);});
        if(network.band?Math.min(...radii)>roadSeam:Math.max(...radii)<=roadSeam)continue;
        extra++;for(let j=0;j<3;j++){const i=g.index[k+j];if(!remap.has(i)){remap.set(i,B.position.length/3);for(const a of ['position','normal','uv','aSurf','aZeb']){const n=types[a][1];B[a].push(...g[a].subarray(i*n,(i+1)*n));}}B.index.push(remap.get(i));}
      }
      if(network.band){
        missing+=remaining.size;
        // Keep the finite CITYX/core handoff out of the sub-millimetre z-fight
        // zone. The small lift is confined to the CITYX band mesh; core
        // geometry and its hash remain untouched.
        for(let i=1;i<B.position.length;i+=3)B.position[i]+=0.03;
      }
      if(B.index.length)tile(x,z).meshes[kind+(network.band?'Band':'')]=B;
    }
  }
  if(missing)throw Error(`CITYX would change ${missing} core road triangles`);
  const segGrid=new Grid(60),segments=[];
  [...roadDeps(true).roads,...CITYX_ALLEYS.map(r=>({...r,c:'h',sw:0}))].forEach(r=>{let start=0;r.pts.slice(1).forEach((b,i)=>{const a=r.pts[i];const id=segments.length;segments.push({a,b,r,start});start+=Math.hypot(b[0]-a[0],b[1]-a[1]);segGrid.insert(id,[Math.min(a[0],b[0])-20,Math.min(a[1],b[1])-20,Math.max(a[0],b[0])+20,Math.max(a[1],b[1])+20]);});});
  const D=decodeRB(RB_B64); // exact existing band; never touch the shared runtime D.dead.
  for(let b=0;b<D.nB;b++){
    const P=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)P.push([round(D.x[v]),round(D.z[v])]);
    const [x,z]=centroid(P),r=Math.hypot(x,z);if(r<=1600||r>1750||!cityxInBounds(x,z)||isWater(x,z))continue;
    const footprint=outward(P);if(footprintWidth(footprint)<CITYX_MIN_FOOTPRINT_WIDTH){sliversDropped++;continue;}
    const tuple=[footprint,heightOf(D.floors[b]),D.style[b],WALL_PALETTE[D.wall[b]%WALL_PALETTE.length],ROOF_PALETTE[(D.roof[b]>>4)%ROOF_PALETTE.length],D.seed[b]];buildings.push(tuple);
    sourceRecords?.set(tuple,{source:'band',rbIndex:b});
  }
  const raw=fs.readFileSync(csvFile),lines=raw.toString('utf8').split(/\r?\n/),hdr=csvLine(lines[0]),ix=k=>hdr.indexOf(k),occupancy=new Grid(32),polys=[];
  const sourceFile=csvFile.replace(/\.csv$/i,'')+'.source.json';
  const source=fs.existsSync(sourceFile)?JSON.parse(fs.readFileSync(sourceFile,'utf8')):null;
  if(source&&source.sha256!==sha(raw))throw Error('Overture provenance SHA does not match the CSV');
  let sourceCount=0,clipped=0;const mall=[];
  const ux=111320*Math.cos(20.85750*Math.PI/180);
  // Large OSM retail footprint wins over the lower-priority ML roof fragments.
  // Public data contains no source business names: this UUID is geometry identity only.
  const retailId='8a915d1a-881d-43a3-8b96-dfe6e931709e';
  const sourceLines=lines.slice(1).sort((a,b)=>Number(b.startsWith(retailId))-Number(a.startsWith(retailId)));
  for(const line of sourceLines){
    if(!line)continue;const F=csvLine(line),wkt=F[ix('wkt')],m=wkt.match(/\(\(([^()]*)\)/);if(!m)continue;
    let P=m[1].split(',').map(s=>s.trim().split(/\s+/).map(Number)).map(([lo,la])=>[round((lo-106.68182)*ux),round(-(la-20.85750)*110574)]);P.pop();
    const originalFootprint=sourceRecords?P.map(p=>p.slice()):null;
    if(P.length<3)continue;let [x,z]=centroid(P);if(Math.hypot(x,z)<=1750||!cityxInBounds(x,z)||waterSD(x,z)<5||groundHeightNoDeck(x,z)<1)continue;
    const isRetail=F[ix('id')]===retailId;
    const BB=bbox(P),near=isRetail?[]:query(segGrid,BB,20);let changed=false;
    for(const i of near){const {a,b,r}=segments[i];if(segDist(x,z,...a,...b)>100)continue;const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1)continue;
      const nx=-dz/L,nz=dx/L,side=(x-a[0])*nx+(z-a[1])*nz>=0?1:-1;
      // Clip only segments whose projection overlaps the footprint, never the infinite continuation of a remote street.
      const ts=P.map(p=>((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(L*L));if(Math.max(...ts)<0||Math.min(...ts)>1)continue;
      const hw=(r.w>0?r.w/2:({p:6.5,s:5,t:4,r:2.75,w:1.75,h:1.5}[r.c]||2.75)),sw=r.sw??({p:3.64,s:3.5,t:3,r:2,w:0,h:0}[r.c]||0),off=hw+sw+.35;
      if(P.some(p=>((p[0]-a[0])*nx+(p[1]-a[1])*nz)*side<off)){
        const pieces=clipHalf(P,nx*side,nz*side,(a[0]*nx+a[1]*nz)*side+off);
        P=pieces.sort((a,b)=>absArea(b)-absArea(a))[0]||[];changed=true;if(P.length<3)break;
      }
    }
    if(P.length<3||absArea(P)<6)continue;
    P=outward(P.map(p=>p.map(round)));
    if(footprintWidth(P)<CITYX_MIN_FOOTPRINT_WIDTH){sliversDropped++;continue;}
    [x,z]=centroid(P);const bounds=bbox(P);
    if(query(occupancy,bounds).some(i=>overlapArea(P,polys[i])>absArea(P)*.5))continue;
    const index=polys.length;polys.push(P);occupancy.insert(index,bounds);sourceCount++;if(changed)clipped++;
    const cls=(F[ix('class')]+' '+F[ix('subtype')]+(isRetail?' retail':'')).toLowerCase(),area=absArea(P),seed=parseInt(sha(F[ix('id')]).slice(0,8),16)>>>0;
    let style=/industrial|warehouse|manufactur|shed/.test(cls)?5:/commercial|office|retail/.test(cls)?3:/education|medical|civic|hospital/.test(cls)?6:/apartments/.test(cls)?2:area>350?4:0;
    const floors=Math.max(1,Math.min(30,Number(F[ix('num_floors')])||(/industrial/.test(cls)?1:3+seed%3)));
    const height=Math.min(120,Math.max(3.9,Number(F[ix('height')])||(isRetail?18:heightOf(floors))));
    if(isRetail)style=7;else if(style===4&&area>800)style=2;
    const wall=isRetail?0xe5e1d7:WALL_PALETTE[seed%WALL_PALETTE.length],roof=isRetail?0x89969b:ROOF_PALETTE[(seed>>>8)%ROOF_PALETTE.length];
    const b=[outward(P.map(p=>p.map(round))),round(height),style,wall,roof,seed&65535];buildings.push(b);
    sourceRecords?.set(b,{source:'overture',uuid:F[ix('id')],geometrySha256:sha(wkt),originalFootprint,height:Number(F[ix('height')])||null,floors:Number(F[ix('num_floors')])||null,tags:{class:F[ix('class')]||null,subtype:F[ix('subtype')]||null,building:F[ix('class')]||null,name:F[ix('name')]||null}});
    if(area>12000&&/retail|commercial/.test(cls))mall.push({x:round(x),z:round(z),area:round(area),label:'Trung tâm thương mại'});
  }
  for(const b of buildings){const bb=bbox(b[0]);for(let x=Math.floor(bb[0]/T);x<=Math.floor(bb[2]/T);x++)for(let z=Math.floor(bb[1]/T);z<=Math.floor(bb[3]/T);z++)if(cityxInBounds((x+.5)*T,(z+.5)*T))tile(x,z).buildings.push(b);}
  for(const j of full.junctions)if(Math.hypot(j.x,j.z)>1600&&cityxInBounds(j.x,j.z))tile(Math.floor(j.x/T),Math.floor(j.z/T)).junctions.push(j);
  // Keep a compact index of the actual roadnet carriageway tops. It is used
  // only while authoring CITYX detail; runtime still receives the normal
  // roadnet meshes and never imports OSM arrays.
  const roadTriangles=[];
  for(const t of options.gfx2?tiles.values():full.tiles.values())for(const kind of options.gfx2?['roads','roadsBand']:['roads']){
    const g=options.gfx2?t.meshes[kind]:t[kind];if(!g)continue;
    for(let k=0;k<g.index.length;k+=3){const P=[0,1,2].map(j=>{const i=g.index[k+j]*3;return [g.position[i],g.position[i+1],g.position[i+2]];});
      const u=P[1].map((v,i)=>v-P[0][i]),v=P[2].map((q,i)=>q-P[0][i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
      if(l&&Math.abs(n[1]/l)>.95)roadTriangles.push(P);
    }
  }
  const detailBase=detailContext({roads:roadDeps(true).roads,alleys:CITYX_ALLEYS,areas:CITYX_AREAS,buildings,height:groundHeightNoDeck,isWater,nearJunction:full.nearJunction,roadTriangles,triangulate:P=>THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(...p)),[])});
  const detail=options.gfx2?gfx2DetailContext(detailBase,{bounds:CITYX_BOUNDS,baseHeight:groundHeightNoDeck,waterSD,roadTriangles}):detailBase;
  let gfxRecords;
  if(options.gfx2){
    const {recordsFromGenerated,CITYX_REGION}=await import('./gfx/cityx_build.mjs');
    const {prepare,loadKits}=await import('./gfx/xb1_lib/data.mjs');
    gfxRecords=recordsFromGenerated({buildings,sourceRecords,tiles:[...tiles.values()],groundAt:(x,z)=>detail.groundAt(x,z)+.015,detail},CITYX_REGION);
    const prepared=prepare(gfxRecords.map(r=>r.src==='band'?r:{...r,id:r.sourceId}),loadKits()).map((r,i)=>({...r,id:gfxRecords[i].id}));detail.records=new Map(prepared.map((r,i)=>[buildings[i],r]));
  }
  const fronts=signAllocator(buildings,detail);
  if(!options.gfx2)detail.height=reliefHeight(detail);
  // Foundations use the same diagonals as the authored ground mesh, not an
  // analytic height that could pass above/below its coarse visible triangles.
  const groundAt=(x,z)=>{
    const step=CITYX_RELIEF.grid,x0=Math.floor(x/step)*step,z0=Math.floor(z/step)*step,u=(x-x0)/step,v=(z-z0)/step;
    const a=detail.height(x0,z0),b=detail.height(x0,z0+step),c=detail.height(x0+step,z0+step),d=detail.height(x0+step,z0);
    return (v>=u?a*(1-v)+b*(v-u)+c*u:a*(1-u)+c*v+d*(u-v))+.015;
  };
  // Deterministic tree/lamp sites, checked against road junctions and footprints.
  for(const {a,b,r,start}of segments){if(!'pstr'.includes(r.c))continue;const L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;
    const hw=r.w>0?r.w/2:({p:6.5,s:5,t:4,r:2.75}[r.c]),sw=r.sw??({p:3.64,s:3.5,t:3,r:2}[r.c]);if(sw<1.4)continue;
    // Match the core's 9/9.4/11 m nominal tree rhythm. Lights have their own
    // 32 m rhythm; alternating roles at 16 m left trees twice too sparse.
    for(const kind of [0,1,2]){
    const step=kind===0?(r.c==='r'?11:r.c==='t'?9.4:9):kind===1?CITYX_LAMP_SPACING:80,phase=kind===0?3:kind===1?12:24;
    for(let s=((phase-start)%step+step)%step;s<L;s+=step)for(const side of [-1,1]){
      const off=hw+(kind===2?sw-.8:.75),x=round(a[0]+(b[0]-a[0])*s/L+nx*side*off),z=round(a[1]+(b[1]-a[1])*s/L+nz*side*off);
      if(Math.hypot(x,z)<CITYX_LAMP_START||!cityxInBounds(x,z)||isWater(x,z)||full.nearJunction(x,z,8))continue;
      if(detail.blocked(x,z,kind===0?.35:kind===2?.9:.3))continue;
      // Keep the mall entrance and its glass frontage readable. Trees remain
      // on the adjoining streets, while a 32 m clear apron prevents a crown
      // from filling the entrance camera and leaves the canopy visible.
      if(kind===0&&buildings.some(b=>b[2]===7&&b[0].some((p,i)=>segDist(x,z,...p,...b[0][(i+1)%b[0].length])<32)))continue;
      const t=tile(Math.floor(x/T),Math.floor(z/T));t.props.push([x,z,kind,round(Math.atan2(nx*side,nz*side))]);
    }
    }
  }
  if(outDir)fs.mkdirSync(outDir,{recursive:true});const manifest={version:2,tileSize:T,bounds:CITYX_BOUNDS,coreRadius:1600,
    sources:{csvSha256:sha(raw),inputsSha256:inputHash,rbSha256:sha(RB_B64),osmCityxSha256:sha(JSON.stringify([CITYX_ROADS,CITYX_ALLEYS,CITYX_AREAS]))},roadAudit:{coreTrianglesRetained:coreTotal,coreTrianglesCompared:compared,coreOutsideExtension:coreTotal-compared,extraTriangles:extra,missingCoreTriangles:missing,coreRadius:1600,signallingRadius:1600,outerOSMPieces:CITYX_ROADS.length,roadSeam},
    buildings:{bandAndExtension:buildings.length,rawAccepted:sourceCount,clipped,minWidth:CITYX_MIN_FOOTPRINT_WIDTH,sliversDropped},signs:{...CITYX_SIGN_CAP,variants:SIGN_CELLS*4,total:[...fronts.values()].filter(f=>f.sign>=0).length,
      reassigned:[...fronts].filter(([b,f])=>f.sign>=0&&f.sign!==b[5]%(SIGN_CELLS*4)).length,plainAwnings:[...fronts.values()].filter(f=>f.awning).length},relief:CITYX_RELIEF,alleys:{pieces:CITYX_ALLEYS.length,segments:0,navSegments:0,fronts:0},mall,tiles:[]};
  if(options.collect)return {gfxRecords,roadTriangles,tiles:[...tiles.values()].sort((a,b)=>a.x-b.x||a.z-b.z).filter(t=>Math.hypot((t.x+.5)*T,(t.z+.5)*T)+T*.71>=1600),buildings,sourceRecords,detail,fronts,groundAt,manifest,source,internals:{buffer,pack,cost,extrude,signAllocator,linear,types,createCityxPropAssets,cityxPropCost,thinNeighbourProps,signFace}};
  const propAssets=createCityxPropAssets(),authored=[],meshCosts=new Map();
  for(const t of [...tiles.values()].sort((a,b)=>a.x-b.x||a.z-b.z)){
    if(Math.hypot((t.x+.5)*T,(t.z+.5)*T)+T*.71<1600)continue;
    t.fronts=[];
    if(t.buildings.length){for(const b of t.buildings){const name=b[2]===7?'mall':'buildings';t.meshes[name]||=buffer();const front=fronts.get(b);t.fronts.push([front.edge,front.source,front.rc,Number.isFinite(front.distance)?round(front.distance):-1,front.sign]);if(front.alley)manifest.alleys.fronts++;extrude(t.meshes[name],b,front,groundAt);}}
    tileSurfaces(t,detail,T);
    // Version the regular height grid for the opt-in ground contact adapter.
    for(let i=3;i<3600*4;i+=4)t.meshes.ground.aFp[i]=1;
    // Shared grid samples give adjacent quads/cells continuous lighting on rises.
    const ground=t.meshes.ground;
    for(let i=0;i<3600;i++){
      const x=ground.position[i*3],z=ground.position[i*3+2],step=CITYX_RELIEF.grid;
      const rise=detail.height(x,z)-groundHeightNoDeck(x,z);
      const nx=detail.height(x-step,z)-detail.height(x+step,z),nz=detail.height(x,z-step)-detail.height(x,z+step),ny=step*2,length=Math.hypot(nx,ny,nz);
      ground.normal.splice(i*3,3,nx/length,ny/length,nz/length);
      if(options.gfx2||ground.aFac[i*4+2]!==2)continue;
      // Road-covered vertices with no rise keep the neutral base: grass tint under the deck showed as green seams.
      if(rise<=.001&&ground.aFac[i*4]>0)continue;
      // Keep both ends of the road/footprint transition grass-coloured.
      // Directional slope tint supports the real normals in overhead light;
      // this is authored vertex colour, with no new shader or draw call.
      const cover=ground.aFac[i*4]/255,slope=Math.min(1,Math.hypot(nx,nz)/ny*8);
      const facing=Math.max(0,Math.min(1,(nx*.8+nz*.6)/ny*10));
      const shade=1-.35*slope-.25*facing,crest=Math.min(1,rise/CITYX_RELIEF.maxRise);
      ground.color.splice(i*3,3,Math.round((240+15*cover-8*crest)*shade),Math.round((249+6*cover)*shade),Math.round((228+27*cover-12*crest)*shade));
    }
    manifest.alleys.segments+=t.alleys.length;manifest.alleys.navSegments+=t.nav.length;
    let meshTriangles=0,meshBytes=0,meshCalls=0;for(const [k,g]of Object.entries(t.meshes)){const c=cost(g);meshTriangles+=c.triangles;meshBytes+=c.bytes;meshCalls++;t.meshes[k]=pack(g);}
    meshCosts.set(t.key,{triangles:meshTriangles,bytes:meshBytes,calls:meshCalls});authored.push(t);
  }
  manifest.tier0=thinNeighbourProps(authored,meshCosts,propAssets.geometries,options.gfx2?GFX2_STRIDES:CITYX_TIER0_STRIDE);
  for(const t of authored){
    const {triangles:meshTriangles,bytes:meshBytes,calls:meshCalls}=meshCosts.get(t.key);
    // Instance geometries/matrices included conservatively, shared geometry counted per cell.
    const propCost=cityxPropCost(t.props,propAssets.geometries);const triangles=meshTriangles+propCost.triangles,bytes=meshBytes+propCost.bytes,calls=meshCalls+propCost.calls;
    const tierCosts=[0,1,2,3].map(tier=>{const pc=cityxPropCost(cityxLodRecords(t.props,tier),propAssets.geometries);return {triangles:meshTriangles+pc.triangles,bytes:meshBytes+pc.bytes,calls:meshCalls+pc.calls};});
    const content=gzipSync(JSON.stringify(t),{level:9}),file=`${t.x}_${t.z}.json.gz`;fs.writeFileSync(path.join(outDir,file),content);
    manifest.tiles.push({key:t.key,x:t.x,z:t.z,file,triangles,bytes,calls,tierCosts,downloadBytes:content.length,sha256:sha(content),buildings:t.buildings.length,props:t.props.length});
  }
  propAssets.dispose();fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  if(source&&!options.gfx2)fs.writeFileSync(path.join(outDir,'OVERTURE_SOURCE.json'),JSON.stringify(source,null,2)+'\n');
  console.log(JSON.stringify({tiles:manifest.tiles.length,buildings:manifest.buildings,mall,roads:manifest.roadAudit,downloadMiB:manifest.tiles.reduce((s,t)=>s+t.downloadBytes,0)/1048576,ms:Math.round(performance.now()-started)},null,2));return manifest;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const i=process.argv.indexOf('--csv');if(i<0)throw Error('Pass --csv with the existing licensed Overture CSV');
  const o=process.argv.indexOf('--out');
  if(o<0||!process.argv[o+1])throw Error('Pass --out <external draft directory>; copy validated cells only for the final commit');
  if(process.argv.includes('--gfx2')){
    // Let this module finish evaluation before the standalone adapter asks for
    // its exported legacy input stage. There is no top-level import cycle.
    const {buildCityxGfx,CITYX_REGION}=await import('./gfx/cityx_build.mjs');
    const target=path.resolve(process.argv[o+1]);
    const collected=await generate(process.argv[i+1],null,{gfx2:true,collect:true});
    await buildCityxGfx({region:{...CITYX_REGION,csvFile:path.resolve(process.argv[i+1]),outDir:target},rows:collected.gfxRecords,collected});
  }else await generate(process.argv[i+1],path.resolve(process.argv[o+1]));
}
