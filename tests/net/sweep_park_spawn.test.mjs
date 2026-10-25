import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';

test('new traffic never starts inside parked vehicles before its first update',()=>{
 const parkedCars=[];
 for(let x=-180;x<=180;x+=12)for(const z of [68,76])parkedCars.push({x,z,heading:Math.PI/2,hw:.85,len:4.4});
 const traffic=createTraffic(new Scene(),{
  groundHeight:()=>2,footSurfaceY:()=>2,
  trafficRoads:()=>[{c:'s',w:10,sw:3,pts:[[-200,72],[200,72]]}],
  props:{parkedCars}
 },{walkCap:0});
 assert.ok(traffic.agents.length>0,'keep traffic on the available road');
 assert.equal(traffic.check().parkHit,0,'initial placement must reject parked car bodies');
});
