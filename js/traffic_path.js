import { edgePoint } from './roadgraph.js';

const a={},b={},p={},q={};

// Offset the polyline's shared vertices, not each segment's normal separately.
// A normal jump at an interior bend otherwise moves the vehicle backwards and
// compresses adjacent lanes into a permanent body-rollback lock.
export function lanePoint(e,dir,s,lat,out){
  edgePoint(e,dir,s,out);
  const n=e.xs.length,u=dir?e.L-s:s;
  if(n<3||u<=0||u>=e.L){out.x-=out.tz*lat;out.z+=out.tx*lat;return out;}
  let offsets=e.laneOffsets;
  if(!offsets){
    offsets=e.laneOffsets=new Float64Array(n*2);
    let px=0,pz=0;
    for(let i=0;i<n-1;i++){
      const length=e.cum[i+1]-e.cum[i],tx=(e.xs[i+1]-e.xs[i])/length,tz=(e.zs[i+1]-e.zs[i])/length;
      if(!i){offsets[0]=-tz;offsets[1]=tx;}
      else{
        const denominator=Math.max(.01,1+px*tx+pz*tz);
        let mx=-(pz+tz)/denominator,mz=(px+tx)/denominator;
        const scale=Math.min(1,2/Math.hypot(mx,mz));mx*=scale;mz*=scale;
        offsets[i*2]=mx;offsets[i*2+1]=mz;
      }
      if(i===n-2){offsets[(n-1)*2]=-tz;offsets[(n-1)*2+1]=tx;}
      px=tx;pz=tz;
    }
  }
  let lo=0,hi=n-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(e.cum[m]<=u)lo=m;else hi=m;}
  const t=(u-e.cum[lo])/(e.cum[hi]-e.cum[lo]),l=dir?-lat:lat;
  out.x+=l*(offsets[lo*2]*(1-t)+offsets[hi*2]*t);
  out.z+=l*(offsets[lo*2+1]*(1-t)+offsets[hi*2+1]*t);
  return out;
}
const offset=lanePoint;

// Join actual lane paths with tangent continuity. Blending two offset rays compresses
// side-by-side lanes at a corner and makes filtering bikes converge into each other.
export function laneTurnMode(before,dirBefore,after,dirAfter,radius,latBefore,latAfter) {
  const r=Math.max(.5,radius);
  edgePoint(before,dirBefore,before.L,a);edgePoint(after,dirAfter,0,b);
  offset(before,dirBefore,before.L-r,latBefore,p);offset(after,dirAfter,r,latAfter,q);
  const dot=a.tx*b.tx+a.tz*b.tz,det=a.tx*b.tz-a.tz*b.tx;
  if(dot<-.95&&latBefore*latAfter>0)return latBefore<0?'uturnL':'uturnR';
  if(Math.abs(det)>.05){
    const ax=a.x-a.tz*latBefore,az=a.z+a.tx*latBefore,bx=b.x-b.tz*latAfter,bz=b.z+b.tx*latAfter;
    const along=((bx-ax)*b.tz-(bz-az)*b.tx)/det,cx=ax+along*a.tx,cz=az+along*a.tz;
    if((cx-p.x)*a.tx+(cz-p.z)*a.tz>=0&&(q.x-cx)*b.tx+(q.z-cz)*b.tz>=0&&Math.hypot(cx-ax,cz-az)<r*3)return 'quadratic';
  }
  return 'cubic';
}
// Graph polylines are immutable after construction, as with laneOffsets.
// Consecutive exact sweep samples reuse the same endpoint geometry. Keep one
// bounded entry so this cannot retain the history of moving lateral offsets.
const turnGeometryCache={before:null,after:null,dirBefore:0,dirAfter:0,r:0,latBefore:0,latAfter:0,a:{},b:{},p:{},q:{}};
function turnGeometry(before,dirBefore,after,dirAfter,r,latBefore,latAfter){
  const g=turnGeometryCache;
  if(g.before!==before||g.after!==after||g.dirBefore!==dirBefore||g.dirAfter!==dirAfter||g.r!==r||g.latBefore!==latBefore||g.latAfter!==latAfter){
    edgePoint(before,dirBefore,before.L,g.a);edgePoint(after,dirAfter,0,g.b);
    offset(before,dirBefore,before.L-r,latBefore,g.p);offset(after,dirAfter,r,latAfter,g.q);
    g.before=before;g.after=after;g.dirBefore=dirBefore;g.dirAfter=dirAfter;g.r=r;g.latBefore=latBefore;g.latAfter=latAfter;
  }
  return g;
}
export function laneTurnPoint(before,dirBefore,after,dirAfter,u,radius,latBefore,latAfter,out,mode=null) {
  const r=Math.max(.5,radius),t=Math.max(0,Math.min(1,(u+r)/(2*r))),v=1-t;
  const {a,b,p,q}=turnGeometry(before,dirBefore,after,dirAfter,r,latBefore,latAfter);
  const dot=a.tx*b.tx+a.tz*b.tz,det=a.tx*b.tz-a.tz*b.tx;
  if(mode==='uturnL'||mode==='uturnR'||!mode&&dot<-.95&&latBefore*latAfter>0) {
    const half=(Math.abs(latBefore)+Math.abs(latAfter))/2,ang=Math.PI*t;
    const cx=(p.x+q.x)/2,cz=(p.z+q.z)/2,side=mode==='uturnL'?-1:mode==='uturnR'?1:latBefore<0?-1:1;
    out.x=cx-a.tz*half*side*Math.cos(ang)+a.tx*half*Math.sin(ang);
    out.z=cz+a.tx*half*side*Math.cos(ang)+a.tz*half*Math.sin(ang);
    return out;
  }
  const ax=a.x-a.tz*latBefore,az=a.z+a.tx*latBefore;
  const bx=b.x-b.tz*latAfter,bz=b.z+b.tx*latAfter;
  if(mode==='quadratic'||!mode&&Math.abs(det)>.05) {
    const along=((bx-ax)*b.tz-(bz-az)*b.tx)/det;
    const cx=ax+along*a.tx,cz=az+along*a.tz;
    if(mode==='quadratic'||(cx-p.x)*a.tx+(cz-p.z)*a.tz>=0 && (q.x-cx)*b.tx+(q.z-cz)*b.tz>=0 && Math.hypot(cx-ax,cz-az)<r*3) {
      out.x=v*v*p.x+2*v*t*cx+t*t*q.x;out.z=v*v*p.z+2*v*t*cz+t*t*q.z;return out;
    }
  }
  // Straight joins and lane-count changes use a cubic with aligned endpoint tangents.
  const h=2*r/3;
  out.x=v*v*v*p.x+3*v*v*t*(p.x+a.tx*h)+3*v*t*t*(q.x-b.tx*h)+t*t*t*q.x;
  out.z=v*v*v*p.z+3*v*v*t*(p.z+a.tz*h)+3*v*t*t*(q.z-b.tz*h)+t*t*t*q.z;
  return out;
}
