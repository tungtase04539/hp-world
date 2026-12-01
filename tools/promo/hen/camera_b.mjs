import {footSurfaceY} from '/js/world.js';
import {lane} from './film_sites.mjs';
import {shift,motherMark,pair} from './blocking_b.mjs';
const foot=p=>footSurfaceY(p.x,p.z,2);
const at=(p,y)=>[p.x,y,p.z],base=p=>({x:p.base[0],z:p.base[2]});
function lens(p,bearing,d,height,aim,fov,leads=[]){
  const eye=shift(p,bearing,d),y=foot(p);
  return {eye:at(eye,y+height),look:at(p,y+aim),fov,leads};
}
export function camera(s,t,P,A,B){
  const k=s.key,u=t-s.time,me=motherMark(P),home=base(P.home),street=Math.PI/2,yaw=lane(0).yaw+Math.PI;
  if(k==='1'){
    if(t<3.79||(t>=4.34&&t<4.94)||(t>=5.25&&t<5.66))return lens(A.cong_nhan,street-.85,3.9,1.45,.82,49,['cong_nhan']);
    if((t>=4.94&&t<5.25)||(t>=5.66&&t<6.14))return {eye:[P.worker.x+7,7,P.worker.z],look:[P.worker.x,10.2,P.worker.z],fov:43,leads:[]};
    return lens(base(P.worker),-1.12,10.7,1.15,4.55,70,['cong_nhan']);
  }
  if(k==='2'&&A.ban_ca)return lens(A.ban_ca,1.09,3.4,1.52,.84,51,['ban_ca']);
  if(k==='2'&&t<10.45)return {eye:[-28,6,20],look:[-4,9,10],fov:54,leads:[]};
  if(k==='2'||k==='2b')return lens(shift(B,B.heading,-.75),B.heading+1.53,4.1,.62,.48,60,['dan1']);
  if(k==='3')return lens({x:P.lake.x+.31,z:P.lake.z+.35},Math.PI-.33,6.1,1.4,2.02,54,['dan2']);
  if(k==='4'||k==='20b'){
    const [dark,restored]=s.marks[k];
    if(t<dark-1.0||t>restored+1.25)return lens(A.me,lane(0).yaw-.37,4.8,1.42,.98,52,['me']);
    return lens(home,lane(0).yaw-.26,12.1,1.22,5.05,67,['me']);
  }
  if(k==='5'||k==='20'){
    if(k==='5'&&A.be_trai)return lens(shift(A.hen,street,.80),.70,5.5,1.35,.95,58,['hen','be_trai','be_gai']);
    const on=s.marks[k][0];
    if(t>=on-.15&&t<on+.93)return {eye:[P.east.x+3.8,7.6,P.east.z+3],look:[P.east.x,10.5,P.east.z],fov:54,leads:[]};
    return lens(shift(A.hen,street,.46),1.02,4.7,1.28,1.0,52,['hen','cong_nhan']);
  }
  if(k==='6')return lens(A.hen,A.hen.yaw+.17,2.75,.37,.32,39,['hen']);
  if(k==='7')return lens(base(P.worker),-1.22,25,8.3,4.00,59);
  if(k==='8')return lens(lane(99.0,1.55),yaw-.67,8.9,1.9,1.02,52,['hen','be_gai','so_mi']);
  if(k==='9')return lens(A.so_mi,A.so_mi.yaw+.38,4.15,1.4,1.05,51,['so_mi']);
  if(k==='10')return lens(lane(99,2.1),yaw-.62,6.55,1.45,.99,54,['hen','be_gai','ong']);
  if(k==='11')return lens(shift(A.hen,A.hen.yaw,0,-.31),A.hen.yaw-.02,3.60,1.20,1.01,51,['hen','be_gai']);
  if(k==='12'){
    if(A.ong)return lens(shift(A.ong,A.ong.yaw,0,-.23),A.ong.yaw-.43,3.80,1.35,1.01,50,['hen','ong']);
    const lamp=P.deepLamp,x=(lamp.x+lamp.base[0])/2,z=(lamp.z+lamp.base[2])/2;
    return {eye:[x,9.3,z+3.8],look:[x+.32*(lamp.x-x),11.26,z+.32*(lamp.z-z)],fov:61,leads:[]};
  }
  if(k==='13'||k==='13b')return lens(A.hen,yaw-.37,4.1,1.25,1.00,k==='13b'?46:51,['hen']);
  if(k==='14'){
    const p=A.hen;
    return lens(p,p.yaw+(t<83.42?-1.35:t<85.04?-.68:-1.12),t<85.04?2.95:3.03,.31,.24,49,['hen']);
  }
  if(k==='15')return lens(shift(A.hen,yaw,-1.3),yaw+.30,6.95,1.52,1.00,49,['hen']);
  if(k==='16'||k==='16b'){
    const p=base(P.fish);
    return {eye:[p.x-3,8.6,p.z+15],look:[p.x+2,4.95,p.z-4],fov:59,leads:[]};
  }
  if(k==='16c')return lens(A.dan3,.08,9.20,1.60,1.04,59,['dan1','dan2','dan3','cong_nhan','ong']);
  if(k==='17')return lens(A.ban_ca,A.ban_ca.yaw+.31,3.45,1.28,1.03,49,['ban_ca']);
  if(k==='18')return lens(me,yaw+.79,3.9,1.29,.97,50,['me']);
  if(k==='18b'){
    const p=pair(P),m=shift(p.me,p.yaw,0,.23);
    const dx=P.home.x+.4-m.x,dz=P.home.z+2.5-m.z,a=-2.13;
    return {eye:[m.x+Math.cos(a)*dx+Math.sin(a)*dz,15,m.z-Math.sin(a)*dx+Math.cos(a)*dz],look:at(m,5.5),fov:57,leads:['hen','me']};
  }
  if(k==='19'||k==='19b'){
    const m=shift(me,pair(P).yaw,0,.24);
    if(k==='19'&&u<1.60)return lens(m,pair(P).yaw-.22,3.25,1.42,1.04,54,['me','hen']);
    const eye=shift(m,pair(P).yaw-.05,5.8);
    return {eye:at(eye,2.58),look:at(m,5.72),fov:83,leads:['me','hen']};
  }
  throw Error('Missing camera '+k);
}
