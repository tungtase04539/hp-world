import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import './net/register.mjs';
import * as THREE from '../lib/three.module.js';
import {cityxLodRecords, cityxTileCost} from '../js/cityx_policy.js';
import {cityxWalkingLevels} from '../js/cityx_surface.js';
import {manualClock, flushMicrotasks} from './helpers/cityx_clock.mjs';
const {createCityx}=await import('../js/cityx.js');
const {CITYX_LAMP}=await import('../js/cityx_materials.js');

function fixture(key){
  const dir=new URL('../content/cityx/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir)));
  const tile=manifest.tiles.find(t=>t.key===key),data=JSON.parse(gunzipSync(fs.readFileSync(new URL(tile.file,dir))));
  data.bounds={};data.collision={};
  for(const [kind,mesh] of Object.entries(data.meshes)){
    for(const [key,a] of Object.entries(mesh)){
      const bytes=Uint8Array.from(Buffer.from(a.data,'base64'));
      mesh[key]={array:new globalThis[a.type](bytes.buffer),size:a.size};
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(mesh.position.array,3));geometry.computeBoundingSphere();
    data.bounds[kind]={center:geometry.boundingSphere.center.toArray(),radius:geometry.boundingSphere.radius};geometry.dispose();
  }
  return {manifest,tile,data};
}

test('real CITYX controller labels the western mall, places lamp instances on decoded floors, and retires/reselects safely',async()=>{
  const {manifest,tile,data}=fixture('-1,6');
  const globals=Object.fromEntries(['Worker','fetch','performance','location','innerHeight'].map(k=>[k,globalThis[k]]));
  const baseURI=document.baseURI;document.baseURI='http://localhost/';
  let time=0,terminated=0,handoff,controller;
  globalThis.performance={now:()=>time};globalThis.location={search:'?cityx=1'};globalThis.innerHeight=720;
  globalThis.fetch=async()=>({ok:true,status:200,json:async()=>({...manifest,tiles:[tile]})});
  globalThis.Worker=class {
    constructor(url){this.atlas=String(url).includes('facade_atlas');}
    postMessage(message){if(this.atlas||message.cancel)return;queueMicrotask(()=>this.onmessage?.({data:{id:message.id,tile:data}}));}
    terminate(){if(!this.atlas)terminated++;}
  };
  const scene=new THREE.Scene(),roadMaterial=new THREE.MeshLambertMaterial();
  const camera=new THREE.PerspectiveCamera(60,16/9,.1,5000);camera.position.set(-100,8,2830);camera.lookAt(4,23,2800);camera.updateMatrixWorld();
  const player={x:-100,y:2,z:2800};
  const world={roadNet:{material:roadMaterial},makeTextSprite:()=>new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture()}))};
  const renderer={getRenderTarget:()=>null,setRenderTarget(){},compileAsync:async()=>{}};
  const events=new Map(),watch=group=>group.traverse(o=>{
    if(o.isInstancedMesh)o.addEventListener('dispose',()=>events.set(o,(events.get(o)||0)+1));
    if(o.isMesh){o.material.addEventListener('dispose',()=>events.set(o.material,(events.get(o.material)||0)+1));
      if(o.customDepthMaterial)o.customDepthMaterial.addEventListener('dispose',()=>events.set(o.customDepthMaterial,(events.get(o.customDepthMaterial)||0)+1));}
  });
  const tick=async(dt=1/60)=>{time+=dt*1000;controller.update(player,camera,1,dt);await flushMicrotasks();};
  const select=async y=>{camera.position.y=y;camera.updateMatrixWorld();time+=251;controller.update(player,camera,1,0);await flushMicrotasks();};
  try{
    controller=await createCityx({scene,world,horizon:{setCityxHandoff:h=>handoff=h},tier:2,renderer,camera});
    for(let i=0;i<180;i++)await tick();
    const group=scene.getObjectByName('cityx_-1,6');assert.ok(group);watch(group);
    assert.deepEqual(controller.stats().keys,['-1,6']);assert.equal(controller.stats().loaded,1);
    assert.equal(scene.getObjectByName('cityx_mall_label').visible,true,'centre tile is absent but the western footprint owns the label');
    const lamps=cityxLodRecords(data.props,2,tile).filter(p=>p[2]===1),iterator=cityxWalkingLevels(data.meshes,lamps);
    let r;do{r=iterator.next();}while(!r.done);
    const matrix=new THREE.Matrix4(),position=new THREE.Vector3();
    for(const kind of [2,4]){
      const instances=group.getObjectByName(`cityx_props_${kind}`);assert.equal(instances.count,lamps.length);
      for(let i=0;i<instances.count;i++){
        instances.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
        assert.ok(Math.abs(position.y-r.value.levels[i])<1e-5);
        if(kind===4)assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(instances.geometry.attributes.position,0).applyMatrix4(matrix).y-(r.value.levels[i]+CITYX_LAMP.groundGap))<1e-5);
      }
    }
    const mask=handoff.uniform.value.image.data;
    await select(2001);assert.equal(controller.stats().retiring,1);assert.ok(scene.children.includes(group));assert.equal(Math.max(...mask),255);
    await tick(.225);assert.ok(Math.max(...mask)>0&&Math.max(...mask)<255);assert.equal(events.size,0);
    await select(8);assert.equal(controller.stats().retiring,0);assert.equal(controller.stats().loaded,1);
    await tick(.225);assert.equal(Math.max(...mask),255);assert.equal(events.size,0);
    await select(2001);await tick(.225);assert.ok(scene.children.includes(group));await tick(.225);
    assert.equal(scene.children.includes(group),false);assert.equal(controller.stats().resident,0);assert.equal(Math.max(...mask),0);
    assert.ok(events.size>0);for(const count of events.values())assert.equal(count,1);
    await select(8);for(let i=0;i<120;i++)await tick();
    const replacement=scene.getObjectByName('cityx_-1,6');assert.ok(replacement);assert.notEqual(replacement,group);watch(replacement);
    await select(2001);controller.dispose();controller.dispose();assert.equal(terminated,1);assert.equal(scene.children.length,0);
    for(const count of events.values())assert.equal(count,1);
  }finally{
    controller?.dispose();roadMaterial.dispose();
    if(baseURI===undefined)delete document.baseURI;else document.baseURI=baseURI;
    for(const [key,value] of Object.entries(globals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
  }
});

