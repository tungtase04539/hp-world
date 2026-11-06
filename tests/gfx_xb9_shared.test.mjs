import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { sharedMaterialLibrary, landmarkCapacities } = await import('../js/gfx/materials/shared.js');
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const catalog=read('../content/gfx/materials.json'),residency=read('../content/gfx/material_residency.json');
test('XB9 session library returns the same promise and rejects another profile synchronously',async()=>{
 const opts={profile:'T1',catalog,residency,texManifest:null,capacities:4,wetUniform:{value:0}};
 const a=sharedMaterialLibrary(opts),b=sharedMaterialLibrary(opts);assert.equal(a,b);const lib=await a;
 assert.equal(lib,await b);assert.equal(lib.profile,'T1');assert.throws(()=>sharedMaterialLibrary({...opts,profile:'T3'}),/profile/i);
 const lease=await lib.acquire(['wall_plaster_white_c']);assert.notEqual(lib.place('wall_plaster_white_c').layer,null);lib.release(lease);
});
test('XB9 capacity additions include landmark rows when residency has no row identities',()=>{
 const plan=landmarkCapacities({profile:'T1',catalog,residency,rows:['XD5/wall_plaster_white_c'],caps:{}});
 const base=residency.profiles.T1.desktop.pools.find(p=>p.key===plan.additions[0].pool);
 assert.equal(plan.capacities[plan.additions[0].pool],base.capacity+1);assert.equal(plan.additions[0].rows.length,1);
});
test('XB9 landmark row selection applies the shipped age function and shares a UID across modules',async()=>{
 const {landmarkRows}=await import('../js/gfx/materials/shared.js');
 const mapping=read('../content/gfx/lm_materials.json'),rows=landmarkRows(mapping,catalog);
 assert.deepEqual(rows.ids,['XD5/wall_plaster_white_c']);
 assert.equal(rows.modules.nhahat['kit:stucco'],rows.modules.baotang['kit:stucco']);
 assert.equal(rows.modules.dinhhk['kit:stucco'],undefined);
});
