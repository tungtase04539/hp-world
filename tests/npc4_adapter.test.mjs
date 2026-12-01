import test from 'node:test';
import assert from 'node:assert/strict';
import './net/register.mjs';
const {questNpcEntries,questNpcSchedule}=await import('../js/npcs.js');
test('N4 visual adapter preserves authoritative identity, split shifts and a revocable gate',()=>{
 const catalog=[{id:'contract_gate_worker',landmarkId:'port',name:{vi:'Người làm việc',en:'Worker'},hours:[6,12],hourRanges:[[6,12],[16,21]],requires:'sea',afterHours:{kind:'service',serviceId:'board'}}];
 const spots={port:{x:10,z:20}};
 assert.equal(questNpcEntries(catalog,spots,7,{}).length,0);
 const [entry]=questNpcEntries(catalog,spots,7,{sea:true});
 assert.equal(entry.id,'contract_gate_worker');assert.equal(entry.requires,'sea');
 assert.equal(entry.afterHours.serviceId,'board');
 assert.equal(questNpcSchedule(entry,12,{sea:true}).open,false);
 assert.equal(questNpcSchedule(entry,16,{sea:true}).open,true);
 assert.equal(questNpcSchedule(entry,16,{sea:false}).open,false);
});

test('N4 owns visual sampling while legacy named schedules remain live and baseline animation can resume',async()=>{
 const THREE=await import('../lib/three.module.js');const {buildNPCs}=await import('../js/npcs.js');
 const world={groundHeight:()=>2,footSurfaceY:(_x,_z,y)=>y,makeTextSprite:()=>new THREE.Object3D()};
 const hadLocation=Object.hasOwn(globalThis,'location'),previousLocation=globalThis.location;
 let controller;
 try {
  globalThis.location={search:'?v2=0'};
  controller=buildNPCs(new THREE.Scene(),world,100);
 } finally {
  if(hadLocation)globalThis.location=previousLocation;else delete globalThis.location;
 }
 let ticks=0;
 for(const n of controller.npcs)n.rig.animate=()=>ticks++;
 assert.ok(controller.npcs.length>0);
 controller.update(.1,10,{x:0,z:0},9,false);assert.equal(ticks,0);
 controller.update(.1,10,{x:0,z:0},9,true);assert.equal(ticks,controller.npcs.length);
});