for(const key of ['4,2','5,5'])test(`real TIER 0 build of ${key} equals the TIER0_THIN triangle/call/byte override`,async()=>{
  const {manifest,tile,data}=fixture(key),expected=cityxTileCost(tile,0),clock=manualClock();
  assert.notDeepEqual(expected,tile.tierCosts[0],'this payload must use the guarded override');
  const saved=Object.fromEntries(['Worker','fetch','performance','location','innerHeight'].map(k=>[k,globalThis[k]]));
  const baseURI=document.baseURI;document.baseURI='http://localhost/';
  const scene=new THREE.Scene(),roadMaterial=new THREE.MeshLambertMaterial();
  const player={x:(tile.x+.5)*450,z:(tile.z+.5)*450};
  const camera=new THREE.PerspectiveCamera(60,16/9,.1,5000);camera.position.set(player.x,8,player.z);camera.updateMatrixWorld();
  const world={roadNet:{material:roadMaterial},makeTextSprite:()=>new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture()}))};
  const renderer={getRenderTarget:()=>null,setRenderTarget(){},compileAsync:async()=>{}};
  let controller,progressMessages=0;
  globalThis.performance={now:clock.now};globalThis.location={search:'?cityx=1'};globalThis.innerHeight=720;
  globalThis.fetch=async()=>({ok:true,status:200,json:async()=>({...manifest,tiles:[tile]})});
  globalThis.Worker=class{
    constructor(url){this.atlas=String(url).includes('facade_atlas');}
    postMessage(message){
      if(this.atlas||message.cancel)return;
      queueMicrotask(()=>{
        // Exercise the real bridge: progress must neither resolve nor remove
        // its request before the decoded payload arrives.
        for(const progress of [0,tile.downloadBytes]){this.onmessage({data:{id:message.id,progress}});progressMessages++;}
        this.onmessage({data:{id:message.id,tile:data}});
      });
    }
    terminate(){}
  };
  try{
    controller=await createCityx({scene,world,horizon:{setCityxHandoff(){}},tier:0,renderer,camera});
    for(let i=0;i<180&&!controller.stats().loaded;i++){
      clock.work(1000/60);controller.update(player,camera,0,1/60);await flushMicrotasks();
    }
    const stats=controller.stats();assert.deepEqual(stats.errors,[]);assert.equal(stats.loaded,1);assert.equal(progressMessages,2);
    const group=scene.getObjectByName(`cityx_${key}`);assert.ok(group,'published by the real build generator');
    const built={triangles:0,calls:0,bytes:0};
    group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      built.calls++;
      built.triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3*(mesh.isInstancedMesh?mesh.count:1);
      const buffers=[...Object.values(mesh.geometry.attributes),mesh.geometry.index,mesh.instanceMatrix].filter(Boolean);
      built.bytes+=buffers.reduce((sum,attribute)=>sum+attribute.array.byteLength,0);
    });
    assert.deepEqual(built,expected,'published geometry and instance buffers match all override costs');
    assert.deepEqual(Object.fromEntries(Object.keys(built).map(k=>[k,stats[k]])),expected,'loader accounts for those same built buffers');
  }finally{
    controller?.dispose();roadMaterial.dispose();
    if(baseURI===undefined)delete document.baseURI;else document.baseURI=baseURI;
    for(const [name,value] of Object.entries(saved)){if(value===undefined)delete globalThis[name];else globalThis[name]=value;}
  }
});
