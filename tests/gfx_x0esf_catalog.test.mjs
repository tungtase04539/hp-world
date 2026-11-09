import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {applyMaterialRepairs} from '../tools/gfx/build_materials.mjs';
import {normalizeKit,resolveMaterial} from '../js/gfx/kits/dialects.js';
const read=f=>JSON.parse(fs.readFileSync(new URL('../'+f,import.meta.url))),catalog=read('content/gfx/materials.json'),provenance=read('content/gfx/provenance.json'),repairs=read('content/gfx/material_repairs.json');
test('seam catalogue preserves authored scales and excludes repairs that fail strict gates',()=>{
 const expected={civ_brick_red_paver_yard:2,civ_cement_tile_pattern:1.2,civ_washed_stone_beige:1.5,mkt_concrete_floor_stained:3};
 for(const [name,tileM]of Object.entries(expected)){
  const uid='xd2-f789/gfx_xd2_'+name,row=catalog.materials.find(r=>r.uid===uid);
  if(!row){assert.ok(repairs.rejected.some(r=>r.uid===uid&&r.reasons.length));assert.ok(catalog.exclusions.some(e=>e.pkg==='xd2-f789'&&e.file==='img/gfx_xd2_'+name+'.png'&&e.reason==='VISUAL_CHECK_FAIL'));assert.ok(!Object.values(catalog.textureAliases).includes(uid));continue;}
  assert.equal(row.tileM,tileM);assert.equal(row.tiling,true);
  assert.ok(!catalog.exclusions.some(e=>e.pkg===row.pkg&&e.file==='img/'+row.id+'.png'));assert.ok(provenance.rows.some(r=>r.uid===uid));assert.ok(Object.values(catalog.textureAliases).includes(uid));
 }
 const bytes=fs.readFileSync(new URL('../content/gfx/material_repairs.json',import.meta.url));assert.equal(catalog.sources.find(s=>s.file==='content/gfx/material_repairs.json').sha256,createHash('sha256').update(bytes).digest('hex'));
 const once=applyMaterialRepairs(catalog,provenance,repairs);assert.deepEqual(applyMaterialRepairs(once.catalog,once.provenance,repairs),once);
 assert.throws(()=>applyMaterialRepairs(catalog,provenance,{...repairs,rows:[...repairs.rows,repairs.rows[0]]}),/INVALID_MATERIAL_REPAIR_ROW/);
});
test('actual civic and market authored colour tokens resolve to repaired rows through the consumer',()=>{
 const seen=new Set();
 for(const family of ['civic','market']){
  const raw=read('content/gfx/kits/'+family+'.json'),kit=normalizeKit(raw);
  for(const module of Object.values(kit.modules))for(const part of module.parts){const uid=catalog.textureAliases[part.colourRef];if(!uid)continue;const r=resolveMaterial(part,raw,{},catalog);assert.equal(r.uid,uid);assert.equal(r.reason,null);seen.add(uid);}
 }
 for(const name of ['civ_cement_tile_pattern','civ_washed_stone_beige','mkt_concrete_floor_stained']){const uid='xd2-f789/gfx_xd2_'+name;assert.equal(seen.has(uid),repairs.rows.some(r=>r.material.uid===uid),name);}
 const paver=resolveMaterial({matRef:'paver',texRef:'civ.paver.brick'},{family:'civic'},{},catalog);assert.equal(paver.uid,'xd2-f789/gfx_xd2_civ_brick_red_paver_yard');assert.equal(paver.row.tileM,2);
 // Do not remap unrelated authored colour tokens.
 const without={...catalog,textureAliases:undefined};assert.deepEqual(resolveMaterial({matRef:'concrete',colourRef:'unrelated'}, {family:'civic'},{},catalog),resolveMaterial({matRef:'concrete',colourRef:'unrelated'}, {family:'civic'},{},without));
});
