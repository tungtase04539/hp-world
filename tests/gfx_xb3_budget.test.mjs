import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { allocateCapacities,planResidency,replanResidency,poolTextureBytes,countPools,selectRows } from '../tools/gfx/material_budget.mjs';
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
const residency=JSON.parse(fs.readFileSync(new URL('../content/gfx/material_residency.json',import.meta.url)));
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
test('XB3 reduced residency fits every profile/caps on the recorded worst view and across pool maxima',()=>{
 assert.equal(residency.residencyOption,'reduced');assert.equal(residency.pass,true);
 for(const [profile,sets]of Object.entries(residency.profiles))for(const [caps,s]of Object.entries(sets)){
  const label=profile+'/'+caps,limit=budgetFor(profile).gfx2TexMiB*1048576;
  assert.equal(s.limit,limit,label);assert.equal(s.fits,true,label);assert.equal(s.capacityLimited,false,label);assert.equal(s.extraMipSkip??0,profile==='T0'?0:1,label);
  let allocated=0;for(const p of s.pools){assert.equal(p.textureBytes,poolTextureBytes(p),label+'/'+p.key);assert.ok(p.capacity>=p.layers&&p.capacity<=256,label+'/'+p.key);allocated+=p.textureBytes+p.tableBytes+p.fallbackBytes;}
  assert.equal(allocated,s.allocatedBytes,label);assert.ok(allocated<=limit,label+' pool maxima');
  const worst=s.worst.pools.map(p=>{const reserved=s.pools.find(r=>r.key===p.key);assert.ok(reserved&&p.layers<=reserved.capacity,label+'/'+p.key);return {...p,capacity:reserved.capacity};});
  const worstAllocated=worst.reduce((sum,p)=>sum+poolTextureBytes(p)+(p.table?(p.capacity+(p.flatSlots??0))*8*16:0)+4*4*4*p.capacity,0);
  assert.ok(worstAllocated<=limit,label+' worst view '+s.worst.id);assert.equal(s.worst.usedBytes,worst.reduce((sum,p)=>sum+poolTextureBytes(p,p.layers),0),label);
  const byUid=new Map([...catalog.materials,...catalog.decals].map(r=>[r.uid,r])),rows=s.worst.rowUids.map(uid=>{assert.ok(byUid.has(uid),label+'/'+uid);return byUid.get(uid);});
  const recounted=countPools(rows,profile,s.caps,catalog,s.extraMipSkip??0),byKey=pools=>[...pools].sort((a,b)=>a.key.localeCompare(b.key));
  assert.equal(recounted.usedBytes,s.worst.usedBytes,label);assert.deepEqual(byKey(recounted.pools),byKey(s.worst.pools),label+' row selection');
 }
});
test('XB3 quality option is selectable, reversible and leaves the complete T0 plan unchanged',()=>{
 const original=replanResidency(residency,{option:'default'}),reduced=replanResidency(original,{option:'reduced'});
 assert.equal(original.pass,false);assert.deepEqual(reduced.profiles,residency.profiles);assert.deepEqual(original.profiles.T0,residency.profiles.T0);
 assert.equal(residency.profiles.T0.desktop.allocatedBytes,5943424);assert.equal(residency.profiles.T0.phone.allocatedBytes,3328640);
 for(const entry of Object.values(residency.profiles.T0))assert.deepEqual(entry.pools.map(p=>[p.key,p.w,p.h,p.levels,p.capacity]),[["albedo:256x144",256,144,9,4],["albedo:256x256",256,256,9,52],["albedoA:256x256",256,256,9,8],["mask:128x128",128,128,8,20],["mask:128x72",128,72,8,4]]);
 const expectedFits={"T0":{"desktop":true,"phone":true},"T1":{"desktop":false,"phone":true},"T2":{"desktop":false,"phone":false},"T2M":{"desktop":false,"phone":false},"T3":{"desktop":false,"phone":false}};
 for(const [profile,sets]of Object.entries(original.profiles))for(const [caps,s]of Object.entries(sets))assert.equal(s.fits,expectedFits[profile][caps]);
 assert.throws(()=>planResidency([],100,8,'T3','typo'),/Unknown residency option/);
});
test('XB3 budget counts all allocated mips when CPU mip data and even descriptors are absent',()=>{
 for(const caps of [{bptc:true},{etc2:true},{}]){
  const target=predictFormat('albedo',caps),p={key:'albedo:16x8',layers:3,w:16,h:8,target,table:false};
  const expected=chainBytes(16,8,5,target,3);assert.equal(poolTextureBytes(p),expected);
  assert.equal(poolTextureBytes({...p,levels:5,mipmaps:Array.from({length:5},()=>({}))}),expected);
  const allocation=allocateCapacities([p],100000);assert.equal(allocation.pools[0].textureBytes,chainBytes(16,8,5,target,4));
 }
});
test('XB3 headroom uses the largest fitting discrete capacity and reports the layer ceiling',()=>{
 const target=predictFormat('albedo',{bptc:true}),p={key:'albedo:4x4',layers:20,w:4,h:4,levels:1,target,table:false};
 const perLayer=chainBytes(4,4,1,target)+4*4*4;
 const result=allocateCapacities([p],24*perLayer);assert.equal(result.headroom,1.2);assert.equal(result.pools[0].capacity,24);assert.equal(result.fits,true);
 const over=allocateCapacities([{...p,layers:257}],budgetFor('T3').gfx2TexMiB*1048576);assert.equal(over.pools[0].capacity,256);assert.equal(over.capacityLimited,true);assert.equal(over.fits,false);
});
