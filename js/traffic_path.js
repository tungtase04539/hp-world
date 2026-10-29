import { edgePoint } from './roadgraph.js';
import { vehicleHalfLength } from './traffic_rules.js';

// A hairpin can sweep back toward its own follower while its edge-coordinate
// still increases. Keep the follower's whole body outside that sweep.
export function turnFollowerStop(a,b,edges) {
  if(!a.next||a.next.cos>-.8)return Infinity;
  const changed=b.prev?.e===a.e&&b.prev.dir===a.dir;
  const ahead=changed||b.e===a.e&&b.dir===a.dir&&(b.s>a.s||b.s===a.s&&b.audioId<a.audioId);
  if(!ahead)return Infinity;
  const lat=changed?b.prevLat:b.latCur;
  if(Math.abs(a.latCur-lat)>(a.type==='car'?1:.48)+(b.type==='car'?1:.48)+.3)return Infinity;
  if(changed&&b.s>(b.prevRb||6)+vehicleHalfLength(b)+2)return Infinity;
  if(!changed&&(!b.next||b.next.e!==a.next.e||b.next.dir!==a.next.dir))return Infinity;
  return edges[a.e].L-(a.rb||6)-vehicleHalfLength(a)-2;
}

const a={},b={},p={},q={};
const offset=(e,dir,s,lat,out)=>{edgePoint(e,dir,s,out);out.x-=out.tz*lat;out.z+=out.tx*lat;};

// Join actual lane paths with tangent continuity. Blending two offset rays compresses
// side-by-side lanes at a corner and makes filtering bikes converge into each other.
export function laneTurnPoint(before,dirBefore,after,dirAfter,u,radius,latBefore,latAfter,out) {
  const r=Math.max(.5,radius),t=Math.max(0,Math.min(1,(u+r)/(2*r))),v=1-t;
  edgePoint(before,dirBefore,before.L,a);edgePoint(after,dirAfter,0,b);
  offset(before,dirBefore,before.L-r,latBefore,p);offset(after,dirAfter,r,latAfter,q);
  const dot=a.tx*b.tx+a.tz*b.tz,det=a.tx*b.tz-a.tz*b.tx;
  if(dot<-.95 && latBefore*latAfter>0) {
    const half=(Math.abs(latBefore)+Math.abs(latAfter))/2,ang=Math.PI*t;
    const cx=(p.x+q.x)/2,cz=(p.z+q.z)/2,side=latBefore<0?-1:1;
    out.x=cx-a.tz*half*side*Math.cos(ang)+a.tx*half*Math.sin(ang);
    out.z=cz+a.tx*half*side*Math.cos(ang)+a.tz*half*Math.sin(ang);
    return out;
  }
  const ax=a.x-a.tz*latBefore,az=a.z+a.tx*latBefore;
  const bx=b.x-b.tz*latAfter,bz=b.z+b.tx*latAfter;
  if(Math.abs(det)>.05) {
    const along=((bx-ax)*b.tz-(bz-az)*b.tx)/det;
    const cx=ax+along*a.tx,cz=az+along*a.tz;
    if((cx-p.x)*a.tx+(cz-p.z)*a.tz>=0 && (q.x-cx)*b.tx+(q.z-cz)*b.tz>=0 && Math.hypot(cx-ax,cz-az)<r*3) {
      out.x=v*v*p.x+2*v*t*cx+t*t*q.x;out.z=v*v*p.z+2*v*t*cz+t*t*q.z;return out;
    }
  }
  // Straight joins and lane-count changes use a cubic with aligned endpoint tangents.
  const h=2*r/3;
  out.x=v*v*v*p.x+3*v*v*t*(p.x+a.tx*h)+3*v*t*t*(q.x-b.tx*h)+t*t*t*q.x;
  out.z=v*v*v*p.z+3*v*v*t*(p.z+a.tz*h)+3*v*t*t*(q.z-b.tz*h)+t*t*t*q.z;
  return out;
}
