import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../lib/three.module.js';
const source=fs.readFileSync(new URL('../js/npc4.js',import.meta.url),'utf8');
test('three nearby bikes and passengers stay posed 3D on every tier despite GLB cap and traffic far flag',()=>{
 for(const tier of [0,1,2,3]){
  const prepare=source.slice(source.indexOf('  function prepareRiders('),source.indexOf('  function makeRider('));
  const update=source.slice(source.indexOf('  function updateRiders('),source.indexOf('  function updateTrafficWalkers('));
  const run=new Function('THREE','tier',`
   const enabled=true,sessionFallback=true,stats={},root=new THREE.Group(),bikeNear=[12,16,20,24][tier],bikeDraw=260;
   let chosenRiders=new Set(),modelRiders=new Set(),riderPrepAt=0,riderFarAt=0;
   const riderActors=new Map(),riderPassengers=new Map(),poses=[],requests=[],v=new THREE.Object3D();
   const riderFar={count:0,instanceMatrix:{},setMatrixAt(){}},riderCells={setXY(){}};
   function makeRider(agent,passenger){const a={};(passenger?riderPassengers:riderActors).set(agent,a);return a;}
   function ensureRig(a){a.rig??={group:new THREE.Group(),ride(on,options){poses.push(options);}};}
   function requestBase(a){requests.push(a);}function setModel(){}function releaseActor(){}function rideContact(){return {seat:[0,1,0]};}
   ${prepare}\n${update}
   const agents=[3,4,5,60].map((x,i)=>({type:'bike',x,z:0,y:0,h:0,far:true,kind:'scooter',opt:1,audioId:i}));
   prepareRiders(agents,{x:0,z:0});updateRiders(agents,{x:0,z:0},.016,{x:0,z:0});
   return {stats,poses,requests,agents};`);
  const count=tier===0?6:8,result=run(THREE,tier);assert.equal(result.stats.riderNear,count);assert.equal(result.stats.riderFar,tier===0?2:0);
  assert.equal(result.poses.length,count);assert.equal(result.requests.length,count);
  assert.ok(result.agents.slice(0,3).every(a=>!a.npc4RiderFar));assert.equal(result.agents[3].npc4RiderFar,true);assert.equal(result.poses.filter(p=>p.passenger).length,count/2);
 }
});
