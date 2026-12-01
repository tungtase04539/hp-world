import {families,ramp} from './edition_b.mjs';
import {lane} from './film_sites.mjs';
import {FISH_STALLS} from '/js/lm/fish_stall_site.js';

export function shift(p,yaw,forward=0,right=0){
  return {x:p.x+Math.sin(yaw)*forward+Math.cos(yaw)*right,z:p.z+Math.cos(yaw)*forward-Math.sin(yaw)*right};
}
export const walkClip={hen:'walk',me:'Walking_Woman',ong:'Elderly_Shaky_Walk',ban_ca:'Walking_Woman',
  be_gai:'Armature|walking_man|baselayer',be_trai:'Armature|walking_man|baselayer',so_mi:'Casual_Walk',cong_nhan:'Armature|walking_man|baselayer'};
export const standClip={hen:'breath',me:'Idle_12',ong:'Idle_12',ban_ca:'Checkout_Gesture',be_gai:'Armature|walking_man|baselayer',
  be_trai:'Armature|walking_man|baselayer',so_mi:'Talk_with_Hands_Open',cong_nhan:'Catching_Breath'};
const base=(lamp)=>({x:lamp.base[0],z:lamp.base[2]});
const road=Math.PI/2, lineYaw=lane(98).yaw+Math.PI, mouthYaw=lane(0).yaw+Math.PI;
const heroAtRail=()=>lane(98,2.85);
export function motherMark(P){return shift(base(P.home),mouthYaw,.05,.72);}
export function pair(P){
  const me=motherMark(P),yaw=mouthYaw-.31;
  return {me,hen:shift(me,yaw,.15,.53),yaw};
}
const groupOrder=['hen','be_gai','ong','be_trai','ban_ca','dan1','cong_nhan','so_mi','dan2','dan3','me'];
function gathering(id,t,s,P){
  const i=groupOrder.indexOf(id),row=Math.floor(i/3),across=i%3;
  let pos=lane(98+row*1.35,2.85-across*1.25),yaw=lineYaw,pitch=-.33;
  if(id==='hen')pos=heroAtRail();
  if(id==='be_gai'){
    const start=lane(99.75,3.35),end=shift(heroAtRail(),lineYaw,-.12,-.56);
    const k=s.key==='10'?ramp(t,65.3,67.6):(['8','9'].includes(s.key)?0:1);
    pos={x:start.x+(end.x-start.x)*k,z:start.z+(end.z-start.z)*k};
    yaw=lineYaw+.50*k;
  }
  if(id==='so_mi')pos=shift(heroAtRail(),lineYaw,.58,1.98);
  if(id==='ong')pos=shift(heroAtRail(),lineYaw,-.26,.85);
  if(s.key==='10')pitch=-.33+.69*ramp(t,62.65,64.25);
  if(['11','12'].includes(s.key))pitch=id==='hen'?-.19:id==='ong'?-.1*ramp(t,72.0,72.6)+.08*ramp(t,72.8,73.2):.16;
  return {pos,yaw,pitch};
}
export function marks(s,t,P,bollard){
  const k=s.key,u=t-s.time,marks={};
  function add(id,pos,yaw,pitch,style='stand',extra={}){
    marks[id]={...pos,yaw,pitch,style,clip:(style==='walk'?walkClip:standClip)[id],phase:(groupOrder.indexOf(id)+1)*.29,...extra};
  }
  if(k==='1'){
    const w=base(P.worker),dip=ramp(t,4.74,5.02)-ramp(t,5.54,5.81);
    add('cong_nhan',shift(w,road,(t-5.01)*.93,.81),road,.14-.55*dip,'walk');
    add('dan1',shift(w,road,8+u*.47,.9),road,.19,'walk');
    add('dan2',shift(w,road,14-u*.39,-1.25),-road,.22,'walk');
  }else if(k==='2'||k==='2b'){
    if(k==='2'&&t<9.52){
      const stall=FISH_STALLS[0];add('ban_ca',{x:stall.x-1.6+u*.70,z:stall.z+1.51},road,.34,'walk');
    }else{
      add('dan1',shift(bollard,bollard.heading,(t-11.1)*.77,.52),bollard.heading,.28,'walk');
    }
  }else if(k==='3'){
    add('dan2',{x:P.lake.x+.62,z:P.lake.z+.76},-.1,-.16-.32*ramp(t,18.87,19.15));
  }else if(k==='4'||k==='20b'){
    const m=motherMark(P),c=s.marks[k],dip=ramp(t,c[0]-.45,c[0])-ramp(t,c[1]-.36,c[1]);
    const d=k==='4'?(t<c[0]?Math.min(0,(t-c[0]+.5)*.8):Math.max(0,t-c[1]-.4)*.75):(t-c[0])*.62;
    const walking=k==='20b'||t<c[0]-.5||t>c[1]+.4;
    add('me',shift(m,mouthYaw,d),mouthYaw,.13-.61*dip,walking?'walk':'stand');
  }else if(k==='5'||k==='20'){
    const q=base(k==='5'&&t<35.7?P.eastPrev:P.east),cue=s.marks[k][0],distance=(t-cue)*1.14;
    const pos=shift(q,road,k==='5'&&t<35.7?(t-33.4)*1.1:distance,-2.00);
    add('hen',pos,road,-.41,'walk');
    if(k==='20')add('cong_nhan',shift(q,road,3.9-distance,-3.35),-road,-.35,'walk');
    if(k==='5'&&t>=40.60){
      const v=t-40.60,angle=-1.16+v*.84;
      add('be_gai',shift(pos,road,1.55,-1.11),road-.95,.23,'stand',{clip:'Happy_jump_f',anim:v*.92});
      const p=shift(pos,road,.40+1.20*Math.sin(angle),.20+1.16*Math.cos(angle));
      add('be_trai',p,road+angle,.12,'walk',{clip:'Skip_Forward',anim:v,borrow:'be_gai'});
    }
  }else if(k==='6'){
    const p=lane(72-u*.83,2.94);add('hen',p,lineYaw,-.41,'walk');
  }else if(['8','9','10','11','12','13','13b'].includes(k)){
    for(const id of s.cast){
      const b=gathering(id,t,s,P);let {pos,yaw,pitch}=b;
      let style=id==='be_gai'&&k==='10'&&t>65.3&&t<67.6?'walk':'stand',extra={};
      if(k==='12'&&t>=74.36)continue;
      if(k==='9'&&id==='so_mi'){extra={clip:'Talk_with_Hands_Open',gesture:'shout'};pitch=.12;}
      if(k==='11'&&id==='be_gai')extra.coat=true;
      if((k==='13'||k==='13b')&&id==='hen'){
        const d=ramp(t,76.4,77.5);pos=shift(pos,lineYaw,d*.68);yaw+=1.27*ramp(t,77.1,78.36);
        pitch=-.40;extra={clip:k==='13b'?'whistle':t<77.05?'nervous':'breath',gesture:k==='13b'?'whistle':'chest'};
      }
      add(id,pos,yaw,pitch,style,extra);
    }
  }else if(k==='14'){
    const segment=t<83.42?0:t<85.04?1:2,start=[81.26,83.42,85.04][segment];
    const head=[93,49,19.6][segment]-(t-start)*1.05;
    for(const [i,id] of groupOrder.entries()){
      const d=head+i*1.38,off=segment===2?2.26+1.04*ramp(19.6-d,.78,1.56):2.08;
      const p=lane(d,off);
      add(id,p,p.yaw+Math.PI,-.45,'walk',{gesture:id==='hen'&&Math.abs(t-s.sfx.whistle[1])<.35?'whistle':null});
    }
  }else if(k==='15'){
    const me=motherMark(P),d=Math.min(0,u-1)*.7;
    for(const [i,id] of groupOrder.entries()){
      const pos=id==='me'?shift(me,mouthYaw,Math.min(0,t-90.85)*.62):shift(me,mouthYaw,1.22+(10-i)*1.16+d,-.54);
      add(id,pos,mouthYaw+(id==='hen'?Math.PI*ramp(u,.75,2.05):0),-.4,id==='me'&&t<90.85?'walk':'stand');
    }
  }else if(k==='16'||k==='16b'||k==='16c'){
    for(const [i,id] of s.cast.entries()){
      const lamp=k==='16c'?P.worker:i<5?P.fish:P.home;
      const yaw=k==='16c'?road:mouthYaw;
      const d=(i%5-2)*1.15+(t-(k==='16c'?104:96))*.32;
      add(id,shift(base(lamp),yaw,d,k==='16c'?-.62-(i%2)*.73:.72),yaw,-.42,'walk');
    }
  }else if(k==='17'){
    const yaw=mouthYaw+.70,flash=ramp(t,106.94,107.29)-ramp(t,107.65,108.12);
    for(const [i,id] of s.cast.entries()){
      const p=id==='ban_ca'?shift(base(P.fish),yaw,0,.86):
        shift(base(P.fish),yaw,-1.6-Math.floor(i/3)*1.10,(i%3-1)*1.02);
      add(id,p,yaw,id==='ban_ca'?-.41+.52*flash:-.40);
    }
  }else if(['18','18b','19','19b'].includes(k)){
    const pairMarks=pair(P),warm=ramp(t,...s.marks['18b']);
    add('me',pairMarks.me,pairMarks.yaw,-.59);
    if(k!=='18'){
      const still=k!=='18b'||t>=118.56,step=still?0:(1-ramp(t,116.35,118.56))*1.83;
      const outside=still?0:.21*(1-ramp(t,118.22,118.56));
      add('hen',shift(pairMarks.hen,pairMarks.yaw,-step,outside),pairMarks.yaw+.12,-.41+.66*warm,still?'stand':'walk',
        {gesture:still?null:'whistleAtChest'});
    }
    if(k.startsWith('19'))for(const [i,id] of families.filter(a=>a!=='me').entries()){
      add(id,shift(pairMarks.me,pairMarks.yaw,-6.7-Math.floor(i/3)*1.3,(i%3-1)*1.14),pairMarks.yaw,-.4);
    }
  }
  return marks;
}
