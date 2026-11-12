import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import * as THREE from 'three';
import {installLateWarm} from '../js/gfx/late_warm.js';
import {browserKitHealth} from '../tools/qa/gfx/xb2chfu_health.mjs';

for(const [name,status,url,optional]of [
 ['missing optional NPC',404,'http://localhost/assets_lite/npc4_P1_l0_f0.glb',true],
 ['server error',500,'http://localhost/assets_lite/npc4_P1_l0_f0.glb',false],
 ['missing kit texture',404,'http://localhost/content/gfx/texture.png',false],
 ['missing NPC texture',404,'http://localhost/assets_lite/npc4_skin.png',false],
 ['malformed NPC',null,'http://localhost/assets_lite/npc4_P1_l0_f0.glb',false]
])test('CIFIX48 late warm: '+name,async()=>{
 const scene=new THREE.Scene(),group=new THREE.Group();
 const error=Error(name);if(status!==null)error.response={status,url};
 const late=installLateWarm({hp:{scene,tier:3,player:{group,gender:'male',ready:Promise.resolve()},
  npc4:{async warmupVariants(){throw error;}}},profile:'T3'});
 try{
  if(optional){await late.ready;assert.ok(late.owners.length>0,'retain the other real warm owners');}
  else await assert.rejects(late.ready,value=>value===error);
 }finally{late.dispose();}
});

function environmentFor(wait,evaluate=()=>{}){
 const page={on(){},isClosed:()=>false,async goto(){},async reload(){},waitForFunction:wait,async evaluate(fn,arg){return evaluate(fn,arg);}};
 const context={async newPage(){return page;},async addInitScript(){},async close(){}};
 return {chrome:'stub',chromium:{async launch(){return {async newContext(){return context;},async close(){}};}}};
}

test('CIFIX48 renderer phase observes the real renderer before late __hp publication',async()=>{
 const sandbox={__xb2chfuRenderer:{}};sandbox.window=sandbox;
 const environment=environmentFor(async fn=>{
  if(fn.toString().includes('kits'))throw Error('reached_kits_readiness');
  if(!vm.runInNewContext('('+fn.toString()+')()',sandbox)){const error=Error('renderer not observed');error.name='TimeoutError';throw error;}
 });
 const result=await browserKitHealth({world:true,profiles:['T1'],environment});
 assert.match(result.error,/reached_kits_readiness/);
 assert.equal(result.phases.find(row=>row.phase==='renderer').ok,true);
});

test('CIFIX48 held world frames still drive the real streaming tick at the traversal',async()=>{
 const target={cell:'1,1',position:[450,450]},loaded=new Set();let ticks=0;
 const sandbox={__xb2chfuRuntime:{loaded},__hp:{pState:{pos:{x:450,z:450}},world:{updateFarHide(x,z){
  assert.deepEqual([x,z],target.position);if(++ticks>=2)loaded.add('lod0:'+target.cell);
 }}}};
 const environment=environmentFor(async(fn,arg)=>{
  if(!fn.toString().includes('loaded.has'))return;
  sandbox.cell=arg;
  assert.equal(vm.runInNewContext('('+fn.toString()+')(cell)',sandbox),true,'the first tick can be inside the production rescan interval');
  throw Error('lod0_observed');
 },fn=>{
  if(fn.toString().includes('WORLD_BOUNDS')){sandbox.__hp.world.updateFarHide(...target.position);return target;}
 });
 const result=await browserKitHealth({world:true,profiles:['T1'],environment});
 assert.match(result.error,/lod0_observed/);assert.equal(ticks,2);
});

test('CIFIX48 readiness joins the already queued boot expansion before traversal',async()=>{
 const runtime={bootCell:'0,0',cells:new Map([['0,0',[{},{}]]]),loaded:new Map([['lod0:0,0',{indices:[0]}]])};
 const sandbox={__hp:{gfx:{kits:{ready:true}}},__xb2chfuSession:()=>runtime,document:{getElementById:()=>null}};sandbox.window=sandbox;
 const environment=environmentFor(async fn=>{
  if(!fn.toString().includes('kits'))return;
  const ready=()=>vm.runInNewContext('('+fn.toString()+')()',sandbox);
  assert.equal(ready(),false,'the partial Start packet still has a boot-cell expansion queued');
  runtime.loaded.get('lod0:0,0').indices.push(1);assert.equal(ready(),true);
  throw Error('boot_stream_joined');
 });
 const result=await browserKitHealth({world:true,profiles:['T1'],environment});
 assert.match(result.error,/boot_stream_joined/);
});
