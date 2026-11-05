import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {setTrafficClock} from '../../js/traffic_rules.js';

export function setup(kind,wrap=t=>t,runtime={createTraffic,setTrafficClock}){
  const road=(from,to)=>({c:'s',pts:[from,to],traffic:{lanes:4}});
  const roads=[road([-100,72],[0,72])];
  if(kind==='passThrough'||kind==='fourWay')roads.push(road([0,72],[100,72]));
  if(kind==='corner'||kind==='fourWay')roads.push(road([0,72],[0,-28]),road([0,72],[0,172]));
  let now=0;runtime.setTrafficClock(()=>now*1000);
  const traffic=wrap(runtime.createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads}));
  const player={x:-60,z:80,y:100};
  traffic.update(.05,now,player);
  const a=traffic.agents.find(a=>a.type==='walk');assert.ok(a);
  Object.assign(a,{e:0,dir:0,s:41.4,next:null,prev:null,side:1,lat01:.4,latCur:5,lane:1,lanes:2,
    x:-58.6,z:77,y:2,h:Math.PI/2,kill:false,v:1.4,walkV:1.4,lim:1.4,pk:0,avoid:0,avT:0,
    routeLane:null,progressAt:-1e9,progressS:41.4,progressEdge:0,progressDir:0,stopAt:Infinity,
    replanAt:0,replanRequest:false,controlPassed:null,crossing:null,mouthCross:null,crossDone:true,rb:6});
  const step=()=>{
    for(const other of traffic.agents)if(other!==a)other.kill=true;
    traffic.agents.splice(0,traffic.agents.length,a);
    now+=.05;traffic.update(.05,now,player);
    assert.ok(!a.kill,'fixture walker stays inside the bubble');
  };
  return {traffic,a,step,player,close:()=>runtime.setTrafficClock(()=>Date.now())};
}

export function traverse(f){
  let reversalChoice=false;
  for(let i=0;i<2400&&f.a.e===0&&f.a.dir===0;i++){
    f.step();
    if(f.a.next?.e===f.a.e&&f.a.next.dir===(f.a.dir^1))reversalChoice=true;
  }
  return {reversalChoice,edge:f.a.e,dir:f.a.dir};
}
