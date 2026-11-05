// Search both parapets along the complete ±1.5 m stop-line interval. No placement edits.
import {roadHW,SIDEWALK_TOP,ROAD_TOP} from '../../../js/xsection.js';
export function candidates(net,ways) {
 const rows=[];
 for(const line of net.signalLines){
  if(net.signals.some(s=>s.entry===line.ref&&Math.hypot(s.x-line.x,s.z-line.z)<=15))continue;
  for(const b of ways.filter(b=>b.kind==='deck')){
   for(let i=b.i0??0;i<(b.i1??b.pts.length-1);i++){
    const A=b.pts[i],B=b.pts[i+1],dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz),tx=dx/L,tz=dz/L,t=((line.x-A[0])*tx+(line.z-A[1])*tz)/L;
    if(t<0||t>1||Math.abs((line.x-A[0])*-tz+(line.z-A[1])*tx)>b.w/2)continue;
    const hw=Math.min(roadHW(b.c),b.w/2-1.5),nx=-tz,nz=tx;
    for(const side of [-1,1])for(let step=-15;step<=15;step++){
     const along=step/10,centerX=A[0]+tx*t*L+line.tx*along,centerZ=A[1]+tz*t*L+line.tz*along,lateral=side*(b.w/2-.15),x=centerX+nx*lateral,z=centerZ+nz*lateral,deck=A[2]+(B[2]-A[2])*t+ROAD_TOP;
     // A 0.34 m clamp on the 0.30 m parapet post; 0.30 m outward bracket and 0.10 m upright.
     const parts=[{name:'clamp',x,z,halfAlong:.04,halfAcross:.17,low:SIDEWALK_TOP-ROAD_TOP+.78,high:SIDEWALK_TOP-ROAD_TOP+.86},
      {name:'bracket',x:x+nx*side*.15,z:z+nz*side*.15,halfAlong:.04,halfAcross:.15,low:1.12,high:1.20},
      {name:'upright',x:x+nx*side*.30,z:z+nz*side*.30,halfAlong:.05,halfAcross:.05,low:1.12,high:3.60}];
     rows.push({ref:line.ref,bridge:b.id,side,along,x,z,deck,tx,tz,nx,nz,yaw:Math.atan2(line.dx,line.dz),hw,parapet:b.w/2-.15,parts});
    }
   }
  }
 }
 return rows;
}
export function roadTriangles(net){const a=[];for(const [,tile] of net.tiles){const g=tile.roads;if(!g)continue;for(let i=0;i<g.index.length;i+=3){const v=Array.from(g.index.slice(i,i+3),j=>Array.from(g.position.slice(j*3,j*3+3)));if(v.some(p=>Math.hypot(p[0]+487,p[2]+481)<35))a.push(v);}}return a;}
export function roadAt(tris,x,z){
 for(const v of tris){const [a,b,c]=v,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-9)continue;const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;if(u>=-1e-7&&w>=-1e-7&&u+w<=1+1e-7)return {height:u*a[1]+w*b[1]+(1-u-w)*c[1],triangle:v};
 }return null;
}
