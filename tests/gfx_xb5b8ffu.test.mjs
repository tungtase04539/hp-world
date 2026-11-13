import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {legacyPlacementJournal,buildStreetDressing} from '../js/gfx/street/index.js';
import {createDressingState} from '../js/gfx/street/context.js';
import {reservePlacement} from '../js/gfx/street/layout.js';
import {input,controlFactory} from './fixtures/gfx_xb5b8/integration.mjs';
import {frontageInput} from './fixtures/gfx_xb5b2/frontages.mjs';
import {recording,drain} from './fixtures/gfx_xb5b7/recording.mjs';
import {buildStreetVisuals,buildBatchedStreetSigns,streetSignChunks,streetSignBatch} from '../js/gfx/street/render.js';
import {rendererDouble,libraryDouble,manifest} from './fixtures/gfx_xb5b6/scene.mjs';
import * as THREE from 'three';

for(const category of ['seating','umbrellas','carts','standees','stalls'])test(category+' is deferred before placement; uncovered and failed generations replay once',()=>{
 const slots=new Set([category+'|s|1']),journal=legacyPlacementJournal((c,s,k)=>slots.has(c+'|'+s.id+'|'+k));
 const emitted=[],obst=[],occ=new Set(),side={id:'s'};let flushes=0;
 journal.onFlush(()=>flushes++);
 const place=k=>{emitted.push(k);obst.push({x:k,z:0,r:.5});occ.add(k);};
 for(const k of [1,2])if(!journal.defer(category,side,k,()=>place(k)))place(k);
 assert.deepEqual(emitted,[]);assert.equal(obst.length,0);assert.equal(occ.size,0);
 journal.settle(true);assert.deepEqual(emitted,[2]);assert.equal(obst.length,1);assert.equal(flushes,1);
 journal.settle(false);assert.deepEqual(emitted,[2,1]);assert.equal(obst.length,2);assert.equal(occ.size,2);
 journal.settle(false);assert.deepEqual(emitted,[2,1]);assert.equal(flushes,2);
});

test('actual GS activation failure settles pending placement callbacks and context loss replays covered ones',async()=>{
 const controller=controlFactory(),camera=new THREE.PerspectiveCamera(),api=buildStreetDressing(input(),{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},streetProfile:'T3',streetVisualsFactory:controller.factory});
 let calls=0;assert.equal(api.deferLegacy('carts',{id:'probe'},0,()=>calls++),true);
 try{api.update(camera);controller.instances[0].reject(Error('font failure'));await assert.rejects(api.ready,/font failure/);assert.equal(calls,1);api.contextLost();assert.equal(calls,1);}finally{api.dispose();}
});

test('reservation updates remain local and preserve winners when a late group displaces blockers',()=>{
 const state=createDressingState(frontageInput({count:1,callbacks:{inBuilding:()=>false,onCarriage:()=>false,nearSides:()=>[],nearPano:()=>false,clearDisc:()=>true}}).input);
 state.input={...state.input,nearSides:()=>[],nearDoors:()=>[]};
 const item=(id,x,bucket='clutter',groupId=id)=>({id,pass:7,kind:'clutter',bucket,groupId,pose:{x,y:2,z:80,yaw:0},body:{min:[-.2,0,-.2],max:[.2,1,.2]}});
 for(let i=0;i<1000;i++)assert.equal(reservePlacement(state,item('p'+String(i).padStart(4,'0'),i)),true);
 // Instrument the public arrays to reject the old full-collection publisher.
 for(const key of ['items','facades','bikes','bikeRows','seats','wires'])for(const method of ['filter','sort'])state[key][method]=()=>{throw Error('whole collection '+method);};
 assert.equal(reservePlacement(state,item('late',1001)),true);
 assert.equal(reservePlacement(state,item('priority',1001,'signs')),true);
 assert.ok(!state.items.some(r=>r.id==='late'));assert.ok(state.facades.some(r=>r.id==='priority'));
 assert.equal(state.rejections.find(r=>r.id==='late').reason,'private-occupancy');
 assert.equal(state.items.length,1000);
});

