// Blocking and lenses for Ngọn đèn duy nhất. All x/z marks are metres in the city.
import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {lane,lampAt} from './film_sites.mjs';
import {shift,standClip,walkClip} from './blocking_b.mjs';
import {ramp} from './edition_b.mjs';

const floor=p=>footSurfaceY(p.x,p.z,2),forward=lane(31).yaw,homeward=forward+Math.PI+.16;
const market=lampAt('globe',-1116,278,'cho');
const point=(p,y)=>[p.x,y,p.z],clamp=T.MathUtils.clamp;
export function practical(s,P){
  if(s.key==='4')return market;
  return ['5','15','15b','16'].includes(s.key)?P.home:P.fish;
}
const marketMark=shift(market,0,2.94,.48);
const midpoint=(a,b)=>({x:(a.x+b.x)/2,z:(a.z+b.z)/2});
const henMark=P=>shift(P.fish,forward,0,-.18);
function family(P){
  const mid=shift(P.home,homeward,.14,.02);
  return {me:shift(mid,homeward,.12,.18),hen:shift(mid,homeward,-.12,-.18)};
}
export function marks(s,t,P){
  const k=s.key,u=t-s.time,A={};
  function add(id,p,yaw,pitch,style='stand',extra={}){
    A[id]={...p,yaw,pitch,style,clip:(style==='walk'?walkClip:standClip)[id],...extra};
  }
  if(k==='4'){
    const yaw=.20;
    add('be_gai',marketMark,yaw,-.62+.027*Math.sin(u*3.4),'stand',{freeze:.60,plant:true,
      sob:1,wipe:ramp(u,.4,1.45)*(1-ramp(u,7.55,9.2))});
    if(u>=2.65&&u<6.2)return A;
    for(const [i,id] of ['dan1','dan2'].entries()){
      const dir=i?1:-1;
      add(id,{x:marketMark.x+dir*(2.5-u*.62),z:marketMark.z-.68-i*.40},-dir*Math.PI/2,.12+.40*ramp(u,.6,2.3),'walk');
    }
  }else if(k==='5'){
    const d=(t-s.marks['5'])*.72;
    add('me',shift(family(P).me,homeward,d),homeward,.205,'walk',{smile:1});
  }else if(k==='8'){
    const d=63+u*1.09;
    for(const [i,id] of ['be_gai','be_trai'].entries()){
      const p=lane(d+i*.48,2.15+i*1.04);
      add(id,p,p.yaw,-.07,'walk',{anim:u*(i?1.13:1.06)+i*.36});
    }
  }else if(k==='9'){
    for(const [i,id] of s.cast.entries()){
      const p=lane(99+Math.floor(i/3)*1.57,2.60-(i%3)*1.05);
      add(id,p,forward+Math.PI+(i%3-1)*.22,.18+.15*ramp(u,1.0,2.7),'stand',
        id==='so_mi'?{gesture:'shout'}:id==='ong'?{gesture:'callOne'}:{});
    }
  }else if(['10','10b','11','11b','11c','12','14'].includes(k)){
    const p=henMark(P),fear=['10','10b'].includes(k);
    const homeBearing=Math.atan2(P.home.x-p.x,P.home.z-p.z);
    const bearing=k==='14'?homeBearing+.38*(1-ramp(u,.4,3.9)):forward;
    add('hen',p,bearing,k==='14'?-.27+.16*ramp(u,.4,3.9):-.51,'stand',
      {clip:fear?'nervous':'breath',anim:fear?(t-76.36):u,hem:fear,blink:k==='10b'?ramp(u,.16,.62):0});
    if(k==='11b'||k==='11c'){
      for(const [i,id] of ['be_gai','be_trai'].entries()){
        // Approach on parallel marks. Ease the last half stride to a planted foot.
        const gap=k==='11b'?11.3-(t-93.89)*2.67:5.16*(1-ramp(u,-.15,2.52+i*.15));
        const yaw=forward+Math.PI;
        const end=shift(p,forward,.22+i*.25,i?.77:-.72);
        add(id,shift(end,forward,gap),yaw,.12,gap>.018?'walk':'stand',
          gap>.018?{clip:'Armature|running|baselayer',anim:(t-93.89)*1.05+i*.29}:{clip:'Big_Wave_Hello',freeze:.08,plant:true});
      }
      if(k==='11c')for(const [i,id] of ['ong','so_mi'].entries()){
        const q=shift(p,forward,10.8+i*1.50-u*.99,(i-.5)*1.35);
        add(id,q,forward+Math.PI,.08,'walk');
      }
    }
    if(k==='12')add('ong',shift(p,forward,-.06,.59),forward-.37,-.035-.075*(ramp(u,.6,1.2)-ramp(u,1.25,1.9)),
      'stand',{tell:ramp(u,1.3,2.7)*(1-ramp(u,6.3,7.8))});
  }else if(['15','15b','16'].includes(k)){
    const pair=family(P),remaining=k==='15'?Math.max(0,132.49-t):0;
    const walk=.78*remaining*remaining/(remaining+.16);
    // Round the final step around Hến's outside shoulder before closing the gap.
    const outside=walk*.68+.47*(1-Math.exp(-walk/.21));
    const bend=k==='15'?0:ramp(t,s.marks['15b']+.36,s.marks['15b']+2.20);
    add('me',shift(pair.me,homeward,-walk,outside),homeward-.08,.20-.96*bend,walk>.045?'walk':'stand',
      {smile:1-bend,sob:bend,slump:bend,wipe:.96*ramp(t,137.73,139.15)});
    add('hen',pair.hen,homeward+.46,.03+.07*ramp(t,130.8,132.3),'stand');
  }
  return A;
}

