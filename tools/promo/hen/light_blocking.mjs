import {ramp} from './edition_b.mjs';
import {shift} from './blocking_b.mjs';
import {floor,chess,laneLamp,windowAt,windowYaw,bearing,street} from './light_set.mjs';
import {watchers} from './light_cut.mjs';

const look=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const nearTable=(x,z)=>({x:chess.x+x,z:chess.z+z});
const lens=(p,yaw,dist,high,aim,fov,portrait=false)=>{
  const e=shift(p,yaw,dist),f=floor(p.x,p.z);
  return {eye:[e.x,f+high,e.z],look:[p.x,f+aim,p.z],fov,portrait};
};
export function blocking(s,t){
  const key=s.key,u=t-s.time,rows={},opens=[0,0];let levels=[1],camera,focus;
  const put=(id,p,yaw,pitch,extra={})=>rows[id]={...p,yaw,pitch,...extra};
  if(key==='3'){
    const d=t-s.lamp['3'],kid=shift(laneLamp,bearing,d*.68,.38);
    put('be_trai',kid,bearing,-.58,{clip:'Walk',clock:u*.78,lean:.13});
    for(const [i,id] of ['so_mi','ban_ca'].entries()){
      const p=windowAt(i),turn=ramp(d,1.27+i*.17,2.09+i*.17);
      opens[i]=ramp(d,1.18+i*.14,1.94+i*.14);
      put(id,p,windowYaw+(i?-.39:.43),.01,{face:windowYaw+(i?-.39:.43)+(i?.86:-.76)*turn,
        lean:.12*turn,window:i,turn});
    }
    const two=shift(windowAt(0),windowYaw,0,1.34);
    focus=laneLamp;levels=[Number(t<s.lamp['3'])];
    if(d<1.18){
      const aim=shift(laneLamp,bearing,Math.min(0,d*.56),-.25);
      camera=lens(aim,bearing+1.18,5.65,1.52,1.13,52);
    }else camera=lens(two,windowYaw+.02,3.70,1.53,1.37,85,true);
  }else if(key==='15'){
    const d=t-s.lamp['15'],index=d<.87?0:d<1.92?1:2,pole=street[index];
    const offsets=[0,1.05,2.10];levels=offsets.map(a=>ramp(d,a,a+.60));
    const h={x:pole.x-1.65+(d-offsets[index])*1.17,z:pole.base[2]+.48};
    put('hen',h,Math.PI/2,-.57,{clip:'Walk',clock:u});
    for(const [i,id] of ['so_mi','ban_ca'].entries()){
      const q=street[i+1],moment=i+1.03,stop=Math.min(d-moment,.30),turn=ramp(d,moment+.04,moment+.66);
      const p={x:q.x-.9-.65*stop,z:q.base[2]-.49};
      put(id,p,-Math.PI/2,.01+.10*turn,{clip:d<moment+.30?'Walk':'Idle',clock:u*.76,turn,face:-Math.PI/2-.66*turn});
    }
    focus=h;
    const aim={x:h.x+.50,z:h.z+.12};
    if(d<-.78)camera=lens(aim,1.03,4.0,1.38,.95,48);
    else camera=lens(aim,1.02,6.75,1.70,1.24,56);
  }else{
    focus=chess;levels=[1.42];
    const ring=key==='13b',final=key==='17';
    const laugh=final?ramp(t,s.speech.m17[0],s.speech.m17[0]+.40):0;
    const chuckle=final?laugh*(1-ramp(t,s.speech.m17[1],s.speech.m17[1]+.50)):0;
    const gesture=final?ramp(t,s.speech.m17[0]+.04,s.speech.m17[0]+.53):0;
    const grandfather=nearTable(0,-1);
    put('ong',grandfather,0,final?-.23+.24*laugh+.045*chuckle*Math.sin((t-s.speech.m17[0])*13):
      key==='5'||ring?-.77+.025*Math.sin(u*1.32):-.25,
      {seat:1,lean:key==='5'||ring?.27:.13,smile:ring?.95:final?1:.35,
        move:key==='5'?ramp(u,2.2,3.8):ring?ramp(t,s.renderStart/30+.4,s.renderStart/30+1.6):0,
        raised:gesture,laugh,clock:.59});
    if(key==='5'||ring)put('cong_nhan',nearTable(0,1),Math.PI,-.33,{seat:1,lean:.12,clock:.40});
    else{
      const arriving=key==='16',walk=arriving?1-ramp(u,0,2.08):0;
      const pos=nearTable(1.54*walk,1+.96*walk),sit=arriving?ramp(u,1.91,2.92):1;
      put('hen',pos,-Math.PI+(arriving?-1.01*(1-ramp(u,1.05,1.98)):0),key==='16b'?-.20:final?-.21:-.36,
        {clip:walk>.015?'Walk':'Idle',clock:u,seat:sit,smile:arriving?.62*sit:.93,
          speak:key==='16b',lean:.06*sit});
    }
    if(ring||final){
      const marks=ring?[[1.48,-1.50],[1.86,-.03],[1.39,1.72],[-1.35,1.62],[-1.72,.02],[-1.17,-1.73]]:
        [[-.99,-1.92],[-1.70,-.46],[-2.02,.55]];
      const cast=ring?watchers:['be_trai','be_gai','cong_nhan'];
      for(const [i,id] of cast.entries()){const pos=nearTable(...marks[i]);put(id,pos,look(pos,chess),-.24,{clock:.45,lean:.06});}
    }
    if(key==='5'){
      if(u>2.06&&u<6.55)camera=lens(nearTable(0,-.79),.53,1.90,1.03,.99,47,true);
      else camera=lens(nearTable(0,-.07),1.11,4.85-.24*ramp(u,0,2.06),1.76,1.28,51);
    }else if(ring)camera=lens(nearTable(0,.03),.95,7.48,3.00,1.05,60);
    else if(key==='16')camera=lens(nearTable(.78*(1-ramp(u,0,2.2)),.32+.40*(1-ramp(u,0,2.2))),2.30,5.72,1.63,1.16,55);
    else if(key==='16b')camera=lens(nearTable(0,1),Math.PI-.24,1.10,1.10,1.015,43,true);
    else camera=lens(nearTable(-.18,-.03),1.19,5.80,1.67,1.23,52);
  }
  return {rows,opens,levels,camera,focus};
}