test('batched lettering packs real pages, preserves all glyph leases and disposes every source',async()=>{
 const seed=createDressingState(frontageInput({count:1,use:'cafe',frame:'band'}).input).signDescriptors[0],signs=Array.from({length:100},(_,i)=>({...seed,id:'s'+String(i).padStart(3,'0'),pose:{...seed.pose,x:i}}));
 const layout=streetSignChunks(signs,'T1'),rec=recording(),owner=buildBatchedStreetSigns({profile:'T1',signs},{...rec.options,autoSchedule:true,id:'batch-test'});
 try{await owner.ready;assert.equal(owner.coverage().length,100);assert.ok(layout.chunks.length>1);assert.ok(layout.pages>14);
  assert.equal(owner.meshes.length,streetSignBatch(layout.pages-1)+1);
  for(const sign of signs)for(const kind of ['near','card'])assert.equal(owner.atlas.get(sign.id,kind).page,layout.entries.get(sign.id+'|'+kind));
  assert.ok(owner.frameStats().sourceBufferBytes>0);
 }finally{owner.dispose();owner.dispose();}
 assert.ok(rec.textures.every(t=>t.disposed===1));assert.equal(rec.warm.size,0);
});

test('composed resources account for every atlas page and retained source buffer',async()=>{
 const seed=createDressingState(frontageInput({count:1,use:'cafe',frame:'band'}).input).signDescriptors[0];
 const signs=Array.from({length:100},(_,i)=>({...seed,id:'resource'+i,pose:{...seed.pose,x:i}}));
 const plan={profile:'T1',items:[],wires:[],facades:[],signs,seats:[],bikes:[],bikeRows:[],decals:[],bikeLods:{near:[],mid:[]}};
 const camera={position:{x:50,y:4,z:seed.pose.z}};
 const rec=recording(),owner=buildStreetVisuals(plan,{renderer:rendererDouble(),...libraryDouble('T1'),camera,texManifest:manifest,signs:{...rec.options,autoSchedule:true}});
 const bytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength??0);
 try{
  await owner.ready;const stats=owner.frameStats(),resources=stats.resources;
  assert.ok(stats.diagnostics.signs.pages>owner.meshes.length,'multiple textures belong to each merged draw');
  assert.equal(resources.textures,stats.diagnostics.signs.pages+1); // retained 1x1 warm texture
  assert.equal(resources.geometryBytes,owner.meshes.reduce((n,m)=>n+bytes(m.geometry),0)+stats.diagnostics.signs.sourceBufferBytes);
  assert.equal(resources.gpuBytes,resources.geometryBytes+resources.textureBytes);
  assert.equal(resources.cpuBackingBytes,resources.geometryBytes+stats.diagnostics.signs.cpuBytes+4); // retained RGBA warm pixel
 }finally{owner.dispose();}
 assert.ok(rec.textures.every(t=>t.disposed===1));assert.equal(rec.warm.size,0);
});

// Execute the production props/streetlife placement, stopping before rendering.
// Test injection replaces only the GS factory, not the legacy algorithms.
const captured=new URL('../js/props.js?xb5b8ffu-placement',import.meta.url).href;
const failedPlanning=new URL('../js/gfx/street/index.js?xb5b8ffu-planning-failure',import.meta.url).href;
registerHooks({load(url,ctx,next){
 if(url===failedPlanning){
  let source=fs.readFileSync(new URL(url),'utf8');
  const imported="import {placeStreet,placeStreetAsync,STREET_PASS_IDS} from './place.js';";
  assert.equal(source.split(imported).length,2);
  source=source.replace(imported,"import {placeStreet,STREET_PASS_IDS} from './place.js';\nlet attempts=0;export const planningAttempts=()=>attempts;const placeStreetAsync=async()=>{attempts++;throw Error('planning slice exceeds 300ms');};");
  return {format:'module',shortCircuit:true,source};
 }
 if(url!==captured)return next(url,ctx);let source=fs.readFileSync(new URL(url),'utf8');
 const factory='  const GS = STREET_ON ? buildStreetDressing({ SL: { ...SL, obst: SL.obst.snapshot() }, poleI, poleLampI, trafoI, spans, glassI }, ctx) : null;';
 assert.equal(source.split(factory).length,2);source=source.replace(factory,'  const GS = ctx.coverage ?? null;');
 const stop='  const tShops = performance.now();';assert.equal(source.split(stop).length,2);
 source=source.replace(stop,'  return { SL, stoolI, paraI, cartI, aframeI, LIFE, sitI, standI };\n'+stop);
 return {format:'module',shortCircuit:true,source};}});
