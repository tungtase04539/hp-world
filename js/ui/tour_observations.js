import {on} from '../gamehooks.js';
import {onPhone} from '../phone/registry.js';
import {stopTargets,legalStop} from '../coach/traffic.js';
import {trafficNow} from '../traffic_rules.js';

// Observe actual controls independently of the retired 58-lesson progression.
// These notifications unlock local story acknowledgements, never wages/items.
export function createTourObservations(ctx){
 let key='',step=null,walk=0,run=0,dwell=0,yaw=0,last={...ctx.pState.pos};
 const aliases={'move:8':'coach:walk','run:2':'coach:run','camera:45':'coach:camera','life:cafe-seated':'seat:sat','map:destination':'coach:destination','map:search':'coach:search','map:arrive':'coach:follow','ride:motorbike':'coach:motorbike','photo:saved':'coach:photo','quan:opened':'quan:open','quan:cooked':'quan:cooked'};
 const emit=event=>{if(step)window.dispatchEvent(new CustomEvent('hp3d:tour-observation',{detail:{event:aliases[event]??event}}));};
 const off=[on('resident:signal',emit),onPhone('app',e=>{emit('phone:open:'+e.id);if(e.id==='maps')emit('coach:map');})];
 const coach=e=>emit(e.detail?.event);document.addEventListener('hp:coach-event',coach);off.push(()=>document.removeEventListener('hp:coach-event',coach));
 const stops=ctx.world?.roadNet?stopTargets(ctx.world.roadNet):[];
 return {
  watch(next,s){if(next===key)return;key=next;step=s;walk=run=dwell=0;yaw=ctx.cam.yaw;last={...ctx.pState.pos};},
  clear(){key='';step=null;},
  tick(){
   if(!step)return;
   const pos=ctx.pState.pos,d=Math.hypot(pos.x-last.x,pos.z-last.z),now=performance.now(),dt=last.at?(now-last.at)/1000:0;
   if(ctx.tourViaTamBac&&Math.hypot(pos.x+1202,pos.z-310)<25){ctx.tourViaTamBac=false;import('../map2/index.js').then(({setDestination})=>setDestination({x:-1059,z:210,label:'Chợ Sắt'}));}
   last={...pos,at:now};
   if(!ctx.pState.mounted&&d<3){walk+=d;if(ctx.input.run)run+=d;}
   if(walk>=8)emit('move:8');if(run>=2)emit('run:2');
   if(Math.abs(Math.atan2(Math.sin(ctx.cam.yaw-yaw),Math.cos(ctx.cam.yaw-yaw)))>=Math.PI/4)emit('camera:45');
   if(ctx.pState.sit)emit('seat:sat');
   if(ctx.pState.mounted)emit('coach:motorbike');
   if(!ctx.pState.mounted&&step.match?.event==='vehicle:dismount')emit('vehicle:dismount');
   if(step.match?.event==='coach:red-light'){
    // Reaching the market without encountering red is an explicit route fallback,
    // not proof of a legal stop. No reward or traffic score is granted.
    if(Math.hypot(pos.x+1059,pos.z-210)<=8){emit('coach:red-light');return;}
    const target=stops.reduce((best,p)=>!best||Math.hypot(p.x-pos.x,p.z-pos.z)<Math.hypot(best.x-pos.x,best.z-pos.z)?p:best,null);
    dwell=target&&dt>0&&dt<.5&&legalStop(target,{pos,yaw:ctx.pState.yaw,speed:d/dt,mounted:!!ctx.pState.mounted},trafficNow())?dwell+dt:0;
    if(dwell>=2)emit('coach:red-light');
   }
  },
  destroy(){for(const f of off)f();step=null;},
 };
}
