import {frame} from '../nqlink/graph.mjs';
import {at} from '../../../js/lm/thptnq_geometry.js';
export const terracePoint=(t,u,d,y)=>({x:t.frame.ox+u*Math.cos(t.frame.th)+d*Math.sin(t.frame.th),y,z:t.frame.oz-u*Math.sin(t.frame.th)+d*Math.cos(t.frame.th)});
export function centralRoute(ctx,lane=.5){
  const a=ctx.b.pend.terraces.find(t=>t.id==='D6_stair_lower'),b=ctx.b.pend.terraces.find(t=>t.id==='D6_stair_upper');
  if(!a||!b)return [];
  const point=(t,d,y)=>terracePoint(t,t.u0+(t.u1-t.u0)*lane,d,y),half=a.rows.at(-1).y,top=b.rows.at(-1).y;
  return [point(a,a.rows[0].d0-.8,2.08),point(a,a.rows[0].d0+.15,a.rows[0].y),point(a,a.rows.at(-1).d1-.15,half),
    point(a,a.rows.at(-1).d1+.7,half),point(b,b.rows[0].d0-.7,half),point(b,b.rows[0].d0+.15,b.rows[0].y),
    point(b,b.rows.at(-1).d1-.15,top),point(b,b.rows.at(-1).d1+.8,top)];
}
export function corridorRoute(ctx,floor=0){
  const f=frame(ctx.E.D6);return [1.1,f.L-1.1].map(u=>{const [x,z]=at(f,u,-1.1);return {x,z,y:2.08+floor*5};});
}
export function entranceRoute(ctx){
  const f=frame(ctx.E.D6),s=ctx.b.pend.terraces.find(t=>t.id==='S1'),u=(s.u0+s.u1)/2;
  const pose=(u,v,y=2.08)=>{const [x,z]=at(f,u,v);return {x,y,z};};
  // Walk around the ceremony backdrop on the retained podium, then descend
  // the threshold flight through the central aperture into the corridor.
  return [terracePoint(s,u,-1.5,2.08),terracePoint(s,u,s.rows.at(-1).d1+.8,2.8),
    pose(f.L/2-3.8,3,2.8),pose(f.L/2-3.8,.6,2.8),pose(f.L/2-1.4,.6,2.8),pose(f.L/2-1.4,-1.25)];
}
