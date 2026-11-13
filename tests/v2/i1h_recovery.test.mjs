import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {installI1Materials} from '../../js/v2/integration/materials.js';
import {startI1Client} from '../../js/v2/integration/boot.js';
import {createV2Registry} from '../../js/v2/registry.js';

const game=search=>({v2:{search},tier:1,renderer:{}});

test('I1h dispose then reinstall returns a fresh attached live handle',async()=>{
  const g=game('?v2=1&gfx2=core');
  const first=await installI1Materials(g);first.dispose();
  const second=await installI1Materials(g);
  try{
    assert.notEqual(second,first);assert.equal(second.snapshot().disposed,false);
    assert.equal(g.i1Materials,second);
    first.dispose();assert.equal(await installI1Materials(g),second,'old teardown cannot delete the new session');
  }finally{second.dispose();}
});

test('I1h an already aborted first install rejects without poisoning retries',async()=>{
  const g=game('?v2=1'),controller=new AbortController();controller.abort();
  await assert.rejects(installI1Materials(g,{signal:controller.signal}),/i1_materials_session_unavailable/);
  const next=await installI1Materials(g);
  try{assert.equal(g.i1Materials,next);assert.equal(next.snapshot().disposed,false);}
  finally{next.dispose();}
});

test('I1h abort during asynchronous material startup rejects and a retry attaches',async()=>{
  const g=game('?v2=1&gfx2=actors'),controller=new AbortController();
  const first=installI1Materials(g,{signal:controller.signal});controller.abort();
  await assert.rejects(first,/i1_materials_session_unavailable/);
  const next=await installI1Materials(g);
  try{assert.equal(g.i1Materials,next);assert.equal(next.snapshot().disposed,false);}
  finally{next.dispose();}
});

for(const [label,v2,search,expected] of [
  ['saved registry decision',{getV2Enabled:()=>true,search:'?v2=0'},'',true],
  ['internal build flag',{buildFlag:true,search:'?v2=0'},'',true],
  ['explicit query',{search:'?v2=1'},'',true],
  ['location fallback',{},'?v2=1',true],
  ['explicit off masks location',{search:'?v2=0'},'?v2=1',false],
  ['default off',{search:'?v2=0'},'',false],
])test('I1h uses the boot predicate: '+label,async()=>{
  const boot=await import('../../js/v2/integration/boot.js'),old=globalThis.location.search;
  globalThis.location.search=search;
  let handle;
  try{
    const g={...game(''),v2};
    assert.equal(typeof boot.isI1V2Enabled,'function');
    assert.equal(boot.isI1V2Enabled(g),expected);
    handle=await installI1Materials(g);assert.equal(handle.enabled,expected);
    if(expected)assert.equal(g.i1Materials,handle);else assert.equal(g.i1Materials,undefined);
  }finally{handle?.dispose();globalThis.location.search=old;}
});

test('I1h profile mismatch resolves unavailable once and boot still reaches startI1World',async()=>{
  const {sharedMaterialLibrary}=await import('../../js/gfx/materials/shared.js');
  const read=async p=>JSON.parse(await fs.readFile(new URL('../../'+p,import.meta.url)));
  await sharedMaterialLibrary({profile:'T1',catalog:await read('content/gfx/materials.json'),
    residency:await read('content/gfx/material_residency.json'),texManifest:null,wetUniform:{value:0}});
  const g=game('?v2=1&gfx2=materials'),old=globalThis.__hp,warnings=[];
  globalThis.__hp={renderer:g.renderer,gfx:{profile:{id:'T3'}}};
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  Object.assign(g,{scene:{isScene:true},camera:{isCamera:true},pState:{pos:{x:0,z:0}},surfaceY:()=>0,
    net:{online:false},ui:{},soOptions:{setInterval:fn=>fn,clearInterval(){}}});
  let reached=0,client;
  try{
    client=await startI1Client(g,{registry,storage:null,eventTarget:new EventTarget(),warn:(...args)=>warnings.push(args),
      fetch:async url=>new Response(await fs.readFile(new URL(url))),setInterval:fn=>fn,clearInterval(){},
      startWorld:async()=>{reached++;return {dispose(){}};},
      installSpecial:()=>({setLotStates(){},dispose(){}}),mountNeeds:()=>({refresh(){},dispose(){}})});
    assert.equal(reached,1);assert.equal(client.current(),true);
    assert.equal(g.i1Materials.enabled,true);assert.equal(g.i1Materials.library,null);
    assert.equal(g.i1Materials.snapshot().availability,'unavailable');
    assert.match(g.i1Materials.snapshot().error,/Shared material profile already fixed at T1/);
    assert.equal(warnings.length,1);assert.equal(warnings[0][0],'[v2] materials unavailable');
  }finally{client?.dispose();globalThis.__hp=old;}
});
