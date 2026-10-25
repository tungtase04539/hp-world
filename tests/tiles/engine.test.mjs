import test from 'node:test';
import assert from 'node:assert/strict';
import { TileEngine } from '../../js/tiles/engine.js';
import { candidates, tileId, BUDGETS } from '../../js/tiles/policy.js';
import { buildTile } from '../../js/tiles/build.js';
import { createTileRegistries } from '../../js/tiles/registries.js';

const flush=async e=>{for(let i=0;i<500&&(e.pending||e.queue.length);i++)await new Promise(r=>setImmediate(r));assert.equal(e.pending,null);};
const index=Object.fromEntries(Array.from({length:24},(_,i)=>[`${i}_0`,{}]));
const fixture=()=>({version:1,layers:{buildings:[{footprint:[[0,0],[10,0],[10,10],[5,5],[0,10]],height:12}],roads:[{points:[[0,20],[100,20]],width:8}],trees:[{x:10,z:30}],props:[{x:20,z:30}]}});

test('20 tile journey: bounded ownership and zero retained registration data after dispose',async()=>{
 const registry=createTileRegistries(),live=new Set(),loaded=[];
 const engine=new TileEngine({index,tier:1,load:async id=>{loaded.push(id);return buildTile(fixture());},mount:id=>{assert(!live.has(id));live.add(id);return{dispose(){assert(live.delete(id));}};},registries:registry.registries});
 for(let i=0;i<20;i++){
   engine.update({x:i*250+125,z:125,heading:Math.PI/2,vx:16,vz:0});await flush(engine);
   assert(engine.resident.has(`${i}_0`));assert(engine.stats.tiles<=BUDGETS[1].tiles);assert(engine.stats.bytes<=BUDGETS[1].bytes);assert(engine.stats.triangles<=BUDGETS[1].triangles);
   assert.equal(live.size,engine.stats.tiles);for(const store of Object.values(registry.stores))assert.equal(store.size,live.size);
 }
 assert(loaded.length>=20);assert(!live.has('0_0'));engine.dispose();assert.equal(live.size,0);assert.equal(engine.stats.bytes,0);assert.equal(engine.stats.triangles,0);assert.equal(engine.stats.core,'resident');
 for(const store of Object.values(registry.stores))assert.equal(store.size,0);
});
test('near first, heading and speed prefetch ahead; negative grid coordinates',()=>{
 assert.equal(tileId(-.1,-250.1),'-1_-2');
 const idx={'0_0':{},'2_0':{},'-2_0':{},'4_0':{}};
 const p={x:125,z:125,heading:Math.PI/2};
 const a=candidates(idx,p,BUDGETS[3]);assert.equal(a[0].id,'0_0');assert(a.findIndex(t=>t.id==='2_0')<a.findIndex(t=>t.id==='-2_0'));
 assert(candidates(idx,{...p,vx:40,vz:0},BUDGETS[3]).some(t=>t.id==='4_0'));
});
test('late result and shutdown never mount',async()=>{
 let finish,mounts=0;
 const e=new TileEngine({index,load:()=>new Promise(r=>finish=r),mount:()=>{mounts++;return{dispose(){}};}});
 e.update({x:0,z:0});e.dispose();finish({bytes:1,triangles:1});await flush(e);assert.equal(mounts,0);
});
test('actual byte/triangle budgets, bounded retries and registration rollback',async()=>{
 let disposed=0,registered=0;
 const e=new TileEngine({index,budget:{tiles:2,bytes:10,triangles:10,radius:500},load:async()=>({bytes:6,triangles:6}),mount:()=>({dispose(){disposed++;}}),registries:[{register(){registered++;return()=>registered--;}}]});
 e.update({x:125,z:125});await flush(e);assert.equal(e.stats.tiles,1);assert.equal(e.stats.bytes,6);e.dispose();assert.equal(registered,0);assert.equal(disposed,1);
 const bad=new TileEngine({index:{'0_0':{}},load:async()=>({bytes:1,triangles:1}),mount:()=>({dispose(){disposed++;}}),registries:[{register(){registered++;return()=>registered--;}},{register(){throw Error('registration failed');}}]});
 for(let i=0;i<6;i++){bad.update({x:0,z:0});await flush(bad);}assert.equal(bad.stats.errors,3);assert.equal(registered,0);assert.equal(bad.stats.tiles,0);bad.dispose();
});
test('worker builder merges materials, triangulates concave roofs, instances seeds',()=>{
 const d=buildTile(fixture());assert.equal(d.meshes.length,3);assert.equal(d.instances.length,2);assert.equal(d.collisions.length,1);assert(d.bytes>0);assert.equal(d.meshes.find(m=>m.material==='building').positions.length/9,3);assert.equal(d.meshes.find(m=>m.material==='facade').positions.length/9,20);
});
