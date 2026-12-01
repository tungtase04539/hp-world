import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import * as registry from '../../js/vehicles.js';
import {installTransportVehicles} from '../../js/v2/vehicle_kit.js';
import {installI1Vehicles,startI1World} from '../../js/v2/integration/world.js';
import {host,template,resources,kinds,errorsOf,deferred,chipDocument,worldHarness} from './fixtures/nx34b/host.mjs';
import {emit} from '../../js/gamehooks.js';
import * as v2 from '../../js/v2/registry.js';
import {envSkip} from '../helpers/env_gate.mjs';
import {beforeDriveVehicles} from '../../tools/qa/drive2/vehicles_delta.mjs';

test('NX34b real registry + I1 A → reused A → NEW vehicleApi B relinquishes canonical templates',()=>{
  const a=host();
  const first=installI1Vehicles(a.game);
  assert.ok(first.spawnApproved('ba_gac'));
  first.dispose();
  const again=installI1Vehicles(a.game);
  assert.ok(again.spawnApproved('small_truck'));
  again.dispose();
  const b=host();
  const next=installI1Vehicles(b.game);
  try{assert.ok(next.spawnApproved('container_tractor'));}
  finally{next.dispose();}
});

test('NX34b real transport installer relinquishes registrations independently of per-vehicle dispose',()=>{
  const {engine}=host();
  const kit=installTransportVehicles({...registry,spawn:engine.spawn,profile:'T1'});
  const live=kit.spawn('small_truck',0,0);
  assert.ok(live);
  assert.equal(typeof kit.release,'function','installer must be able to relinquish its entries');
  kit.release();
  assert.equal(engine.spawn('small_truck',0,0),null);
  engine.update(live,.05,1,0,0);
  assert.ok(live.vel>0,'already spawned vehicles survive registry release');
  engine.remove(live);
});

