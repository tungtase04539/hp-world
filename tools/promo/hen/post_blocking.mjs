// Camera distances are in game metres. Heights for actors and camera targets
// are relative to their own playable sidewalk or to the square paving.
import {smooth} from './post_cut.mjs';
import {BENCHES,benchSeatWorld} from '/js/shared/benches.js';
const pi=Math.PI;
const square={x:-2,z:62},lake={x:-933,z:345},street={x:796,z:-451.3},cafe={x:-41.7,z:-688.81};
export const television={x:795.7,z:-452.05,yaw:1.83};
export function pavementPoint(side,front){
  const {x,z,yaw}=television;
  return {x:x+side*Math.cos(yaw)+front*Math.sin(yaw),z:z-side*Math.sin(yaw)+front*Math.cos(yaw)};
}
const cafeBench=BENCHES.findIndex(b=>b.id==='buudien-tea');
const dialShots=new Set(['dial','fastDial','slowDial','stopDial','restart','spinDial','panicDial','syncDial','midnightDial','strike']);
const dayDial={dial:10.16,fastDial:7.8,slowDial:11.55,stopDial:19.35,restart:19.35};
export function shotSetup(s,site,ground){
  const n=s.name;
  function lens(point,dx,dz,height,bearing,distance,elevation,fov,offset=.11,clear=.84){
    const x=point.x+dx,z=point.z+dz,y=ground(x,z)+height,a=bearing*pi/180;
    const look=[x,y,z],eye=[x+Math.sin(a)*distance,y+elevation,z+Math.cos(a)*distance];
    return {eye,look,fov,offset:offset+.045,focus:{x,y,z,clear}};
  }
  const sq=(x,z,h,b,d,e,f,o,c)=>lens(square,x,z,h,b,d,e,f,o,c);
  const ch=(x,z,h,b,d,e,f,o,c)=>lens(lake,x,z,h,b,d,e,f,o,c);
  const st=(x,z,h,b,d,e,f,o,c)=>lens(street,x,z,h,b,d,e,f,o,c);
  const out=(l,h,zone,cast=[],props=[])=>({...l,hour:h,zone,cast,props});
  if(dialShots.has(n)){
    const c=site.centre,N=site.normal,right=[N.z,-N.x];
    const distance={dial:24,fastDial:16.8,slowDial:15,stopDial:20,restart:17,spinDial:23,panicDial:15,syncDial:20,midnightDial:17,strike:12.5}[n];
    const side=['dial','spinDial','syncDial'].includes(n)?distance*.18:distance*.045;
    return out({eye:[c.x+N.x*distance+right[0]*side,c.y-3.0,c.z+N.z*distance+right[1]*side],
      look:[c.x,c.y-.75,c.z],fov:48,offset:-.015,focus:{x:c.x,y:c.y,z:c.z,clear:0}},dayDial[n]??23.97,'none',[],['clock']);
  }
  switch(n){
  case 'dayTheatre': return out(sq(2,-43,8.0,4,40,4.1,45,0,0),10.1,'reference');
  case 'facade': {
    const c=site.centre,N=site.normal;
    return out({look:[c.x,7.1,c.z],eye:[c.x+N.x*41+4,9.8,c.z+N.z*41+2],fov:47,offset:.10,focus:{x:c.x,y:2,z:c.z}},10.1,'facade',[],['clock']);
  }
  case 'arrival': return out(ch(1.12,.82,.85,37,6.1,.62,49,.11,0),15.75,'lake',['hen','ong']);
  case 'rush': return out(st(.20,2.55,1.16,-66,12.8,2.12,52,.095,0),8.12,'rush',['so_mi','cong_nhan']);
  case 'late': {
    const c=site.centre,N=site.normal,p={x:c.x+N.x*17,z:c.z+N.z*17};
    const view=lens(p,N.z*.72,-N.x*.72,3.30,Math.atan2(N.x,N.z)*180/pi+9,10.2,-.90,62,0,2.65);
    return out(view,8.12,'facade',['so_mi','cong_nhan','ban_ca'],['clock']);
  }
  case 'cafe': return out(lens(cafe,0,0,.77,-21,5.05,.86,51,.105),11.24,'none',['ong','so_mi','ban_ca']);
  case 'sip': return out(lens(cafe,.24,-.43,1.00,-35,2.92,.33,44,.12),11.55,'none',['ong','so_mi','ban_ca']);
  case 'tvLead': case 'penalty': case 'ball': case 'goal': {
    const p=pavementPoint(-.25,.48),close=n==='ball';
    const view=lens(p,0,0,close?1.02:1.23,close?108:98,close?3.65:8.0,close?.33:.72,close?46:53,.07,0);
    view.focus={...television,y:ground(television.x,television.z)+1,clear:0};
    return out(view,21.15,'tv',['cong_nhan','ban_ca'],['tv']);}
  case 'children': return out(ch(2.20,1.75,1.02,31,5.45,.30,49,.105,0),16.12,'none',['hen','be_trai','be_gai']);
  case 'grand': return out(ch(.11,-.93,1.10,17,1.82,.22,41,.11),16,'none',['ong','hen']);
  case 'scratch': return out(ch(.82,1.09,1.49,27,1.59,.06,40,.10),16,'none',['hen','ong']);
  case 'establish': return out(sq(2,-16,4.2,17,51,27.7,64,.045,0),21.55,'square',[],['lights']);
  case 'festival': return out(sq(2,-30,4.9,-8,30,3.0,58,-.005,0),21.6,'square',[],['lights']);
  case 'countLead': case 'count': case 'alarm': case 'countdown':
    return out(sq(1.42,-1.42,1.35,20,n==='alarm'?3.1:4.35,.29,51,.10,.91),23.85,'square',['cong_nhan','ban_ca','so_mi'],['lights']);
  case 'horn': return out(sq(3,-4,3.96,16,2.0,.03,41,.14,.4),23.9,'square',[],['lights','mast']);
  case 'mc': return out(sq(3.61,-3.49,1.47,22,2.7,.24,45,.13,.92),23.9,'square',['so_mi'],['lights','mast','mic']);
  case 'trapped': return out(sq(0,.61,1.43,18,2.46,.12,44,.10,.78),23.96,'square',['hen','ban_ca','cong_nhan'],['lights','bread']);
  case 'bread': return out(sq(0,.70,1.36,15,2.90,.00,48,.038,1.08),23.96,'square',['hen','ban_ca','cong_nhan'],['lights','bread']);
  case 'stepBite': return out(sq(0,1.28,.99,10,3.68,-.48,49,.0,1.30),23.96,'square',['hen'],['lights','bread']);
  case 'turn': return out(sq(.12,2.74,1.45,7,4.65,.56,49,.05,1.9),23.96,'square',['hen','cong_nhan','ban_ca'],['lights','bread']);
  case 'wave': return out(sq(.03,2.60,1.51,8,6.9,1.04,55,.055,1.85),23.96,'square',['hen','cong_nhan','ban_ca'],['lights','bread']);
  case 'realize': return out(sq(0,4.60,1.48,14,1.72,.06,43,.11,.8),23.96,'square',['hen','ban_ca','cong_nhan'],['lights','bread']);
  case 'wait': return out(ch(1.15,-.10,.89,32,6.15,.53,50,.13,0),16.65,'none',['ong','hen']);
  case 'smile': return out(ch(.05,-.95,1.15,-8,1.83,.24,42,.10,0),16.65,'none',['ong','hen']);
  case 'fireworks': return out(sq(2,-25,5.0,3.0,49,27.4,77,-.10,0),23.99,'square',[],['lights','fire']);
  case 'together': return out(sq(.00,4.65,1.53,4,3.62,.22,50,.034,1.18),23.99,'square',['hen','ong'],['lights','bread','fire']);
  case 'lane': return out(sq(0,-5.60,2.59,2,10.85,1.10,50,.095,1.5),22.5,'gag',['hen','so_mi'],['lights','bread','watch']);
  case 'watch': return out(sq(2.57,-3.75,1.31,-13,2.33,.28,43,.09,.73),22.5,'gag',['so_mi','hen'],['lights','bread','watch']);
  case 'farewell': return out(sq(.05,-2.53,1.09,2,5.3,.39,48,.11,1.02),22.5,'gag',['hen','so_mi'],['lights','bread','watch']);
  default:throw Error('Thiếu góc máy '+n);
  }
}
export function marks(s,f,events,tower){
  const n=s.name,t=f/30,u=(f-s.start)/30,m={};
  function at(id,base,x,z,yaw,props={}){m[id]={x:base.x+x,z:base.z+z,yaw,face:yaw,pitch:0,clip:id==='hen'?'breath':'Idle',...props};}
  const hen=(p,x,z,yaw,props)=>at('hen',p,x,z,yaw,props);
  if(['arrival','wait','smile','grand','scratch','children'].includes(n)){
    const wait=n==='wait'||n==='smile',d=wait?Math.max(0,Math.min(2.55,(t-119.65)*.56)):Math.min(2.2,.49*u);
    at('ong',lake,0,-1,0,{seat:true,face:wait?.73-.22*smooth((t-122.8)/1.7):n==='grand'?.31:.47,pitch:n==='arrival'?-.30+.18*smooth(u/3):.02,move:n==='arrival'?Math.sin(Math.PI*smooth(u/2.65)):0,smile:n==='smile'?.2+.8*smooth(u/1.10):0});
    if(n==='children'){
      delete m.ong;hen(lake,1.28+.16*u,1.67,.24,{clip:'walk',pace:.5,bread:true});
      for(const [i,id] of ['be_trai','be_gai'].entries()){
        const turn=smooth((u-2.38-i*.24)/.85);
        at(id,lake,-2.78+.98*u+i*1.05,1.22+i*.92,pi/2-.60*turn,{face:pi/2-1.74*turn,clip:'Walk',pace:1.52,tease:turn});
      }
    }else if(n==='grand')hen(lake,.92,1.24,-2.60);
    else if(n==='scratch')hen(lake,.82,1.09,.33,{clip:'nervous',pitch:-.19,scratch:smooth(u/.9)*(1-smooth((u-2.83)/1.2))});
    else hen(lake,(wait?3.65:3.2)-d,.43,-1.63,{clip:'walk',pace:.5});
  }else if(n==='rush'||n==='late'){
    if(n==='rush'){
      at('so_mi',street,1.50-.49*u,0,-pi/2,{face:-1.77,pitch:.35,clip:'Walk',pace:1.25});
      at('cong_nhan',street,2.80-.81*u,.68,-pi/2,{face:-1.86,pitch:.29,clip:'Walk',pace:1.22});
    }else{
      const N=tower.normal,c=tower.centre,right={x:N.z,z:-N.x};
      const base={x:c.x+N.x*17,z:c.z+N.z*17};
      for(const [i,id] of ['so_mi','cong_nhan','ban_ca'].entries()){
        const time=Math.max(0,u-.74*i),go=smooth((time-.48)/.70);
        const along=-3.65+2.64*i+.16*time+2.14*Math.max(0,time-.74);
        const depth=.54*i;
        const x=along*right.x+depth*N.x,z=along*right.z+depth*N.z;
        const forward=Math.atan2(right.x,right.z),clockward=Math.atan2(-N.x,-N.z);
        const delta=Math.atan2(Math.sin(clockward-forward),Math.cos(clockward-forward));
        at(id,base,x,z,forward+.32*delta*(1-go),{face:forward+.85*delta*(1-go),pitch:.56*(1-go),clip:'Walk',pace:1.05+1.20*go,run:go>.36,phase:i*.37});
      }
    }
  }else if(n==='cafe'||n==='sip'){
    // The four low stools belong to the playable bench, including its Y rotation.
    for(const [id,seat] of [['ong',1],['so_mi',0],['ban_ca',3]]){
      const chair=benchSeatWorld(cafeBench,seat),yaw=Math.atan2(cafe.x-chair.x,cafe.z-chair.z);
      at(id,chair,0,0,yaw,{seat:true,cafe:true,sip:id==='ong'?1:id==='so_mi'?.7:0});
    }
  }else if(n==='tvLead'||n==='penalty'||n==='ball'||n==='goal'){
    for(const [i,id] of ['cong_nhan','ban_ca'].entries())
      at(id,pavementPoint((i?1:-1)*1.20,1.26),0,0,television.yaw+(i?-2.44:2.44),{pitch:-.14,cheer:n==='goal'?Math.sin(pi*smooth((u-.07)/.64)):0});
  }else if(['countLead','count','alarm','countdown'].includes(n)){
    for(const [i,id] of ['cong_nhan','ban_ca','so_mi'].entries()){
      const yaw=[.43,-.41,.02][i];at(id,square,.37+i*.88,-1.42+(i===1?.26:0),yaw,{pitch:.35+.14*smooth(u),point:n==='alarm'&&i!==1});
    }
  }else if(n==='mc'){
    at('so_mi',square,3.61,-3.49,.20,{mic:true,pitch:.11});
  }else if(['trapped','bread','stepBite','turn','wave','realize','together'].includes(n)){
    const walk=Math.max(0,Math.min(10.85,t-87.99)),z=.68+.36*walk;
    const bite=1-smooth(Math.abs(f-events.bite)/18);
    hen(square,0,z+.04,.16,{clip:t>=87.99&&t<98.84?'walk':'breath',pace:.5,phase:walk,bread:true,bite,pitch:-.09-.13*bite,bitten:f>=events.bite});
    if(n==='together'){
      m.hen.x+=.31;m.hen.face=-.17;m.hen.pitch=-.04;
      at('ong',square,-.49,4.60,.42,{face:.47,pitch:.02,smile:.70});
    }else if(n!=='stepBite'){
      for(const [i,id] of ['cong_nhan','ban_ca'].entries()){
        const from=i?-2.84:2.93,to=i?-1.08:1.04,turn=smooth((t-92.40-i*.52)/1.14);
        at(id,square,i?1.00:-1.07,.98+.27*Math.min(6.1,Math.max(0,t-92.4-i*.52)),from+(to-from)*turn,{pitch:.19-.24*turn,clip:turn>0?'Walk':'Idle',pace:.5,phase:Math.max(0,t-92.4-i*.52)});
      }
    }
  }else if(['lane','watch','farewell'].includes(n)){
    hen(square,0,-5.75+.36*(t-137.99),.02,{clip:'walk',pace:.5,bread:true,phase:t-137.99});
    const lift=smooth((t-142.62)/.6)*(1-smooth((t-144.1)/.5)),nod=Math.sin(pi*smooth((t-143.66)/1.08));
    at('so_mi',square,2.64,-3.75,-.38,{face:-.49,pitch:-.36*lift-.23*nod,watch:lift,nod});
  }
  return m;
}
