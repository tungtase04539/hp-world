import {Group} from 'three';
import {nearbyCast} from '../cast/nearby.js';

// The snapshot owns occupancy and pose. Keep its original fallback until a
// skinned resident has arrived. Room/cell changes release the last reference.
export function roomResidents(parent,tier,limit,{baseFor=(p,i)=>p.owner||i===0?'P15':i%2?'P10':'P9',onChange=()=>{}}={}){
  const root=new Group();root.name='shop-residents';
  const actors=new Map();let disposed=false,lastTime=0;
  function residentReady(){
    if(!root.parent)parent.add(root);
    onChange();
  }
  function sync(people){
    const used=new Set(),pending=[];
    let hasModel=false;
    for(const [i,p] of people.slice(0,limit).entries()){
      const key=p.account_id??p.id??p.uid??p.playerId??i,pose=p.pose??p;
      if(!Number.isFinite(pose.x)||!Number.isFinite(pose.z))continue;
      const base=baseFor(p,i),seated=!!(pose.seatId||p.seated),kind=seated?'Sit':'Idle';used.add(key);
      let a=actors.get(key);
      if(!a||a.base!==base||a.kind!==kind){
        a?.resident.dispose();
        const resident=nearbyCast(root,base,tier,{pose:kind,seatTop:seated?(pose.seatId?0:.45):null,onChange:residentReady});
        a={base,kind,resident};actors.set(key,a);
      }
      a.resident.group.position.set(pose.x,pose.y??0,pose.z);
      a.resident.group.rotation.y=(pose.yaw??0)*(p.pose?Math.PI/180:1);
      a.resident.update(0);
      if(a.resident.loaded)hasModel=true;
      else pending.push(p);
    }
    for(const [id,a] of actors)if(!used.has(id)){a.resident.dispose();actors.delete(id);}
    if(!hasModel)root.removeFromParent();
    return pending;
  }
  function frame(){if(disposed)return;const now=performance.now(),dt=Math.min(.08,(now-lastTime)/1000);lastTime=now;for(const a of actors.values())a.resident.update(dt);}
  return {root,sync,frame,dispose(){if(disposed)return;disposed=true;for(const a of actors.values())a.resident.dispose();actors.clear();root.removeFromParent();}};
}