// Verbatim task contracts. The report markers give NX19 an explicit version
// and ownership handoff; these checks accompany the behavioral cases above.
const requires=[
  ['js/vehicles.js',String.raw`export function registerVehicleTemplate\(`],
  ['js/vehicles.js',String.raw`const V2_TEMPLATES = new Map\(`],
  ['js/v2/vehicle_kit.js',String.raw`export\s+const\s+installTransportVehicles\b`],
  ['js/v2/integration/world.js',String.raw`export function installI1Vehicles\(`],
  ['js/v2/integration/world.js',String.raw`export async function startI1World\(`],
];
const provides=[
  ['js/vehicles.js',String.raw`export const VEHICLE_TEMPLATE_LEASE_VERSION\s*=\s*1\b`],
  ['js/vehicles.js',String.raw`export function acquireVehicleTemplate\(`],
  ['js/vehicles.js',String.raw`export function unregisterVehicleTemplate\(`],
  ['js/v2/vehicle_kit.js',String.raw`export const TRANSPORT_VEHICLE_LEASE_VERSION\s*=\s*1\b`],
  ['js/v2/vehicle_kit.js',String.raw`export\s+const\s+installTransportVehicles\b`],
  ['docs/NX34b_REPORT.md',String.raw`## NX34b \(2026-11-10\)`],
  ['docs/NX34b_REPORT.md',String.raw`VEHICLE_TEMPLATE_LEASE_VERSION\s*=\s*1\b`],
  ['docs/NX34b_REPORT.md',String.raw`TRANSPORT_VEHICLE_LEASE_VERSION\s*=\s*1\b`],
];
test('NX34b EVERY REQUIRES / Provides path and verbatim regex, including documentation markers',()=>{
  for(const [file,regex] of [...requires,...provides])assert.match(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'),new RegExp(regex),file+' :: '+regex);
});

test('NX34b registry validation preserves BOOLEAN legacy semantics and collisions',()=>{
  const tpl=template();
  for(const type of ['motorbike','cyclo','boat','bike','car','toString','constructor','',null,undefined,0,{},Symbol('kind')]){
    assert.equal(registry.registerVehicleTemplate(type,tpl),false,String(type));
    assert.equal(registry.acquireVehicleTemplate(type,tpl),null,String(type));
    assert.equal(registry.unregisterVehicleTemplate(type,tpl),false);
  }
  for(const bad of [null,undefined,{}, {maker:0},{maker:'mesh'}]){
    assert.equal(registry.registerVehicleTemplate('nx34b_bad',bad),false);
    assert.equal(registry.acquireVehicleTemplate('nx34b_bad',bad),null);
  }
  assert.equal(registry.registerVehicleTemplate('nx34b_bool',tpl),true);
  assert.equal(registry.registerVehicleTemplate('nx34b_bool',tpl),false);
  assert.equal(registry.acquireVehicleTemplate('nx34b_bool',template()),null);
  assert.equal(registry.unregisterVehicleTemplate('nx34b_bool',template()),false);
  assert.equal(registry.unregisterVehicleTemplate('nx34b_missing',tpl),false);
  assert.equal(registry.unregisterVehicleTemplate('nx34b_missing',undefined),false);
  assert.equal(registry.unregisterVehicleTemplate('nx34b_bool',tpl),true);
  assert.equal(registry.unregisterVehicleTemplate('nx34b_bool',tpl),false);
  // The historical validator permits nonempty whitespace; do not narrow it.
  assert.equal(registry.registerVehicleTemplate(' ',tpl),true);
  assert.equal(registry.unregisterVehicleTemplate(' ',tpl),true);
});

test('NX34b leases use unique entry identities even when the same template object is reused',()=>{
  const tpl=template(),other=template(),type='nx34b_identity';
  const first=registry.acquireVehicleTemplate(type,tpl);
  assert.ok(Object.isFrozen(first));assert.deepEqual(Object.keys(first),['release']);
  assert.equal(registry.unregisterVehicleTemplate(type,other),false);
  assert.equal(registry.unregisterVehicleTemplate(type,tpl),true);
  const replacement=registry.acquireVehicleTemplate(type,tpl);
  assert.notEqual(first,replacement);
  assert.equal(first.release(),false,'old lease must not delete a new entry with the SAME template');
  assert.equal(registry.acquireVehicleTemplate(type,other),null);
  assert.equal(replacement.release(),true);assert.equal(replacement.release(),false);
  const third=registry.acquireVehicleTemplate(type,other);
  assert.equal(first.release(),false);assert.equal(replacement.release(),false);
  assert.equal(registry.unregisterVehicleTemplate(type,tpl),false);
  assert.equal(third.release(),true);
});

test('NX34b a maker getter cannot overwrite a registration acquired during validation, through either API',()=>{
  for(const mode of ['register','acquire']){
    const {engine}=host(),type='nx34b_reentrant_'+mode,inner=template(),outerMaker=template().maker;
    let nested=false,outerLease,v;
    const outer=Object.freeze({get maker(){
      if(!nested)nested=registry.registerVehicleTemplate(type,inner);
      return outerMaker;
    }});
    try{
      const result=mode==='register'?registry.registerVehicleTemplate(type,outer):registry.acquireVehicleTemplate(type,outer);
      if(mode==='acquire')outerLease=result;
      assert.equal(nested,true,'the nested registration genuinely occupied the type');
      assert.equal(result,mode==='register'?false:null,'validation must recheck the newly occupied type');
      assert.equal(registry.unregisterVehicleTemplate(type,outer),false);
      v=engine.spawn(type,0,0);assert.equal(v.maker,inner.maker);
      assert.equal(registry.unregisterVehicleTemplate(type,inner),true);
      engine.update(v,.05,1,0,0);assert.ok(v.vel>0);
    }finally{
      outerLease?.release();registry.unregisterVehicleTemplate?.(type,outer);registry.unregisterVehicleTemplate?.(type,inner);
      if(v){engine.remove(v);v.mesh.geometry.dispose();v.mesh.material.dispose();}
    }
  }
});

test('NX34b unregister removes only ownership; a real Mesh vehicle keeps state, callbacks and resources',()=>{
  const {engine}=host();let after=0;
  const tpl=template({v2after(){after++;}}),lease=registry.acquireVehicleTemplate('nx34b_live',tpl);
  const v=engine.spawn('nx34b_live',0,0),count=resources(v);
  assert.equal(registry.unregisterVehicleTemplate('nx34b_live',tpl),true);
  assert.equal(lease.release(),false);assert.equal(engine.spawn('nx34b_live',0,0),null);
  engine.update(v,.05,1,.2,0);assert.ok(v.vel>0);assert.equal(after,1);
  assert.deepEqual(count,{geometry:0,buffers:0,material:0,detached:0});
  assert.equal(engine.remove(v),true);
  v.mesh.geometry.dispose();v.mesh.material.dispose();
});

for(const collisionAt of [0,1,2])test(`NX34b real canonical partial collision at kind ${collisionAt+1} rolls back only acquired leases in reverse`,()=>{
  const {engine}=host(),foreign=template(),occupied=kinds[collisionAt],lease=registry.acquireVehicleTemplate(occupied,foreign),events=[];
  try{
    assert.throws(()=>installTransportVehicles({profile:'T1',spawn:engine.spawn,
      acquireVehicleTemplate(kind,tpl){const own=registry.acquireVehicleTemplate(kind,tpl);return own&&{release(){events.push(kind);own.release();}};}}),new RegExp('already registered: '+occupied));
    assert.deepEqual(events,kinds.slice(0,collisionAt).reverse());
    for(const kind of kinds)if(kind!==occupied)assert.equal(engine.spawn(kind,0,0),null,kind);
    const v=engine.spawn(occupied,0,0);assert.equal(v.maker,foreign.maker);engine.remove(v);v.mesh.geometry.dispose();v.mesh.material.dispose();
  }finally{lease.release();}
});

for(const throwAt of [1,2])test(`NX34b thrown registration at kind ${throwAt+1} rolls back real leases`,()=>{
  const {engine}=host(),events=[];
  assert.throws(()=>installTransportVehicles({profile:'T1',spawn:engine.spawn,
    acquireVehicleTemplate(kind,tpl){if(kind===kinds[throwAt])throw Error('registration rejection');const own=registry.acquireVehicleTemplate(kind,tpl);return {release(){events.push(kind);own.release();}};}}),/registration rejection/);
  assert.deepEqual(events,kinds.slice(0,throwAt).reverse());
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b installer release attempts every real lease once despite errors',()=>{
  const {engine}=host(),events=[];
  const kit=installTransportVehicles({profile:'T1',spawn:engine.spawn,acquireVehicleTemplate(kind,tpl){
    const own=registry.acquireVehicleTemplate(kind,tpl);return {release(){events.push(kind);own.release();throw Error(kind);}};
  }});
  assert.throws(()=>kit.release(),error=>{assert.deepEqual(errorsOf(error),[...kinds].reverse());return true;});
  kit.release();assert.deepEqual(events,[...kinds].reverse());
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
  assert.throws(()=>kit.spawn('ba_gac',0,0),/released/);
});

test('NX34b rollback still attempts every acquired lease if release itself throws',()=>{
  const {engine}=host(),events=[];
  assert.throws(()=>installTransportVehicles({profile:'T1',spawn:engine.spawn,acquireVehicleTemplate(kind,tpl){
    if(kind===kinds[2])throw Error('install failure');
    const own=registry.acquireVehicleTemplate(kind,tpl);return {release(){events.push(kind);own.release();throw Error('release '+kind);}};
  }}),error=>{assert.deepEqual(errorsOf(error),['install failure','release small_truck','release ba_gac']);return true;});
  assert.deepEqual(events,['small_truck','ba_gac']);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b register-only custom registries keep historical entries and report borrowed limitations without touching global entries',()=>{
  const foreign=template(),global=registry.acquireVehicleTemplate('ba_gac',foreign),custom=new Map(),{engine}=host();
  try{
    const kit=installTransportVehicles({profile:'T1',registerVehicleTemplate(kind,tpl){if(custom.has(kind))return false;custom.set(kind,tpl);return true;},spawn:()=>null});
    assert.equal(kit.registrationLifetime,'borrowed');assert.deepEqual(kit.limitations,['registry_has_no_release']);
    assert.deepEqual([...custom.keys()],kinds);kit.release();kit.release();assert.deepEqual([...custom.keys()],kinds);
    assert.throws(()=>kit.spawn('ba_gac',0,0),/released/);
    const live=engine.spawn('ba_gac',0,0);assert.equal(live.maker,foreign.maker);engine.remove(live);live.mesh.geometry.dispose();live.mesh.material.dispose();
  }finally{global.release();}
});

test('NX34b legacy unregister fallback checks exact template identity and reverses rollback',()=>{
  const custom=new Map(),events=[],foreign=template();
  const api={profile:'T1',spawn:()=>null,
    registerVehicleTemplate(kind,tpl){if(custom.has(kind))return false;custom.set(kind,tpl);return true;},
    unregisterVehicleTemplate(kind,tpl){events.push(kind);return custom.get(kind)===tpl&&custom.delete(kind);}};
  const kit=installTransportVehicles(api);
  assert.equal(kit.registrationLifetime,'identity-unregister');assert.deepEqual(kit.limitations,[]);
  custom.set('small_truck',foreign);kit.release();kit.release();
  assert.deepEqual(events,[...kinds].reverse());assert.deepEqual([...custom], [['small_truck',foreign]]);
  events.length=0;
  assert.throws(()=>installTransportVehicles(api),/already registered: small_truck/);
  assert.deepEqual(events,['ba_gac']);assert.deepEqual([...custom], [['small_truck',foreign]]);
});

test('NX34b lease release preserves a tractor/trailer borrowed by another consumer and all shared materials',()=>{
  const {engine}=host(),kit=installTransportVehicles({...registry,profile:'T1',spawn:engine.spawn});
  const tractor=kit.spawn('container_tractor',0,0),peer=kit.spawn('small_truck',8,0),a=resources(tractor),b=resources(peer);
  assert.ok(kit.attachTrailer(tractor));const trailer=tractor.transport.trailer.mesh;
  const c={geometry:0,buffers:0,detached:0};trailer.geometry.addEventListener('dispose',()=>c.geometry++);trailer.addEventListener('dispose',()=>c.buffers++);trailer.addEventListener('removed',()=>c.detached++);
  let observed=0;kit.observe(tractor,{onAfter:()=>observed++});
  const attributes=Array.from(peer.mesh.geometry.getAttribute('position').array);
  kit.release();kit.release();
  assert.deepEqual(a,{geometry:0,buffers:0,material:0,detached:0});assert.deepEqual(b,a);assert.deepEqual(c,{geometry:0,buffers:0,detached:0});
  tractor.mounted=true;engine.update(tractor,.05,-1,.2,0);assert.equal(observed,1);assert.ok(tractor.transport.trailer);
  assert.deepEqual(Array.from(peer.mesh.geometry.getAttribute('position').array),attributes);
  tractor.mounted=false;engine.remove(tractor);engine.remove(tractor);
  assert.deepEqual(a,{geometry:1,buffers:1,material:0,detached:1});assert.deepEqual(c,{geometry:1,buffers:1,detached:0});
  assert.deepEqual(b,{geometry:0,buffers:0,material:0,detached:0});
  engine.update(peer,.05,1,0,0);engine.remove(peer);
  assert.deepEqual(b,{geometry:1,buffers:1,material:0,detached:1});
});

test('NX34b I1 sibling acquisitions own separate vehicles, observers and scoped releases; stale dispose cannot evict replacement',()=>{
  const {game,engine,counts}=host(),a=installI1Vehicles(game),b=installI1Vehicles(game);
  assert.notEqual(a,b);assert.notEqual(a.kit,b.kit);
  const va=a.spawnApproved('container_tractor'),vb=b.spawnApproved('small_truck'),ca=resources(va),cb=resources(vb);
  assert.deepEqual(counts.approved,[['container_tractor'],['small_truck']],'safe-spawn receives kind only');
  assert.deepEqual(va.transport.previous,{x:4,z:8,heading:.2});
  a.kit.attachTrailer(va);const trailer=va.transport.trailer.mesh;let trailerDisposals=0;trailer.geometry.addEventListener('dispose',()=>trailerDisposals++);
  let observed=0;a.observe(va,{onAfter:()=>{throw Error('dead observer');}});b.observe(vb,{onAfter:()=>observed++});
  va.mounted=true;game.pState.mounted=va;
  a.dispose();a.dispose();assert.throws(()=>a.spawnApproved('ba_gac'),/released/);assert.throws(()=>a.kit.spawn('ba_gac',0,0),/released/);
  assert.equal(va.transport.onAfter,undefined);assert.equal(va.transport.onBump,undefined);
  assert.equal(counts.dismount,1);assert.equal(counts.remove,1);assert.equal(trailerDisposals,1);
  assert.deepEqual(ca,{geometry:1,buffers:1,material:0,detached:1});assert.deepEqual(cb,{geometry:0,buffers:0,material:0,detached:0});
  engine.update(vb,.05,1,0,0);assert.equal(observed,1);
  b.dispose();assert.equal(counts.remove,2);assert.deepEqual(cb,{geometry:1,buffers:1,material:0,detached:1});
  const replacement=installI1Vehicles(game);a.dispose();b.dispose();a.kit.release();b.kit.release();
  const sibling=installI1Vehicles(game);assert.ok(sibling.spawnApproved('ba_gac'));
  replacement.dispose();assert.ok(sibling.spawnApproved('small_truck'));sibling.dispose();
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b I1 scoped kit.release only releases that registration reference while borrowed vehicles remain live',()=>{
  const {game,engine}=host(),a=installI1Vehicles(game),b=installI1Vehicles(game),v=a.spawnApproved('container_tractor'),count=resources(v);
  a.kit.attachTrailer(v);a.kit.release();a.kit.release();assert.throws(()=>a.spawnApproved('ba_gac'),/released/);
  assert.ok(b.spawnApproved('small_truck'));b.dispose();
  assert.equal(engine.spawn('container_tractor',0,0),null);engine.update(v,.05,1,0,0);
  assert.deepEqual(count,{geometry:0,buffers:0,material:0,detached:0});
  const replacement=installI1Vehicles(game);a.dispose();a.dispose();
  assert.ok(replacement.spawnApproved('ba_gac'));replacement.dispose();
});

test('NX34b I1 teardown during a real scene childadded callback cleans the late spawned vehicle and cache',()=>{
  const {game,engine,counts}=host(),port=installI1Vehicles(game);let count,live;
  const teardown=event=>{
    game.scene.removeEventListener('childadded',teardown);
    count=resources({mesh:event.child});port.dispose();
  };
  game.scene.addEventListener('childadded',teardown);
  try{
    assert.throws(()=>{live=port.spawnApproved('ba_gac');},/released/);
    assert.equal(counts.remove,1);assert.equal(engine.vehicles.length,0);
    assert.deepEqual(count,{geometry:1,buffers:1,material:0,detached:1});
    const next=installI1Vehicles(game);port.dispose();
    assert.ok(next.spawnApproved('small_truck'));next.dispose();
    for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
  }finally{
    game.scene.removeEventListener('childadded',teardown);port.dispose();
    if(live)engine.remove(live);
  }
});

for(const layer of ['observer','dismount','trailer','remove','all'])test(`NX34b I1 throwing ${layer} teardown attempts every vehicle, preserves sibling and releases final cache`,()=>{
  const {game,engine,counts}=host(),a=installI1Vehicles(game),b=installI1Vehicles(game),v=a.spawnApproved('container_tractor'),other=a.spawnApproved('ba_gac'),peer=b.spawnApproved('small_truck');
  const ownCount=resources(v),otherCount=resources(other),peerCount=resources(peer),selected=name=>layer===name||layer==='all';
  a.kit.attachTrailer(v);const trailer=v.transport.trailer.mesh;let trailerCount=0;trailer.geometry.addEventListener('dispose',()=>{trailerCount++;if(selected('trailer'))throw Error('trailer');});
  if(selected('observer')){let after;Object.defineProperty(v.transport,'onAfter',{configurable:true,get:()=>after,set(value){after=value;throw Error('observer');}});}
  if(selected('dismount')){const dismount=game.dismountNow;game.dismountNow=()=>{dismount();throw Error('dismount');};}
  if(selected('remove')){const remove=game.vehicleApi.remove;game.vehicleApi.remove=value=>{const result=remove(value);if(value!==peer)throw Error('remove');return result;};}
  v.mounted=true;game.pState.mounted=v;
  assert.throws(()=>a.dispose(),error=>{const messages=errorsOf(error);for(const name of ['observer','dismount','trailer','remove'])if(selected(name))assert.ok(messages.includes(name),name);return true;});
  a.dispose();assert.equal(counts.remove,2);assert.equal(counts.dismount,1);assert.equal(trailerCount,1);
  assert.deepEqual(ownCount,{geometry:1,buffers:1,material:0,detached:1});assert.deepEqual(otherCount,ownCount);assert.deepEqual(peerCount,{geometry:0,buffers:0,material:0,detached:0});
  engine.update(peer,.05,1,0,0);b.dispose();
  const replacement=installI1Vehicles(game);a.dispose();b.dispose();assert.ok(replacement);
  replacement.dispose();for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b real lease deletion errors still release every I1 registration and matching cache entry',()=>{
  const {game,engine}=host(),a=installI1Vehicles(game),del=Map.prototype.delete,events=[];
  Map.prototype.delete=function(key){const result=del.call(this,key);if(kinds.includes(key)&&result){events.push(key);throw Error('lease '+key);}return result;};
  try{assert.throws(()=>a.dispose(),error=>{assert.deepEqual(errorsOf(error),[...kinds].reverse().map(k=>'lease '+k));return true;});}
  finally{Map.prototype.delete=del;}
  assert.deepEqual(events,[...kinds].reverse());a.dispose();
  const replacement=installI1Vehicles(game);assert.ok(replacement.spawnApproved('ba_gac'));replacement.dispose();
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b I1 pre-existing foreign canonical registration survives failed installation',()=>{
  const {game,engine}=host(),foreign=template(),lease=registry.acquireVehicleTemplate('small_truck',foreign);
  try{
    assert.throws(()=>installI1Vehicles(game),/already registered: small_truck/);
    assert.equal(engine.spawn('ba_gac',0,0),null);
    assert.equal(registry.unregisterVehicleTemplate('small_truck',template()),false);
  }finally{lease.release();}
  const next=installI1Vehicles(game);assert.ok(next.spawnApproved('small_truck'));next.dispose();
});

test('NX34b startI1World pre-abort acquires no templates, producer, DOM or properties',async()=>{
  const {game,engine}=host(),h=worldHarness(),controller=new AbortController();controller.abort();
  let installs=0;
  await assert.rejects(startI1World(game,{...h.options,signal:controller.signal,installVehicles:()=>{installs++;throw Error('unexpected install');}}),/session_unavailable/);
  assert.equal(installs,0);assert.equal(Object.hasOwn(game,'worldV2Ports'),false);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b rejected producer initialization after real vehicle install releases registrations and restores property descriptor',async()=>{
  const {game,engine}=host(),h=worldHarness(),old={fixture:'old'};
  const descriptor={configurable:true,enumerable:false,writable:true,value:old};Object.defineProperty(game,'worldV2Ports',descriptor);
  await assert.rejects(startI1World(game,{...h.options,loadModules:async()=>{throw Error('producer initialization rejected');}}),/producer initialization rejected/);
  assert.deepEqual(Object.getOwnPropertyDescriptor(game,'worldV2Ports'),descriptor);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
  const next=installI1Vehicles(game);assert.ok(next.spawnApproved('ba_gac'));next.dispose();
});

test('NX34b abort while a producer initializes cleans late world ownership once',async()=>{
  const {game,engine}=host(),h=worldHarness(),entered=deferred(),held=deferred(),controller=new AbortController();
  const pending=startI1World(game,{...h.options,signal:controller.signal,loadModules:async()=>{entered.resolve();await held.promise;return h.loadModules();}});
  await entered.promise;controller.abort();
  assert.equal(Object.hasOwn(game,'worldV2Ports'),false);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
  held.resolve();await assert.rejects(pending,/session_unavailable/);
  assert.equal(h.counts.meshes,1);assert.equal(h.counts.objects,1);assert.equal(h.counts.events,1);assert.equal(h.counts.frames,2);assert.equal(h.counts.interactions,1);
  const next=installI1Vehicles(game);next.dispose();
});

test('NX34b successful real I1 world teardown disposes chip, hook, producers, owned vehicles and registrations once',async()=>{
  const {game,engine,counts}=host(),h=worldHarness(),dom=chipDocument();
  const session=await startI1World(game,{...h.options,document:dom.doc});
  assert.equal(session.world.enabled,true);assert.equal((await session.world.ready).available,true);
  const v=session.vehicles.spawnApproved('container_tractor'),count=resources(v);session.vehicles.kit.attachTrailer(v);
  let trailerDisposals=0;v.transport.trailer.mesh.geometry.addEventListener('dispose',()=>trailerDisposals++);
  v.mounted=true;game.pState.mounted=v;
  session.dispose();session.dispose();
  assert.equal(counts.remove,1);assert.equal(counts.dismount,1);assert.equal(trailerDisposals,1);
  assert.deepEqual(count,{geometry:1,buffers:1,material:0,detached:1});
  assert.deepEqual(dom.counts,{hostRemove:1,rootRemove:1,listenerAdd:2,listenerRemove:2});
  assert.equal(h.counts.meshes,1);assert.equal(h.counts.objects,1);assert.equal(h.counts.events,1);
  assert.equal(h.layers.size,0);assert.equal(Object.hasOwn(game,'worldV2Ports'),false);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b abort synchronously inside installation also releases its late returned port',async()=>{
  const {game,engine}=host(),h=worldHarness(),controller=new AbortController();let disposals=0;
  await assert.rejects(startI1World(game,{...h.options,signal:controller.signal,installVehicles(value){
    const port=installI1Vehicles(value);controller.abort();
    return {...port,dispose(){disposals++;port.dispose();}};
  }}),/session_unavailable/);
  assert.equal(disposals,1);assert.equal(h.counts.meshes,0);assert.equal(Object.hasOwn(game,'worldV2Ports'),false);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
  const next=installI1Vehicles(game);next.dispose();
});

test('NX34b abort after world and chip installation removes mount hook and restores every lifetime',async()=>{
  const {game,engine}=host(),h=worldHarness(),dom=chipDocument(),controller=new AbortController(),entered=deferred(),held=deferred();
  const existing=installI1Vehicles(game),borrowed=existing.spawnApproved('ba_gac');borrowed.vehicleId='vehicle.1';borrowed.mounted=true;game.pState.mounted=borrowed;
  const pending=startI1World(game,{...h.options,document:dom.doc,signal:controller.signal,
    ports:{...h.options.ports,fleet:async()=>{entered.resolve();await held.promise;return {revision:0,vehicles:[]};}}});
  await entered.promise;controller.abort();held.resolve();await assert.rejects(pending,/session_unavailable/);
  assert.deepEqual(dom.counts,{hostRemove:1,rootRemove:1,listenerAdd:2,listenerRemove:2});
  assert.equal(h.counts.meshes,1);assert.equal(Object.hasOwn(game,'worldV2Ports'),false);
  assert.ok(borrowed.mesh.parent,'a sibling-owned vehicle must survive aborted startup');
  game.dismountNow();existing.dispose();
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b failed G15 bootstrap after mesh initialization cleans its producers and I1 registrations',async()=>{
  const {game,engine}=host(),h=worldHarness(),load=h.loadModules;
  await assert.rejects(startI1World(game,{...h.options,loadModules:async()=>{
    const modules=await load();modules[1]={startStreetEvents(){throw Error('world bootstrap failed');}};return modules;
  }}),/world bootstrap failed/);
  assert.equal(h.counts.meshes,1);assert.equal(h.counts.events,0);assert.equal(h.counts.objects,0);assert.equal(h.counts.interactions,1);
  assert.equal(Object.hasOwn(game,'worldV2Ports'),false);for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
  const next=installI1Vehicles(game);next.dispose();
});

for(const layer of ['world','vehicle','chip','host','lease','property','all'])test(`NX34b startI1World throwing ${layer} teardown collects errors after all cleanup of the final owner`,async()=>{
  const base=host(),h=worldHarness(),dom=chipDocument(),old={fixture:'prior'},original=base.game;
  Object.defineProperty(original,'worldV2Ports',{value:old,writable:true,configurable:true,enumerable:false});
  let restoration=0,armed=false;
  const selected=name=>layer===name||layer==='all';
  const game=new Proxy(original,{defineProperty(target,key,descriptor){
    const result=Reflect.defineProperty(target,key,descriptor);
    if(armed&&key==='worldV2Ports'&&descriptor.value===old){restoration++;if(selected('property'))throw Error('property');}
    return result;
  }});
  const sibling=installI1Vehicles(game),peer=sibling.spawnApproved('small_truck'),peerCount=resources(peer);
  const session=await startI1World(game,{...h.options,document:dom.doc});
  const own=session.vehicles.spawnApproved('container_tractor'),ownCount=resources(own);session.vehicles.kit.attachTrailer(own);
  let trailerCount=0;own.transport.trailer.mesh.geometry.addEventListener('dispose',()=>trailerCount++);
  const worldDispose=session.world.dispose;let worldCalls=0;session.world.dispose=()=>{worldCalls++;worldDispose();if(selected('world'))throw Error('world');};
  // Real G5e vehicle.dispose restores this leased vehicle's speed/accel.
  session.vehicle.reconcile({revision:0,vehicles:[{id:'vehicle.1',kind:'motorbike',owned:true,fuel:20,condition:100}]});
  session.vehicle.select(own,{vehicleId:'vehicle.1'});
  let accel=own.accel,restored=0;Object.defineProperty(own,'accel',{configurable:true,get:()=>accel,set(value){accel=value;if(armed){restored++;if(selected('vehicle'))throw Error('vehicle');}}});
  const hostNode=dom.doc.body.children[0],root=hostNode.children[0],button=root.children[2];
  const removeRoot=root.remove;root.remove=()=>{removeRoot.call(root);if(selected('chip'))throw Error('chip');};
  const removeHost=hostNode.remove;hostNode.remove=()=>{removeHost.call(hostNode);if(selected('host'))throw Error('host');};
  const siblingDispose=sibling.dispose;
  // The final reference really releases all entries; a fresh sibling is
  // acquired immediately afterward to prove cache replacement is possible.
  siblingDispose();
  const del=Map.prototype.delete;
  if(selected('lease'))Map.prototype.delete=function(key){const result=del.call(this,key);if(kinds.includes(key)&&result)throw Error('lease');return result;};
  armed=true;
  try{assert.throws(()=>session.dispose(),error=>{
    const messages=errorsOf(error);for(const name of ['world','vehicle','chip','host','lease','property'])if(selected(name))assert.ok(messages.includes(name),name+': '+messages);return true;
  });}finally{Map.prototype.delete=del;}
  session.dispose();assert.equal(worldCalls,1);assert.equal(restoration,1);assert.equal(restored,1);
  assert.deepEqual(dom.counts,{hostRemove:1,rootRemove:1,listenerAdd:2,listenerRemove:2});
  assert.equal(h.counts.meshes,1);assert.equal(h.counts.events,1);assert.equal(h.counts.objects,1);assert.equal(h.layers.size,0);
  assert.equal(original.worldV2Ports,old);assert.equal(trailerCount,1);
  assert.deepEqual(ownCount,{geometry:1,buffers:1,material:0,detached:1});
  assert.deepEqual(peerCount,{geometry:1,buffers:1,material:0,detached:1});
  const calls=h.counts.fleet;emit('mount',{});await Promise.resolve();assert.equal(h.counts.fleet,calls,'mount observer removed');
  const replacement=installI1Vehicles(game);session.dispose();assert.ok(replacement.spawnApproved('ba_gac'));replacement.dispose();
  assert.equal(button.tag,'button');
  for(const kind of kinds)assert.equal(base.engine.spawn(kind,0,0),null);
});

for(const first of ['a','b'])test(`NX34b overlapping worlds dispose ${first} first without resurrecting dead properties or tearing down a sibling`,async()=>{
  const {game,engine}=host(),ha=worldHarness(),hb=worldHarness(),original={fixture:'original'};
  Object.defineProperty(game,'worldV2Ports',{value:original,writable:true,configurable:true,enumerable:false});
  const a=await startI1World(game,ha.options),b=await startI1World(game,hb.options);
  const va=a.vehicles.spawnApproved('ba_gac'),vb=b.vehicles.spawnApproved('small_truck'),ca=resources(va),cb=resources(vb);
  (first==='a'?a:b).dispose();
  const live=first==='a'?b:a,vehicle=first==='a'?vb:va,count=first==='a'?cb:ca;
  assert.equal(game.worldV2Ports,live.ports);assert.deepEqual(count,{geometry:0,buffers:0,material:0,detached:0});
  engine.update(vehicle,.05,1,0,0);assert.ok(live.vehicles.spawnApproved('ba_gac'));
  live.dispose();a.dispose();b.dispose();assert.equal(game.worldV2Ports,original);
  assert.equal(Object.getOwnPropertyDescriptor(game,'worldV2Ports').enumerable,false);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b startup rejection preserves original failure plus teardown errors, and restores property after throwing removal',async()=>{
  const base=host(),h=worldHarness(),old={fixture:'prior'};base.game.worldV2Ports=old;
  let restored=0;
  const game=new Proxy(base.game,{defineProperty(target,key,desc){const done=Reflect.defineProperty(target,key,desc);if(key==='worldV2Ports'&&desc.value===old){restored++;throw Error('property restore');}return done;}});
  await assert.rejects(startI1World(game,{...h.options,loadModules:async()=>{throw Error('producer rejection');},installVehicles(value){
    const port=installI1Vehicles(value);return {...port,dispose(){port.dispose();throw Error('installation dispose');}};
  }}),error=>{assert.deepEqual(errorsOf(error),['producer rejection','installation dispose','property restore']);return true;});
  assert.equal(restored,1);assert.equal(base.game.worldV2Ports,old);
  const replacement=installI1Vehicles(game);replacement.dispose();
  for(const kind of kinds)assert.equal(base.engine.spawn(kind,0,0),null);
});

test('NX34b default v2 OFF gate performs no transport registration, geometry, hook or installation work',async()=>{
  const {game,engine,counts}=host();game.v2={search:'?v2=0'};
  v2.init(game);assert.equal((await v2.whenV2Ready(game)).enabled,false);
  assert.equal(game.scene.children.length,0);assert.equal(counts.remove,0);assert.deepEqual(counts.approved,[]);
  assert.equal(Object.hasOwn(game,'worldV2Ports'),false);assert.equal(Object.hasOwn(game,'npc80Options'),false);
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b pinned-base legacy and active transport geometry, materials, handling and sockets are identical excluding UUIDs',()=>{
  const snapshots={};
  const rollback='data:text/javascript,'+encodeURIComponent("location.search='?drive2=0'");
  for(const mode of ['base','current']){
    const run=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--import',rollback,'tests/v2/fixtures/nx34b/parity.mjs',mode],
      {cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8',timeout:60000,maxBuffer:32*1024*1024});
    const environment=mode==='base'&&envSkip('NX34b pinned source',{missing:run.status===0?[]:['pinned Git source or Node loader'],owner:'NX34b',hint:'provide repository history at 60351fe1b63ffe550d243cd8e40ca925f8bc1599'});
    // Pinned parity is mandatory for NX34b: an unavailable input still fails.
    assert.equal(run.status,0,(environment||mode)+': '+run.stderr);
    snapshots[mode]=JSON.parse(run.stdout);
    if(process.env.NX34B_EVIDENCE)fs.writeFileSync(process.env.NX34B_EVIDENCE+'/parity-'+mode+'.json',JSON.stringify(snapshots[mode],null,2));
  }
  assert.deepEqual(snapshots.current,snapshots.base);
  assert.equal(snapshots.current.legacy.length,5);
  assert.equal(snapshots.current.transport.length,6);
  assert.equal(snapshots.current.builders.length,36);
});

test('NX34b throwing I1 cache deletion still relinquishes templates and cannot strand a cached installation',()=>{
  const {game,engine}=host(),port=installI1Vehicles(game),del=WeakMap.prototype.delete;let attempts=0;
  WeakMap.prototype.delete=function(key){const result=del.call(this,key);if(key===game.vehicleApi){attempts++;throw Error('cache deletion');}return result;};
  try{assert.throws(()=>port.dispose(),error=>{assert.deepEqual(errorsOf(error),['cache deletion']);return true;});}
  finally{WeakMap.prototype.delete=del;}
  port.dispose();assert.equal(attempts,1);
  const replacement=installI1Vehicles(game);assert.ok(replacement.spawnApproved('ba_gac'));replacement.dispose();
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b throwing world teardown preserves live sibling vehicles and registration until that sibling releases',async()=>{
  const {game,engine}=host(),h=worldHarness(),sibling=installI1Vehicles(game),peer=sibling.spawnApproved('small_truck'),count=resources(peer);
  const session=await startI1World(game,h.options),dispose=session.world.dispose;
  session.world.dispose=()=>{dispose();throw Error('world disposal');};
  assert.throws(()=>session.dispose(),error=>{assert.deepEqual(errorsOf(error),['world disposal']);return true;});
  session.dispose();assert.deepEqual(count,{geometry:0,buffers:0,material:0,detached:0});
  engine.update(peer,.05,1,0,0);assert.ok(sibling.spawnApproved('ba_gac'));sibling.dispose();
  for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b abort reports cleanup errors after releasing registrations without throwing from EventTarget',async()=>{
  const {game,engine}=host(),h=worldHarness(),controller=new AbortController(),warn=console.warn,warnings=[];
  const session=await startI1World(game,{...h.options,signal:controller.signal}),dispose=session.world.dispose;
  session.world.dispose=()=>{dispose();throw Error('aborted world disposal');};
  console.warn=(...args)=>warnings.push(args);
  try{controller.abort();}finally{console.warn=warn;}
  assert.equal(warnings.length,1);assert.equal(warnings[0][0],'[I1] dispose_failed');
  assert.deepEqual(errorsOf(warnings[0][1]),['aborted world disposal']);session.dispose();
  assert.equal(Object.hasOwn(game,'worldV2Ports'),false);for(const kind of kinds)assert.equal(engine.spawn(kind,0,0),null);
});

test('NX34b render builders, legacy physics, street shader sharing and import graph stay byte-identical to pinned base',()=>{
  const base=file=>{
    const run=spawnSync('git',['show','60351fe1b63ffe550d243cd8e40ca925f8bc1599:'+file],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
    const environment=envSkip('NX34b pinned source',{missing:run.status===0?[]:['60351fe1b63ffe550d243cd8e40ca925f8bc1599:'+file],owner:'NX34b',hint:'provide the required repository history; this check does not skip'});
    assert.equal(run.status,0,environment||run.stderr);return run.stdout;
  };
  const read=file=>fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
  const oldVehicles=base('js/vehicles.js'),vehicles=beforeDriveVehicles(read('js/vehicles.js'));
  assert.equal(vehicles.split('const V2_TEMPLATES')[0],oldVehicles.split('const V2_TEMPLATES')[0]);
  assert.equal(vehicles.slice(vehicles.indexOf('export function createVehicles')).replace('V2_TEMPLATES.get(type)?.tpl','V2_TEMPLATES.get(type)'),oldVehicles.slice(oldVehicles.indexOf('export function createVehicles')));
  const kit=read('js/v2/vehicle_kit.js'),oldKit=base('js/v2/vehicle_kit.js');
  assert.equal(kit.split('/** installTransportVehicles')[0].replace('export const TRANSPORT_VEHICLE_LEASE_VERSION = 1;\n',''),oldKit.split('/** installTransportVehicles')[0]);
  const sharing=source=>source.slice(source.indexOf('export function shareI1StreetPrograms'),source.indexOf('/** Adapt the actual'));
  const world=read('js/v2/integration/world.js'),oldWorld=base('js/v2/integration/world.js');assert.equal(sharing(world),sharing(oldWorld));
  const imports=source=>[...source.matchAll(/^import .* from ['"]([^'"]+)['"]/gm)].map(match=>match[1]);
  assert.deepEqual(imports(world),imports(oldWorld));assert.deepEqual(imports(kit),imports(oldKit));assert.deepEqual(imports(vehicles),imports(oldVehicles));
});
