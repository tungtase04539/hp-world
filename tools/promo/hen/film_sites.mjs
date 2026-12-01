import {ROADS_DT} from '/js/mapdata.js';
import {footSurfaceY} from '/js/world.js';
const dist=(p,x,z)=>Math.hypot(p.x-x,p.z-z);
const closest=(items,x,z)=>items.reduce((a,b)=>dist(a,x,z)<dist(b,x,z)?a:b);
const floor=(x,z)=>footSurfaceY(x,z,2);
export function lampAt(kind,x,z,id){
  const p=closest(kind==='globe'?__hp.world.weatherLampHeads:__hpProps.lists[kind],x,z);
  const cobra=kind==='cobraI';
  return {id,kind,base:[p.x,cobra?p.y:floor(p.x,p.z),p.z],x:p.x+(cobra?2.05*p.rx:0),
    y:cobra?p.y+9.4:p.y+(kind==='ornI'?4.4:0),z:p.z+(cobra?2.05*p.rz:0)};
}
const bank=ROADS_DT.find(r=>r.id===962470755);
const segments=[];let total=0;
for(let i=1;i<bank.pts.length;i++){
  const [x,z]=bank.pts[i-1],[bx,bz]=bank.pts[i],len=Math.hypot(bx-x,bz-z);
  segments.push({x,z,len,from:total,dx:(bx-x)/len,dz:(bz-z)/len});total+=len;
}
function along([x,,z]){
  let best=Infinity,start;
  for(const s of segments){
    const d=Math.max(0,Math.min(s.len,(x-s.x)*s.dx+(z-s.z)*s.dz));
    const error=Math.hypot(s.x+s.dx*d-x,s.z+s.dz*d-z);
    if(error<best){best=error;start=s.from+d;}
  }
  return start;
}
const home=lampAt('cobraI',-425.7,-723.9,'me'),station=along(home.base);
export function lane(d,offset=0){
  const at=station+d,s=segments.find(e=>at<e.from+e.len)??segments.at(-1),t=at-s.from;
  const x=s.x+s.dx*t-s.dz*offset,z=s.z+s.dz*t+s.dx*offset;
  return {x,z,y:floor(x,z),yaw:Math.atan2(s.dx,s.dz)};
}
export function sites(){
  const deep=lane(102,3.3);
  return {home,deep,deepLamp:lampAt('cobraI',lane(98,2.85).x,lane(98,2.85).z,'ngo'),
    worker:lampAt('cobraI',221,-456,'congnhan'),next:lampAt('cobraI',263,-461,'ke'),
    east:lampAt('cobraI',796,-452,'hen'),eastNext:lampAt('cobraI',828,-452,'phiatruoc'),
    eastPrev:lampAt('ornI',763,-451,'sau'),lake:lampAt('globe',-1028,292,'ho'),
    fish:lampAt('cobraI',-413,-712,'banca'),route:bank.id,
    mouth:ROADS_DT.find(r=>r.id===1106176879).pts.at(-1)};
}
