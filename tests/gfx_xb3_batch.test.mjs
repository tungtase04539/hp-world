import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {BatchedMesh,BoxGeometry} from 'three';import {createMaterialLibrary} from '../js/gfx/materials/library.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
test('XB3 BatchedMesh feed: shared material, stable ids, explicit defaults and counted float storage',async()=>{
 const lib=createMaterialLibrary({profile:'T1',catalog,capacities:{default:8}});await lib.ready;const lease=await lib.acquire(['wall_plaster_white_a','wall_plaster_white_c']);
 const a=lib.place('wall_plaster_white_a'),g=new BoxGeometry();lib.prepare(g);const mat=lib.material(a.poolKey,'opaque'),batch=new BatchedMesh(3,g.attributes.position.count,g.index.count,mat),geo=batch.addGeometry(g),ids=[batch.addInstance(geo),batch.addInstance(geo),batch.addInstance(geo)];
 const p=lib.batchParams(batch);assert.deepEqual(Array.from(p.texture.image.data.slice(16,24)),[0,0,0,0,0,0,0,1]);assert.equal(lib.batchParams(batch),p);p.set(ids[0],'wall_plaster_white_a');p.set(ids[1],'wall_plaster_white_c',{paintHex:'#D9CDB4',shelter:.8,mode:4,offset:[2,3]});
 assert.deepEqual(Array.from(p.texture.image.data.slice(0,8)),[a.layer,0,0,0,0,0,0,0]);const d=Array.from(p.texture.image.data.slice(8,16));assert.equal(d[0],lib.place('wall_plaster_white_c').layer);assert.ok(Math.abs(d[4]-.8)<1e-6);assert.deepEqual(d.slice(5),[4,2,3]);
 assert.equal(lib.stats().batchBytes,p.texture.image.data.byteLength);assert.equal(batch.material,mat);assert.throws(()=>p.set(99,'wall_plaster_white_a'));assert.throws(()=>p.set(0,'wall_plaster_white_a',{mode:9}));p.dispose();assert.equal(lib.stats().batchBytes,0);lib.release(lease);lib.dispose();batch.dispose();g.dispose();
});
