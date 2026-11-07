import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classify,rules,legacyRS} from '../js/gfx/kits/types.js';
import {loadKits} from '../tools/gfx/xb1_lib/data.mjs';
import {CITYX_TILE,CITYX_BOUNDS,CITYX_CORE} from '../js/cityx_policy.js';
const rows=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb8b1/records.json',import.meta.url)));
const builder=()=>import('../tools/gfx/cityx_build.mjs');
test('XB8b1 frozen CITYX_TYPES is exactly XB1 legacy family projection',async()=>{
  const gen=await import('../tools/gen_cityx.mjs');
  assert.ok(gen.CITYX_TYPES,'CITYX_TYPES projection is exported');
  assert.ok(Object.isFrozen(gen.CITYX_TYPES));
  assert.deepEqual(gen.CITYX_TYPES,Object.fromEntries(Object.entries(rules.legacyByFamily).map(([family,v])=>[family,{...v}])));
  for(const r of rows){const t=classify(r);assert.equal(t.legacy.cityxCode,gen.CITYX_TYPES[t.family].cityxCode);if(r.rb)assert.equal(t.legacy.rsName,legacyRS(r));}
});
test('XB8b1 direct builder uses imported region defaults and a complete 60 m neighbourhood',async()=>{
  const {CITYX_REGION,planCityx}=await builder();
  assert.equal(CITYX_REGION.tile,CITYX_TILE);assert.equal(CITYX_REGION.coreRadius,CITYX_CORE);assert.deepEqual(CITYX_REGION.bounds,CITYX_BOUNDS);
  const kits=loadKits(),a=await planCityx({rows,kits}),b=await planCityx({region:CITYX_REGION,rows:rows.slice().reverse(),kits});
  assert.deepEqual(a.plan,b.plan);assert.equal(a.haloMeters,60);
  assert.ok(a.plan.every(p=>p.source==='band'||p.fadeIndex>a.coreCount));
  assert.equal(new Set(a.plan.map(p=>p.id)).size,a.plan.length);
  for(const p of a.plan){const r=rows.find(r=>r.id===p.id);assert.deepEqual(p.footprint,r.footprint);assert.equal(p.height,r.height);assert.equal(p.floors,r.floors);}
});
test('XB8b1 GFX2 schema rejects malformed roots, buffers and references',async()=>{
  const {validateCityxGfx}=await import('../tools/gfx/cityx_schema.mjs');
  for(const v of [null,{},[],{schema:'hp.gfx.cityx/1',tiles:[{key:'0,0',x:0,z:0,file:'../escape',sha256:'bad'}]}])assert.equal(validateCityxGfx(v).ok,false);
});

test('XB8b1 preserves the exact XB2 failure fixture instead of repairing its polygon',async()=>{
  const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb8b1/xb2_failure.json',import.meta.url)));
  const {prepare}=await import('../tools/gfx/xb1_lib/data.mjs');
  const {layout}=await import('../js/gfx/kits/grammar.js');
  const {buildLod1Chunks}=await import('../js/gfx/kits/lod1.js');
  const {buildLod2Chunks}=await import('../js/gfx/kits/lod2.js');
  const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs');
  const materials=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
  const kits=loadKits(),rec=prepare([fixture.rec],kits)[0],kitRaw=kits.raw[fixture.kitFamily],params=fixture.params;
  const lay=layout(rec,kitRaw,params),ground=lay.storeys.ground;
  lay.eave=rec.height;lay.storeys.upper=Array.from({length:rec.floors-1},()=>(rec.height-ground)/(rec.floors-1));
  const input={rec,kitRaw,params,lay,paints:kits.paints,catalog:materials},cards=await planCards({inputs:[input],materials});
  assert.equal(cards.gate.pass,true,'card planner accepts the non-core record');
  assert.deepEqual(rec.footprint,fixture.rec.footprint);
  assert.equal(rec.sourceId,fixture.source.uuid);
  for(const [fn,profile]of [[buildLod1Chunks,'T3'],[buildLod1Chunks,'T1'],[buildLod2Chunks,'T1']])assert.throws(()=>fn(input,{profile,cards,catalog:materials}),/Footprint cannot be triangulated/);
});
