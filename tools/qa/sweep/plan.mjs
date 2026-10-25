import {LM, LM_FACE, ROADS_DT, WATER} from '../../../js/mapdata.js';
import {groundHeight, isWater} from '../../../js/terrain.js';

// Keep every 150 m cell. ~150 views would leave large holes in a 3.2 km disc.
export function makePlan(radius=1580) {
  const points=[];
  const add=(kind,id,x,z,target=null)=> {
    if (!Number.isFinite(x+z)||Math.hypot(x,z)>radius||isWater(x,z)||groundHeight(x,z)<1) return;
    points.push({id:`${kind}-${id}`,kind,x:+x.toFixed(2),z:+z.toFixed(2),target});
  };
  for(let x=-1500;x<=1500;x+=150)for(let z=-1500;z<=1500;z+=150)add('grid',`${x}_${z}`,x,z);
  for(const [id,[x,z]] of Object.entries(LM)) {
    const f=LM_FACE[id]||[0,1];
    add('landmark',id,x+f[0]*65,z+f[1]*65,[x,z]);
  }
  const junctions=new Map();
  for(const r of ROADS_DT)for(const [x,z] of [r.pts[0],r.pts.at(-1)]) {
    const k=`${Math.round(x/5)},${Math.round(z/5)}`;
    const row=junctions.get(k)||{x,z,n:0};row.n++;junctions.set(k,row);
  }
  for(const [k,r] of junctions)if(r.n>=3)add('junction',k,r.x,r.z);
  // Water data differs by source: only consume explicitly identified polygon arrays.
  for(const [i,w] of (WATER||[]).entries()) {
    const poly=w.pts||w.poly||w.ring;if(!Array.isArray(poly))continue;
    for(let j=0;j<poly.length;j++) {
      const [x,z]=poly[j];if(j&&Math.hypot(x-poly[j-1][0],z-poly[j-1][1])<30)continue;
      for(const [dx,dz] of [[6,0],[-6,0],[0,6],[0,-6]])if(!isWater(x+dx,z+dz)) {add('water',`${i}_${j}`,x+dx,z+dz,[x,z]);break;}
    }
  }
  return points;
}
