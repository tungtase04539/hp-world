import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
export function setup(type, fourWay=false) {
  const roads=[{c:'s',pts:[[-100,72],[0,72]],traffic:{lanes:4}},
    {c:'s',pts:[[0,72],[0,-28]],traffic:{lanes:4}}];
  if(type==='walk')roads.splice(1,0,{c:'s',pts:[[0,72],[100,72]]});
  if(fourWay)roads.push({c:'s',pts:[[0,72],[0,172]]});
  const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads});
  const player={x:-60,z:80,y:100};
  traffic.update(.05,0,player);
  const a=traffic.agents.find(a=>a.type===type);assert.ok(a);
  Object.assign(a,{e:0,dir:0,s:40,next:null,prev:null,lat01:.4,latCur:5,lane:1,lanes:2,
    x:-60,z:77,h:Math.PI/2,kill:false,v:3,lim:8,pk:0,avoid:0,avT:0,
    routeLane:null,progressAt:0,progressS:40,progressEdge:0,progressDir:0,stopAt:Infinity});
  const step=(camera,extra=[])=>{
    // Agents dropped from the list must be retired like removeAgent() does (kill=true): the spatial hash is only
    // rebuilt every 100 ms, so a dropped-but-live spawn near the fixture would otherwise block it as a ghost collider.
    const keep=new Set([a,...extra]);
    for(const other of traffic.agents)if(!keep.has(other))other.kill=true;
    traffic.agents.splice(0,traffic.agents.length,a,...extra);
    traffic.update(.05,0,player,camera?.position,camera);
  };
  return {traffic,a,step,player};
}