function lens(p,yaw,d,height,aim,fov,leads,extra={}){
  const y=floor(p);
  return {eye:point(shift(p,yaw,d),y+height),look:point(p,y+aim),fov,leads,...extra};
}
export function camera(s,t,P,A){
  const k=s.key,u=t-s.time,p=henMark(P),home=family(P);
  if(k==='4'){
    if(u<2.65||(u>=6.2&&u<7.92))return lens(shift(marketMark,0,-.75),.22,7.8,1.34,2.02,56,['be_gai']);
    if(u<6.20)return lens(marketMark,.28,1.34,1.28,1.04,42,['be_gai'],{portrait:true});
    return lens(marketMark,.25,3.45-.18*ramp(u,3.2,8.8),1.42,.89,47,['be_gai']);
  }
  if(k==='5'){
    if(u<3.2)return lens(A.me,homeward-.20,3.95,1.30,.96,45,['me']);
    const centre=shift(home.me,homeward,clamp((t-s.marks['5'])*.31,-.9,.60));
    return lens(centre,homeward-.03,5.65,1.35,1.65,49,['me']);
  }
  if(k==='8'){
    // Kids recede from a stationary camera and walk into the same alley.
    const eye=lane(60,2.35),look=lane(67,2.75);
    return {eye:point(eye,floor(eye)+1.36),look:point(look,floor(look)+1.03),fov:53,leads:['be_gai','be_trai']};
  }
  if(k==='9')return lens(lane(100,1.50),forward+Math.PI-.61,6.35,1.22,1.10,51,['ong','so_mi']);
  if(k==='10'||k==='10b'){
    if(k==='10'&&u<1.60)return lens(p,forward+.21,9.5,1.12,3.92,68,['hen']);
    if(k==='10b')return lens(p,forward+.06,1.72,1.31,1.12,46,['hen'],{portrait:true});
    const push=ramp(t,76.36,84.09);
    return lens(p,forward+.13,4.90-1.29*push,1.10-.12*push,1.12,48,['hen']);
  }
  if(k==='11'){
    const d=40,angle=31*Math.PI/180,bearing=forward-.98;
    const target=shift(p,bearing,-4.7),eye=shift(target,bearing+.60,d);
    return {eye:point(eye,floor(p)+d*Math.tan(angle)+.72),look:point(target,floor(p)+.72),fov:52,leads:['hen'],fixed:true};
  }
  if(k==='11b'){
    const centre=midpoint(A.be_gai,A.be_trai),eye=shift(centre,forward+.13,2.73);
    return {eye:point(eye,floor(eye)+1.55),look:point(shift(centre,forward,-2.25),floor(p)+.94),fov:62,leads:['be_gai','be_trai']};
  }
  if(k==='11c')return lens(shift(p,forward,1.04),forward-1.14,6.50,1.76,1.12,53,['hen','be_gai','be_trai']);
  if(k==='12'){
    const centre=midpoint(A.ong,p);
    return lens(centre,forward-.28,3.65,.67,1.16,49,['hen','ong']);
  }
  if(k==='14'){
    const homeBearing=Math.atan2(P.home.x-p.x,P.home.z-p.z),aim=shift(p,homeBearing,0,-.04);
    return lens(aim,homeBearing+.49,1.23-.10*ramp(u,.40,3.9),1.41,1.49,36,['hen'],{portrait:true});
  }
  const mid=midpoint(home.me,home.hen);
  if(k==='15'){
    const arrival=1-ramp(u,0,3.85),centre=midpoint(A.me,A.hen);
    centre.x+=(A.hen.x-centre.x)*.20*arrival;centre.z+=(A.hen.z-centre.z)*.20*arrival;
    return lens(centre,homeward-.18,4.37+1.88*arrival,1.39,1.18,48+3*arrival,['hen','me']);
  }
  if(k==='15b')return lens(mid,homeward-.16,3.72,1.06,1.03,45,['hen','me']);
  if(k==='16')return lens(mid,homeward-.06,7.05+.38*ramp(u,.4,5.7),1.65,2.10,51,['hen','me']);
  throw Error('Máy chưa đặt '+k);
}
const orange=new T.Color(0xff642b),gold=new T.Color(0xffce86);
export function power(s,t,P){
  const k=s.key,lamp=practical(s,P),restored=['4','5','15','15b','16'].includes(k);
  let intensity=0,heat=1;
  if(k==='4')intensity=1.12+.72*ramp(t,s.marks['4'],s.marks['4']+.26);
  if(k==='5')intensity=Number(t<s.marks['5']);
  if(['10b','11','11b','11c','12','14'].includes(k)){
    const d=t-s.marks['10b'];
    heat=ramp(d,.24,1.2);
    if(d>=0)intensity=d<.10?.62:d<.18?0:d<.28?.90:d<.36?0:.58+.42*ramp(d,.36,1.2);
  }
  if(k==='15b'||k==='16'){
    const d=t-s.marks['15b'];heat=ramp(d,.19,1.5);
    if(d>=0)intensity=d<.10?.52:d<.18?0:.20+.80*heat;
  }
  const colour=['15b','16'].includes(k)?new T.Color(0xffb26d).lerp(new T.Color(0xffd696),heat):orange.clone().lerp(gold,heat);
  return {L:Number(restored),W:Number(restored),lamps:[{...lamp,k:intensity,heat,color:colour.toArray()}]};
}