test('real props and market producers skip pushes/occupancy then replay each category; GS circles reach live obst',async()=>{
 const [{buildProps},terrain,{ROADS_DT},{initClearance},{rbData,rbGrid}]=await Promise.all([import(captured),import('../js/terrain.js'),import('../js/mapdata.js'),import('../js/clearance.js'),import('../js/rbdata.js')]);
 initClearance({ROADS_DT,groundHeight:terrain.groundHeightNoDeck,LAND_H:2,isWater:terrain.isWater});
 const counts={},journal=legacyPlacementJournal(()=>true),marker={x:9876,z:9876,r:.4};
 const coverage={plan:{colliders:[marker]},deferLegacy(category,S,k,fn){counts[category]=(counts[category]??0)+1;return journal.defer(category,S,k,fn);}};
 const colliders=[],result=buildProps({...terrain,ROADS_DT,LAND_H:2,scene:{add(){}},footprints:{D:rbData(),grid:rbGrid()},colliders,addCollider(x,z,r){colliders.push({x,z,r});},coverage});
 assert.equal(result.SL.obst.hit(marker.x,marker.z,0),true,'snapshot reservations must block subsequent legacy placement');
 for(const cat of ['seating','umbrellas','carts','standees','stalls'])assert.ok(counts[cat]>0,cat+' source queried before placing');
 assert.equal(result.cartI.length,0);assert.equal(result.aframeI.length,0);
 const before=[result.stoolI.length,result.paraI.length,result.LIFE.overI.length,result.LIFE.groundI.length,colliders.length];
 const people=createHash('sha256').update(JSON.stringify([result.sitI,result.standI])).digest('hex');
 journal.settle(true);assert.deepEqual([result.stoolI.length,result.paraI.length,result.LIFE.overI.length,result.LIFE.groundI.length,colliders.length],before);
 journal.settle(false);assert.ok(result.cartI.length>0);assert.ok(result.aframeI.length>0);
 assert.ok(result.stoolI.length>before[0]);assert.ok(result.paraI.length>before[1]);assert.ok(result.LIFE.overI.length>before[2]);assert.ok(result.LIFE.groundI.length>before[3]);assert.ok(colliders.length>before[4]);
 assert.equal(createHash('sha256').update(JSON.stringify([result.sitI,result.standI])).digest('hex'),people,'people are independent of suppression/replay');
 const restored=JSON.stringify([result.stoolI,result.paraI,result.cartI,result.aframeI,result.LIFE.overI,result.LIFE.groundI,colliders]);journal.settle(false);assert.equal(JSON.stringify([result.stoolI,result.paraI,result.cartI,result.aframeI,result.LIFE.overI,result.LIFE.groundI,colliders]),restored);
});

test('async planner has a hard 300ms slice gate and publishes the failing measurement',async()=>{
 const {placeStreetAsync}=await import('../js/gfx/street/place.js');let clock=0;const samples=[];
 await assert.rejects(placeStreetAsync(input(),{now:()=>clock+=301,yieldTask:async()=>{},onSlice:r=>samples.push(r)}),/exceeds 300ms/);
 assert.equal(samples.length,1);assert.equal(samples[0].ms,301);
});

test('failed deferred planning replays once without restarting every frame; restore can retry',async()=>{
 const {buildStreetDressing,planningAttempts}=await import(failedPlanning);
 const source=frontageInput({count:300}).input,camera=new THREE.PerspectiveCamera();
 const api=buildStreetDressing(source,{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},streetProfile:'T1'});
 let calls=0;
 try{
  assert.equal(api.frameStats().needsInitialPlan,true);
  api.deferLegacy('seating',{id:'retry-probe'},0,()=>calls++);
  api.update(camera);await assert.rejects(api.ready,/exceeds 300ms/);
  assert.equal(calls,1);assert.equal(planningAttempts(),1);
  for(let i=0;i<5;i++)api.update(camera);
  await Promise.resolve();assert.equal(planningAttempts(),1,'failure must not schedule another expensive pass every frame');
  await assert.rejects(api.restore(),/exceeds 300ms/);
  await Promise.resolve();assert.equal(planningAttempts(),2);assert.equal(calls,1);
 }finally{api.dispose();}
});
