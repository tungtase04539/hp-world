// Small spatial indexes for offline data joins; all coordinates are metres.
import {boundsOf,pointSegment} from './geometry.mjs';
import {pointInPolygon} from '../ring_water.mjs';
import {compare} from './b_io.mjs';
export class SpatialIndex {
 constructor(records,bounds,cell=300){this.records=records;this.cell=cell;this.grid=new Map();for(let i=0;i<records.length;i++){const b=bounds(records[i]);if(!b)continue;for(let x=Math.floor(b.minX/cell);x<=Math.floor(b.maxX/cell);x++)for(let z=Math.floor(b.minZ/cell);z<=Math.floor(b.maxZ/cell);z++){const key=x+','+z;if(!this.grid.has(key))this.grid.set(key,[]);this.grid.get(key).push(i);}}}
 query(b){const found=new Set();for(let x=Math.floor(b.minX/this.cell);x<=Math.floor(b.maxX/this.cell);x++)for(let z=Math.floor(b.minZ/this.cell);z<=Math.floor(b.maxZ/this.cell);z++)for(const i of this.grid.get(x+','+z)||[])found.add(i);return [...found].map(i=>this.records[i]);}
 near(x,z,r=0){return this.query({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r});}
}
export const pointBounds=p=>({minX:p.x,maxX:p.x,minZ:p.z,maxZ:p.z});
export function polygonsIndex(rows){return new SpatialIndex(rows,r=>boundsOf(r.outer||r.poly));}
export function containing(index,x,z){return index.near(x,z).filter(r=>pointInPolygon(x,z,r.outer||r.poly,r.holes||[])).sort((a,b)=>a.area-b.area||compare(a.id,b.id));}
export function segmentsIndex(roads){const segs=[];for(const road of roads)for(let i=1;i<road.pts.length;i++)segs.push({a:road.pts[i-1],b:road.pts[i],road});return new SpatialIndex(segs,s=>boundsOf([s.a,s.b]));}
export function nearestSegment(index,x,z,max=Infinity){let radius=Number.isFinite(max)?max:60,best=null;for(;;){for(const s of index.near(x,z,radius)){const q=pointSegment([x,z],s.a,s.b);if(q.distance<=radius&&(!best||q.distance<best.dist-1e-9||(Math.abs(q.distance-best.dist)<=1e-9&&compare(String(s.road.id),String(best.wayId))<0)))best={wayId:s.road.id,c:s.road.c,dist:q.distance,x:q.point[0],z:q.point[1]};}if(best||Number.isFinite(max)||radius>=65536)return best;radius*=2;}}
