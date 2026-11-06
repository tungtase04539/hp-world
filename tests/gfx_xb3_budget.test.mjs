import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateCapacities } from '../tools/gfx/material_budget.mjs';
import { chainBytes,predictFormat } from '../js/gfx/tex_formats.js';
import { budgetFor } from '../js/gfx/budget.js';
test('XB3 residency counts allocated layers, twins, table and fallback, never used-only bytes',()=>{
 const target=predictFormat('albedo',{bptc:true}),pools=[{key:'albedo:8x8',layers:5,w:8,h:8,levels:4,target,table:true,flatSlots:2},{key:'nrao:albedo:8x8',layers:5,w:8,h:8,levels:4,target,table:false}];
 const result=allocateCapacities(pools,budgetFor('T3').gfx2TexMiB*1048576);
 assert.equal(result.headroom,1.25);assert.ok(result.pools.every(p=>p.capacity===8));
 const textures=2*chainBytes(8,8,4,target,8),table=(8+2)*8*16,fallback=2*4*4*4*8;
 assert.equal(result.allocatedBytes,textures+table+fallback);assert.ok(result.fits);
 const over=allocateCapacities(pools,1);assert.equal(over.headroom,1);assert.equal(over.fits,false);assert.ok(over.pools.every(p=>p.capacity===8));
});
test('XB3 headroom uses the largest fitting discrete capacity and reports the layer ceiling',()=>{
 const target=predictFormat('albedo',{bptc:true}),p={key:'albedo:4x4',layers:20,w:4,h:4,levels:1,target,table:false};
 const perLayer=chainBytes(4,4,1,target)+4*4*4;
 const result=allocateCapacities([p],24*perLayer);assert.equal(result.headroom,1.2);assert.equal(result.pools[0].capacity,24);assert.equal(result.fits,true);
 const over=allocateCapacities([{...p,layers:257}],budgetFor('T3').gfx2TexMiB*1048576);assert.equal(over.pools[0].capacity,256);assert.equal(over.capacityLimited,true);assert.equal(over.fits,false);
});
