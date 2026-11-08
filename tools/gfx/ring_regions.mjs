// Offline R0 ownership only. No runtime radius or CITYX bounds are changed.
import {createHash} from 'node:crypto';
import {readRing,R,TILE,sectorKey,cityxInBounds} from '../data/ring_common.mjs';
import {WORLD} from '../../js/mapdata.js';
import {polygonsIndex,containing} from '../data/ring_lib/b_spatial.mjs';
import {centroid} from './xb1_lib/geometry.mjs';

const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function sourceIdentity(row){
  const sourceId=row.sourceId??row.id;
  const geometrySha256=hash(row.footprint);
  return {...row,sourceId,sourceGeometrySha256:geometrySha256,id:`${sourceId}:${geometrySha256.slice(0,20)}`};
}
export function dedupeRows(rows){
  const ids=new Set(),uuids=new Set(),out=[];let exactDuplicates=0,duplicateUuids=0;
  for(const row of rows){const r=sourceIdentity(row);if(uuids.has(r.sourceId))duplicateUuids++;uuids.add(r.sourceId);if(ids.has(r.id)){exactDuplicates++;continue;}ids.add(r.id);out.push(r);}
  return {rows:out,exactDuplicates,duplicateUuids};
}

/** A/B ownership follows R0's sector-centre assignment, including the 6 km seam.
 * Footprint centroid owns the whole crossing polygon; no clipping or replication.
 * R0 outer cell fringes are counted by the census but excluded from this <=10 km run.
 * WORLD is a diagnostic, not an additional licence/ownership cutoff.
 */
export function resolveRingRegion({ring='all',ringData='tools/data/ring',sectors,roads,water,features,world=WORLD}={}){
  if(!['A','B','all'].includes(ring))throw new RangeError('ring must be A, B or all');
  sectors??=readRing(ringData,'sectors').sectors;
  roads??=readRing(ringData,'roads');
  water??=readRing(ringData,'water').polygons;
  features??=readRing(ringData,'features');
  const byKey=new Map(sectors.map(s=>[s.key,s]));
  const wet=polygonsIndex(water.filter(p=>p.kind!=='wetland'));
  const land=polygonsIndex(features.landuse??[]);
  const bounds={minX:Math.min(...sectors.map(s=>s.x))*TILE,maxX:(Math.max(...sectors.map(s=>s.x))+1)*TILE,minZ:Math.min(...sectors.map(s=>s.z))*TILE,maxZ:(Math.max(...sectors.map(s=>s.z))+1)*TILE};
  function classify(point,record={}){
    const [x,z]=Array.isArray(point)?point:[point.x,point.z];
    const radius=Math.hypot(x,z),key=sectorKey(x,z),sector=byKey.get(key);
    const meta={key,radius,sector,cityx:cityxInBounds(x,z),outsideWorld:x<world.minX||x>world.maxX||z<world.minZ||z>world.maxZ};
    if(!Number.isFinite(radius))return {...meta,accepted:false,reason:'invalid'};
    if(radius<R.CORE)return {...meta,accepted:false,owner:'core',reason:'core'};
    if(radius>R.OUTER)return {...meta,accepted:false,reason:'outside-radius'};
    if(!sector)return {...meta,accepted:false,reason:'outside-sectors'};
    if(radius<=R.BAND){
      const band=['rb','band'].includes(record.src);
      return {...meta,owner:band?'rb-band':'core',accepted:band&&ring!=='B',reason:band?(ring==='B'?'other-ring':null):'core-owned'};
    }
    const accepted=ring==='all'||ring===sector.ring;
    return {...meta,owner:sector.ring,accepted,reason:accepted?null:'other-ring'};
  }
  const region={tile:TILE,ring,sectors,bounds,coreRadius:R.CORE,bandRadius:R.BAND,outerRadius:R.OUTER,
    roads:roads.roads??roads,alleys:roads.alleys??[],areas:roads.areas??[],
    classify,owns(point,record){return classify(point,record).accepted;},
    ownership(record){const own=classify([record.cx,record.cz],record);return own.owner==='rb-band'?'rb-band':own.owner==='A'?'ring-a':own.owner==='B'?'ring-b':'core';},
    waterAt(x,z){return containing(wet,x,z).length>0;},
    landuseAt(x,z){return containing(land,x,z)[0]?.kind??null;},
    roadEmission({roads=region.roads,alleys=region.alleys,areas=region.areas}={}){return {roads,alleys,areas};},
    recordOwner(record){const p=Number.isFinite(record.cx)?[record.cx,record.cz]:centroid(record.footprint);return classify(p,record);}
  };
  return region;
}

