import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../../../',import.meta.url),three=new URL('lib/three.module.js',root).href;
// Load the game's existing Three dependency before observing street imports.
await import(three);
globalThis.__streetNewResources=0;
globalThis.location={hostname:'localhost',search:process.argv[2]??'',pathname:'/'};
globalThis.window=globalThis;
globalThis.document={createElement(){globalThis.__streetNewResources++;throw Error('OFF allocated a canvas');}};
const constructors=['BufferGeometry','InstancedMesh','CanvasTexture','DataTexture','WebGLRenderTarget','MeshStandardMaterial','MeshBasicMaterial','MeshLambertMaterial','MeshDepthMaterial','MeshDistanceMaterial','ShaderMaterial'];
const source=`import * as T from ${JSON.stringify(three)}; export * from ${JSON.stringify(three)};\n`+
 constructors.map(name=>`export const ${name}=new Proxy(T.${name},{construct(target,args){globalThis.__streetNewResources++;return Reflect.construct(target,args);}});`).join('\n');
const proxy='data:text/javascript,'+encodeURIComponent(source);
const hook=registerHooks({resolve(spec,context,next){
 if(spec==='three')return {url:proxy,shortCircuit:true};
 if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),root).href,shortCircuit:true};
 const resolved=next(spec,context);if(resolved.url.endsWith('/js/device.js'))return {url:new URL('tests/net/stubs/device.js',root).href,shortCircuit:true};return resolved;
}});
const {STREET_ON,buildStreetDressing}=await import(new URL('js/gfx/street/index.js',root));
assert.equal(STREET_ON,false);
const props=fs.readFileSync(new URL('js/props.js',root),'utf8'),branch=props.match(/const GS = STREET_ON \? buildStreetDressing\([^\n]+/)[0];
// Execute the exact boot hook; touching any enabled argument is a failure.
let called=0;const value=Function('STREET_ON','buildStreetDressing',branch+'\nreturn GS;')(STREET_ON,()=>{called++;return buildStreetDressing();});
assert.equal(value,null);assert.equal(called,0);assert.equal(globalThis.__streetNewResources,0);
hook.deregister();console.log(JSON.stringify({search:location.search,newResources:globalThis.__streetNewResources,called}));
