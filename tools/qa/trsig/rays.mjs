import * as THREE from 'three';
import {lanePoint} from '../../../js/traffic_path.js';
import {edgeY} from '../../../js/roadgraph.js';
import {vehicleLeft,vehicleWidth} from '../../../js/traffic_lanes.js';
import {SIGNAL_SLOTS} from '../../../js/traffic_signals.js';

export const OPERA = [[41,59],[-39.2,-4.2],[36.3,-101.9]];
export const isOpera = j => OPERA.some(([x,z])=>Math.hypot(j.x-x,j.z-z)<3);
// Timing and phase assignment stay exact. Only geometric arm-reference context
// is quantized below a nanometre to avoid ARM/libm one-ulp snapshot differences.
const contextVector = a => a?.map(v=>+v.toFixed(10));
export const canonicalPlan = p => p && ({...p,phases:p.phases.map(q=>({...q,arms:q.arms.map(a=>({
  c:a.c,ri:a.ri,dir:a.dir,d:contextVector(a.d),O:contextVector(a.O),inbound:a.inbound,ph:a.ph,lanesIn:a.lanesIn,
}))}))});

export function driverEyes(net,s,distances,heights=[1.2,1.5]) {
  const line=net.signalLines.find(l=>l.ref===s.entry),e=net.trafficContext.graph.edges[s.entry>>1],dir=s.entry&1;
  const t=e.traffic||{},lanes=Math.max(1,Math.min(6,(dir?t.backward:t.forward)||
    (e.oneway?t.lanes:(dir?Math.floor((t.lanes||2)/2):Math.ceil((t.lanes||2)/2)))||1));
  const eyes=[];
  for(let lane=0;lane<lanes;lane++)for(const distance of distances){
    const at=line.stop-distance,lat=vehicleLeft(e)+(lane+.5)*vehicleWidth(e)/lanes,p={};
    lanePoint(e,dir,Math.max(0,at),lat,p);
    // Continue the same inbound lane tangent if the graph split is shorter than the sightline.
    if(at<0){p.x+=p.tx*at;p.z+=p.tz*at;}
    const y=edgeY(e,dir,Math.max(0,at))??2.11;
    for(const height of heights)eyes.push({eye:new THREE.Vector3(p.x,y+height,p.z),lane,distance,height});
  }
  return eyes;
}

function sample(heads,i,slot) {
  const m=new THREE.Matrix4();heads.lamps.getMatrixAt(i*SIGNAL_SLOTS.count+slot,m);
  return {point:new THREE.Vector3().setFromMatrixPosition(m),normal:new THREE.Vector3(0,0,-1).transformDirection(m)};
}
export function figureSamples(heads,i) {
  // Head, torso, left leg, right leg and hip: five actual segment centres per figure.
  return [0,1].flatMap(cell=>[0,1,4,5,8].map(k=>({...sample(heads,i,SIGNAL_SLOTS.pedestrian+cell*9+k),cell,k})));
}
export function visibleFrom(poles,eye,target) {
  const v=eye.clone().sub(target.point);
  if(v.dot(target.normal)<=0)return false; // FrontSide figures never show their backs.
  const distance=v.length(),ray=new THREE.Raycaster(eye,v.negate().normalize(),0,distance-.001);
  return !ray.intersectObject(poles,true).length;
}

export function auditVisibility(net,heads) {
  heads.poles.updateMatrixWorld(true);
  const driver={rays:0,visible:0,examples:[]},pedestrian={rays:0,visible:0,worst:1,examples:[]};
  const distances=Array.from({length:14},(_,i)=>8+i*4);
  for(let i=0;i<heads.signals.length;i++){
    const s=net.signals.find(s=>s.entry===heads.signals[i].entry),samples=figureSamples(heads,i);
    for(const {eye,...pose}of driverEyes(net,s,distances))for(const target of samples){
      driver.rays++;
      if(visibleFrom(heads.poles,eye,target)){driver.visible++;if(driver.examples.length<12)driver.examples.push({entry:s.entry,j:[s.jx,s.jz],...pose,cell:target.cell,k:target.k,eye:eye.toArray(),target:target.point.toArray()});}
    }
    const line=net.signalLines.find(l=>l.ref===s.entry),side=Math.sign((line.x-s.x)*s.nx+(line.z-s.z)*s.nz)||1;
    let seen=0,total=0;
    for(const along of [-2,0,2]){
      const lateral=2*s.hw+line.sw/2;
      const eye=new THREE.Vector3(s.x+side*s.nx*lateral-line.tx*along,s.y+1.6,s.z+side*s.nz*lateral-line.tz*along);
      let poseSeen=0;
      for(const target of samples){total++;if(visibleFrom(heads.poles,eye,target)){seen++;poseSeen++;}}
      pedestrian.worst=Math.min(pedestrian.worst,poseSeen/samples.length);
      if(poseSeen/samples.length<.8)pedestrian.examples.push({entry:s.entry,j:[s.jx,s.jz],along,visible:poseSeen,total:samples.length});
    }
    pedestrian.rays+=total;pedestrian.visible+=seen;
  }
  return {driver,pedestrian};
}

export function auditVehicle(net,heads) {
  heads.poles.updateMatrixWorld(true);
  const result={rays:0,viewers:0,blocked:0,headOcclusions:{high:0,low:0},examples:[]};
  const distances=Array.from({length:10},(_,i)=>15+i*5);
  for(let aspect=0;aspect<3;aspect++){
    heads.update(aspect);
    for(let i=0;i<heads.signals.length;i++){
      const s=net.signals.find(s=>s.entry===heads.signals[i].entry);
      for(const {eye,...pose}of driverEyes(net,s,distances)){
        let visible=0;result.viewers++;
        for(const head of [SIGNAL_SLOTS.high,SIGNAL_SLOTS.low]){
          const target=sample(heads,i,head+aspect);result.rays++;
          if(visibleFrom(heads.poles,eye,target))visible++;else result.headOcclusions[head===SIGNAL_SLOTS.high?'high':'low']++;
        }
        if(!visible){result.blocked++;if(result.examples.length<12)result.examples.push({entry:s.entry,j:[s.jx,s.jz],...pose,aspect});}
      }
    }
  }
  return result;
}
