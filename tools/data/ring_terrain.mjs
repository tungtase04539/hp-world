import path from 'node:path';
import { groundHeightNoDeck, WORLD_BOUNDS } from '../../js/terrain.js';
import { TILE, writeGz } from './ring_common.mjs';
export const TERRAIN_STEP=15;
export const terrainValue = h => Math.max(-32767,Math.min(32767,Math.round(h*100)));
export function sampleSector(sector) {
  const heights=new Float64Array(900),buffer=Buffer.alloc(1800),x0=sector.x*TILE,z0=sector.z*TILE;
  let min=Infinity,max=-Infinity,sum=0,wet=0,deep=0,outside=0,slope2=0;
  const W=WORLD_BOUNDS;
  for(let j=0;j<30;j++)for(let i=0;i<30;i++){
    const x=x0+7.5+15*i,z=z0+7.5+15*j,h=groundHeightNoDeck(x,z),k=j*30+i;
    heights[k]=h;buffer.writeInt16LE(terrainValue(h),k*2);min=Math.min(min,h);max=Math.max(max,h);sum+=h;
    wet+=+(h<.25);deep+=+(h<-.8);outside+=+(x<W.minX||x>W.maxX||z<W.minZ||z>W.maxZ);
  }
  // Halo samples make every derivative central, including sector boundaries.
  for(let j=0;j<30;j++)for(let i=0;i<30;i++){
    const k=j*30+i,x=x0+7.5+15*i,z=z0+7.5+15*j;
    const left=i?heights[k-1]:groundHeightNoDeck(x-15,z),right=i<29?heights[k+1]:groundHeightNoDeck(x+15,z);
    const up=j?heights[k-30]:groundHeightNoDeck(x,z-15),down=j<29?heights[k+30]:groundHeightNoDeck(x,z+15);
    slope2+=((right-left)/30)**2+((down-up)/30)**2;
  }
  return {buffer,stats:{min,max,mean:sum/900,wet:wet/900,deep:deep/900,land:1-wet/900,slope:Math.sqrt(slope2/900),outsideWorld:outside/900}};
}
export function buildTerrain(sectors,outDir='tools/data/ring') {
  const buffer=Buffer.alloc(sectors.length*1800),stats=[];
  for(let i=0;i<sectors.length;i++){const row=sampleSector(sectors[i]);row.buffer.copy(buffer,i*1800);stats.push({key:sectors[i].key,...row.stats});}
  if(outDir)writeGz(path.join(outDir,'terrain_15m.bin.gz'),buffer);
  return {buffer,stats};
}
