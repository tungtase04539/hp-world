import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { brandHits } from '../tools/ci_brand_grep.mjs';
import { buildMaterials } from '../tools/gfx/build_materials.mjs';
const read=p=>fs.readFile(new URL(p,import.meta.url),'utf8');
test('XB3 committed catalogue: source coverage, provenance and class resolution',async()=>{
 const raw=await read('../content/gfx/materials.json'), pRaw=await read('../content/gfx/provenance.json');
 const c=JSON.parse(raw),p=JSON.parse(pRaw);
 assert.equal(c.schema,'hp.gfx.materials/1'); assert.equal(c.tokens.length,51);
 assert.equal(c.materials.filter(r=>r.pkg==='XD5').length,234); assert.equal(c.decals.filter(r=>r.pkg==='XD5').length,115);
 assert.equal(c.unmapped.classes.length,0); assert.equal(new Set([...c.materials,...c.decals].map(r=>r.uid)).size,c.materials.length+c.decals.length);
 const tokens=new Set(c.tokens.map(t=>t.id)), checks=new Map(p.rows.map(r=>[r.uid,r]));
 for(const r of [...c.materials,...c.decals]){assert.ok(tokens.has(r.tok),r.uid);const p=checks.get(r.uid);assert.equal(p.sourceKind,'ai');assert.equal(p.visualTextCheck.result,'pass');assert.ok(p.visualTextCheck.by&&p.visualTextCheck.at&&p.promptRef&&p.ledgerTag);}
 assert.equal(checks.size,c.materials.length+c.decals.length);
 for(const id of ['roof_fibrocement_a','roof_fibrocement_b','door_steel_panel'])assert.ok(Object.hasOwn(c.materials.find(r=>r.id===id),'metalOverride'));
 assert.equal(c.materials.filter(r=>Object.hasOwn(r,'metalOverride')).length,3);
 function scan(o){if(!o||typeof o!=='object')return; for(const [k,v]of Object.entries(o)){assert.ok(!['desc','meaning','label','note'].includes(k),k);scan(v);}}
 scan(c);scan(p);assert.deepEqual(brandHits(raw),[]);assert.deepEqual(brandHits(pRaw),[]);
 assert.ok(c.sources.every(s=>/^[a-f0-9]{64}$/.test(s.sha256)));
 const failedIds=['gfx_xd2_civ_acp_panel_silver','gfx_xd2_civ_brick_red_paver_yard','gfx_xd2_civ_cement_tile_pattern','gfx_xd2_civ_washed_stone_beige','gfx_xd2_mkt_concrete_floor_stained'];
 const deferredIds=[
  'gfx_xd2_civ_render_cream_paint','gfx_xd2_civ_render_mint_paint','gfx_xd2_civ_render_paleblue_paint',
  'gfx_xd2_civ_stucco_ochre_fr','gfx_xd2_civ_stucco_ochre_fr_aged',
  'gfx_xd2_civ_trim_colonial','gfx_xd2_civ_trim_contemporary','gfx_xd2_civ_trim_socialist',
  'gfx_xd2_mkt_trim_hall','gfx_xd2_mkt_trim_shed','gfx_xd2_tmp_limewash_white_aged','gfx_xd2_tmp_limewash_yellow',
  'gfx_xd2_tmp_trim_gate','gfx_xd2_tmp_trim_roof','gfx_xd2_tmp_trim_wood',
 ];
 const expected=[
  ...failedIds.map(id=>({pkg:'xd2-f789',file:'img/'+id+'.png',reason:'VISUAL_CHECK_FAIL',refused:true})),
  ...deferredIds.map(id=>({pkg:'xd2-f789',id,file:'img/'+id+'.png',reason:'DEFERRED_RESIDENCY_BUDGET',refused:true})),
 ];
 const byFile=(a,b)=>a.file.localeCompare(b.file);
 assert.deepEqual(c.exclusions.filter(r=>r.pkg==='xd2-f789'&&r.refused).sort(byFile),expected.sort(byFile));
 assert.ok(!c.exclusions.some(r=>r.reason==='NO_VISUAL_CHECK'));
});
test('XB3 builder is byte deterministic and refuses unchecked visuals',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb3-'));const fixture=new URL('./fixtures/gfx_xb3/',import.meta.url).pathname;
 try{
  for(const out of ['a','b'])await buildMaterials({design:fixture+'design',xd6:fixture+'xd6',kits:fixture+'kits',out:path.join(tmp,out)});
  for(const file of ['materials.json','provenance.json'])assert.equal(await fs.readFile(path.join(tmp,'a',file),'utf8'),await fs.readFile(path.join(tmp,'b',file),'utf8'));
  await fs.cp(fixture,path.join(tmp,'bad'),{recursive:true});const index=path.join(tmp,'bad/design/XD5/index.json');const d=JSON.parse(await fs.readFile(index));delete d.items.wall_plaster_white_a.qc;await fs.writeFile(index,JSON.stringify(d));
  const result=await buildMaterials({design:path.join(tmp,'bad/design'),xd6:fixture+'xd6',kits:fixture+'kits',out:path.join(tmp,'bad-out')});
  assert.ok(!result.materials.some(r=>r.id==='wall_plaster_white_a'));assert.ok(result.exclusions.some(r=>r.reason==='NO_VISUAL_CHECK'));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
