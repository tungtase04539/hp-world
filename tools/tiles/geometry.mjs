// Conservative exact 2D corridor clearance; never test just a footprint centroid.
import { bbox, pointInPoly, segDist } from '../bgeom.mjs';
export { bbox, pointInPoly };
export const overlaps = (a,b) => a[0]<=b[2] && a[2]>=b[0] && a[1]<=b[3] && a[3]>=b[1];
export const expand = (b,d) => [b[0]-d,b[1]-d,b[2]+d,b[3]+d];
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function intersects(a,b,c,d) {
  return cross(a,b,c)*cross(a,b,d)<=0 && cross(c,d,a)*cross(c,d,b)<=0 && overlaps(bbox([a,b]),bbox([c,d]));
}
export function segmentDistance(a,b,c,d) {
  if(intersects(a,b,c,d)) return 0;
  return Math.min(segDist(...a,...c,...d),segDist(...b,...c,...d),segDist(...c,...a,...b),segDist(...d,...a,...b));
}
export const pointRoadDistance=(p,r)=>Math.min(...r.pts.slice(1).map((b,i)=>segDist(...p,...r.pts[i],...b)));
export function footprintOnRoad(poly,r,margin=0) {
  if(!overlaps(bbox(poly),expand(bbox(r.pts),r.w/2+margin)))return false;
  for(let j=1;j<r.pts.length;j++) {
    const a=r.pts[j-1],b=r.pts[j];
    if(pointInPoly(poly,...a)||pointInPoly(poly,...b))return true;
    for(let i=0;i<poly.length;i++)if(segmentDistance(a,b,poly[i],poly[(i+1)%poly.length])<r.w/2+margin)return true;
  }
  return false;
}
export function tileKeys(bounds) {
  const keys=[];
  for(let x=Math.floor(bounds[0]/250);x<=Math.floor(bounds[2]/250);x++)for(let z=Math.floor(bounds[1]/250);z<=Math.floor(bounds[3]/250);z++)keys.push(`${x}_${z}`);
  return keys;
}
