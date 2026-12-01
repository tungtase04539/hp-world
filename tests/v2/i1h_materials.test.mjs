import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from 'three';
import {installI1Materials} from '../../js/v2/integration/materials.js';

const game = (search='?v2=1',tier=1) => ({v2:{search},tier,scene:new THREE.Scene(),
  camera:new THREE.PerspectiveCamera(),renderer:{}});

test('I1h exports a real installer; v2 off performs no graphics work',async()=>{
  assert.equal(typeof installI1Materials,'function');
  const g=game('?v2=0&gfx2=1'),before=Object.getOwnPropertyDescriptors(g),fetch=globalThis.fetch;
  globalThis.fetch=()=>{throw Error('disabled material fetch');};
  try{
    const handle=await installI1Materials(g);
    assert.equal(handle.enabled,false);assert.equal(handle.library,null);
    handle.dispose();assert.deepEqual(Object.getOwnPropertyDescriptors(g),before);
  }finally{globalThis.fetch=fetch;}
});

test('I1h preserves GFX2 switches and accounts for every enabled constructor and street model',async()=>{
  const g=game('?v2=1&gfx2=core'),fetch=globalThis.fetch;
  globalThis.fetch=()=>{throw Error('materials flag is off');};
  try{
    const a=installI1Materials(g),b=installI1Materials(g);assert.equal(a,b);
    const h=await a;assert.equal(g.i1Materials,h);assert.equal(h.library,null);
    assert.equal(h.snapshot().materials,false);assert.equal(h.snapshot().actors,false);
    const rows=h.coverage;
    assert.deepEqual(rows.map(r=>r.constructor).sort(),[
      'createPortProps','createStevedoreProps','createCraneProps','createPilotProps','createWelderProps',
      'createShipTruck','createTruckProps','createGateProps','installTransportVehicles',
      'startWorldMeshes','createTransitMeshes','createChosatScene','createNhahatScene','createKit',
    ].sort());
    assert.equal(rows.filter(row=>row.status==='gap').length,12);
    assert.equal(rows.filter(row=>row.status==='existing-actor-route').length,2);
    for(const row of rows){
      assert.ok(row.path&&row.owner&&row.next,JSON.stringify(row));
      assert.ok(row.gap||row.material,JSON.stringify(row));
      assert.notEqual(row.status,'converted','unsupported seams must never be called converted');
    }
    const geo=JSON.parse(await fs.readFile(new URL('../../content/v2/transit_geo.json',import.meta.url)));
    const models=[...new Set([...geo.objects.filter(r=>!r.render.existingGeometry||r.kind==='tea_stall').map(r=>r.render.modelId),
      ...geo.fixedProps.map(r=>r.modelId)])].sort();
    assert.deepEqual([...rows.find(r=>r.constructor==='startWorldMeshes').classes].sort(),models);
    const {V2_VEHICLE_KINDS}=await import('../../js/v2/vehicle_kit.js');
    assert.deepEqual([...rows.find(r=>r.constructor==='installTransportVehicles').classes],[...V2_VEHICLE_KINDS]);
    assert.ok(Object.isFrozen(rows)&&rows.every(Object.isFrozen));
    h.dispose();h.dispose();assert.equal(g.i1Materials,undefined);assert.equal(h.snapshot().disposed,true);
    assert.deepEqual(g.scene.children,[]);
  }finally{globalThis.fetch=fetch;}
});

