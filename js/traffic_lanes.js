// Vehicle space on overlapping opposite one-way carriageways.
// Preserve the painted outer edge; the midpoint between centre lines is the median.
import {edgePoint,edgeY} from './roadgraph.js';
export const vehicleLeft=e=>e.vehicleLeft??(e.oneway?-e.hw:0);
export const vehicleWidth=e=>e.hw-vehicleLeft(e);
export function separateCarriageways(graph){
  const p={};
  for(const e of graph.edges){if(!e.oneway)continue;
    let clearance=Infinity;const dir=e.oneway===2?1:0;
    for(const f of graph.edges){if(f===e||!f.oneway||Math.hypot(e.mx-f.mx,e.mz-f.mz)>(e.L+f.L)/2+e.hw+f.hw)continue;
      const fd=f.oneway===2?1:0;
      for(const t of [.2,.5,.8]){edgePoint(e,dir,e.L*t,p);
        for(let k=0;k<f.xs.length-1;k++){
          const vx=f.xs[k+1]-f.xs[k],vz=f.zs[k+1]-f.zs[k],len=Math.hypot(vx,vz),sign=fd?-1:1;
          if((p.tx*vx+p.tz*vz)*sign/len>-.95)continue;
          const u=((p.x-f.xs[k])*vx+(p.z-f.zs[k])*vz)/(len*len);if(u<.05||u>.95)continue;
          const x=f.xs[k]+u*vx,z=f.zs[k]+u*vz,side=(x-p.x)*(-p.tz)+(z-p.z)*p.tx;
          if(side>=-.8||side<=-2*e.hw)continue;
          const fs=f.cum[k]+u*len;
          if(Math.abs((edgeY(e,dir,e.L*t)??2.11)-(edgeY(f,fd,fd?f.L-fs:fs)??2.11))>1)continue;
          clearance=Math.min(clearance,-side);
        }
      }
    }
    if(Number.isFinite(clearance)){
      e.vehicleLeft=Math.max(-e.hw,-clearance*.5+.2);
      // An overlapping median has no sidewalk. Walkers use the outer curb,
      // including when walking against the vehicle direction on that curb.
      e.partner=dir?1:-1;
    }
  }
}
