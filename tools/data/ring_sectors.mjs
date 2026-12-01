import { TILE, R, cityxKey, cityxInBounds, round1, writeJSON } from './ring_common.mjs';
import { WORLD } from '../../js/mapdata.js';
export const worldBounds = WORLD;
export const SQUARE = Object.freeze({minX:-10350,maxX:10350,minZ:-10350,maxZ:10350});
const radii=[R.CORE,R.BAND,R.ALLEY,R.ROAD,R.AB,R.OUTER];
export function squareRadii(x,z) {
  const x0=x*TILE,x1=x0+TILE,z0=z*TILE,z1=z0+TILE;
  const nearX=Math.max(x0,0,-x1),nearZ=Math.max(z0,0,-z1);
  return {rMin:Math.hypot(nearX,nearZ),rMax:Math.hypot(Math.max(Math.abs(x0),Math.abs(x1)),Math.max(Math.abs(z0),Math.abs(z1)))};
}
export function coreExcludedCount(){let n=0;for(let z=-4;z<4;z++)for(let x=-4;x<4;x++)if(squareRadii(x,z).rMax<R.CORE)n++;return n;}
export function coreCell(x,z){return squareRadii(Math.floor(x/TILE),Math.floor(z/TILE)).rMax<R.CORE;}
export function buildSectors(world=WORLD){
  const out=[],lo=Math.floor(-R.OUTER/TILE),hi=Math.floor(R.OUTER/TILE);
  for(let z=lo;z<=hi;z++)for(let x=lo;x<=hi;x++){
    const {rMin,rMax}=squareRadii(x,z);if(rMin>R.OUTER||rMax<R.CORE)continue;
    const cx=(x+.5)*TILE,cz=(z+.5)*TILE,rc=Math.hypot(cx,cz),x0=x*TILE,x1=x0+TILE,z0=z*TILE,z1=z0+TILE;
    const inside=x0>=world.minX&&x1<=world.maxX&&z0>=world.minZ&&z1<=world.maxZ;
    const intersects=x1>world.minX&&x0<world.maxX&&z1>world.minZ&&z0<world.maxZ;
    out.push({key:cityxKey(cx,cz),x,z,cx,cz,rc:round1(rc),rMin:round1(rMin),rMax:round1(rMax),ring:rc<R.AB?'A':'B',crosses:radii.filter(r=>rMin<r&&r<rMax),cityx:cityxInBounds(cx,cz),world:inside?'in':intersects?'partial':'out'});
  }
  return out;
}
export function writeSectors(file='tools/data/ring/sectors.json'){const v={schema:'hp.ring.sectors/1',tile:TILE,sectors:buildSectors()};writeJSON(file,v);return v;}
if(import.meta.url===`file://${process.argv[1]}`)writeSectors(process.argv[2]);
