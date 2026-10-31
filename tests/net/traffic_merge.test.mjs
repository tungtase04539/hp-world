import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {lanePoint} from '../../js/traffic_path.js';
import {compoundBoxes} from '../../js/traffic_boxes.js';
import {setTrafficClock,vehicleOverlap} from '../../js/traffic_rules.js';

test('unsignalised compounds require a connector shorter than the stop-line distance',()=>{
  for(const [dx,dz] of [[0,0],[317,-241]]){
    const members=[[0,0],[8,0],[4,7]].map(([x,z])=>({x:x+dx,z:z+dz,rad:8,signal:false,nSt:3,arms:[]}));
    const link=length=>[[dx,dz,dx+8,dz,length]];
    assert.equal(compoundBoxes(members,link(8)).length,1);
    assert.equal(compoundBoxes(members,link(11)).length,3,'two stop lines fit on the connecting road');
    assert.equal(compoundBoxes(members,link(50)).length,3,'a curved road uses its length, not its endpoint distance');
    assert.equal(compoundBoxes(members).length,3,'disc overlap alone cannot remove independent controls');
  }
});

for(const bikeFirst of [false,true])test(`a car/bike exit merge follows grant order without rollback (${bikeFirst?'bike':'car'} first)`,()=>{
  const roads=[
    {c:'s',hw:5.5,pts:[[-100,72],[0,72]],traffic:{lanes:4}},
    {c:'s',hw:3,pts:[[0,72],[100,72]],traffic:{lanes:2}},
    {c:'s',hw:3,pts:[[0,72],[0,-28]],traffic:{lanes:2}},
  ];
  let now=0;setTrafficClock(()=>now*1000);
  try{
    const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads});
    const player={x:-40,z:72,y:100};traffic.update(.05,0,player);
    const entry=traffic.graph.edges.findIndex(e=>e.xs[0]===-100),exit=traffic.graph.edges.findIndex(e=>e.xs.at(-1)===100);
    const control=traffic.junctionControl.controls.get(entry*2);
    const car=traffic.agents.find(a=>a.type==='car'),bike=traffic.agents.find(a=>a.type==='bike');
    assert.ok(car&&bike&&control);
    const pair=[car,bike];
    for(const [i,a] of pair.entries()){
      const lat=i?4.5:1.375,half=i?1.3:2.4;
      Object.assign(a,{e:entry,dir:0,s:control.stop-half-.7,
        next:{e:exit,dir:0,lane:0,cos:1,turn:0,side:0},prev:null,rb:8.5,prevRb:0,
        lane:i,lanes:2,routeLane:null,laneCarry:0,lat01:i?.9:.5,latCur:lat,
        pk:0,avoid:0,avT:0,kill:false,v:0,lim:8,vmax:8,controlPassed:null,
        controlMovement:null,movement:null,exitSlot:null,progressAt:0,progressS:0,
        stationary:0,signalWaiting:false,frozenAt:null,rollbackBlocker:null});
      const p={};lanePoint(traffic.graph.edges[entry],0,a.s,lat,p);
      a.x=p.x;a.z=p.z;a.h=Math.atan2(p.tx,p.tz);
    }
    const order=bikeFirst?[bike,car]:pair,exited=[];
    let sawFollowerWaiting=false;
    for(let frame=0;frame<800;frame++){
      now=frame*.05;
      for(const a of traffic.agents)if(!pair.includes(a))a.kill=true;
      traffic.agents.splice(0,traffic.agents.length,...order);
      traffic.update(.05,now,player);
      assert.equal(vehicleOverlap(car,bike),false);
      assert.notEqual(car.frozenAt,now,'the car must not roll back against the bike');
      assert.notEqual(bike.frozenAt,now,'the bike must not roll back against the car');
      if(order[0].movement?.active&&order[1].signalWaiting)sawFollowerWaiting=true;
      for(const a of pair)if(a.e!==entry&&!exited.includes(a.type))exited.push(a.type);
      if(pair.every(a=>a.e===exit&&a.s>15))break;
    }
    assert.equal(sawFollowerWaiting,true,'the later grant waits before entering the merge');
    assert.deepEqual(exited,order.map(a=>a.type));
    assert.ok(pair.every(a=>a.e===exit&&a.s>15&&!a.kill),'both bodies must clear the exit');
    assert.equal(traffic.stats().recovered,0);
  }finally{setTrafficClock(()=>Date.now());}
});
