import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTile} from '../../js/tiles/build.js';
import {selectExpFacades} from '../../js/exp_facade.js';
import {EXP_MALL} from '../../js/lm/exp_data.js';
import {createTileServer} from '../../tools/tiles/serve.mjs';
const house=(id,x=10)=>({id,p:[[x,10],[x+10,10],[x+10,20],[x,20]],height:9,kind:'house'});
test('facade variants are independent of residency and preserve sub-decimetre source edges',()=>{
 const a=house('a'),b=house('b',20),solo=selectExpFacades([b],{stable:true})[0],together=selectExpFacades([a,b],{stable:true})[1];assert.deepEqual(solo,together);
 const small={...a,p:[[10,10],[10.02,10],[20,10],[20,20],[10,20]]};assert.doesNotThrow(()=>buildTile({buildings:[small]}));
});
test('atlas attributes survive seam clipping, source props on asphalt are rejected',()=>{
 const b=house('seam',245),roads=[{id:'r',pts:[[0,40],[300,40]],w:10}];
 const data=buildTile({bbox:[0,0,250,250],buildings:[b],roads,props:[{at:[20,40]},{at:[20,60]}]});
 const facade=data.meshes.find(m=>m.material==='facade');assert.equal(facade.uv.length,facade.positions.length/3*2);assert.equal(facade.modules.length,facade.positions.length/3);assert(facade.uv.every(Number.isFinite));for(let i=0;i<facade.normals.length;i+=3)assert(Math.hypot(...facade.normals.slice(i,i+3))>.99);for(let i=0;i<facade.positions.length;i+=3)assert(facade.positions[i]<=250);assert.equal(data.instances[0].matrices.length,16);
});
test('landmark footprints suppress duplicate generic shells only when enabled',()=>{
 const tile={buildings:[{id:'mall',p:EXP_MALL,height:16,kind:'retail'}]};assert.equal(buildTile(tile).collisions.length,1);assert.equal(buildTile(tile,()=>2,{landmarks:true}).collisions.length,0);
});
test('expansion landmarks are absent from default registry and enabled only by tiles=1',async()=>{
 const previous=globalThis.location;try{globalThis.location={search:''};const off=await import('../../js/lm/registry.js?int-off');assert(!off.lmActiveList().some(([n])=>n.startsWith('exp')));globalThis.location={search:'?tiles=1'};assert.equal(off.lmActiveList().filter(([n])=>n.startsWith('exp')).length,3);}finally{globalThis.location=previous;}
});
test('local mount serves app assets and refuses private/source endpoints',async()=>{
 const server=createTileServer('does-not-exist');await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 try{assert.equal((await fetch(base+'/js/tiles/build.js')).status,200);assert.equal((await fetch(base+'/tools/tiles/build.mjs')).status,404);assert.equal((await fetch(base+'/.env')).status,404);assert.equal((await fetch(base+'/tiles/index.json')).status,404);}finally{await new Promise(r=>server.close(r));}
});