test('I1h borrows the actual XB9 session library, respects the installed profile, and retains other owners leases',async()=>{
  const {sharedMaterialLibrary}=await import('../../js/gfx/materials/shared.js');
  const read=async p=>JSON.parse(await fs.readFile(new URL('../../'+p,import.meta.url)));
  const catalog=await read('content/gfx/materials.json'),residency=await read('content/gfx/material_residency.json');
  const upstream=sharedMaterialLibrary({profile:'T1',catalog,residency,texManifest:null,wetUniform:{value:0}});
  const library=await upstream,lease=await library.acquire(['wall_plaster_white_c']);
  const before=library.stats(),g=game('?v2=1&gfx2=materials',3),other=game('?v2=1&gfx2=materials',1);
  // X0d may choose a different render profile from the geometry tier. I1 must
  // consume that installed choice, preserving the real geometry tier as well.
  const previous=globalThis.__hp;
  globalThis.__hp={renderer:g.renderer,gfx:{profile:{id:'T1'}}};
  const controller=new AbortController();
  try{
    const h=await installI1Materials(g,{signal:controller.signal});
    assert.equal(h.library,library);assert.equal(h.snapshot().profile,'T1');assert.equal(h.snapshot().tier,3);
    globalThis.__hp={renderer:other.renderer,gfx:{profile:{id:'T1'}}};
    const second=await installI1Materials(other);
    assert.equal(second.library,h.library);assert.equal(await sharedMaterialLibrary({profile:'T1'}),h.library);
    assert.deepEqual(library.stats(),before,'no unused rows, programs, warm-up roots or resources may be acquired');
    assert.deepEqual(h.snapshot().ownedRows,[],'all XB3 constructor seams are currently unsupported');
    const conflict=game('?v2=1&gfx2=materials',3);
    globalThis.__hp={renderer:conflict.renderer,gfx:{profile:{id:'T3'}}};
    const warnings=[],inert=await installI1Materials(conflict,{warn:(...args)=>warnings.push(args)});
    assert.equal(inert.library,null);assert.equal(inert.availability,'unavailable');
    assert.match(inert.snapshot().error,/profile.*T1/i);assert.equal(warnings.length,1);
    assert.equal(conflict.i1Materials,inert);assert.equal(other.i1Materials,second);inert.dispose();
    controller.abort();assert.equal(g.i1Materials,undefined);assert.equal(h.library,null);
    assert.notEqual(library.place('wall_plaster_white_c').layer,null,'I1 must not release the XB9/other consumer lease');
    second.dispose();assert.equal(other.i1Materials,undefined);assert.deepEqual(library.stats(),before);
    library.release(lease);assert.equal(library.place('wall_plaster_white_c').layer,null);
  }finally{if(library.place('wall_plaster_white_c').layer!==null)library.release(lease);globalThis.__hp=previous;}
});

test('I1h absent installed profile is an explicit gap; no guessed profile or material fetch',async()=>{
  const previous=globalThis.__hp,fetch=globalThis.fetch;
  globalThis.__hp=undefined;globalThis.fetch=()=>{throw Error('no installed profile');};
  try{
    const h=await installI1Materials(game('?v2=1&gfx2=materials',2));
    assert.equal(h.library,null);assert.equal(h.snapshot().profile,null);
    assert.equal(h.snapshot().availability,'gfx_profile_unavailable');h.dispose();
  }finally{globalThis.__hp=previous;globalThis.fetch=fetch;}
});

test('I1h the actual boot installs once after preflight and account teardown drops its handle',async t=>{
  const {startI1Client}=await import('../../js/v2/integration/boot.js');
  const {createV2Registry}=await import('../../js/v2/registry.js');
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  const g=game('?v2=1&gfx2=0');Object.assign(g,{net:{online:false,cfg:{v2:true},economyAccountId:()=> 'next-account'},pState:{pos:{x:0,z:0}},surfaceY:()=>0,ui:{}});
  const events=new EventTarget(),timers=new Map();let client;
  g.soOptions={setInterval:fn=>fn,clearInterval(){}};
  const deps={registry,storage:null,eventTarget:events,fetch:async url=>new Response(await fs.readFile(new URL(url))),
    setInterval(fn,ms){timers.set(fn,ms);return fn;},clearInterval:fn=>timers.delete(fn),
    startWorld:async()=>({ready:Promise.resolve({available:true}),dispose(){}}),
    installSpecial:()=>({setLotStates(){},dispose(){}}),mountNeeds:()=>({refresh(){},dispose(){}})};
  t.after(()=>client?.dispose());
  client=await startI1Client(g,deps);const h=g.i1Materials;
  assert.ok(h,'real boot must install the I1h handle');assert.equal(await installI1Materials(g),h);
  g.net.online=true;events.dispatchEvent(new Event('storage'));
  assert.equal(client.signal.aborted,true);assert.equal(g.i1Materials,undefined);
  assert.equal(h.snapshot().disposed,true);assert.equal(timers.size,0);
  const missing=game('?v2=1&gfx2=materials');Object.assign(missing,{net:null,pState:{pos:{x:0,z:0}},surfaceY:()=>0});
  await assert.rejects(startI1Client(missing,{registry,fetch:async()=>new Response('',{status:404}),warn(){}}),/content\/v2\//);
  assert.equal(missing.i1Materials,undefined,'content failure must precede any I1h graphics effect');
});
