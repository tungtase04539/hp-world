import { tileId } from './policy.js';
import { ROAD_TOP, SIDEWALK_TOP } from '../xsection.js';

export function createTileRoadnet(stores,groundHeight) {
  const nearby=(x,z)=>stores.roadnet.get(tileId(x,z))||[];
  const distance=(p,a,b)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz;
    const t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len)):0;
    return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);
  };
  return {
    surfaceAt(x,z) {
      let roadHeight=0,sideHeight=0;
      for(const r of nearby(x,z)) {
        if(r.bridge||r.layer>0)continue;
        const pts=r.pts||r.points,w=r.w||r.width;
        for(let i=1;i<pts.length;i++) {
          const d=distance([x,z],pts[i-1],pts[i]);
          if(d<=w/2)roadHeight=Math.max(roadHeight,groundHeight(x,z)+ROAD_TOP);
          else if(d<=w/2+(r.sw||0))sideHeight=Math.max(sideHeight,groundHeight(x,z)+SIDEWALK_TOP);
        }
      }
      return roadHeight||sideHeight;
    },
    // Stable IDs preserve seam ownership. Callers use this snapshot only when registration changes.
    roads() {const unique=new Map();for(const roads of stores.roadnet.values())for(const r of roads)unique.set(r.id,r);return [...unique.values()];},
    get loadedTiles(){return stores.roadnet.size;},
  };
}
