/** Data anchors survive regeneration. Street labels in older data use n/x/z/d;
 * their matching ROADS_DT polylines provide the longest segment midpoint.
 * Cameras are world eye positions: walk 1.6 m above ground, high 60 m (C8 300 m).
 */
import { LM, STREETS, ROADS_DT } from '../mapdata.js';
const specs=[
  ['C1','lm','opera',17+20/60,'clear',0,48,Math.PI,60],
  ['C2','street','Phố Cầu Đất',12,'clear',0,0,0,60],
  ['C3','lm','market',7,'cloudy',-5,60,Math.PI,60],
  ['C4','lm','lake',5+45/60,'fog',48,-20,-Math.PI/2,60],
  ['C5','street','Phố Điện Biên Phủ',20.5,'showers',0,0,0,70],
  ['C6','lm','port',17+40/60,'clear',-40,30,Math.PI/2,70],
  ['C7','lm','lechan',8.5,'clear',0,25,Math.PI,50],
  ['C8','lm','opera',15.5,'cloudy',0,48,Math.PI,300],
];
export const SCENE_IDS=Object.freeze(specs.map(s=>s[0]));
export function longestSegment(rows) {
  let best=null,length=-1;
  for(const row of rows)for(let i=1;i<(row.pts?.length||0);i++) {
    const a=row.pts[i-1],b=row.pts[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(d>length){length=d;best={x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),length:d};}
  }
  return best;
}
export function resolveRoute(data={LM,STREETS,ROADS_DT}) {
  return specs.map(([id,kind,key,hour,weather,dx,dz,yaw,height])=>{
    let a;
    if(kind==='lm'){const p=data.LM[key];if(p)a={x:p[0],z:p[1],yaw};}
    else {
      const labels=data.STREETS.filter(s=>(s.name||s.n)===key);
      a=longestSegment(labels)||longestSegment((data.ROADS_DT||[]).filter(s=>(s.name||s.n)===key));
      if(!a)throw new Error(`Missing polyline for street anchor: ${key}`);
      yaw=a.yaw;
    }
    if(!a)throw new Error(`Missing landmark anchor: ${key}`);
    const walk={x:a.x+dx,z:a.z+dz,yaw,height:1.6,pitch:0};
    const high={x:a.x+dx,z:a.z+dz,yaw,height,pitch:Math.PI/3};
    return {id,anchor:{kind,key,x:a.x,z:a.z,offset:[dx,dz]},conditions:{main:{hour,weather}},cameras:{walk,high}};
  });
}
export function selectRoute(hp) {
  if(typeof hp?.golden?.list==='function') {
    const list=hp.golden.list();
    if(Array.isArray(list)&&list.length) return {routeSource:'golden',scenes:list.map(s=>({id:s.id,conditions:s.conditions,cameras:{walk:{...s.cameras.walk},high:{...s.cameras.high}}}))};
  }
  return {routeSource:'bench_route',scenes:resolveRoute()};
}
