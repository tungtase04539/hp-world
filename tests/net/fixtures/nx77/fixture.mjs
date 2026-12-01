import assert from 'node:assert/strict';
import {Scene} from 'three';
import {setTrafficClock} from '../../../../js/traffic_rules.js';
import {KIT_U} from '../../../../js/models_kit.js';

let clock=()=>Date.now(), serial=0;
// Only clocks installed by this adapter are nested. The outer clock is the
// runtime default; no attempt is made to retrieve an unexposed runtime callback.
export function fixture(t, now=()=>0) {
  const previous=clock, kitTime=KIT_U.uKitTime.value;
  const scenes=new Set(), fleets=new Set();
  let closed=false;
  const close=()=>{
    if(closed)return;
    closed=true;
    try {
      for(const fleet of fleets){
        for(const a of fleet.agents)a.kill=true;
        fleet.agents.length=0;
        for(const state of fleet.junctionControl.state.values()){
          state.owners.clear();state.pedestrians.clear();state.movements.clear();state.approaching.length=0;
        }
      }
      for(const scene of scenes)for(const object of [...scene.children]){
        scene.remove(object);
        // Traffic gives each instance its own geometry wrapper. Vertex buffers
        // and kit materials are cached/shared, and must remain alive.
        object.geometry?.dispose();
        if(object.name==='traffic_shadow')object.material.dispose();
      }
    } finally {clock=previous;setTrafficClock(previous);KIT_U.uKitTime.value=kitTime;fleets.clear();scenes.clear();}
  };
  // Register before changing a global, importing a factory, or allocating a scene.
  t.after(close);
  clock=()=>now()*1000;setTrafficClock(clock);
  return {
    close,
    scene(){const scene=new Scene();scenes.add(scene);return scene;},
    async factory(){return (await import(`../../../../js/traffic.js?nx77-fixture=${++serial}`)).createTraffic;},
    create(factory,world){const scene=this.scene();const traffic=factory(scene,world);fleets.add(traffic);return {scene,traffic};},
  };
}

// NX77 adapter for the read-only shared setup: same roads, player, population,
// actor selection, pose and step arguments, with explicit ownership and clock.
export async function simulation(t,type,fourWay=false,now=()=>0){
  const owner=fixture(t,now),factory=await owner.factory();
  const roads=[{c:'s',pts:[[-100,72],[0,72]],traffic:{lanes:4}},
    {c:'s',pts:[[0,72],[0,-28]],traffic:{lanes:4}}];
  if(type==='walk')roads.splice(1,0,{c:'s',pts:[[0,72],[100,72]]});
  if(fourWay)roads.push({c:'s',pts:[[0,72],[0,172]]});
  const {traffic}=owner.create(factory,{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads});
  const player={x:-60,z:80,y:100};traffic.update(.05,0,player);
  const a=traffic.agents.find(a=>a.type===type);assert.ok(a);
  Object.assign(a,{e:0,dir:0,s:40,next:null,prev:null,lat01:.4,latCur:5,lane:1,lanes:2,
    x:-60,z:77,h:Math.PI/2,kill:false,v:3,lim:8,pk:0,avoid:0,avT:0,
    routeLane:null,progressAt:0,progressS:40,progressEdge:0,progressDir:0,stopAt:Infinity});
  const step=(camera,extra=[])=>{
    const keep=new Set([a,...extra]);
    for(const other of traffic.agents)if(!keep.has(other))other.kill=true;
    traffic.agents.splice(0,traffic.agents.length,a,...extra);
    traffic.update(.05,0,player,camera?.position,camera);
  };
  return {traffic,a,step,player};
}
