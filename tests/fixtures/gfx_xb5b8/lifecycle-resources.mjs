import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL('../../../',import.meta.url);
globalThis.__streetAlloc={geometry:0,material:0};
const hook=registerHooks({resolve(spec,context,next){
 if(spec==='three')return {url:new URL('lib/three.module.js',root).href,shortCircuit:true};
 if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),root).href,shortCircuit:true};
 const r=next(spec,context);if(r.url.endsWith('/js/device.js'))return {url:new URL('tests/net/stubs/device.js',root).href,shortCircuit:true};return r;
},load(url,context,next){
 const r=next(url,context);if(!url.endsWith('/lib/three.core.js'))return r;
 let source=typeof r.source==='string'?r.source:Buffer.from(r.source).toString();
 for(const [name,key]of [['BufferGeometry','geometry'],['Material','material']]){
  const pattern=new RegExp('(class '+name+' extends EventDispatcher \\{[\\s\\S]*?constructor\\(\\) \\{[\\s\\S]*?super\\(\\);)');
  assert.match(source,pattern);source=source.replace(pattern,'$1\n globalThis.__streetAlloc.'+key+'++;');
 }
 return {...r,source};
}});
await import('../../net/register.mjs');
const {world}=await import('../gfx_xb5b3/pavement.mjs');
const {rendererDouble,libraryDouble,manifest}=await import('../gfx_xb5b6/scene.mjs');
const {recording}=await import('../gfx_xb5b7/recording.mjs');
const {buildStreetDressing}=await import('../../../js/gfx/street/index.js');
const dayNight={t:7/24},record=recording(),env={profile:'T0',renderer:rendererDouble(),...libraryDouble('T0'),texManifest:manifest,signs:{...record.options,autoSchedule:true},dayNight};
const api=buildStreetDressing(world({count:1,length:60,hour:7,frontages:false}),env),camera={position:{x:40,y:3,z:40}};
await api.ready;api.update(camera);
assert.ok(api.meshes.length>0,'nonempty static geometry');
const owner=api.visualOwner,meshes=[...api.meshes],before={...globalThis.__streetAlloc};
dayNight.t=23/24;api.update(camera);await api.ready;api.update(camera);
assert.equal(api.visualOwner,owner);assert.deepEqual(api.meshes,meshes);assert.deepEqual(globalThis.__streetAlloc,before);
api.update(camera,{date:'2026-11-10',weather:{wet:1}});await api.ready;api.update(camera,{date:'2026-11-10',weather:{wet:1}});
assert.equal(api.visualOwner,owner);assert.deepEqual(globalThis.__streetAlloc,before);
console.log(JSON.stringify({ownerUnchanged:true,meshes:meshes.length,newGeometry:globalThis.__streetAlloc.geometry-before.geometry,newMaterial:globalThis.__streetAlloc.material-before.material}));
api.dispose();assert.equal(env.leases.size,0);hook.deregister();
