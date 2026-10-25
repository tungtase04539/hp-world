import test from 'node:test';
import assert from 'node:assert/strict';
import {TileEngine} from '../../js/tiles/engine.js';
import {BUDGETS} from '../../js/tiles/policy.js';
import {createTileRegistries} from '../../js/tiles/registries.js';
import {createTileRoadnet} from '../../js/tiles/roadnet.js';
for(let tier=0;tier<4;tier++)test(`TIER${tier}: 20 steps preserve all three limits and dispose every owner`,async()=>{
 const index={};for(let x=-3;x<24;x++)for(let z=-3;z<4;z++)index[`${x}_${z}`]={};
 const budget=BUDGETS[tier],live=new Set();
 const e=new TileEngine({index,tier,load:async()=>({bytes:Math.ceil(budget.bytes/3),triangles:Math.ceil(budget.triangles/3)}),mount:id=>{assert(!live.has(id));live.add(id);return{dispose(){assert(live.delete(id));}};}});
 for(let i=0;i<20;i++){
   e.update({x:i*250+125,z:125,vx:16,vz:0});while(e.pending||e.queue.length)await new Promise(r=>setImmediate(r));
   assert(e.resident.has(`${i}_0`));assert(e.stats.bytes<=budget.bytes);assert(e.stats.triangles<=budget.triangles);assert(e.stats.tiles<=budget.tiles);assert.equal(live.size,e.stats.tiles);
 }
 e.dispose();assert.equal(live.size,0);assert.equal(e.stats.bytes,0);
});
test('roadnet registrations preserve road identity, width, traffic rules and free on unload',()=>{
 const registry=createTileRegistries(),net=createTileRoadnet(registry.stores,()=>2);
 const road={id:'road',pts:[[0,125],[500,125]],w:10,sw:3,oneway:2,lanes:2,traffic:{oneway:2}};
 const data={layers:{roads:[road],sidewalks:[{id:'side'}]},collisions:[]};
 const releases=registry.registries.flatMap(r=>[r.register('0_0',data),r.register('1_0',data)]);
 assert.equal(net.roads().length,1);assert.equal(net.roads()[0].oneway,2);assert.equal(net.surfaceAt(125,125),2.11);assert.equal(net.surfaceAt(125,132),2.25);assert.equal(net.surfaceAt(125,150),0);
 assert.equal(registry.stores.traffic.get('0_0')[0],road);assert.equal(registry.stores.npc.get('0_0')[0].id,'side');
 for(const release of releases)release();assert.equal(net.loadedTiles,0);assert.equal(net.roads().length,0);assert.equal(net.surfaceAt(125,125),0);
});
