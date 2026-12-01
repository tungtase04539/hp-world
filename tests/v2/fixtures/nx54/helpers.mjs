import fs from 'node:fs';
import assert from 'node:assert/strict';
import {ShaderLib} from 'three';
import {createMaterialLibrary} from '../../../../js/gfx/materials/library.js';
// NX04's real-library tracking technique, copied here without importing its fixtures or adapter.
export const catalog=JSON.parse(fs.readFileSync(new URL('../../../../content/gfx/materials.json',import.meta.url),'utf8'));
export function trackedLibrary({profile='T3',...options}={}){
  const library=createMaterialLibrary({profile,catalog,capacities:8,...options});
  const real={acquire:library.acquire,release:library.release,prepare:library.prepare,setInstance:library.setInstance,material:library.material,dispose:library.dispose};
  const log={acquires:0,releases:0,prepares:0,sets:0,disposals:0,ids:[],leases:[],materials:new Set()};
  library.acquire=async ids=>{log.acquires++;log.ids.push([...ids]);const lease=await real.acquire(ids);log.leases.push(lease);return lease;};
  library.release=lease=>{log.releases++;return real.release(lease);};
  library.prepare=target=>{log.prepares++;assert.equal(target.userData.gfxMaterialId,'flat:metal');assert.equal(target.instanceColor,null);return real.prepare(target);};
  library.setInstance=(...args)=>{log.sets++;return real.setInstance(...args);};
  library.material=(...args)=>{const m=real.material(...args);log.materials.add(m);return m;};
  library.dispose=()=>{log.disposals++;return real.dispose();};
  return {library,log,real};
}
export function instrument(port,{throwAt=Infinity,onBind}={}){
  const records=[];let attempts=0,failure=throwAt;
  const wrapped={version:1,stats:()=>port.stats(),dispose:()=>assert.fail('scene disposed caller port'),bind(mesh,descriptor){
    assert.equal(this,wrapped);assert.equal(mesh.parent,null);assert.equal(mesh.instanceColor,null);
    assert.ok(mesh.matrix.elements.every(Number.isFinite));attempts++;onBind?.(mesh,descriptor,attempts);
    if(attempts===failure)throw Error('nx54_injected_bind_failure');
    const result=port.bind(mesh,descriptor),record={mesh,descriptor,material:result.material,route:result.route,reason:result.reason,releases:0};records.push(record);
    return {...result,release(){record.releases++;return result.release();}};
  }};
  return {materialPort:wrapped,records,get attempts(){return attempts;},failAt(n){failure=n;}};
}
export function compile(material){
  const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
  material.onBeforeCompile(shader);return shader;
}
export const meshes=view=>view.scene.children[0].children;
export function costs(view){let calls=0,triangles=0;view.scene.traverse(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1);}});return {calls,triangles};}
export const used=library=>library.stats().pools.reduce((n,p)=>n+p.used,0);
export function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