/** Closed disc/square intersection: a tangent cell is included. */
export function discCells(x,z,radius,tile=TILE){
  if(![x,z,radius,tile].every(Number.isFinite)||radius<0||tile<=0)throw new RangeError('invalid disc radius/tile');
  const cells=[];
  for(let ix=Math.floor((x-radius)/tile)-1;ix<=Math.floor((x+radius)/tile);ix++)for(let iz=Math.floor((z-radius)/tile)-1;iz<=Math.floor((z+radius)/tile);iz++){
    const dx=Math.max(ix*tile-x,0,x-(ix+1)*tile),dz=Math.max(iz*tile-z,0,z-(iz+1)*tile);
    if(dx*dx+dz*dz<=radius*radius+1e-7)cells.push(`${ix},${iz}`);
  }
  return cells;
}
const unique=xs=>[...new Set(xs.map(x=>Math.round(x*1e9)/1e9))].sort((a,b)=>a-b);
const mids=xs=>unique([...xs,...xs.slice(1).map((x,i)=>(x+xs[i])/2)]);
const needCache=new Map();
/** Exact arrangement sweep of the rounded-square boundaries in one grid period.
 * Counts are constant between x-events and successive y-boundaries. Events include
 * arc intersections and arc/straight intersections; test all boundaries and faces.
 * An interior R0 tile can realize every phase, so clipping the annulus cannot
 * increase this bound and the returned phase is an attained worst ring position.
 */
export function worstNeedCells(radius,tile=TILE){
  if(!Number.isFinite(radius)||radius<=0||radius>4*tile)throw new RangeError('invalid radius');
  const cacheKey=`${radius}/${tile}`;if(needCache.has(cacheKey))return needCache.get(cacheKey);
  const n=Math.ceil(radius/tile)+1,cs=[];
  for(let i=-n;i<=n+1;i++)for(let j=-n;j<=n+1;j++)cs.push([i*tile,j*tile]);
  const xs=[0,tile],lines=[];
  for(let i=-n;i<=n+1;i++)for(const sign of [-1,1])lines.push(i*tile+sign*radius);
  for(const [x,z]of cs){xs.push(x-radius,x+radius);for(const y of [0,tile,...lines]){const d=radius*radius-(y-z)**2;if(d>=0)xs.push(x-Math.sqrt(d),x+Math.sqrt(d));}}
  for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){
    const a=cs[i],b=cs[j],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);if(d>2*radius||d===0)continue;
    const h=Math.sqrt(Math.max(0,radius*radius-d*d/4)),mx=(a[0]+b[0])/2;xs.push(mx-h*dz/d,mx+h*dz/d);
  }
  xs.push(...lines);let best={count:0,phase:null,method:'rounded-square arrangement/1',tile,radius};
  for(const x of mids(unique(xs.filter(x=>x>=0&&x<=tile)))){
    const ys=[0,tile,...lines];for(const [cx,cz]of cs){const d=radius*radius-(x-cx)**2;if(d>=-1e-7){const y=Math.sqrt(Math.max(0,d));ys.push(cz-y,cz+y);}}
    for(const z of mids(unique(ys.filter(y=>y>=0&&y<=tile)))){const count=discCells(x,z,radius,tile).length;if(count>best.count)best={...best,count,phase:[x,z]};}
  }
  best={...best,ringPosition:[2250+best.phase[0],2250+best.phase[1]]};needCache.set(cacheKey,best);return best;
}
