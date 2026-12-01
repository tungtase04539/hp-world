// Independent, deliberately conservative bounds. No production geometry/cache calls.
export const half=a=>a._bodyL??(a.type==='car'?(a.kind==='van'||a.kind==='truck'?2.9:2.25):1.05);
export const width=a=>a.type==='car'?1:.48;
export const ref=a=>a.e*2+a.dir;
export const laneCount=(e,d)=>Math.max(1,Math.min(6,(d?e.traffic?.backward:e.traffic?.forward)||(e.oneway?e.traffic?.lanes:(d?Math.floor((e.traffic?.lanes||2)/2):Math.ceil((e.traffic?.lanes||2)/2)))||1));
export function lane(a,G){
  const e=G.edges[a.e],n=laneCount(e,a.dir),left=e.vehicleLeft??(e.oneway?-e.hw:0),w=(e.hw-left)/n;
  let physical=a.latCur==null?(a.lane??(a.type==='bike'?n-1:Math.floor((a.lat01??.5)*n))):Math.max(0,Math.min(n-1,Math.floor((a.latCur-left)/w)));
  // Match prepare's existing lane assignment, including a self-edge continuation.
  if(a.next?.e===a.e&&a.next.dir===a.dir&&a.next.lane!=null)physical=a.next.lane;
  return Math.min(n-1,physical);
}
export function bodyInBox(j,a,margin=0){
  const tx=Math.sin(a.h),tz=Math.cos(a.h);
  return (j.members||[j]).some(m=>{
    const dx=m.x-a.x,dz=m.z-a.z,along=Math.max(0,Math.abs(dx*tx+dz*tz)-half(a)),across=Math.max(0,Math.abs(-dx*tz+dz*tx)-width(a));
    return along*along+across*across<=(m.rad+margin)**2;
  });
}
export function movementPosition(a,m,G,controls){
  if(!m)return null;const r=ref(a),c=controls.get(m.approach);
  if(r===m.approach)return a.s-(c?.stop||0);
  let offset=(G.edges[m.approach>>1]?.L||0)-(c?.stop||0);
  for(const l of m.chain||[{ref:m.next}]){if(l.ref===r)return offset+a.s;offset+=G.edges[l.ref>>1]?.L||0;}
  return null; // Preserve the distinction from production's conservative zero.
}
export function pose(a){return {id:a.audioId??null,type:a.type??'non-agent',kind:a.kind??null,ref:Number.isInteger(a.e)?ref(a):null,s:a.s??null,x:a.x??null,z:a.z??null,h:a.h??null,v:a.v??null,lim:Number.isFinite(a.lim)?a.lim:null,stationary:a.stationary??null,hold:a.holdReason??null,committed:!!a.controlPassed,half:half(a)};}
// Convex-hull bounds contain the whole polyline, offset mitres (<=2*lat), and
// every quadratic/cubic/return bulb. Whole-edge bounds intentionally overretain.
function routeBounds(a,m,G){
  if(!m||!m.profile||!m.chain?.length)return null;
  const refs=[m.approach,...m.chain.map(l=>l.ref)],at=refs.indexOf(ref(a));
  if(at<0||!Number.isFinite(m.entryLat)||m.profile.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.radius)))return null;
  const pad=half(a)+width(a)+2*Math.max(Math.abs(m.entryLat),...m.profile.map(p=>Math.abs(p.lat)))+3*Math.max(...m.profile.map(p=>p.radius))+1;
  return refs.slice(at).map(r=>{const e=G.edges[r>>1];if(!e)return null;return [Math.min(...e.xs)-pad,Math.min(...e.zs)-pad,Math.max(...e.xs)+pad,Math.max(...e.zs)+pad];});
}
export function cannotSweepOldCell(a,old,j,G){
  const current=a.movement;
  if(current===old||!current?.active)return false;
  const bounds=routeBounds(a,current,G);if(!bounds||bounds.some(b=>!b))return false;
  if(bodyInBox(j,a,2))return false;
  // A residual-claim proof requires complete disjointness from every member,
  // including the generous route/body hull. Unknown route always keeps claim.
  return bounds.every(b=>(j.members||[j]).every(m=>b[2]<m.x-m.rad-2||b[0]>m.x+m.rad+2||b[3]<m.z-m.rad-2||b[1]>m.z+m.rad+2));
}
